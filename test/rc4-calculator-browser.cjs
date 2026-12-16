'use strict';

const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const { mkdir, writeFile } = require('node:fs/promises');
const { join } = require('node:path');
const { chromium } = require(process.env.MY_DEALS_PLAYWRIGHT || 'playwright');
const bcrypt = require('bcrypt');
const { query, pool } = require('../src/db');
const { projectScenarioData } = require('../src/shared/scenario-roi-projection');
const database = new URL(process.env.DATABASE_URL);
assert.ok(['127.0.0.1', 'localhost'].includes(database.hostname));
assert.match(database.pathname, /_test$/);
assert.notEqual(process.env.NODE_ENV, 'production');

const output = process.env.RC4_BROWSER_OUTPUT;
assert.ok(output);
const run = randomUUID().slice(0, 8);
const password = randomUUID() + 'Aa1!';
const jobs = [];
const results = [];
let browser, server, context, page, base, viewer, owner, first, stats;
let cooldownUntil = 0;
const date = { revenue: '1,250,000', inventoryValue: '250,000', userCount: '23' };
const fields = { revenue: 'revenue', inventoryValue: 'inventory', userCount: 'users' };

async function user(name) {
  const username = 'rcqa-' + run + '-' + name;
  const hash = await bcrypt.hash(password, 8);
  const {rows:[row]} = await query("INSERT INTO users(username,email,password_hash,role,roles,first_login) VALUES($1,$2,$3,'rep',ARRAY['rep'],FALSE) RETURNING id", [username, username+'@example.invalid',hash]);
  return {...row, username};
}

async function login(target) {
  const ctx = await browser.newContext({ viewport:{width:1440,height:1000}, timezoneId:'America/Chicago' });
  await ctx.route(url => url.hostname !== '127.0.0.1', route=>route.abort());
  const pg = await ctx.newPage();
  pg.on('response', response => {
    const headers = response.headers();
    const remaining = Number(headers['ratelimit-remaining']);
    const reset = Number(headers['ratelimit-reset']);
    if (Number(headers['ratelimit-limit']) === 100 && Number.isFinite(remaining) && Number.isFinite(reset) && remaining < 45) {
      cooldownUntil = Math.max(cooldownUntil, Date.now() + (reset + 1) * 1000);
    }
  });
  pg.setDefaultTimeout(55000);
  await pg.goto(base+'/login.html', {waitUntil:'commit'});
  await pg.getByLabel('Username').fill(target.username);
  await pg.getByLabel('Password',{exact:true}).fill(password);
  await pg.getByRole('button',{name:'Sign in',exact:true}).click();
  await pg.waitForURL(base+'/',{waitUntil:'commit'});
  await pg.getByRole('button',{name:'Sign out',exact:true}).waitFor();
  const help=pg.locator('.help-tour').getByRole('button',{name:'Close',exact:true});
  const skip=pg.locator('#onboardSkip');
  await help.waitFor({state:'visible',timeout:4000}).catch(()=>{});
  if(await help.isVisible())await help.click();
  if(await skip.isVisible())await skip.click();
  return {ctx,pg};
}

function responseFor(pg, method, path) {
  return pg.waitForResponse(r => r.request().method()===method && new URL(r.url()).pathname===path, {timeout:24000});
}
async function saveWith(pg, click) {
  const [response] = await Promise.all([responseFor(pg,'POST','/api/scenarios'),click()]);
  assert.equal(response.status(), 201, await response.text());
  return response.json();
}

async function setup(id, name=id) {
  const company='RC4 QA '+run+' '+id;
  await page.getByRole('button',{name:/ROI Calculator/}).click();
  const start=page.getByRole('button',{name:'Start Customer Setup',exact:true});
  if (await start.isVisible()) await start.click();
  else {
    await page.getByRole('button',{name:'Switch customer',exact:true}).click();
    await page.getByRole('button',{name:/Create New Customer/}).click();
  }
  const dialog=page.getByRole('dialog',{name:'Customer Setup'});
  await dialog.getByRole('textbox',{name:/Company Name/}).fill(company);
  await dialog.getByRole('button',{name:'Save & Continue'}).click();
  await dialog.waitFor({state:'hidden'});
  await page.locator('#companyName').waitFor();
  await page.waitForFunction(value => document.getElementById('companyName')?.value===value, company);
  const scenario='RC4 '+run+' '+name;
  await page.locator('#scenarioName').fill(name===''?'':name==='Unnamed scenario'?name:scenario);
  await page.locator('#currencySelect').selectOption('GBP');
  for (const field of Object.keys(fields)) await page.locator('#'+field).fill('');
  return {company,scenario};
}
async function fill(field,value) {
  await page.locator('#'+field).fill(String(value).replaceAll(',',''));
  await page.locator('#'+field).press('Tab');
}
async function openSaved(pg, name, id) {
  await pg.waitForFunction(() => typeof window.loadScenario === 'function');
  const [response] = await Promise.all([
    responseFor(pg,'GET','/api/scenarios/'+id),
    pg.evaluate(scenarioId => window.loadScenario(scenarioId), id)
  ]);
  assert.equal(response.status(),200);
  await pg.locator('#scenarioName').waitFor();
  await pg.waitForFunction(({name})=>document.getElementById('scenarioName')?.value===name && document.body.dataset.appContext==='saved_scenario',{name});
}
async function reopen(pg,name,id) {
  await pg.reload({waitUntil:'domcontentloaded',timeout:90000});
  await pg.locator('#scenarioName').waitFor({state:'attached'});
  await openSaved(pg,name,id);
}
async function rowBy(company) {
  return (await query('SELECT id,base_id,customer_id,name,version,is_current,owner_id,deal_stage,data FROM scenarios WHERE company=$1 ORDER BY version',[company])).rows;
}
async function discardBeforeNext() {
  await page.reload({waitUntil:'domcontentloaded',timeout:90000});
  await page.getByRole('button',{name:/ROI Calculator/}).waitFor();
}
function test(name, callback) {jobs.push([name,callback]);}

