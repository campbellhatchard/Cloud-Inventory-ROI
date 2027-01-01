const assert=require('node:assert/strict'),fs=require('node:fs/promises'),{randomUUID}=require('node:crypto'),{execFileSync}=require('node:child_process');
const root=require('node:path').resolve(__dirname,'..'),out=process.env.ROI1_CHROME_OUTPUT,mode=process.env.ROI1_REPRODUCE_BASELINE==='1'?'baseline':'candidate';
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
 let compareText=null;
 if(mode==='candidate'){
  await page.locator('#calcVersionsBtn').click();
  for(const f of fixtures)await page.locator('.vh-diff-chk[data-id="'+f.id+'"]').check();
  await page.locator('#vhDiffBtn').click();
  const compare=page.locator('#versionDiffModal');await compare.waitFor();
  compareText=await compare.innerText();assert.match(compareText,/483,830/);assert.match(compareText,/393,500/);assert.match(compareText,/Unknown/);assert.match(compareText,/Unavailable/);assert.match(compareText,/Three-year NPV/);assert.match(compareText,/Five-year NPV/);
  await page.screenshot({path:out+'/version-compare.png'});await compare.locator('.modal-close').click();
 }
 for(const f of fixtures){
  await page.locator('#nav-calc').click();await page.locator('#calcVersionsBtn').click();
  const history=page.locator('#versionHistoryModal');const row=history.locator('tr').filter({has:page.locator('.vh-ver-badge',{hasText:new RegExp('^v'+f.version+'$')})});
  await row.getByRole('button',{name:'Load',exact:true}).waitFor();const historyText=await history.innerText();await page.screenshot({path:out+'/history-v'+f.version+'.png'});
  await row.getByRole('button',{name:'Load',exact:true}).click();await page.waitForFunction(id=>window._calcScenarioId===id&&!window._workspaceLoading,f.id); await page.waitForTimeout(1000);
  const routeData=await page.evaluate(async id=>{const r=await fetch('/api/scenarios/'+id,{headers:{Authorization:'Bearer '+sessionStorage.getItem('ci_token')}});return {status:r.status,body:await r.json()}},f.id);
  assert.equal(routeData.status,200);if(mode==='candidate'){const d=routeData.body;assert.equal(d.id,f.id);assert.equal(d.annual_benefit,f.annualBenefit);assert.equal(d.year1_benefit,f.year1Benefit);assert.equal(d.npv3,f.npv3);assert.equal(d.npv5,f.npv5);assert.equal(d.model_version,null);assert.equal(d.historical_financial_snapshot,true);assert.equal(d.total_contract_npv,null);}
  const calc=await page.locator('#roiGrid').innerText();const selector=await page.evaluate(()=>({loaded:window._calcScenarioId,calc:document.querySelector('#calcScenarioSelect')?.value,header:document.querySelector('.ctx-scenario-picker select')?.value,headerLabel:document.querySelector('.ctx-scenario-picker select')?.selectedOptions[0]?.textContent}));await page.screenshot({path:out+'/calculator-v'+f.version+'.png'});
  await page.locator('#nav-exec').click();await page.getByRole('button',{name:'More',exact:true}).filter({visible:true}).first().click();await page.locator('#roiAssumptionsBtn').click();await page.getByRole('button',{name:'Export Internal Draft',exact:true}).click();
  const report=page.locator('#roiAssumptionsModal');await report.getByRole('button',{name:'Download PDF',exact:true}).waitFor();const web=await report.innerText();await page.screenshot({path:out+'/report-v'+f.version+'.png'});
  const dl=page.waitForEvent('download');await report.getByRole('button',{name:'Download PDF',exact:true}).click();const pdf=await dl;await pdf.saveAs(out+'/browser-v'+f.version+'.pdf');const pdfText=execFileSync('pdftotext',['-layout',out+'/browser-v'+f.version+'.pdf','-'],{encoding:'utf8'});
  await report.getByRole('button',{name:'Close',exact:true}).click();await page.reload();await page.waitForFunction(id=>window._calcScenarioId===id&&!window._workspaceLoading,f.id,{timeout:15000}).catch(()=>{});const restored=await page.evaluate(()=>window._calcScenarioId);
  results.push({version:f.version,id:f.id,historyText,calc,selector,web,pdfText,restored,routeData});
  await fs.writeFile(out+'/browser-results.json',JSON.stringify({results,writes},null,2));
 }
 const after=await snapshot();await fs.writeFile(out+'/browser-results.json',JSON.stringify({results,writes,compareText,recordsUnchanged:JSON.stringify(before)===JSON.stringify(after)},null,2));
 if(mode==='candidate'){for(const r of results){const f=fixtures.find(x=>x.version===r.version),amount=f.annualBenefit.toLocaleString('en-US');assert.ok(r.calc.includes(amount));assert.ok(r.web.includes(amount));assert.ok(r.pdfText.includes(amount));assert.match(r.web,/Contract term unavailable/i);assert.match(r.pdfText,/Contract term: Unavailable/i);assert.match(r.web,/Reconciled historical value driver detail is unavailable/i);assert.match(r.pdfText,/reconciled historical value driver/i);assert.match(r.pdfText,new RegExp('Scenario version: '+f.version));assert.ok(r.historyText.includes(amount));assert.match(r.web,/Unknown/i);assert.match(r.pdfText,/Unknown/i);assert.equal(r.selector.header,r.id);assert.equal(r.selector.calc,r.id);assert.equal(r.restored,r.id);}assert.deepEqual(after,before);assert.deepEqual(writes,[]);}
 }finally{await browser?.close();server.closeAllConnections();await new Promise(r=>server.close(r));await pool.end();}
}
run().catch(e=>{console.error(e);process.exitCode=1});
