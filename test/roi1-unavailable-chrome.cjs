const assert=require('node:assert/strict'),fs=require('node:fs/promises'),{randomUUID}=require('node:crypto'),{execFileSync}=require('node:child_process');
const root=require('node:path').resolve(__dirname,'..'),out=process.env.ROI1_CHROME_OUTPUT,mode='candidate';
const {chromium}=require(process.env.MY_DEALS_PLAYWRIGHT||'playwright');
const {query,pool}=require(root+'/src/db');
const {calcROI}=require(root+'/src/shared/roi-engine');
const base={currency:'USD',carryRate:.2,mCarrying:.05,mShrinkage:.4,invest:65700,otc:150000,discRate:.1,implMonths:5};
const fixtures=[
{...base,version:17,users:30,labor:65000,mLabor:.15,inventory:10000000,effectiveShrinkBase:40000,annualWriteOff:40000,annualBenefit:393500,year1Benefit:0.0026725208333333327,npv3:314420.54,npv5:778458.50},
{...base,version:8,users:15,labor:85000,mLabor:.15,inventory:15000000,effectiveShrinkBase:105000,annualWriteOff:105000,revenue:307700000,otifBaseline:95,otifTarget:97,mOtif:.02,annualBenefit:483830,year1Benefit:3286.012083333333,npv3:452969.25,npv5:998183.50}
];
async function run(){
 assert.match(new URL(process.env.DATABASE_URL).pathname,/_test$/);
 assert.equal(new URL(process.env.DATABASE_URL).hostname,'127.0.0.1');assert.equal(process.env.NODE_ENV,'test');assert.ok(out);await fs.mkdir(out,{recursive:true});
 await require(root+'/src/migrate').runMigrations();
 const {app}=require(root+'/server'),server=await new Promise(resolve=>{const s=app.listen(0,'127.0.0.1',()=>resolve(s))}),url='http://127.0.0.1:'+server.address().port;
 let browser,results=[];
 try{
 const username='roiqa-'+randomUUID().slice(0,8),password='QA-'+randomUUID()+'!';
 const hash=await require(root+'/node_modules/bcrypt').hash(password,8);
 const {rows:[user]}=await query("INSERT INTO users(username,email,password_hash,role,roles,first_login) VALUES($1,$2,$3,'rep',ARRAY['rep'],FALSE) RETURNING id",[username,username+'@example.invalid',hash]);
 const {rows:[c]}=await query("INSERT INTO customers(name,owner_id) VALUES('Synthetic Planet',$1) RETURNING id",[user.id]);const baseId=randomUUID();
 async function seed(d,current){const {rows:[r]}=await query('INSERT INTO scenarios(base_id,version,is_current,name,company,owner_id,customer_id,data) VALUES($1,$2,$3,$4,$5,$6,$7,$8::jsonb) RETURNING id',[baseId,d.version,current,'Planet_BM','Synthetic Planet',user.id,c.id,JSON.stringify({...d,company:'Synthetic Planet',name:'Planet_BM'})]);return r.id;}
 for(const f of fixtures)f.id=await seed(f,false);
 const v47={...base,version:47,modelVersion:28,users:25,labor:85000,inventory:2000000,contractMonths:36};const current=await seed({...v47,...calcROI(v47)},true);
 const snapshot=async()=>(await query('SELECT * FROM scenarios WHERE base_id=$1 ORDER BY version',[baseId])).rows;
 const before=await snapshot();
 browser=await chromium.launch({channel:'chrome',headless:true});
 const page=await browser.newPage({viewport:{width:1440,height:1000},acceptDownloads:true});const writes=[];
 page.on('request',r=>{if(/\/api\/scenarios\//.test(r.url())&&['PATCH','PUT','DELETE','POST'].includes(r.method()))writes.push([r.method(),r.url().slice(url.length)]);});
 page.on('pageerror',e=>console.log('pageerror',e.message));
 await page.route(u=>u.hostname!=='127.0.0.1',r=>r.abort());await page.goto(url+'/login.html');
 await page.getByLabel('Username').fill(username);await page.getByLabel('Password',{exact:true}).fill(password);await page.getByRole('button',{name:'Sign in',exact:true}).click();await page.waitForURL(url+'/');
 const help=page.locator('.help-tour').getByRole('button',{name:'Close',exact:true});await help.waitFor({state:'visible',timeout:4500}).catch(()=>{});if(await help.isVisible())await help.click();
 await page.getByRole('button',{name:/Synthetic Planet/}).click();await page.waitForFunction(id=>window._calcScenarioId===id&&!window._workspaceLoading,current);
 const f=fixtures.at(-1);
 await page.locator('#calcVersionsBtn').click();
 await page.locator('#versionHistoryModal tr').filter({has:page.locator('.vh-ver-badge',{hasText:/^v8$/})}).getByRole('button',{name:'Load',exact:true}).click();
 await page.waitForFunction(id=>window._calcScenarioId===id&&!window._workspaceLoading,f.id);
 await page.waitForFunction(id=>Object.keys(sessionStorage).some(k=>k.endsWith(':active')&&JSON.parse(sessionStorage.getItem(k)).scenarioId===id),f.id);
 let failedRestoration=null,foreignAccess=null;
 if(mode==='candidate'){
   const target=fixtures.at(-1).id;
   const other='unrelated-qa-'+randomUUID().slice(0,8);
   await query("INSERT INTO users(username,email,password_hash,role,roles,first_login) VALUES($1,$2,$3,'rep',ARRAY['rep'],FALSE)",[other,other+'@example.invalid',hash]);
   const foreign=await browser.newPage();
   await foreign.route(u=>u.hostname!=='127.0.0.1',r=>r.abort());
   await foreign.goto(url+'/login.html');await foreign.getByLabel('Username').fill(other);await foreign.getByLabel('Password',{exact:true}).fill(password);await foreign.getByRole('button',{name:'Sign in',exact:true}).click();await foreign.waitForURL(url+'/');
   foreignAccess=await foreign.evaluate(async id=>(await fetch('/api/scenarios/'+id,{headers:{Authorization:'Bearer '+sessionStorage.getItem('ci_token')}})).status,target);
   assert.ok([403,404].includes(foreignAccess));await foreign.close();
   let intercepted=0;await page.route('**/api/scenarios/'+target,r=>{intercepted++;return r.fulfill({status:403,contentType:'application/json',body:JSON.stringify({error:'Scenario unavailable'})});});
   await page.reload();
   try {await page.locator('#cswUnavailableRevision').waitFor({timeout:15000});}catch(e){await fs.writeFile(out+'/failed-unavailable-dom.html',await page.content());await page.screenshot({path:out+'/failed-unavailable.png'});console.log('negative-path',JSON.stringify({intercepted,state:await page.evaluate(()=>({loaded:window._calcScenarioId,restoreAttempted:window._activeCustomerRestoreAttempted,alert:document.querySelector('#appAlertRegion')?.innerText,active:Object.keys(sessionStorage).filter(k=>k.endsWith(':active')).map(k=>sessionStorage.getItem(k))}))}));throw e;}assert.equal(intercepted,1);
   failedRestoration=await page.evaluate(()=>({loaded:window._calcScenarioId||null,header:document.querySelector('.ctx-scenario-picker select')?.value||null}));
   assert.equal(failedRestoration.loaded,null);assert.notEqual(failedRestoration.header,current);
   await page.screenshot({path:out+'/unavailable-revision.png'});
 }
 const after=await snapshot();await fs.writeFile(out+'/browser-results.json',JSON.stringify({results,writes,recordsUnchanged:JSON.stringify(before)===JSON.stringify(after),failedRestoration,foreignAccess},null,2));
 if(mode==='candidate'){for(const r of results){const f=fixtures.find(x=>x.version===r.version),amount=f.annualBenefit.toLocaleString('en-US');assert.ok(r.calc.includes(amount));assert.ok(r.web.includes(amount));assert.ok(r.pdfText.includes(amount));assert.match(r.web,/Contract term unavailable/i);assert.match(r.pdfText,/Contract term: Unavailable/i);assert.match(r.web,/Reconciled historical value driver detail is unavailable/i);assert.match(r.pdfText,/reconciled historical value driver/i);assert.match(r.pdfText,new RegExp('Scenario version: '+f.version));assert.ok(r.historyText.includes(amount));assert.match(r.web,/Unknown/i);assert.match(r.pdfText,/Unknown/i);assert.equal(r.selector.header,r.id);assert.equal(r.selector.calc,r.id);assert.equal(r.restored,r.id);}assert.deepEqual(after,before);assert.deepEqual(writes,[]);}
 }finally{await browser?.close();server.closeAllConnections();await new Promise(r=>server.close(r));await pool.end();}
}
run().catch(e=>{console.error(e);process.exitCode=1});
