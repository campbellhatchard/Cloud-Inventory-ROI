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
function observeRateLimit(headers) {
  const header = name => typeof headers.get === 'function' ? headers.get(name) : headers[name];
  const remaining=Number(header('ratelimit-remaining')), reset=Number(header('ratelimit-reset'));
  if(Number(header('ratelimit-limit'))===100 && Number.isFinite(remaining) && Number.isFinite(reset) && remaining<45)
    cooldownUntil=Math.max(cooldownUntil,Date.now()+(reset+1)*1000);
}
async function waitForRequestBudget() {
  while(cooldownUntil>Date.now())await new Promise(resolve=>setTimeout(resolve,cooldownUntil-Date.now()));
}
async function fetchWithBudget(url,options) {
  await waitForRequestBudget();
  const response=await fetch(url,options);observeRateLimit(response.headers);return response;
}
const date = { revenue: '1,250,000', inventoryValue: '250,000', userCount: '23' };
const fields = { revenue: 'revenue', inventoryValue: 'inventory', userCount: 'users' };

async function user(name) {
  const username = 'rcqa-' + run + '-' + name;
  const hash = await bcrypt.hash(password, 8);
  const {rows:[row]} = await query("INSERT INTO users(username,email,password_hash,role,roles,first_login) VALUES($1,$2,$3,'rep',ARRAY['rep'],FALSE) RETURNING id", [username, username+'@example.invalid',hash]);
  return {...row, username};
}

async function login(target) {
  await waitForRequestBudget();
  const ctx = await browser.newContext({ viewport:{width:1440,height:1000}, timezoneId:'America/Chicago' });
  await ctx.route(url => url.hostname !== '127.0.0.1', route=>route.abort());
  const pg = await ctx.newPage();
  pg.on('response', response => observeRateLimit(response.headers()));
  pg.setDefaultTimeout(55000);
  pg.on('console', message => {if(message.type()==='error' && /loadScenario error:|429/.test(message.text()))console.error('browser.error',message.text().slice(0,1500));});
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
  await customerContextReady(pg);
  return {ctx,pg};
}

async function customerContextReady(pg) {
  await pg.evaluate(() => window._authReady);
  // Reload restores the last customer asynchronously after the first scenario
  // response. A visible gate alone is not a settled customer workspace.
  await pg.waitForFunction(() => {
    if (!window._scenarioLoadResolved || _scenariosLoading || window._workspaceLoading) return false;
    const user = window.ciAuth.getUser();
    const key = `ci_customer_recent:${user.id || user.username || 'user'}:active`;
    const saved = JSON.parse(sessionStorage.getItem(key) || 'null');
    if (!saved?.customerId) return window._activeCustomerRestoreAttempted === true;
    return String(window.currentScenarioCustomerId || window._currentCustomerId || '') === String(saved.customerId);
  });
}

function responseFor(pg, method, path) {
  return pg.waitForResponse(r => r.request().method()===method && new URL(r.url()).pathname===path, {timeout:24000});
}
async function saveWith(pg, click) {
  await waitForRequestBudget();
  const [response] = await Promise.all([responseFor(pg,'POST','/api/scenarios'),click()]);
  assert.equal(response.status(), 201, await response.text());
  return response.json();
}