for (const [n, field] of Object.keys(fields).entries()) {
  for (const method of ['normal','banner']) {
    test('CALC-0'+(n+1)+'-'+method, async name => {
      const {company,scenario}=await setup(name);
      await fill(field,date[field]);
      assert.equal(await page.locator('#'+field).inputValue(),date[field]);
      const toolbar=page.locator('#calcSaveBtn');
      assert.equal(await toolbar.isEnabled(),true);
      await page.screenshot({path:join(output,name+'-enabled.png')});
      if(method==='banner') await page.getByRole('button',{name:/Saved Scenarios/}).click();
      const click=method==='banner'?()=>page.getByRole('button',{name:'Save now',exact:true}).click():()=>toolbar.click();
      const saved=await saveWith(page,click);
      await page.waitForFunction(()=>document.body.dataset.appContext==='saved_scenario');
      const rows=await rowBy(company);
      assert.equal(rows.length,1);
      const [row]=rows;
      assert.equal(row.id,saved.id);
      assert.equal(row.version,1);
      assert.equal(row.is_current,true);
      assert.match(row.deal_stage,/Stage 2/);
      assert.equal(row.data.currency,'GBP');
      assert.equal(row.data.modelVersion,28);
      for(const [id,key] of Object.entries(fields))assert.equal(Number(row.data[key]||0),id===field?Number(date[id].replaceAll(',','')):0);
      const projected=projectScenarioData(row.data);
      for(const key of ['annualBenefit','totalContractRoi','totalContractNpv'])assert.equal(row.data[key],projected[key]);
      assert.deepEqual(row.data.fieldProvenance||{},saved.data.fieldProvenance||{});
      first ||= {...row,company};
      await reopen(page,scenario,row.id);
      assert.equal(await page.locator('#'+field).inputValue(),date[field]);
      assert.equal(await page.locator('#currencySelect').inputValue(),'GBP');
      await page.screenshot({path:join(output,name+'-reloaded.png')});
      return {id:row.id, field, value:row.data[fields[field]], currency:row.data.currency,current:row.is_current,stage:row.deal_stage,versions:rows.length};
    });
  }
}

for(const [id, value, kind] of [['missing','', 'positive'],['placeholder','Unnamed scenario','positive'],['blank','Blank inputs','blank'],['zero','Zero inputs','zero']]) {
  test('validation-'+id,async name=>{
    await discardBeforeNext();
    const {company}=await setup(name,value);
    if(kind==='positive')await fill('userCount','23');
    if(kind==='zero')for(const field of Object.keys(fields))await fill(field,'0');
    assert.equal(await page.locator('#calcSaveBtn').isEnabled(),false);
    await page.getByRole('button',{name:/Saved Scenarios/}).click();
    const banner=page.getByRole('button',{name:'Save now',exact:true});
    if(await banner.isVisible()) assert.equal(await banner.isEnabled(),false);
    assert.equal((await rowBy(company)).length,0);
    return {browserBlocked:true, writes:0};
  });
}

test('failed-save-retains-draft', async name=>{
  await discardBeforeNext();
  const {company}=await setup(name);
  await fill('userCount','23');
  const mockSave=async route=>route.request().method()==='POST'?route.fulfill({status:503,contentType:'application/json',body:JSON.stringify({error:'QA simulated save failure'})}):route.continue();
  await page.route('**/api/scenarios',mockSave);
  try {
    await page.getByRole('button',{name:/Saved Scenarios/}).click();
    const [resp]=await Promise.all([responseFor(page,'POST','/api/scenarios'),page.getByRole('button',{name:'Save now',exact:true}).click()]);
    assert.equal(resp.status(),503);
    await page.getByText(/Save failed: QA simulated save failure/).waitFor();
    assert.equal(await page.locator('#userCount').inputValue(),'23');
    assert.equal(await page.locator('body').getAttribute('data-app-context'),'working_unsaved_scenario');
    assert.equal(await page.getByText(/^Saved v1/).count(),0);
    assert.equal((await rowBy(company)).length,0);
    return {status:503, draftRetained:true,writes:0};
  }finally{await page.unroute('**/api/scenarios',mockSave);}
});

