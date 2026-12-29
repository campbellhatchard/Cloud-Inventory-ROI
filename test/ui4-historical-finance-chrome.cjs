'use strict';

const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const {randomUUID}=require('node:crypto');
const {chromium}=require(process.env.MY_DEALS_PLAYWRIGHT||'playwright');
const {calcROI}=require('../src/shared/roi-engine');

const database=new URL(process.env.DATABASE_URL);
assert.equal(database.hostname,'127.0.0.1');
assert.match(database.pathname,/_test$/);
assert.equal(process.env.NODE_ENV,'test');
const {query,pool}=require('../src/db');
const evidence=process.env.UI4_CHROME_RESULTS;
assert.ok(evidence);

async function run(){
 await require('../src/migrate').runMigrations();
 const {app}=require('../server');
 const server=await new Promise(resolve=>{const listener=app.listen(0,'127.0.0.1',()=>resolve(listener));});
 const root=`http://127.0.0.1:${server.address().port}`;
 let browser;
 const results=[];
 try {
  const username=`ui4-qa-${randomUUID().slice(0,8)}`,password=`QA-${randomUUID()}!`;
  const hash=await require('bcrypt').hash(password,8);
  const {rows:[user]}=await query(`INSERT INTO users(username,email,password_hash,role,roles,first_login) VALUES($1,$2,$3,'rep',ARRAY['rep'],FALSE) RETURNING id`,[username,`${username}@example.invalid`,hash]);
  async function seed(company,name,data){
   const {rows:[customer]}=await query('INSERT INTO customers(name,owner_id) VALUES($1,$2) RETURNING id',[company,user.id]);
   const {rows:[scenario]}=await query('INSERT INTO scenarios(base_id,version,is_current,name,company,owner_id,customer_id,data) VALUES($1,1,true,$2,$3,$4,$5,$6::jsonb) RETURNING id,base_id',[randomUUID(),name,company,user.id,customer.id,JSON.stringify({...data,company,name})]);
   return scenario;
  }
  const legacy={modelVersion:27,currency:'USD',annualBenefit:1335600,year1Benefit:684495,roi:-99.24061439126672,
   npv3:-221225153.3057851,npv5:-336837748.073902,inventory:21000000,carryRate:.3,mCarrying:.22,mShrinkage:.5,
   shrinkRate:.015,effectiveShrinkBase:315000,invest:90000000,otc:138000,psvc:138000,discRate:.1,implMonths:5,ramp1:.4,ramp2:.75,ramp3:1};
  const old=await seed('QA Historical USD','Round One',legacy);
  const modern={...legacy,modelVersion:28,currency:'GBP',contractMonths:36};
  const current=calcROI(modern);
  await seed('QA Current GBP','Current Case',{...modern,...current});
  browser=await chromium.launch({channel:'chrome',headless:true});
  const page=await browser.newPage({viewport:{width:1440,height:1000},acceptDownloads:true});
  await page.route(url=>url.hostname!=='127.0.0.1',route=>route.abort());
  await page.goto(root+'/login.html');
  await page.getByLabel('Username').fill(username);
  await page.getByLabel('Password',{exact:true}).fill(password);
  await page.getByRole('button',{name:'Sign in',exact:true}).click();
  await page.waitForURL(root+'/');
  const help=page.locator('.help-tour').getByRole('button',{name:'Close',exact:true});
  await help.waitFor({state:'visible',timeout:4500}).catch(()=>{});
  if(await help.isVisible())await help.click();
  await page.getByRole('button',{name:/QA Historical USD/}).click();
  await page.locator('#roiGrid').getByText('$1,335,600 USD',{exact:true}).waitFor();
  const grid=await page.locator('#roiGrid').innerText();
  assert.match(grid,/Contract NPV\s+Unavailable/);
  assert.match(grid,/Five-year NPV\s+-\$336,837,748 USD/);
  assert.doesNotMatch(grid,/1,543,500|230,757,102/);
  results.push('calculator saved snapshot and unavailable contract NPV');
  await page.context().grantPermissions(['clipboard-read','clipboard-write']);
  await page.evaluate(()=>window.showCRMModal());
  await page.getByRole('button',{name:'Copy only',exact:true}).click();
  const note=await page.evaluate(()=>navigator.clipboard.readText());
  assert.match(note,/Annual Benefit: \$1,335,600 USD/);
  assert.match(note,/Contract NPV: Unavailable/);
  assert.match(note,/Five-year NPV: -\$336,837,748 USD/);
  await page.locator('#crmModal').getByRole('button',{name:'Close',exact:true}).first().click();
  await page.locator('#nav-sensitivity').click();
  await page.getByText('Sensitivity unavailable for this saved model',{exact:true}).waitFor();
  await page.locator('#nav-calc').click();
  results.push('CRM copy preserves saved economics and legacy sensitivity cannot recalculate them');
  await page.locator('#calcVersionsBtn').click();
  const history=page.locator('#versionHistoryModal');
  await history.getByText('Five-year NPV',{exact:true}).waitFor();
  assert.match(await history.innerText(),/Unavailable\s+-\$336,837,748 USD/);
  await history.getByRole('button',{name:'Close',exact:true}).first().click();
  results.push('version history shows the five-year horizon');
  await page.locator('#nav-exec').click();
  const executive=page.locator('#execPrintTarget');
  await executive.getByText('$1,335,600',{exact:true}).waitFor();
  assert.match(await executive.innerText(),/Contract NPV\s+Unavailable/i);
  await page.getByRole('button',{name:'More',exact:true}).filter({visible:true}).first().click();
  await page.locator('#roiAssumptionsBtn').click();
  await page.getByRole('button',{name:'Export Internal Draft',exact:true}).click();
  const report=page.locator('#roiAssumptionsModal');
  await report.getByText('Five-year NPV',{exact:true}).waitFor();
  const reportText=await report.innerText();
  assert.match(reportText,/Contract NPV\s+Unavailable/i);
  assert.match(reportText,/Contract term unavailable/);
  const download=page.waitForEvent('download');
  await report.getByRole('button',{name:'Download PDF',exact:true}).click();
  const pdf=await download;
  const data=(await fs.readFile(await pdf.path())).toString('latin1');
  assert.match(data,/Five-year NPV \| USD -336,837,748/);
  assert.match(data,/Contract NPV \| Unavailable/);
  results.push('Executive Web and internal ROI report/PDF preserve the original figures');
  await report.getByRole('button',{name:'Close',exact:true}).click();
  await page.reload();
  await page.getByText('QA Historical USD loaded.',{exact:true}).waitFor();
  await page.locator('#nav-saved').click();
  const legacyCard=page.locator('.scenario-item').filter({hasText:'Round One'});
  await legacyCard.getByText(/Five-year NPV:/).waitFor();
  assert.match(await legacyCard.innerText(),/Contract NPV: Unavailable · Five-year NPV: -\$336,837,748 USD/);
  const control=page.locator('.scenario-item').filter({hasText:'Current Case'});
  assert.match(await control.innerText(),/Contract NPV: -£[\d,]+ GBP/);
  assert.doesNotMatch(await control.innerText(),/Five-year NPV/);
  results.push('saved cards retain USD/GBP ownership after refresh');
  const {rows}=await query(`SELECT version,data->>'modelVersion' AS model,data->>'annualBenefit' AS annual,data->>'npv5' AS five_year,data->'totalContractNpv' AS contract FROM scenarios WHERE base_id=$1`,[old.base_id]);
  assert.deepEqual(rows,[{version:1,model:'27',annual:'1335600',five_year:'-336837748.073902',contract:null}]);
  results.push('historical version and saved financial values are preserved');
  await fs.writeFile(evidence,JSON.stringify({passed:results.length,failed:0,skipped:0,results},null,2)+'\n');
 } finally {
  await browser?.close();
  server.closeAllConnections();
  await new Promise(resolve=>server.close(resolve));
  await pool.end();
 }
}

run().catch(error=>{console.error(error);process.exitCode=1;});