async function setup(id, name=id) {
  const company='RC4 QA '+run+' '+id;
  await waitForRequestBudget();
  await customerContextReady(page);
  await page.getByRole('button',{name:/ROI Calculator/}).click();
  const start=page.getByRole('button',{name:'Start Customer Setup',exact:true});
  if (await start.isVisible()) await start.click();
  else {
    // Use the calculator toolbar control. The duplicate context-header
    // control can be covered by application notifications after a reload.
    await page.locator('#calcSwitchCustomerBtn').click();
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
  await waitForRequestBudget();
  await pg.waitForFunction(() => typeof window.loadScenario === 'function');
  const [response,loaded] = await Promise.all([
    responseFor(pg,'GET','/api/scenarios/'+id),
    pg.evaluate(scenarioId => window.loadScenario(scenarioId), id)
  ]);
  assert.equal(response.status(),200,await response.text());
  assert.notEqual(loaded,false,'Canonical scenario loader returned false');
  await pg.locator('#scenarioName').waitFor();
  await pg.waitForFunction(({name})=>document.getElementById('scenarioName')?.value===name && document.body.dataset.appContext==='saved_scenario',{name});
  await pg.waitForLoadState('networkidle');
}
async function reopen(pg,name,id) {
  await waitForRequestBudget();
  await pg.reload({waitUntil:'domcontentloaded',timeout:90000});
  await pg.locator('#scenarioName').waitFor({state:'attached'});
  await customerContextReady(pg);
  await pg.waitForLoadState('networkidle');
  await openSaved(pg,name,id);
}
async function readValueHistory(pg,id,field){
  const token=await pg.evaluate(()=>sessionStorage.getItem('ci_token'));
  const response=await fetchWithBudget(base+'/api/scenarios/'+id+'/value-history?input='+encodeURIComponent(field),{headers:{Authorization:'Bearer '+token}});
  assert.equal(response.status,200,await response.clone().text());
  return response.json();
}
async function checkHistory(pg,row,field,expected,currency){
  const history=await readValueHistory(pg,row.id,field);
  assert.equal(history.selectedScenario.id,row.id);
  const current=history.inputs[field]?.valueUsed;
  assert.ok(current,'Missing governed value history: '+field);
  assert.equal(Number(current.normalized_value),expected);
  assert.equal(current.currency,currency);
  assert.deepEqual(current.provenance||{},row.data.fieldProvenance?.[field]||{});
  return current;
}
async function rowBy(company) {
  return (await query('SELECT id,base_id,customer_id,name,version,is_current,owner_id,deal_stage,data FROM scenarios WHERE company=$1 ORDER BY version',[company])).rows;
}
async function discardBeforeNext() {
  await waitForRequestBudget();
  await page.reload({waitUntil:'domcontentloaded',timeout:90000});
  await page.getByRole('button',{name:/ROI Calculator/}).waitFor();
  await customerContextReady(page);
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
      const history=await checkHistory(page,row,field,Number(date[field].replaceAll(',','')),'GBP');
      await page.screenshot({path:join(output,name+'-reloaded.png')});
      return {valueHistory:history,id:row.id, field, value:row.data[fields[field]], currency:row.data.currency,current:row.is_current,stage:row.deal_stage,versions:rows.length};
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
    const resp=await fetchWithBudget(base+'/api/scenarios',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+token},body:JSON.stringify({name:current.name,company:first.company,baseId:first.base_id,data:current.data})});
    assert.equal(resp.status,403);
    assert.deepEqual(await rowBy(first.company),rows);
    return {status:403,writes:0};
  }finally{await ctx.close();}
});

