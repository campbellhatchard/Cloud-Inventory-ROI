'use strict';

// Run against a freshly migrated disposable loopback database. Playwright
// and installed Chrome are certification tools, never production dependencies.
const assert=require('node:assert/strict');
const {randomBytes}=require('node:crypto');
const {mkdir}=require('node:fs/promises');
const path=require('node:path');

async function main(){
  const dbUrl=new URL(process.env.DATABASE_URL);
  assert.ok(['127.0.0.1','localhost'].includes(dbUrl.hostname)&&dbUrl.pathname==='/my_deals_browser_test');
  const {chromium}=require(process.env.MY_DEALS_PLAYWRIGHT || 'playwright');
  const {query,pool}=require('../src/db');
  const {app}=require('../server');
  const output=path.resolve(process.env.MY_DEALS_SCREENSHOTS||'certification/my-deals');
  await mkdir(output,{recursive:true});
  const password=randomBytes(24).toString('hex')+'Aa1!';
  const hash=await require('bcrypt').hash(password,8);
  const suffix=randomBytes(4).toString('hex');
  const name='QA-6956-MY-DEALS '+suffix;
  const users={};
  for(const [role,roles] of Object.entries({rep:['rep','se'],empty:['rep'],manager:['sales_manager'],se:['se']})){
    const username=`qa-6956-my-deals-${role}-${suffix}`;
    users[role]=(await query('INSERT INTO users(username,email,password_hash,role,roles,first_login) VALUES($1,$2,$3,$4,$5,FALSE) RETURNING id,username',
      [username,username+'@example.invalid',hash,role==='manager'?'rep':roles[0],roles])).rows[0];
  }
  const customer=(await query('INSERT INTO customers(name,owner_id) VALUES($1,$2) RETURNING id',[name,users.rep.id])).rows[0].id;
  for(const [n,stage,value,ccy] of [['Distribution rollout',6,260000,'USD'],['Returns automation',4,136000,'USD'],['Spare parts',2,90000,'GBP']]){
    const id=(await query(`INSERT INTO scenarios(base_id,version,is_current,name,company,owner_id,deal_stage,data,customer_id)
      VALUES(gen_random_uuid(),1,TRUE,$1,$2,$3,$4,$5::jsonb,$6) RETURNING id`,
      [n,name,users.rep.id,`Stage ${stage}`,JSON.stringify({modelVersion:28,currency:ccy,company:name,name:n,solution:'cip'}),customer])).rows[0].id;
    const now=new Date();
    const today=now.toISOString().slice(0,10);
    const evidence=stage===6?{implementation:{evidence:'Synthetic implementation evidence',stakeholder:'QA buyer',source:'Customer conversation',quality:'strong',customerValidated:true,evidenceDate:today},commercial:{evidence:'Synthetic commercial agreement',stakeholder:'QA buyer',source:'Customer conversation',quality:'strong',customerValidated:true,evidenceDate:'2025-01-01',term:'36 months'}}:{};
    await query('INSERT INTO scenario_stage_governance(scenario_id,current_stage,rep_assessed_stage,opportunity_profile,evidence,updated_by) VALUES($1,$2,$2,$3::jsonb,$4::jsonb,$5)',
      [id,stage,JSON.stringify({estimatedOpportunityValue:value,currency:ccy}),JSON.stringify(evidence),users.rep.id]);
    if(stage===6)await query('INSERT INTO mutual_action_plans(owner_id,scenario_id,company,title,target_close_date,milestones) VALUES($1,$2,$3,$4,CURRENT_DATE+12,$5::jsonb)',
      [users.rep.id,id,name,'QA Distribution Plan',JSON.stringify([{id:'qa-one',title:'QA buyer review',owner:'prospect',dueDate:'2025-12-01',status:'pending'}])]);
  }
  const team=(await query("INSERT INTO sales_teams(name,status,primary_leader_id) VALUES($1,'active',$2) RETURNING id",[name+' '+suffix,users.manager.id])).rows[0].id;
  await query("INSERT INTO sales_team_memberships(team_id,user_id,membership_functions,is_active) VALUES($1,$2,ARRAY['sales_manager'],TRUE),($1,$3,ARRAY['rep'],TRUE)",[team,users.manager.id,users.rep.id]);
  async function seedHealthyOpportunity(){
    const company=name+' Healthy';
    const customerId=(await query('INSERT INTO customers(name,owner_id) VALUES($1,$2) RETURNING id',[company,users.empty.id])).rows[0].id;
    const data=require('../src/shared/scenario-roi-projection').projectScenarioData({company,name:'Healthy baseline',currency:'USD',annualWriteOff:120000,currentAccuracy:90});
    const id=(await query(`INSERT INTO scenarios(base_id,version,is_current,name,company,owner_id,deal_stage,data,customer_id)
      VALUES(gen_random_uuid(),1,TRUE,'Healthy baseline',$1,$2,'Stage 2',$3::jsonb,$4) RETURNING id`,[company,users.empty.id,JSON.stringify(data),customerId])).rows[0].id;
    const person=(await query(`INSERT INTO stakeholders(scenario_id,owner_id,company,name,role,engaged,support)
      VALUES($1,$2,$3,'QA Process Owner','economic_buyer',TRUE,5) RETURNING id`,[id,users.empty.id,company])).rows[0].id;
    const today=new Date().toISOString().slice(0,10);
    const evidence={evidence:'Synthetic QA evidence for the healthy baseline',stakeholder:'QA Process Owner',stakeholderId:person,
      source:'Customer meeting',quality:'strong',customerValidated:true,evidenceDate:today,targetDate:today};
    await query(`INSERT INTO scenario_stage_governance(scenario_id,current_stage,rep_assessed_stage,opportunity_profile,evidence,updated_by)
      VALUES($1,2,2,$2::jsonb,$3::jsonb,$4)`,[id,JSON.stringify({estimatedOpportunityValue:100000,currency:'USD'}),
      JSON.stringify({process_owner:evidence,future_state:evidence,compelling_event:evidence,economic_ack:evidence}),users.empty.id]);
    return id;
  }
  const listener=await new Promise(resolve=>{const handle=app.listen(Number(process.env.MY_DEALS_BROWSER_PORT)||0,'127.0.0.1',()=>resolve(handle));});
  const base='http://127.0.0.1:'+listener.address().port;
  const errors=[];
  let apiResetAt=0;
  const browser=await chromium.launch({channel:'chrome',headless:!process.env.MY_DEALS_CHROME_VISIBLE});
  async function signIn(page,user){
    await page.goto(base+'/login.html');
    await page.getByLabel('Username').fill(users[user].username);
    await page.getByLabel('Password',{exact:true}).fill(password);
    const [auth]=await Promise.all([
      page.waitForResponse(response=>response.url()===base+'/api/auth/login'),
      page.locator('#loginForm button[type="submit"]').click()
    ]);
    assert.equal(auth.status(),200,`Synthetic ${user} login`);
    await page.waitForURL(url=>url.origin===base&&url.pathname==='/');
    const tour=page.locator('.help-tour button').getByText('Close',{exact:true});
    if(await tour.isVisible())await tour.click();
  }
  async function open(user,width,height){
    const context=await browser.newContext({viewport:{width,height}});
    const page=await context.newPage();
    page.on('pageerror',error=>errors.push(error.message));
    page.on('response',response=>{
      const headers=response.headers();
      const reset=Number(headers['ratelimit-reset']);
      if(response.url().startsWith(base+'/api/')&&Number(headers['ratelimit-limit'])===100&&Number.isFinite(reset))apiResetAt=Date.now()+reset*1000;
    });
    await signIn(page,user);
    return page;
  }
  async function clickMyDeals(page){
    await page.locator('#nav-mydeals').click();
    await page.getByRole('heading',{name:'My Deals',exact:true}).waitFor();
  }
  const shot=async(page,name)=>{
    const tour=page.locator('.help-tour').getByRole('button',{name:'Close',exact:true});
    if(await tour.isVisible())await tour.click();
    const onboarding=page.locator('#onboardSkip');
    if(await onboarding.isVisible())await onboarding.click();
    await page.screenshot({path:path.join(output,name+'.png')});
  };
  try{
    const page=await open('rep',1440,900);
    await clickMyDeals(page);
    await page.getByRole('heading',{name:'My priorities'}).waitFor();
    assert.match(await page.locator('#mdCount').textContent(),/3 of 3/);
    assert.ok(await page.getByRole('heading',{name:'My priorities'}).evaluate(el=>el.getBoundingClientRect().y<650));
    await shot(page,'MD-T056-desktop-1440');
    await page.locator('#nav-mydeals').focus();
    for(let i=0;i<25;i++){
      await page.keyboard.press('Tab');
      if(await page.evaluate(()=>document.activeElement?.textContent.includes('Closing in 30 days')))break;
    }
    assert.match(await page.evaluate(()=>document.activeElement.textContent),/Closing in 30 days/);
    assert.equal(await page.evaluate(()=>getComputedStyle(document.activeElement).outlineStyle),'solid');
    await page.keyboard.press('Enter');
    assert.match(await page.locator('#mdCount').textContent(),/1 of 3.*Filters active/);
    await page.getByRole('button',{name:'Clear filters'}).click();
    assert.match(await page.locator('#mdCount').textContent(),/3 of 3/);
    await page.getByRole('searchbox',{name:'Search',exact:true}).pressSequentially('Returns');
    assert.match(await page.locator('#mdCount').textContent(),/1 of 3/);
    await page.getByRole('button',{name:'Clear filters'}).click();
    await page.getByLabel('Execution risk').selectOption('plan');
    assert.match(await page.locator('#mdCount').textContent(),/1 of 3/);
    await shot(page,'MD-T008-missing-plan');
    await page.getByLabel('Execution risk').selectOption('stake');
    await shot(page,'MD-T011-stakeholder-filter');
    await page.getByRole('button',{name:/Distribution rollout/}).click();
    await page.getByRole('button',{name:'Open Stakeholders',exact:true}).first().click();
    await page.locator('#tab-stake.active #stakeAddBtn').click();
    const stake=page.locator('#stakeModal');
    await stake.locator('#skName').fill('QA Economic Buyer');
    await stake.locator('#skRole').selectOption('economic_buyer');
    await stake.locator('#skEngaged').check();
    await stake.getByRole('button',{name:'Add stakeholder'}).click();
    await stake.waitFor({state:'hidden'});
    await clickMyDeals(page);
    await page.getByRole('heading',{name:'My priorities'}).waitFor();
    await page.getByLabel('Execution risk').selectOption('buyer');
    assert.match(await page.locator('#mdCount').textContent(),/0 of 3/);
    await page.getByLabel('Execution risk').selectOption('stale');
    assert.match(await page.locator('#mdCount').textContent(),/1 of 3/);
    const distribution=page.getByRole('button',{name:/Distribution rollout/});
    if(await distribution.getAttribute('aria-expanded')!=='true')await distribution.click();
    await page.getByText(/Solution Fit must be Ready/).first().waitFor();
    await shot(page,'MD-T015-stale-MD-T016-hybrid');
    await page.getByRole('button',{name:'Ask Christie about the top blocker'}).click();
    await page.locator('#tab-coach.active #christieQuestion').waitFor();
    assert.match(await page.locator('#christieQuestion').inputValue(),/next action for this saved blocker\?.+Governance criterion:/s);
    await page.locator('#nav-calc').click();
    await page.locator('#repName').fill('QA unsaved edit');
    await clickMyDeals(page);
    await page.getByRole('heading',{name:'My priorities'}).waitFor();
    const confirmation=page.waitForEvent('dialog').then(async dialog=>{
      assert.match(dialog.message(),/unsaved changes/);
      await dialog.dismiss();
    });
    await page.getByRole('button',{name:'Review overdue milestones',exact:true}).first().click();
    await confirmation;
    assert.equal(await page.locator('#tab-mydeals').evaluate(el=>el.classList.contains('active')),true);
    assert.equal(await page.locator('#repName').inputValue(),'QA unsaved edit');
    await clickMyDeals(page);
    await page.getByRole('heading',{name:'My priorities'}).waitFor();
    await page.getByRole('combobox',{name:'Sort',exact:true}).selectOption('close');
    await page.getByRole('button',{name:'Clear filters'}).click();
    page.once('dialog',dialog=>dialog.accept());
    await page.getByRole('button',{name:/Review overdue milestones/}).first().click();
    await page.locator('#tab-map.active').waitFor();
    await page.locator('#mapEditorWrap #mapTitle').waitFor();
    assert.match(await page.locator('#mapTitle').inputValue(),/QA Distribution Plan/);
    await clickMyDeals(page);
    await page.getByRole('heading',{name:'My priorities'}).waitFor();
    await page.getByLabel('Execution risk').selectOption('stale');
    const deal=page.getByRole('button',{name:/Distribution rollout/});
    if(await deal.getAttribute('aria-expanded')!=='true')await deal.click();
    await page.locator('.md-detail li').filter({hasText:/Commercial/}).getByRole('button',{name:'Review evidence',exact:true}).click();
    const drawer=page.getByRole('dialog',{name:/Commercial/i});
    await drawer.waitFor();
    const today=new Date().toISOString().slice(0,10);
    await drawer.locator('#bevDate').fill(today);
    await drawer.locator('#bevSaveButton').click();
    await drawer.getByText('Evidence saved — requirement complete.',{exact:false}).waitFor();
    await drawer.getByRole('button',{name:'Close Buyer Evidence drawer'}).click();
    await clickMyDeals(page);
    await page.getByRole('heading',{name:'My priorities'}).waitFor();
    await page.getByLabel('Execution risk').selectOption('stale');
    assert.match(await page.locator('#mdCount').textContent(),/0 of 3/);
    await page.getByRole('button',{name:'Clear filters'}).click();
    await page.reload();
    await page.getByRole('heading',{name:'My priorities'}).waitFor();
    await page.getByRole('heading',{name:'Closing outlook'}).scrollIntoViewIfNeeded();
    await shot(page,'MD-T029-closing-outlook');
    await page.setViewportSize({width:1280,height:800});
    await page.evaluate(()=>window.scrollTo(0,0));
    await shot(page,'MD-T057-laptop-1280');
    await page.setViewportSize({width:768,height:1024});
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+2));
    await shot(page,'MD-T058-tablet-768');
    await page.setViewportSize({width:390,height:844});
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+2));
    await shot(page,'MD-T058-narrow-390');
    const leader=await open('manager',1440,900);
    await leader.locator('#nav-manager').click();
    const dashboard=leader.locator('#salesManagerDashboard');
    await dashboard.getByText('Distribution rollout',{exact:false}).filter({visible:true}).first().waitFor();
    await dashboard.getByRole('searchbox').click();
    await dashboard.getByRole('searchbox').fill('Returns');
    await dashboard.getByText('Returns automation',{exact:false}).filter({visible:true}).first().waitFor();
    await dashboard.getByText('Distribution rollout',{exact:false}).filter({visible:true}).first().waitFor({state:'hidden'});
    await dashboard.getByRole('searchbox').fill('');
    await dashboard.getByText('Distribution rollout',{exact:false}).filter({visible:true}).first().waitFor();
    await shot(leader,'MD-T048-sales-manager');
    await page.setViewportSize({width:1280,height:800});
    await page.route('**/api/my-deals/dashboard?*',route=>route.fulfill({status:503,json:{error:'Test failure'}}));
    await page.getByRole('button',{name:'Refresh saved data'}).click();
    await page.getByRole('button',{name:'Retry',exact:true}).waitFor();
    await shot(page,'MD-T054-recoverable-error');
    await page.unroute('**/api/my-deals/dashboard?*');
    await page.getByRole('button',{name:'Retry',exact:true}).click();
    await page.getByRole('heading',{name:'My priorities'}).waitFor();
    let releaseResponse;
    const loadingResponse=new Promise(resolve=>{releaseResponse=resolve;});
    await page.route('**/api/my-deals/dashboard?*',async route=>{await loadingResponse;await route.continue();});
    await page.getByRole('button',{name:'Refresh saved data'}).click();
    await page.getByText('Loading your saved opportunities…',{exact:true}).waitFor();
    assert.equal(await page.locator('.md-kpis').count(),0);
    releaseResponse();
    await page.getByRole('heading',{name:'My priorities'}).waitFor();
    // Multiple users share one loopback IP. Let the production request budget
    // reset before switching roles so the test observes authorization.
    if(apiResetAt>Date.now())await new Promise(resolve=>setTimeout(resolve,apiResetAt-Date.now()+1100));
    await page.locator('.sidebar-signout').click();
    await page.waitForURL('**/login.html*');
    await signIn(page,'empty');
    await clickMyDeals(page);
    await page.getByRole('heading',{name:'No active opportunities'}).waitFor();
    assert.equal(await page.locator('#myDealsDashboard').getByText('Distribution rollout').count(),0);
    await shot(page,'MD-T002-empty-portfolio');
    const healthyId=await seedHealthyOpportunity();
    await page.getByRole('button',{name:'Refresh saved data'}).click();
    await page.locator('#mdTable').getByText('Healthy',{exact:true}).waitFor();
    await page.getByText('No current risks in the available sources.',{exact:true}).waitFor();
    await shot(page,'MD-T060-healthy-portfolio');
    await query("UPDATE scenario_stage_governance SET evidence=evidence-'future_state' WHERE scenario_id=$1",[healthyId]);
    await page.getByRole('button',{name:'Refresh saved data'}).click();
    await page.locator('#mdTable').getByText('At Risk',{exact:true}).waitFor();
    await shot(page,'MD-T060-at-risk-portfolio');
    const se=await open('se',1280,800);
    await se.locator('#nav-mydeals').waitFor({state:'hidden'});
    assert.deepEqual(errors,[]);
    console.log('Installed Chrome passed exact JPP navigation, filters, stale and Hybrid, reload, authorization-separated contexts, responsive widths and error recovery.');
    if(process.env.MY_DEALS_CHROME_VISIBLE)await new Promise(resolve=>setTimeout(resolve,45000));
  } finally{
    await browser.close();
    await new Promise(resolve=>listener.close(resolve));
    await pool.end();
  }
}
main().catch(error=>{console.error(error.message);process.exit(1);});
