'use strict';

const {test}=require('node:test');
const assert=require('node:assert/strict');
const {randomBytes,randomUUID}=require('node:crypto');
const {mockPortfolioAnthropic,selectionEnvelope}=require('./fixtures/portfolio-anthropic.cjs');

test('PC-T008/T009/T021/T031/T034/T045–048/T059/T064: real HTTP/PostgreSQL role and saved-data boundaries',
  {skip:!process.env.DATABASE_URL&&'Disposable PostgreSQL required'},async t=>{
  const database=new URL(process.env.DATABASE_URL);
  assert.match(database.pathname,/(test|ci|qa)/i);
  const {query,pool}=require('../src/db');
  await require('../src/migrate').runMigrations();
  const {app}=require('../server');
  const express=require('express');
  const isolated=express();
  const {createMyDealsRouter}=require('../src/routes/my-deals');
  let providerCalls=0,providerPayload,pendingProvider;
  isolated.use(express.json());
  isolated.use('/api/my-deals',createMyDealsRouter({callAnthropicDirect:async messages=>{
    providerCalls++;
    providerPayload=JSON.parse(messages[0].content);
    const response=selectionEnvelope(providerPayload.deals.map(deal=>deal.options[0].id));
    if(pendingProvider)await pendingProvider.wait();
    return response;
  }}));
  const server=await new Promise(resolve=>{const listener=app.listen(0,'127.0.0.1',()=>resolve(listener));});
  const providerServer=await new Promise(resolve=>{const listener=isolated.listen(0,'127.0.0.1',()=>resolve(listener));});
  const base='http://127.0.0.1:'+server.address().port;
  const providerBase='http://127.0.0.1:'+providerServer.address().port;
  const label='QA-6957-'+randomBytes(5).toString('hex');
  const password=randomBytes(20).toString('hex')+'Aa1!';
  const hash=await require('bcrypt').hash(password,8), users={}, ids={};
  t.after(async()=>{
    await new Promise(resolve=>providerServer.close(resolve));
    await new Promise(resolve=>server.close(resolve));
    const keys=Object.values(users).map(u=>u.id);
    if(ids.competitor){
      await query('DELETE FROM competitive_opportunity_links WHERE product_id=$1',[ids.competitor]);
      await query('UPDATE competitive_battlecards SET current_revision_id=NULL WHERE product_id=$1',[ids.competitor]);
      await query('DELETE FROM competitive_battlecard_revisions WHERE battlecard_id=$1',[ids.card]);
      await query('DELETE FROM competitive_battlecards WHERE product_id=$1',[ids.competitor]);
      await query('DELETE FROM competitive_findings WHERE product_id=$1',[ids.competitor]);
      await query('DELETE FROM competitive_research_runs WHERE product_id=$1',[ids.competitor]);
      await query('DELETE FROM competitive_products WHERE id=$1',[ids.competitor]);
    }
    await query('DELETE FROM mutual_action_plans WHERE owner_id=ANY($1::uuid[])',[keys]);
    await query('DELETE FROM scenarios WHERE owner_id=ANY($1::uuid[])',[keys]);
    await query('DELETE FROM customers WHERE owner_id=ANY($1::uuid[])',[keys]);
    if(ids.team)await query('DELETE FROM sales_teams WHERE id=$1',[ids.team]);
    await query('DELETE FROM users WHERE id=ANY($1::uuid[])',[keys]);
    await pool.end();
  });
  async function request(path,user,body,method=body===undefined?'GET':'POST',origin=base){
    const headers={'Content-Type':'application/json'};
    if(user)headers.Authorization='Bearer '+users[user].token;
    const response=await fetch(origin+path,{headers,method,body:body===undefined?undefined:JSON.stringify(body)});
    return {status:response.status,json:await response.json(),cache:response.headers.get('cache-control')};
  }
  for(const [user,roles] of Object.entries({a:['rep'],b:['rep','se'],manager:['sales_manager'],se:['se'],admin:['admin']})){
    const username=label+'-'+user;
    users[user]=(await query('INSERT INTO users(username,email,password_hash,role,roles,first_login) VALUES($1,$2,$3,$4,$5,FALSE) RETURNING id',
      [username,username+'@example.invalid',hash,roles[0]==='sales_manager'?'rep':roles[0],roles])).rows[0];
    const auth=await request('/api/auth/login',null,{username,password});
    assert.equal(auth.status,200);
    users[user].token=auth.json.token;
  }
  const account=(await query('INSERT INTO customers(name,owner_id) VALUES($1,$2) RETURNING id',[label,users.a.id])).rows[0].id;
  const other=(await query('INSERT INTO customers(name,owner_id) VALUES($1,$2) RETURNING id',[label+' Separate',users.b.id])).rows[0].id;
  async function scenario(name,owner,customer,stage,opportunity,version=1,current=true){
    const sc=(await query(`INSERT INTO scenarios(base_id,version,is_current,name,company,owner_id,deal_stage,data,customer_id)
      VALUES($1,$2,$3,$4,$5,$6,$7,'{"modelVersion":28}'::jsonb,$8) RETURNING id`,
      [opportunity,version,current,name,owner==='a'?label:label+' Separate',users[owner].id,'Stage '+stage,customer])).rows[0].id;
    await query(`INSERT INTO scenario_stage_governance(scenario_id,current_stage,rep_assessed_stage,updated_by,opportunity_profile)
      VALUES($1,$2,$2,$3,$4::jsonb)`,[sc,stage,users[owner].id,JSON.stringify({estimatedOpportunityValue:owner==='a'?100:99000,currency:'GBP'})]);
    return sc;
  }
  ids.a=randomUUID();
  ids.b=randomUUID();
  ids.other=randomUUID();
  const historical=await scenario('QA stage six old','a',account,6,ids.a,1,false);
  const first=await scenario('QA stage six','a',account,6,ids.a,2);
  const sibling=await scenario('QA stage four','a',account,4,ids.b);
  const foreign=await scenario('QA UNRELATED RECORD','b',other,2,ids.other);
  const plan=(await request('/api/maps','a',{scenarioId:historical,title:'QA plan',targetCloseDate:'2027-02-01',
    milestones:[{id:'m1',title:'QA overdue customer action',owner:'prospect',dueDate:'2025-12-31',status:'pending'},
      {id:'m2',title:'QA completed exclusion',owner:'rep',dueDate:'2025-11-01',status:'done'}]})).json;
  ids.team=(await query("INSERT INTO sales_teams(name,status,primary_leader_id) VALUES($1,'active',$2) RETURNING id",
    [label,users.manager.id])).rows[0].id;
  await query("INSERT INTO sales_team_memberships(team_id,user_id,membership_functions,is_active) VALUES($1,$2,ARRAY['sales_manager'],TRUE),($1,$3,ARRAY['rep'],TRUE)",
    [ids.team,users.manager.id,users.a.id]);
  ids.competitor=(await query("INSERT INTO competitive_products(product_name,normalized_name,status,relevant_ci_products) VALUES($1,$1,'active',ARRAY['cip']) RETURNING id",
    [label+' Approved comparison'])).rows[0].id;
  const source=(await query("INSERT INTO competitive_sources(product_id,source_type,source_name,source_status) VALUES($1,'other','QA Approved','approved') RETURNING id",[ids.competitor])).rows[0].id;
  const research=(await query("INSERT INTO competitive_research_runs(product_id,ci_product_key,version) VALUES($1,'cip',1) RETURNING id",[ids.competitor])).rows[0].id;
  const finding=(await query(`INSERT INTO competitive_findings(product_id,research_run_id,source_id,category,claim,confidence,status,last_verified_at)
    VALUES($1,$2,$3,'Mobile','Synthetic internal note','high','approved',NOW()) RETURNING id`,[ids.competitor,research,source])).rows[0].id;
  ids.card=(await query("INSERT INTO competitive_battlecards(product_id,ci_product_key,status) VALUES($1,'cip','current') RETURNING id",[ids.competitor])).rows[0].id;
  const revision=(await query("INSERT INTO competitive_battlecard_revisions(battlecard_id,version,finding_ids) VALUES($1,1,ARRAY[$2::uuid]) RETURNING id",[ids.card,finding])).rows[0].id;
  await query("UPDATE competitive_battlecards SET current_revision_id=$2 WHERE id=$1",[ids.card,revision]);
  await query("INSERT INTO competitive_opportunity_links(opportunity_base_id,product_id,ci_product_key) VALUES($1,$2,'cip')",[ids.a,ids.competitor]);
  const today=new Date().toISOString().slice(0,10);
  const person=(await query(`INSERT INTO stakeholders(scenario_id,owner_id,company,name,role,engaged,support)
    VALUES($1,$2,$3,'Synthetic QA Buyer','economic_buyer',TRUE,5) RETURNING id`,[first,users.a.id,label])).rows[0].id;
  for(const [role,engaged] of [['champion',false],['technical_buyer',true],['influencer',false],['blocker',false],['end_user',true]])
    await query('INSERT INTO stakeholders(scenario_id,owner_id,company,name,role,engaged,support) VALUES($1,$2,$3,$4,$5,$6,4)',
      [first,users.a.id,label,'Synthetic QA '+role,role,engaged]);
  const {projectScenarioData}=require('../src/shared/scenario-roi-projection');
  const data=projectScenarioData({annualWriteOff:120000,currentAccuracy:90,currency:'GBP',
    fieldStates:{annualWriteOff:'confirmed_customer'},
    fieldProvenance:{annualWriteOff:{source:'Synthetic QA finance baseline',date:today}}});
  await query('UPDATE scenarios SET data=$2::jsonb WHERE id=$1',[first,JSON.stringify(data)]);
  await query('UPDATE scenario_stage_governance SET evidence=$2::jsonb WHERE scenario_id=$1',[first,JSON.stringify({
    roi_value_case_validation:{evidence:'Synthetic QA value validation',stakeholder:'QA Buyer',stakeholderId:person,
      source:'Customer meeting',evidenceDate:today,quality:'strong',customerValidated:true}
  })]);
  const a=suffix=>'/api/my-deals/'+suffix;
  const coach=(user,body={})=>request(a('coach'),user,{mode:'analysis',timeZone:'America/Chicago',...body});
  const snapshot=async()=>JSON.stringify((await query(`SELECT s.id,s.data::text,g.evidence::text,g.outcome,g.updated_at,
    (SELECT jsonb_agg(to_jsonb(p) ORDER BY p.id) FROM mutual_action_plans p WHERE p.scenario_id=ANY($2::uuid[])) plans,
    (SELECT jsonb_agg(to_jsonb(l) ORDER BY l.id) FROM competitive_opportunity_links l WHERE l.opportunity_base_id=s.base_id) competitive
    FROM scenarios s JOIN scenario_stage_governance g ON g.scenario_id=s.id
    WHERE s.owner_id=ANY($1::uuid[]) ORDER BY s.id`,[[users.a.id,users.b.id],[historical,first,sibling]])).rows);
  const before=await snapshot();
  await t.test('Portfolio Analysis and Weekly Plan use the production structured transport and log safe validation metadata',async t=>{
    const captured=[], requests=[];
    let reply;
    t.mock.method(console,'info',(event,data)=>{if(event==='christie_portfolio.request')captured.push(data);});
    mockPortfolioAnthropic(t.mock,payload=>{
      const context=JSON.parse(payload.messages[0].content);
      requests.push({context,format:payload.output_config?.format});
      return reply(context.deals[0].options[0].id);
    });
    const savedKey=process.env.ANTHROPIC_API_KEY;
    process.env.ANTHROPIC_API_KEY='local-mock-only';
    t.after(()=>{
      if(savedKey===undefined)delete process.env.ANTHROPIC_API_KEY;
      else process.env.ANTHROPIC_API_KEY=savedKey;
    });

    const respond=(envelope,meta={})=>({body:JSON.stringify(envelope),...meta});
    reply=id=>respond(selectionEnvelope([id]));
    for(const mode of ['analysis','weekly']){
      const output=await coach('a',{mode});
      assert.equal(output.status,200);
      assert.equal(output.json.providerStatus,'complete');
      assert.equal(output.json.providerSelections,1);
      assert.ok(output.json.priority.length);
      if(mode==='weekly')assert.ok(output.json.week.activities.length);
      const {context,format}=requests.at(-1);
      assert.equal(context.mode,mode);
      assert.equal(format.type,'json_schema');
      assert.deepEqual(format.schema.required,['schemaVersion','selections']);
      assert.equal(format.schema.additionalProperties,false);
      assert.equal(format.schema.properties.schemaVersion.const,'1.0');
      assert.match(context.deals[0].options[0].id,new RegExp(format.schema.properties.selections.items.pattern));
      assert.doesNotMatch(JSON.stringify(context),new RegExp(label));
      assert.equal(output.json.requestId,undefined);
      assert.equal(output.json.failureCode,undefined);
    }
    assert.deepEqual(captured.map(item=>[item.mode,item.status,item.selectionCount,item.failureCode]),[
      ['analysis','complete',1,null],['weekly','complete',1,null]
    ]);
    assert.equal(captured[0].httpStatus,200);
    assert.equal(captured[0].model,process.env.ANTHROPIC_MODEL||'claude-sonnet-4-6');
    assert.equal(captured[0].requestId,'req_rc3_fixture');
    assert.equal(captured[0].stopReason,'end_turn');
    assert.deepEqual(captured[0].contentBlockTypes,['text']);
    assert.equal(captured[0].responseBytes,Buffer.byteLength(JSON.stringify(selectionEnvelope([requests[0].context.deals[0].options[0].id]))));

    const unknown=selectionEnvelope(['o5a7']);
    const sensitive='fixture-reply-text-not-for-logs';
    const cases=[
      ['OUTPUT_JSON',()=>respond({...unknown,content:[{type:'text',text:sensitive}]}),'invalid_response'],
      ['UNKNOWN_ACTION_ID',()=>respond(unknown),'invalid_response'],
      ['DUPLICATE_DEAL_SELECTION',id=>respond(selectionEnvelope([id,id])),'invalid_response'],
      ['OUTPUT_TRUNCATED',()=>respond({...unknown,stop_reason:'max_tokens'}),'invalid_response'],
      ['PROVIDER_REFUSAL',()=>respond({...unknown,stop_reason:'refusal'}),'invalid_response'],
      ['CONTENT_BLOCKS',()=>respond({...unknown,content:[{type:'thinking'},{type:'text',text:sensitive}]}),'invalid_response'],
      ['OUTPUT_SCHEMA',()=>respond({...unknown,content:[{type:'text',text:'{"schemaVersion":"1.0","selections":[],"extra":true}'}]}),'invalid_response'],
      ['RESPONSE_ENVELOPE_JSON',()=>({body:sensitive,requestId:sensitive}),'invalid_response'],
      ['RESPONSE_TOO_LARGE',()=>({body:'é'.repeat(4100)}),'invalid_response'],
      ['HTTP_STATUS',()=>respond({message:sensitive},{status:429}),'rate_limited'],
      ['HTTP_STATUS',()=>respond({message:sensitive},{status:400}),'unavailable'],
      [null,()=>respond(selectionEnvelope([])),'no_selection']
    ];
    for(const [index,[failureCode,response,expected]] of cases.entries()){
      reply=response;
      const result=await coach(index%2?'b':'a',{mode:'weekly'});
      assert.equal(result.json.providerStatus,expected,failureCode);
      assert.equal(result.json.providerSelections,0);
      assert.ok(result.json.week.activities.length);
      const record=captured.at(-1);
      assert.equal(record.failureCode,failureCode);
      assert.doesNotMatch(JSON.stringify(record),/fixture-reply-text|local-mock-only/);
      if(failureCode==='RESPONSE_ENVELOPE_JSON')assert.equal(record.requestId,null);
      if(failureCode==='RESPONSE_TOO_LARGE')assert.equal(record.responseBytes,8200);
    }
    assert.equal(await snapshot(),before);
  });
  assert.equal((await coach(null)).status,401);
  for(const role of ['se','admin'])assert.equal((await coach(role)).status,403);
  const managed=await request('/api/sales-manager/dashboard','manager');
  assert.equal(managed.status,200);
  assert.equal(managed.json.deals.length,2);
  assert.equal((await coach('manager')).json.coverage.total,0);
  const result=await coach('a'), normal=await request(a('dashboard'),'a');
  assert.equal(result.status,200);
  assert.equal(result.cache,'private, no-store');
  assert.deepEqual(result.json.summary,normal.json.summary);
  const selected=result.json.facts.find(x=>x.baseId===ids.a);
  assert.equal(selected.scenarioId,first);
  assert.equal(selected.roi.annualBenefit,data.annualBenefit);
  assert.equal(selected.roi.currency,'GBP');
  assert.equal(selected.plan.id,plan.id);
  assert.deepEqual(selected.stakeholderRoles,{
    economic_buyer:'Engaged',champion:'Mapped, engagement not established',technical_buyer:'Engaged',
    influencer:'Mapped, engagement not established',blocker:'Mapped, engagement not established',end_user:'Engaged'
  });
  assert.equal(result.json.facts.find(x=>x.baseId===ids.b).plan.id,null);
  assert.equal(managed.json.deals.find(x=>x.id===first).health.level,selected.health);
  assert.equal(result.json.commitments.filter(x=>x.pastDue).length,1);
  assert.equal(result.json.commitments.some(x=>x.title==='QA completed exclusion'),false);
  assert.equal((await coach('b')).json.coverage.total,1);
  assert.doesNotMatch(JSON.stringify(result.json),/UNRELATED RECORD|99000/);
  assert.equal((await coach('a',{mode:'ask',question:'Review priorities',focus:[ids.other]})).status,404);
  const comp=(await coach('a',{mode:'ask',question:'Compare competitive alternatives',focus:[ids.a]})).json;
  assert.equal(comp.facts[0].competitive.revisionId,revision);
  assert.doesNotMatch(JSON.stringify(comp),/Synthetic internal note/);
  assert.equal(result.json.facts.find(x=>x.baseId===ids.b).competitive,null);
  const queryResult=(await coach('a',{mode:'ask',question:'Why is Buyer Evidence blocked?',focus:[ids.a]})).json;
  const sourceBody={revision:queryResult.revision,contextId:queryResult.contextId,actionId:queryResult.answer[0].id,
    sourceProof:queryResult.answer[0].sourceProof,timeZone:'America/Chicago'};
  const link=await request(a('coach/source'),'a',sourceBody);
  assert.equal(link.status,200);
  assert.equal(link.json.scenarioId,first);
  assert.equal(link.json.criterionId,'selected');
  assert.equal((await request(a('coach/source'),'b',sourceBody)).status,409);
  assert.equal(await snapshot(),before);

  const invalid=await request('/api/stage-readiness/'+first+'/evidence/commercial','a',
    {evidence:'QA unqualified evidence only',quality:'weak'},'PUT');
  assert.equal(invalid.status,400);
  const stale=await query('UPDATE scenarios SET name=$2,updated_at=NOW() WHERE id=$1',[first,'QA renamed saved version']);
  assert.equal(stale.rowCount,1);
  assert.equal((await request(a('coach/source'),'a',sourceBody)).status,409);
  const fresh=await coach('a',{mode:'ask',question:'Why is Buyer Evidence blocked?',focus:[ids.a]});
  assert.equal(fresh.json.facts[0].name,'QA renamed saved version');
  assert.notEqual(fresh.json.revision,queryResult.revision);

  // Use the production middleware and router with a local provider latch. The
  // DB remains authoritative and the real provider is never contacted.
  const liveCoach=(user,body)=>request(a('coach'),user,{mode:'ask',timeZone:'America/Chicago',...body},'POST',providerBase);
  const dateAt=offset=>new Date(Date.parse(result.json.today)+offset*86400000).toISOString().slice(0,10);
  await query('UPDATE mutual_action_plans SET target_close_date=$2::date WHERE id=$1',[plan.id,dateAt(45)]);
  for(const [scenarioId,owner,offset] of [[sibling,'a',9],[foreign,'b',45]]){
    await query('INSERT INTO mutual_action_plans(owner_id,scenario_id,company,title,target_close_date) VALUES($1,$2,$3,$4,$5::date)',
      [users[owner].id,scenarioId,label,'Synthetic closing date plan',dateAt(offset)]);
  }
  const closedBase=randomUUID(),deletedBase=randomUUID();
  const closed=await scenario('QA closed fixture','a',account,7,closedBase);
  const deleted=await scenario('QA deleted fixture','a',account,3,deletedBase);
  await query('UPDATE scenarios SET deleted_at=NOW() WHERE id=$1',[deleted]);
  await query('INSERT INTO mutual_action_plans(owner_id,scenario_id,company,title,target_close_date) VALUES($1,$2,$3,$4,$5::date)',
    [users.a.id,closed,label,'Closed fixture plan',dateAt(45)]);
  const afterFixtures=await snapshot();
  const requested=await liveCoach('a',{question:'Which deals close in 31 through 60 days?'});
  assert.equal(requested.status,200);
  assert.equal(requested.json.coverage.matched,1);
  assert.deepEqual(requested.json.facts.map(deal=>[deal.baseId,deal.closeDate]),[[ids.a,dateAt(45)]]);
  assert.ok(requested.json.closing.every(bucket=>bucket.reviews.length===0));
  const target=requested.json.closingScope.matches[0].reference;
  const exact={actionId:target.id,sourceProof:target.sourceProof,revision:requested.json.revision,contextId:requested.json.contextId,timeZone:'America/Chicago'};
  assert.equal((await request(a('coach/source'),'a',exact)).json.scenarioId,first);
  assert.equal((await request(a('coach/source'),'a',{...exact,actionId:ids.b+'.close-source'})).status,404);
  const noCall=providerCalls;
  const unavailable=[];
  for(const name of ['QA UNRELATED RECORD','QA NONEXISTENT RECORD','QA deleted fixture']){
    const denied=await liveCoach('a',{question:'What should I do about '+name});
    assert.equal(denied.status,200);
    assert.deepEqual(denied.json.facts,[]);
    assert.deepEqual(denied.json.answer,[]);
    assert.deepEqual(denied.json.closing,[]);
    assert.equal(denied.json.history,null);
    unavailable.push(denied.json.notice);
  }
  assert.equal(new Set(unavailable).size,1);
  for(const focus of [ids.other,deletedBase])assert.equal((await liveCoach('a',{question:'Which deals close in 31–60 days?',focus:[focus]})).status,404);
  assert.equal((await liveCoach('a',{question:'Which deals close in 31–60 days?',history:requested.json.history+'0'})).status,409);
  assert.equal((await liveCoach('b',{question:'What evidence supports that recommendation?',history:requested.json.history})).status,409);
  assert.equal(providerCalls,noCall);
  assert.equal(await snapshot(),afterFixtures);

  const prior=await liveCoach('a',{question:'What Buyer Evidence gaps should I review?',focus:[ids.a]});
  assert.equal(prior.json.providerStatus,'complete');
  assert.ok(providerPayload.deals.every(deal=>deal.options.every(option=>/^o\d+a\d+$/.test(option.id))));
  const priorSource=prior.json.answer[0];
  const signed={actionId:priorSource.id,sourceProof:priorSource.sourceProof,revision:prior.json.revision,contextId:prior.json.contextId,timeZone:'America/Chicago'};
  async function revokeDuringRequest(change,expected,restore){
    let release,started;
    const startedWaiting=new Promise(resolve=>{started=resolve;});
    const waiting=new Promise(resolve=>{release=resolve;});
    pendingProvider={wait(){started();return waiting;}};
    const generating=liveCoach('a',{question:'What Buyer Evidence gaps should I review?',focus:[ids.a]});
    try{
      await Promise.race([startedWaiting,generating.then(()=>assert.fail('Provider was not reached'))]);
      await change();
      const deniedSnapshot=await snapshot();
      release();
      const response=await generating;
      assert.equal(response.status,expected);
      assert.equal(response.json.facts,undefined);
      const source=await request(a('coach/source'),'a',signed);
      assert.equal(source.status,expected);
      assert.equal(await snapshot(),deniedSnapshot);
    }finally{release();pendingProvider=null;await restore?.();}
  }
  await revokeDuringRequest(()=>query("UPDATE users SET role='se',roles=ARRAY['se'] WHERE id=$1",[users.a.id]),403,
    ()=>query("UPDATE users SET role='rep',roles=ARRAY['rep'] WHERE id=$1",[users.a.id]));
  await revokeDuringRequest(()=>query('UPDATE scenarios SET owner_id=$2 WHERE base_id=$1',[ids.a,users.b.id]),409,
    ()=>query('UPDATE scenarios SET owner_id=$2 WHERE base_id=$1',[ids.a,users.a.id]));
  await revokeDuringRequest(()=>query('UPDATE sessions SET expires_at=NOW()-interval \'1 second\' WHERE user_id=$1',[users.a.id]),401);
});