// UI1: exercise actual pointer geometry and save path, never force-click.
const desktop={width:1440,height:1000};
const viewports=[{width:1440,height:1000},{width:1280,height:800},{width:390,height:844}];
if(process.env.UI1_REPRO_VIEWPORT){
  const [width,height]=process.env.UI1_REPRO_VIEWPORT.split('x').map(Number);
  assert.ok(width>=320&&height>=320);if(!viewports.some(v=>v.width===width&&v.height===height))viewports.unshift({width,height});
}
const symbolFor={USD:'$',GBP:'£',EUR:'€',AUD:'A$',NZD:'NZ$'};
async function openTourAndBanner(viewport){
  await waitForRequestBudget();
  await page.evaluate(()=>window.startHelpTour(true));
  await page.locator('.help-tour').getByText('Customer & Scenario',{exact:true}).waitFor();
  await page.setViewportSize(viewport);
  if(viewport.width<=900)await page.getByRole('button',{name:'Toggle menu'}).click();
  await page.getByRole('button',{name:/Saved Scenarios/}).click();
  const banner=page.getByRole('button',{name:'Save now',exact:true});
  await banner.waitFor();
  assert.equal(await banner.isEnabled(),true);
  return banner;
}
async function hit(locator){
  return locator.evaluate(el=>{
    const r=el.getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2;
    const at=document.elementFromPoint(x,y);
    return {x,y,reachable:!!at&&el.contains(at),hit:at?.outerHTML.slice(0,180)};
  });
}
async function checkLabels(currency){
  await page.waitForFunction(()=>document.querySelectorAll('#tab-calc .affix-pre').length===17);
  const labels=await page.locator('#tab-calc .affix-pre').allTextContents();
  assert.equal(labels.length,17);
  assert.ok(labels.every(s=>s===symbolFor[currency]),JSON.stringify(labels));
}
for(const viewport of viewports){
  test('UI1-tour-pointer-'+viewport.width+'x'+viewport.height,async name=>{
    await page.setViewportSize(desktop);
    await discardBeforeNext();
    const {company,scenario}=await setup(name);
    await fill('revenue',date.revenue);
    try{
      const banner=await openTourAndBanner(viewport);
      const geometry=await hit(banner);
      await page.screenshot({path:join(output,name+'-tour-banner.png')});
      assert.equal(geometry.reachable,true,JSON.stringify(geometry));
      for(const button of ['Close','Next']){
        const target=page.locator('.help-tour').getByRole('button',{name:button,exact:true});
        assert.equal((await hit(target)).reachable,true,button+' must remain reachable');
      }
      let posts=0;const count=req=>{if(req.method()==='POST'&&new URL(req.url()).pathname==='/api/scenarios')posts++;};
      page.on('request',count);
      try{
        const saved=await saveWith(page,()=>page.mouse.click(geometry.x,geometry.y));
        await page.waitForFunction(()=>document.body.dataset.appContext==='saved_scenario');
        assert.equal(await page.locator('.help-tour').isVisible(),true);
        const next=page.locator('.help-tour').getByRole('button',{name:'Next',exact:true});
        await next.focus();await next.press('Enter');
        await page.locator('.help-tour').getByText('ROI Calculator + Discovery',{exact:true}).waitFor();
        assert.ok(await next.evaluate(el=>document.activeElement===el));
        await page.locator('.help-tour').getByRole('button',{name:'Close',exact:true}).press('Enter');
        await page.setViewportSize(desktop);
        await reopen(page,scenario,saved.id);
        assert.equal(await page.locator('#revenue').inputValue(),date.revenue);
        assert.equal(await page.locator('#currencySelect').inputValue(),'GBP');
        await checkLabels('GBP');
        const rows=await rowBy(company);
        assert.equal(rows.length,1);assert.equal(rows[0].version,1);assert.equal(rows[0].data.revenue,1250000);
        assert.deepEqual(rows[0].data.fieldProvenance||{},saved.data.fieldProvenance||{});
        assert.equal(posts,1);await page.screenshot({path:join(output,name+'-reloaded.png')});
        return {viewport,geometry,posts,versions:rows.length};
      }finally{page.off('request',count);}
    }finally{await page.setViewportSize(desktop);}
  });
}
test('UI1-tour-keyboard-failed-save-retry',async name=>{
  await discardBeforeNext();const {company,scenario}=await setup(name);
  await fill('inventoryValue',date.inventoryValue);
  const reject=route=>route.request().method()==='POST'?route.fulfill({status:503,contentType:'application/json',body:JSON.stringify({error:'UI1 simulated failure'})}):route.continue();
  await page.route('**/api/scenarios',reject);
  try{
    const banner=await openTourAndBanner({width:1280,height:800});
    await banner.focus();
    const [response]=await Promise.all([responseFor(page,'POST','/api/scenarios'),banner.press('Enter')]);
    assert.equal(response.status(),503);
    await page.getByText(/Save failed: UI1 simulated failure/).waitFor();
    assert.equal(await page.locator('#inventoryValue').inputValue(),date.inventoryValue);
    assert.equal(await page.locator('body').getAttribute('data-app-context'),'working_unsaved_scenario');
    assert.equal((await rowBy(company)).length,0);
    assert.ok(await page.locator('.help-tour').isVisible());
  }finally{await page.unroute('**/api/scenarios',reject);}
  await page.getByRole('button',{name:/Saved Scenarios/}).click();
  const banner=page.getByRole('button',{name:'Save now',exact:true});
  await banner.focus();
  const saved=await saveWith(page,()=>banner.press('Enter'));
  await page.waitForFunction(()=>document.body.dataset.appContext==='saved_scenario');
  assert.ok(await page.locator('.help-tour').isVisible());
  await page.locator('.help-tour').getByRole('button',{name:'Close',exact:true}).click();
  await page.setViewportSize(desktop);
  await reopen(page,scenario,saved.id);
  assert.equal(await page.locator('#inventoryValue').inputValue(),date.inventoryValue);
  assert.equal((await rowBy(company)).length,1);
  return {failedStatus:503,retained:true,versions:1};
});
for(const currency of Object.keys(symbolFor)){
  test('UI1-currency-'+currency,async name=>{
    // Currency cases are independent browser sessions. Keep saved database
    // records, but do not inherit notifications or navigation from the prior
    // deliberate failed-save case. Authenticate through the normal login UI.
    await context.close();
    ({ctx:context,pg:page}=await login(owner));
    const {company,scenario}=await setup(name);
    await fill('revenue',date.revenue);await fill('inventoryValue',date.inventoryValue);
    await page.locator('#currencySelect').selectOption(currency==='USD'?'EUR':'USD');
    await page.locator('#currencySelect').selectOption(currency);
    await page.screenshot({path:join(output,name+'-before-save.png')});
    await checkLabels(currency);
    assert.equal(await page.locator('#revenue').inputValue(),date.revenue);
    assert.equal(await page.locator('#inventoryValue').inputValue(),date.inventoryValue);
    const saved=await saveWith(page,()=>page.locator('#calcSaveBtn').click());
    const rows=await rowBy(company);
    assert.equal(rows.length,1);
    const row=rows[0];assert.equal(row.data.currency,currency);assert.equal(row.data.revenue,1250000);assert.equal(row.data.inventory,250000);
    assert.equal(row.data.modelVersion,28);assert.deepEqual(row.data.fieldProvenance||{},saved.data.fieldProvenance||{});
    await reopen(page,scenario,saved.id);await checkLabels(currency);
    assert.equal(await page.locator('#revenue').inputValue(),date.revenue);
    assert.equal(await page.locator('#inventoryValue').inputValue(),date.inventoryValue);
    assert.equal(await page.locator('#currencySelect').inputValue(),currency);
    await checkHistory(page,row,'revenue',1250000,currency);
    await checkHistory(page,row,'inventoryValue',250000,currency);
    if(currency==='GBP'){
      // Record genuine non-empty provenance with the existing authorized workflow.
      const token=await page.evaluate(()=>sessionStorage.getItem('ci_token'));
      const confirmed=await fetchWithBudget(base+'/api/scenarios/'+row.id+'/value-history/revenue/rep-confirm',{
        method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},
        body:JSON.stringify({value:'1,250,000',note:'UI1 synthetic provenance'})});
      assert.equal(confirmed.status,201,await confirmed.clone().text());
      const event=await confirmed.json();
      assert.equal(event.currency,'GBP');
      await reopen(page,scenario,saved.id);await checkLabels('GBP');
      const updated=(await rowBy(company))[0];
      assert.equal(updated.data.fieldProvenance.revenue.eventId,event.id);
      await page.locator('#currencySelect').selectOption('EUR');
      assert.equal(await page.locator('#revenue').inputValue(),date.revenue);
      await page.locator('#currencySelect').selectOption('GBP');
      assert.equal(await page.evaluate(()=>fieldProvenance.revenue.eventId),event.id);
      const unchanged=(await rowBy(company))[0];
      assert.deepEqual(unchanged.data.fieldProvenance,updated.data.fieldProvenance);
      const history=await readValueHistory(page,row.id,'revenue');
      assert.equal(history.events.filter(e=>e.event_type==='rep_confirmed').length,1);
      assert.equal(history.events.find(e=>e.id===event.id).currency,'GBP');
      await reopen(page,scenario,saved.id);await checkLabels('GBP');
    }
    await page.screenshot({path:join(output,name+'-reloaded.png')});
    return {currency,revenue:row.data.revenue,inventory:row.data.inventory,versions:rows.length};
  });
}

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
  const health=await fetchWithBudget(base+'/health');assert.equal(health.status,200);
  browser=await chromium.launch({headless:true,...(process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH}:{channel:'chrome'})});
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
      await page.setViewportSize({width:1440,height:1000});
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