test('existing-version-cancel-confirm',async()=>{
  assert.ok(first);
  await discardBeforeNext();
  await openSaved(page,first.name,first.id);
  await fill('revenue','1,350,000');
  await page.locator('#calcSaveBtn').click();
  const modal=page.locator('#saveVersionModal');
  await modal.getByRole('button',{name:'Cancel',exact:true}).click();
  assert.equal((await rowBy(first.company)).length,1);
  assert.equal(await page.locator('#revenue').inputValue(),'1,350,000');
  await page.locator('#calcSaveBtn').click();
  const saved=await saveWith(page,()=>modal.getByRole('button',{name:'Save as v2',exact:true}).click());
  const rows=await rowBy(first.company);
  assert.deepEqual(rows.map(r=>[r.version,r.is_current,r.data.revenue]),[[1,false,1250000],[2,true,1350000]]);
  assert.ok(rows.every(r=>r.base_id===first.base_id && r.customer_id===first.customer_id && r.data.currency==='GBP'));
  await reopen(page,first.name,saved.id);
  assert.equal(await page.locator('#revenue').inputValue(),'1,350,000');
  return {versions:2, currentId:saved.id};
});

test('read-only-browser-and-api',async () => {
  assert.ok(first);
  await query('UPDATE scenarios SET shared_with=ARRAY[$2::uuid] WHERE base_id=$1',[first.base_id,viewer.id]);
  const rows=await rowBy(first.company);
  const current=rows.find(r=>r.is_current);
  const {ctx,pg}=await login(viewer);
  try{
    await openSaved(pg,first.name,current.id);
    assert.equal(await pg.locator('#calcSaveBtn').isEnabled(),false);
    await pg.evaluate(()=>window._showUnsavedBanner());
    assert.equal(await pg.getByRole('button',{name:'Save now',exact:true}).isEnabled(),false);
    const token=await pg.evaluate(()=>sessionStorage.getItem('ci_token'));
    assert.ok(token);
    const resp=await fetch(base+'/api/scenarios',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+token},body:JSON.stringify({name:current.name,company:first.company,baseId:first.base_id,data:current.data})});
    assert.equal(resp.status,403);
    assert.deepEqual(await rowBy(first.company),rows);
    return {status:403,writes:0};
  }finally{await ctx.close();}
});

async function runTests() {
  await mkdir(output,{recursive:true});
  pool.options.connectionTimeoutMillis=30000;
  pool.options.idleTimeoutMillis=180000;
  await require('../src/migrate').runMigrations();
  const clients=[];
  for(let i=0;i<pool.options.max;i++)clients.push(await pool.connect());
  for(const client of clients)client.release();
  owner=await user('owner');viewer=await user('viewer');
  ({ rows:[stats] } = await query("SELECT current_setting('server_version') AS postgres, (SELECT count(*)::int FROM schema_migrations) AS migrations"));
  const {app}=require('../server');
  server=await new Promise(resolve=>{const s=app.listen(0,'127.0.0.1',()=>resolve(s));});
  base='http://127.0.0.1:'+server.address().port;
  const health=await fetch(base+'/health');assert.equal(health.status,200);
  browser=await chromium.launch({channel:'chrome',headless:true});
  ({ctx:context,pg:page}=await login(owner));
  const selected=process.env.RC4_CALCULATOR_CASE;
  if(['existing-version-cancel-confirm','read-only-browser-and-api'].includes(selected)) {
    const [name,seed]=jobs[0];
    await seed(name);
  }
  for(const [name,callback] of jobs) {
    if(selected && name!==selected)continue;
    if(cooldownUntil > Date.now())await new Promise(resolve=>setTimeout(resolve,cooldownUntil-Date.now()));
    try {
      const details=await callback(name);
      results.push({name,result:'PASS',...details});
    } catch(error) {
      results.push({name,result:'FAIL',error:error.message});
      await page?.screenshot({path:join(output,name+'-failure.png')}).catch(()=>{});
      if(name.startsWith('CALC-'))await discardBeforeNext().catch(()=>{});
    }
    console.log(JSON.stringify(results.at(-1)));
  }
}
runTests().catch(error=>{console.error(error);process.exitCode=1;}).finally(async()=>{
  await browser?.close();
  if(server){server.closeAllConnections();await new Promise(resolve=>server.close(resolve));}
  await pool.end();
  const expected=jobs.filter(([name])=>!process.env.RC4_CALCULATOR_CASE||name===process.env.RC4_CALCULATOR_CASE).length;
  if(!expected)process.exitCode=1;
  const summary={...stats, passed:results.filter(x=>x.result==='PASS').length, failed:results.filter(x=>x.result==='FAIL').length, skipped:expected-results.length,results};
  await writeFile(join(output,'calculator-browser-results.json'),JSON.stringify(summary,null,2)+'\n');
  console.log(JSON.stringify({passed:summary.passed,failed:summary.failed,skipped:summary.skipped}));
  if(summary.failed||summary.skipped)process.exitCode=1;
});
