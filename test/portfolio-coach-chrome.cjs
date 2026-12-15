'use strict';

const assert=require('node:assert/strict');
const {randomBytes,randomUUID}=require('node:crypto');
const {mkdir}=require('node:fs/promises');
const path=require('node:path');
const {mock}=require('node:test');
const {mockPortfolioAnthropic,selectionEnvelope}=require('./fixtures/portfolio-anthropic.cjs');

async function main(){
  const url=new URL(process.env.DATABASE_URL);
  assert.ok(['127.0.0.1','localhost'].includes(url.hostname)&&url.pathname==='/chrome_6957_test');
  assert.equal(Boolean(process.env.ANTHROPIC_API_KEY),false,'Use an isolated no-provider browser fixture');
  const {chromium}=require(process.env.MY_DEALS_PLAYWRIGHT||'playwright');
  const {query,pool}=require('../src/db');
  await require('../src/migrate').runMigrations();
  const {app}=require('../server');
  const structuredFixture=process.env.PORTFOLIO_CHROME_MOCK_PROVIDER==='1';
  const providerModes=[];
  if(structuredFixture){
    mockPortfolioAnthropic(mock,payload=>{
      assert.equal(payload.output_config?.format?.type,'json_schema');
      const context=JSON.parse(payload.messages[0].content);
      providerModes.push(context.mode);
      return {body:JSON.stringify(selectionEnvelope(context.deals.map(deal=>deal.options[0].id)))};
    });
    process.env.ANTHROPIC_API_KEY='local-mock-only';
  }
  const qa='QA-6957-'+randomBytes(4).toString('hex');
  const password=randomBytes(24).toString('hex')+'Aa1!';
  const hash=await require('bcrypt').hash(password,8);
  const rep=(await query("INSERT INTO users(username,email,password_hash,role,roles,first_login) VALUES($1,$2,$3,'rep',ARRAY['rep'],FALSE) RETURNING id",
    [qa,qa+'@example.invalid',hash])).rows[0];
  const company=qa+' Distribution and Regional Inventory Transformation';
  const customer=(await query('INSERT INTO customers(name,owner_id) VALUES($1,$2) RETURNING id',[company,rep.id])).rows[0].id;
  const otherUser=qa+'-second';
  const other=(await query("INSERT INTO users(username,email,password_hash,role,roles,first_login) VALUES($1,$2,$3,'rep',ARRAY['rep'],FALSE) RETURNING id",
    [otherUser,otherUser+'@example.invalid',hash])).rows[0].id;
  const otherCompany='QA Restricted Foundry';
  const otherCustomer=(await query('INSERT INTO customers(name,owner_id) VALUES($1,$2) RETURNING id',[otherCompany,other])).rows[0].id;
  await query("INSERT INTO scenarios(base_id,version,is_current,name,company,owner_id,deal_stage,data,customer_id) VALUES($1,1,TRUE,'Restricted test deal',$2,$3,'Stage 2','{\"modelVersion\":28}'::jsonb,$4)",
    [randomUUID(),otherCompany,other,otherCustomer]);
  const scenarios=[],bases=[];
  const today=require('../src/shared/deal-health').portfolioDate(new Date(),'America/Chicago');
  const dateAt=offset=>new Date(Date.parse(today)+offset*86400000).toISOString().slice(0,10);
  for(const [i,title] of ['Warehouse replenishment','Field inventory optimization','Regional stock accuracy'].entries()){
    const baseId=randomUUID(), stage=6-i*2;
    const scenario=(await query(`INSERT INTO scenarios(base_id,version,is_current,name,company,owner_id,deal_stage,data,customer_id)
      VALUES($1,1,TRUE,$2,$3,$4,$5,$6::jsonb,$7) RETURNING id`,[baseId,title,company,rep.id,'Stage '+stage,
      JSON.stringify({modelVersion:28,company,name:title,solution:'cip',currency:i===0?'EUR':'GBP'}),customer])).rows[0].id;
    await query(`INSERT INTO scenario_stage_governance(scenario_id,current_stage,rep_assessed_stage,opportunity_profile,updated_by)
      VALUES($1,$2,$2,$3::jsonb,$4)`,[scenario,stage,JSON.stringify({estimatedOpportunityValue:i?i*90000:null,currency:i===0?'EUR':'GBP'}),rep.id]);
    scenarios.push(scenario);bases.push(baseId);
  }
  for(const [i,days] of [[0,9],[1,45]]){
    const milestones=i===1?[
      {id:'a',title:'QA customer-confirmed milestone',owner:'prospect',updatedBy:'prospect',dueDate:dateAt(-1),status:'pending'},
      {id:'b',title:'QA customer-owned unconfirmed',owner:'prospect',dueDate:dateAt(5),status:'pending'},
      {id:'c',title:'QA internal action',owner:'rep',dueDate:dateAt(4),status:'pending'},
      {id:'d',title:'QA unassigned undated work',dueDate:null,status:'pending'},
      {id:'e',title:'QA completed action',owner:'rep',dueDate:dateAt(-1),status:'done'}
    ]:[];
    await query('INSERT INTO mutual_action_plans(owner_id,scenario_id,company,title,target_close_date,milestones) VALUES($1,$2,$3,$4,$5::date,$6::jsonb)',
      [rep.id,scenarios[i],company,i===1?'QA 45-day plan':'QA 9-day plan',dateAt(days),JSON.stringify(milestones)]);
  }
  const competitor=(await query("INSERT INTO competitive_products(product_name,normalized_name,status,relevant_ci_products) VALUES($1,$1,'active',ARRAY['cip']) RETURNING id",
    [qa+' Approved Comparison'])).rows[0].id;
  const compSource=(await query("INSERT INTO competitive_sources(product_id,source_type,source_name,source_status) VALUES($1,'other','Synthetic Approved Source','approved') RETURNING id",[competitor])).rows[0].id;
  const research=(await query("INSERT INTO competitive_research_runs(product_id,ci_product_key,version) VALUES($1,'cip',1) RETURNING id",[competitor])).rows[0].id;
  const finding=(await query(`INSERT INTO competitive_findings(product_id,research_run_id,source_id,category,claim,confidence,status,last_verified_at)
    VALUES($1,$2,$3,'Mobile','Synthetic approved comparison for QA','high','approved',NOW()) RETURNING id`,[competitor,research,compSource])).rows[0].id;
  const card=(await query("INSERT INTO competitive_battlecards(product_id,ci_product_key,status) VALUES($1,'cip','current') RETURNING id",[competitor])).rows[0].id;
  const revision=(await query("INSERT INTO competitive_battlecard_revisions(battlecard_id,version,finding_ids,content_json) VALUES($1,1,ARRAY[$2::uuid],$3::jsonb) RETURNING id",
    [card,finding,JSON.stringify({findings:[{id:finding,claim:'Synthetic approved comparison for QA'}]})])).rows[0].id;
  await query('UPDATE competitive_battlecards SET current_revision_id=$2 WHERE id=$1',[card,revision]);
  await query("INSERT INTO competitive_opportunity_links(opportunity_base_id,product_id,ci_product_key) VALUES($1,$2,'cip')",[bases[1],competitor]);
  const compSnapshot=async()=>JSON.stringify((await query(`SELECT
    (select to_jsonb(b) from competitive_battlecards b where b.id=$1) card,
    (select to_jsonb(r) from competitive_battlecard_revisions r where r.id=$2) revision,
    (select jsonb_agg(to_jsonb(l) order by l.id) from competitive_opportunity_links l where l.opportunity_base_id=ANY($3::uuid[])) links`,[card,revision,bases])).rows);
  const server=await new Promise(resolve=>{const listener=app.listen(Number(process.env.PORTFOLIO_CHROME_PORT)||0,'127.0.0.1',()=>resolve(listener));});
  const base='http://127.0.0.1:'+server.address().port;
  const output=path.resolve(process.env.PORTFOLIO_CHROME_OUTPUT||'certification/portfolio-coach');
  await mkdir(output,{recursive:true});
  const browser=await chromium.launch({channel:'chrome',headless:!process.env.PORTFOLIO_CHROME_VISIBLE});
  const context=await browser.newContext({viewport:{width:1440,height:900},timezoneId:'America/Chicago',
    permissions:['clipboard-read','clipboard-write']});
  try{
    const page=await context.newPage();
    const errors=[], coachCalls=[];
    page.on('pageerror',error=>errors.push(error.message));
    page.on('request',request=>{if(request.url()===base+'/api/my-deals/coach')coachCalls.push(request.method());});
    async function login(username){
      await page.goto(base+'/login.html');
      await page.getByLabel('Username').fill(username);
      await page.getByLabel('Password',{exact:true}).fill(password);
      await page.locator('#loginForm button[type="submit"]').click();
      await page.waitForURL(url=>url.origin===base&&url.pathname==='/');
    }
    await login(qa);
    await page.locator('#nav-mydeals').click();
    const panel=page.getByRole('region',{name:'Christie Portfolio Coach'});
    const heading=panel.getByRole('heading',{name:'Christie Portfolio Coach'});
    await heading.waitFor();
    if(process.env.PORTFOLIO_CHROME_VISIBLE==='native-only'){
      const firstRun=page.locator('#onboardSkip');
      if(await firstRun.isVisible())await firstRun.click();
      const closeTour=page.locator('.help-tour').getByRole('button',{name:'Close',exact:true});
      if(await closeTour.isVisible())await closeTour.click();
      await panel.scrollIntoViewIfNeeded();
      console.log('Native Chrome QA window is ready at '+base);
      await new Promise(resolve=>setTimeout(resolve,300000));
      return;
    }
    async function capture(name){
      const close=page.locator('.help-tour').getByRole('button',{name:'Close',exact:true});
      if(await close.isVisible())await close.click();
      const skip=page.locator('#onboardSkip');
      if(await skip.isVisible())await skip.click();
      await page.screenshot({path:path.join(output,name+'.png')});
    }
    assert.match(await page.locator('#mdCount').textContent(),/3 of 3/);
    assert.equal(coachCalls.length,0);
    const analyze=panel.getByRole('button',{name:'Analyze my portfolio'});
    await analyze.focus();
    await page.keyboard.press('Enter');
    await panel.getByRole('heading',{name:'Portfolio analysis'}).waitFor();
    assert.equal(coachCalls.length,1);
    const providerNotice=structuredFixture?/Christie reviewed the available actions/:/unavailable.*saved deal facts/;
    assert.match(await panel.getByRole('status').textContent(),providerNotice);
    assert.equal(await page.evaluate(()=>document.activeElement.textContent),'Portfolio analysis');
    await capture('analysis-1440');
    await panel.getByRole('button',{name:'Build my weekly plan'}).click();
    await panel.getByRole('heading',{name:'Weekly execution plan'}).waitFor();
    assert.match(await panel.getByRole('status').textContent(),providerNotice);
    if(structuredFixture)assert.deepEqual(providerModes,['analysis','weekly']);
    await panel.getByRole('button',{name:'Copy weekly plan'}).click();
    assert.match(await page.evaluate(()=>navigator.clipboard.readText()),/As of.*opportunities[\s\S]+Proposed internal activities[\s\S]+Suggested owner[\s\S]+Existing saved commitments/);
    await capture('weekly-plan');
    const clipboard=await page.evaluate(()=>navigator.clipboard.readText());
    assert.match(clipboard,/QA customer-confirmed milestone · Customer activity recorded/);
    assert.match(clipboard,/QA customer-owned unconfirmed · Customer confirmation unavailable/);
    assert.match(clipboard,/QA internal action · Internal action/);
    assert.match(clipboard,/No saved date .* Unassigned · QA unassigned undated work/);
    assert.doesNotMatch(clipboard,/QA completed action/);
    await panel.getByRole('button',{name:'Ask Christie',exact:true}).click();
    await panel.getByLabel('Question',{exact:true}).fill('What Buyer Evidence gaps should I review?');
    await panel.getByRole('button',{name:'Send question'}).click();
    await panel.getByRole('heading',{name:'Christie’s answer'}).waitFor();
    assert.match(await panel.getByText('Saved reason',{exact:false}).first().textContent(),/required/i);
    await panel.getByLabel('Question',{exact:true}).fill('What evidence supports that recommendation?');
    await panel.getByRole('button',{name:'Send question'}).click();
    await panel.getByText('Earlier in this conversation',{exact:true}).waitFor();
    await capture('follow-up');
    const result=panel.locator('.pc-result');
    await result.getByRole('button',{name:'Open Buyer Evidence',exact:true}).first().click();
    await page.locator('#tab-readiness.active').waitFor();
    await page.locator('#evidenceDrawer').getByRole('dialog').waitFor();
    await page.locator('#evidenceDrawer').getByRole('button',{name:'Close Buyer Evidence drawer'}).click();
    await page.locator('#nav-mydeals').click();
    await heading.waitFor();
    async function ask(question){
      const input=panel.getByLabel('Question',{exact:true});
      if(!(await input.isVisible()))await panel.getByRole('button',{name:'Ask Christie',exact:true}).click();
      await input.fill(question);
      const response=page.waitForResponse(res=>res.url()===base+'/api/my-deals/coach');
      await input.press('Tab');
      await panel.getByRole('button',{name:'Send question'}).click();
      const body=await (await response).json();
      await result.getByRole('heading',{name:'Christie’s answer'}).waitFor();
      return body;
    }
    const windowResponse=await ask('Which deals close in 31–60 days?');
    assert.equal(windowResponse.coverage.matched,1);
    await result.getByText('Field inventory optimization',{exact:false}).first().waitFor();
    assert.equal(await result.getByText('Warehouse replenishment',{exact:false}).count(),0);
    await result.getByText('Full portfolio closing outlook',{exact:true}).waitFor();
    assert.equal(await result.getByRole('button',{name:'Copy weekly plan'}).count(),0);
    await capture('close-31-60');
    await ask('What evidence supports that recommendation?');
    await result.getByRole('button',{name:'Refresh coaching'}).click();
    await result.getByRole('heading',{name:'Christie’s answer'}).waitFor();
    assert.equal(await result.getByText('Warehouse replenishment',{exact:false}).count(),0);
    await ask('Which deals close in 31–60 days?');
    await result.getByRole('button',{name:'View saved source · Joint Project Plan'}).click();
    await page.locator('#tab-map.active #mapTitle').waitFor();
    assert.equal(await page.locator('#mapTitle').inputValue(),'QA 45-day plan');
    await page.locator('#nav-mydeals').click();
    await heading.waitFor();
    const denied=[];
    for(const name of [otherCompany,'QA Nonexistent Foundry']){
      const response=await ask('What should I do about '+name+'?');
      assert.equal(response.providerStatus,'not_requested');
      assert.equal(response.history,null);
      assert.equal(await result.getByRole('button',{name:/Open |View saved source|Copy weekly plan/}).count(),0);
      denied.push(response.notice);
    }
    assert.equal(denied[0],denied[1]);
    await capture('unavailable-name');
    assert.match((await ask('Priorities for '+company)).notice,/More than one/);
    assert.equal((await ask('Priorities for Field inventory optimization')).facts[0].baseId,bases[1]);
    const beforeComp=await compSnapshot();
    await panel.getByRole('button',{name:'Clear coaching'}).click();
    const competitive=await ask('What competitive alternatives for Field inventory optimization?');
    assert.equal(competitive.facts[0]?.competitive?.revisionId,revision);
    await result.getByRole('button',{name:'Open Competitive Intelligence',exact:true}).first().click();
    await page.getByRole('heading',{name:/Approved Comparison · Approved Battlecard v1/}).waitFor();
    await page.getByText('Synthetic approved comparison for QA',{exact:true}).waitFor();
    assert.equal(await compSnapshot(),beforeComp);
    await page.screenshot({path:path.join(output,'approved-battlecard.png')});
    await page.locator('#nav-mydeals').click();
    await heading.waitFor();
    await page.route('**/api/my-deals/coach',route=>route.fulfill({status:409,json:{schemaVersion:'1.0',error:'The saved portfolio changed. Refresh before continuing.'}}));
    await analyze.click();
    await panel.getByRole('button',{name:'Refresh coaching'}).waitFor();
    assert.match(await panel.getByRole('status').textContent(),/saved portfolio changed/);
    await capture('stale-result');
    await page.unroute('**/api/my-deals/coach');
    await panel.getByRole('button',{name:'Refresh coaching'}).click();
    await panel.getByRole('heading',{name:'Portfolio analysis'}).waitFor();
    for(const [width,height] of [[1920,1080],[1366,768],[1280,800],[768,1024],[390,844]]){
      await page.setViewportSize({width,height});
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),width);
    }
    await panel.scrollIntoViewIfNeeded();
    await capture('mobile-390');
    await page.setViewportSize({width:1440,height:900});
    await panel.getByRole('button',{name:'Ask Christie',exact:true}).focus();
    await page.keyboard.press('Enter');
    assert.equal(await page.evaluate(()=>document.activeElement.tagName),'TEXTAREA');
    assert.ok(await panel.evaluate(el=>{
      const focus=el.querySelector('select').getBoundingClientRect();
      const submit=el.querySelector('button[type="submit"],.pc-question button').getBoundingClientRect();
      return focus.right<=submit.left||focus.bottom<=submit.top;
    }),'Opportunity focus and Send question must not overlap');
    const contrast=await panel.evaluate(el=>{
      const css=getComputedStyle(el);
      const luminance=hex=>{
        const channels=hex.trim().slice(1).match(/../g).map(x=>parseInt(x,16)/255)
          .map(x=>x<=0.04045?x/12.92:((x+0.055)/1.055)**2.4);
        return channels[0]*0.2126+channels[1]*0.7152+channels[2]*0.0722;
      };
      const bg=luminance(css.getPropertyValue('--ci-surface'));
      return Object.fromEntries(['--ci-text','--ci-text-muted','--ci-focus','--ci-muted'].map(name=>{
        const fg=luminance(css.getPropertyValue(name));
        return [name,Number(((Math.max(fg,bg)+.05)/(Math.min(fg,bg)+.05)).toFixed(2))];
      }));
    });
    assert.ok(contrast['--ci-text']>=4.5&&contrast['--ci-text-muted']>=4.5&&contrast['--ci-focus']>=3&&contrast['--ci-muted']>=3);
    console.log('COACH_CONTRAST '+JSON.stringify(contrast));
    await page.evaluate(()=>{document.documentElement.style.zoom='2';});
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2));
    await panel.scrollIntoViewIfNeeded();
    await capture('zoom-200');
    await page.evaluate(()=>{document.documentElement.style.zoom='';});
    await page.locator('.sidebar-signout').click();
    await page.waitForURL('**/login.html*');
    await login(otherUser);
    await page.locator('#nav-mydeals').click();
    await heading.waitFor();
    assert.equal(await panel.getByRole('heading',{name:'Portfolio analysis'}).count(),0);
    assert.equal(await page.getByText('Field inventory optimization',{exact:true}).count(),0);
    await page.goBack();
    assert.equal(await page.getByText('Field inventory optimization',{exact:true}).count(),0);
    assert.deepEqual(errors,[]);
    console.log('Installed Chrome: analysis, plan, copy, chat, follow-up, source, stale recovery, keyboard and five widths passed. Provider: '+(structuredFixture?'mocked structured success':'unconfigured fallback')+'.');
  }finally{
    await browser.close();
    await new Promise(resolve=>server.close(resolve));
    await pool.end();
  }
}
main().catch(error=>{console.error(error.message);process.exit(1);});
