'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const { randomUUID } = require('node:crypto');
const { chromium } = require(process.env.MY_DEALS_PLAYWRIGHT || 'playwright');
const database = new URL(process.env.DATABASE_URL);
assert.equal(database.hostname, '127.0.0.1');
assert.match(database.pathname, /_test$/);
assert.equal(process.env.NODE_ENV, 'test');
const { query, pool } = require('../src/db');
const { projectScenarioData } = require('../src/shared/scenario-roi-projection');
const output = process.env.UI5_CHROME_OUTPUT;
assert.ok(output);
const baseline = process.env.UI5_REPRODUCE_BASELINE === '1';

async function fixture() {
  const tag = randomUUID().slice(0, 8);
  const username = 'qa-ui5-' + tag;
  const password = randomUUID() + 'Qa1!';
  const passwordHash = await require('bcrypt').hash(password, 8);
  const { rows: [user] } = await query(
    "INSERT INTO users(username,email,password_hash,role,roles,first_login) VALUES($1,$2,$3,'admin',ARRAY['admin','rep'],FALSE) RETURNING id",
    [username, username + '@example.invalid', passwordHash]
  );
  const a = 'UI5 previous customer ' + tag;
  const b = 'UI5 Admin QA customer ' + tag;
  const original = 'UI5 previous case ' + tag;
  const target = 'QA Admin refresh ' + tag;
  const customers = [];
  for (const name of [a, b]) {
    const { rows: [row] } = await query('INSERT INTO customers(name,owner_id) VALUES($1,$2) RETURNING id', [name, user.id]);
    customers.push(row.id);
  }
  const data = projectScenarioData({ company:a, name:original, industry:'manuf', currency:'USD', revenue:1000000, users:5, labor:45000 });
  const { rows: [source] } = await query(
    'INSERT INTO scenarios(base_id,version,is_current,name,company,owner_id,customer_id,data) VALUES($1,1,true,$2,$3,$4,$5,$6::jsonb) RETURNING id',
    [randomUUID(), original, a, user.id, customers[0], JSON.stringify(data)]
  );
  return { username, password, a, b, original, target, sourceId:source.id, aId:customers[0], bId:customers[1] };
}

async function snapshot(page, name) {
  await page.screenshot({ path:path.join(output,name+'.png') });
  return page.locator('#scenarioName').inputValue();
}

async function runCase(browser, origin, testCase) {
  const f = await fixture();
  const previous = await query('SELECT id,version,is_current,data FROM scenarios WHERE customer_id=$1 ORDER BY version', [f.aId]);
  const context = await browser.newContext({ viewport:{width:1440,height:1000} });
  await context.route(url => url.hostname !== '127.0.0.1', route => route.abort());
  const page = await context.newPage();
  page.setDefaultTimeout(15000);
  try {
    await page.goto(origin+'/login.html');
    await page.getByLabel('Username').fill(f.username);
    await page.getByLabel('Password',{exact:true}).fill(f.password);
    await page.getByRole('button',{name:'Sign in',exact:true}).click();
    await page.waitForURL(origin+'/');
    const tour = page.locator('.help-tour').getByRole('button',{name:'Close',exact:true});
    await tour.waitFor({state:'visible',timeout:4400}).catch(()=>{});
    if (await tour.isVisible()) await tour.click();
    const search = page.getByRole('searchbox',{name:'Search customers'});
    await search.click();
    await search.fill(f.a);
    await page.getByRole('button',{name:new RegExp('^'+f.a)}).click();
    await page.waitForFunction(name=>document.querySelector('#scenarioName')?.value===name,f.original);
    await page.getByText(f.a+' loaded.',{exact:true}).waitFor();
    await page.locator('#nav-admincustomers').click();
    await page.getByRole('button',{name:new RegExp('^'+f.b)}).click();
    await page.getByRole('button',{name:/New scenario for this customer/}).click();
    const skip = page.getByRole('button',{name:/Skip.*just explore the calculator/});
    if (await skip.isVisible()) await skip.click();
    assert.equal(await page.locator('#companyName').inputValue(),f.b);
    await page.locator('#scenarioName').fill(f.target);
    await page.locator('#industry').selectOption({label:'Manufacturing'});
    await page.locator('#currencySelect').selectOption('GBP');
    await page.locator('#revenue').fill('1250000');
    await page.locator('#userCount').fill('23');
    await page.locator('#inventoryValue').fill('250000');
    await page.locator('#inventoryValue').press('Tab');
    if (testCase === 'failed-save') {
      await page.route('**/api/scenarios', route=>route.request().method()==='POST'
        ? route.fulfill({status:503,json:{error:'UI5 synthetic save failure'}}) : route.fallback());
    }
    const waitSave = page.waitForResponse(r=>new URL(r.url()).pathname==='/api/scenarios'&&r.request().method()==='POST');
    await page.locator('#calcSaveBtn').click();
    const response = await waitSave;
    if (testCase === 'failed-save') {
      assert.equal(response.status(),503);
      await page.getByText(/Save failed: UI5 synthetic save failure/).waitFor();
      assert.equal(await page.locator('#scenarioName').inputValue(),f.target);
      assert.equal(await page.locator('#revenue').inputValue(),'1,250,000');
      assert.equal((await query('SELECT id FROM scenarios WHERE customer_id=$1',[f.bId])).rowCount,0);
      assert.deepEqual(await page.evaluate(()=>Object.entries(sessionStorage).filter(([key])=>key.endsWith(':active')).map(([,value])=>JSON.parse(value).scenarioId)),[f.sourceId]);
      await snapshot(page,testCase);
      assert.deepEqual((await query('SELECT id,version,is_current,data FROM scenarios WHERE customer_id=$1 ORDER BY version',[f.aId])).rows,previous.rows);
      return {testCase,result:'PASS',httpStatus:503,retainedDraft:true,writes:0};
    }
    assert.equal(response.status(),201,await response.text());
    const saved = await response.json();
    assert.equal(saved.version,1);
    await page.getByText(/Saved v1/).filter({visible:true}).first().waitFor();
    if (testCase==='rep-confirmed') {
      await page.getByRole('button',{name:/^~ Revenue$/}).click();
      await page.getByRole('radio',{name:/^Rep Confirmed/}).check();
      await page.getByRole('textbox',{name:/Internal note\/reference/}).fill('Synthetic Admin refresh regression');
      await page.getByRole('button',{name:'Confirm / save source',exact:true}).click();
      await page.getByText('This exact value is now internally confirmed.',{exact:true}).waitFor();
    }
    await snapshot(page,testCase+'-before-refresh');
    await page.reload();
    const expected = baseline ? f.original : f.target;
    await page.waitForFunction(name=>document.querySelector('#scenarioName')?.value===name,expected);
    const restored = await snapshot(page,testCase+'-after-refresh');
    const restoredId = await page.locator('#calcScenarioSelect').inputValue();
    assert.equal(restoredId,baseline ? f.sourceId : saved.id);
    const {rows:[row],rowCount} = await query('SELECT id,version,data FROM scenarios WHERE customer_id=$1',[f.bId]);
    assert.equal(rowCount,1);
    assert.equal(row.id,saved.id);
    assert.equal(row.version,1);
    assert.deepEqual([row.data.modelVersion,row.data.currency,row.data.revenue,row.data.users,row.data.inventory],[28,'GBP',1250000,23,250000]);
    if (!baseline) {
      assert.equal(await page.locator('#companyName').inputValue(),f.b);
      assert.equal(await page.locator('#revenue').inputValue(),'1,250,000');
      assert.equal(await page.locator('#currencySelect').inputValue(),'GBP');
      assert.equal(await page.locator('#userCount').inputValue(),'23');
      assert.equal(await page.locator('#inventoryValue').inputValue(),'250,000');
      assert.match(await page.locator('#calcBreadcrumb').innerText(),new RegExp(f.b));
    }
    if (testCase==='rep-confirmed') {
      const entries = await query("SELECT event_type,currency,normalized_value,evidence_note FROM roi_value_events WHERE source_scenario_id=$1 AND event_type='rep_confirmed'",[saved.id]);
      assert.equal(entries.rowCount,1);
      const event = entries.rows[0];
      assert.deepEqual([event.event_type,event.currency,Number(event.normalized_value),event.evidence_note],['rep_confirmed','GBP',1250000,'Synthetic Admin refresh regression']);
      if (!baseline) await page.getByRole('button',{name:/^✓ Revenue$/}).waitFor();
    }
    assert.deepEqual((await query('SELECT id,version,is_current,data FROM scenarios WHERE customer_id=$1 ORDER BY version',[f.aId])).rows,previous.rows);
    return {testCase,result:baseline?'REPRODUCED':'PASS',restored,restoredId,savedId:saved.id,version:1};
  } catch(error) {
    await page.screenshot({path:path.join(output,testCase+'-failure.png')}).catch(()=>{});
    throw error;
  } finally {
    await context.close();
  }
}

async function run() {
  await fs.mkdir(output,{recursive:true});
  await require('../src/migrate').runMigrations();
  const {app} = require('../server');
  const server = await new Promise(resolve=>{const listener=app.listen(0,'127.0.0.1',()=>resolve(listener));});
  const origin = 'http://127.0.0.1:'+server.address().port;
  let browser;
  const cases = baseline ? ['rep-confirmed'] : process.env.UI5_CASE ? [process.env.UI5_CASE] : ['rep-confirmed','save-only','failed-save'];
  const results = [];
  try {
    browser = await chromium.launch({channel:'chrome',headless:true});
    for (const testCase of cases) {
      try { results.push(await runCase(browser,origin,testCase)); }
      catch(error) { results.push({testCase,result:'FAIL',error:String(error.stack||error)}); }
      console.log(JSON.stringify(results.at(-1)));
    }
  } finally {
    await browser?.close();
    server.closeAllConnections();
    await new Promise(resolve=>server.close(resolve));
    await pool.end();
    await fs.writeFile(path.join(output,'results.json'),JSON.stringify({baseline,results},null,2)+'\n');
  }
  if (results.length!==cases.length || results.some(item=>item.result==='FAIL')) process.exitCode=1;
}

run().catch(error=>{console.error(error);process.exitCode=1;});
