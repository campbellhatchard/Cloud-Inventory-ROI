'use strict';

const { test, before, after, describe } = require('node:test');
const assert = require('node:assert/strict');
const { randomUUID, randomBytes } = require('node:crypto');
const { performance } = require('node:perf_hooks');

if (!process.env.DATABASE_URL) test('My Deals real PostgreSQL certification', {skip:'No disposable DATABASE_URL'},()=>{});
else describe('My Deals production HTTP and PostgreSQL', {concurrency:false}, ()=>{
  const prefix='QA-6956-MY-DEALS-'+randomUUID().slice(0,8);
  const password=randomBytes(24).toString('hex')+'Aa1!';
  const users={}, ids={};
  let db, server, base;
  function readyMep(customer){
    const inventoryNames=['Lot Numbers','FIFO, LIFO, FEFO, etc.','Serial Numbers','LPNs / Handling Units / Packing Units','Zones','Specialized Storage Areas','Defined Pick Sequence','Job','Ownership','Country of Origin'];
    return {
      solutionScope:{primaryProduct:'MEP',additionalProducts:[],erp:'JDE',erpVersion:'E1'},
      opportunity:{customer,products:['MEP'],locations:'3',users:'20',problem:'Synthetic inventory accuracy gap',outcome:'Synthetic accuracy goal'},
      architecture:{relationship:'Standalone',erp:'JDE',version:'E1'},
      partner:{involved:'No'},
      processes:[{id:'qa-receiving',name:'Inbound Receiving',product:'MEP',erp:'JDE',source:'standard_app',selected:true,demoStatus:'Demonstrated',fit:'Fit',customerValidation:'Customer validated'}],
      gaps:[], inventoryConfiguration:Object.fromEntries(inventoryNames.map(name=>[name,{answer:'No'}])),
      turnover:{contractStatus:'Reviewed',projectManager:'QA PM',systemAdminEmail:'qa@example.invalid',deliveryModel:'Cloud',internalDeliveryContact:'QA AE',projectStart:'2027-02-01',eapEdition:'Standard',environments:'2',authorizedDefinitions:'1',authorizedLanguages:'English',customerDomain:'example.invalid',sowLink:'https://example.invalid/sow',mepLicenseId:'QA-1'}
    };
  }
  async function request(path,user,method='GET',body){
    const headers={Accept:'application/json'};
    if(user)headers.Authorization='Bearer '+users[user].token;
    if(body)headers['Content-Type']='application/json';
    const response=await fetch(base+path,{method,headers,body:body?JSON.stringify(body):undefined});
    return {status:response.status, headers:response.headers, json:await response.json()};
  }
  async function addScenario(name, { owner=users.rep.id, customer=ids.customer, opportunity=randomUUID(), current=true, version=1, stage=2, value=null, currency='USD', evidence={} }={}){
    const saved={modelVersion:28,currency,contractMonths:36};
    const scenario=(await db.query(`INSERT INTO scenarios(base_id,version,is_current,name,company,owner_id,deal_stage,data,customer_id)
      VALUES($1,$2,$3,$4,$5,$6,$7,$8::jsonb,$9) RETURNING id`,[opportunity,version,current,`${prefix} ${name}`,prefix,owner,`Stage ${stage}`,JSON.stringify(saved),customer])).rows[0].id;
    await db.query(`INSERT INTO scenario_stage_governance(scenario_id,current_stage,rep_assessed_stage,evidence,opportunity_profile,updated_by)
      VALUES($1,$2,$2,$3::jsonb,$4::jsonb,$5)`,[scenario,stage,JSON.stringify(evidence),JSON.stringify({estimatedOpportunityValue:value,currency}),owner]);
    return scenario;
  }
  before(async()=>{
    const url=new URL(process.env.DATABASE_URL);
    assert.ok(['127.0.0.1','localhost','[::1]'].includes(url.hostname)||/(^|[\W_])(test|ci|qa|codex)([\W_]|$)/i.test(url.pathname),'Expected a disposable database');
    process.env.NODE_ENV='test';
    await require('../src/migrate').runMigrations();
    db=require('../src/db');
    const hash=await require('bcrypt').hash(password,8);
    for(const [key,roles] of Object.entries({rep:['rep'],mixed:['rep','se'],se:['se'],manager:['sales_manager'],admin:['admin'],empty:['rep']})){
      const username=`${prefix}-${key}`;
      users[key]=(await db.query('INSERT INTO users(username,email,password_hash,role,roles,first_login,is_active) VALUES($1,$2,$3,$4,$5,FALSE,TRUE) RETURNING id,username',
        [username,username+'@example.invalid',hash,roles[0]==='sales_manager'?'rep':roles[0],roles])).rows[0];
    }
    ids.customer=(await db.query('INSERT INTO customers(name,owner_id) VALUES($1,$2) RETURNING id',[prefix,users.rep.id])).rows[0].id;
    ids.foreignCustomer=(await db.query('INSERT INTO customers(name,owner_id) VALUES($1,$2) RETURNING id',[prefix+' Other',users.mixed.id])).rows[0].id;
    ids.aBase=randomUUID();
    ids.old=await addScenario('A old',{opportunity:ids.aBase,current:false,value:99999});
    ids.a=await addScenario('A',{opportunity:ids.aBase,version:2,stage:6,value:1000});
    ids.b=await addScenario('B',{stage:3,value:2000,currency:'GBP'});
    ids.c=await addScenario('C');
    ids.other=await addScenario('Foreign',{owner:users.mixed.id,customer:ids.foreignCustomer,value:9999});
    const team=(await db.query(`INSERT INTO sales_teams(name,status,primary_leader_id) VALUES($1,'active',$2) RETURNING id`,[prefix,users.manager.id])).rows[0].id;
    ids.team=team;
    await db.query(`INSERT INTO sales_team_memberships(team_id,user_id,membership_functions,is_active)
      VALUES($1,$2,ARRAY['sales_manager'],TRUE),($1,$3,ARRAY['rep'],TRUE)`,[team,users.manager.id,users.rep.id]);
    const {app}=require('../server');
    server=await new Promise(resolve=>{const listener=app.listen(0,'127.0.0.1',()=>resolve(listener));});
    base='http://127.0.0.1:'+server.address().port;
    for(const user of Object.values(users)){
      const result=await request('/api/auth/login',null,'POST',{username:user.username,password});
      assert.equal(result.status,200);
      user.token=result.json.token;
    }
    const createPlan=async(scenarioId,title,targetCloseDate,milestones)=>{
      const result=await request('/api/maps','rep','POST',{scenarioId,title,targetCloseDate,milestones});
      assert.equal(result.status,201);
      return result.json.id;
    };
    ids.planA=await createPlan(ids.old,'QA Plan A','2027-01-12',[{id:'a1',title:'QA customer review',owner:'prospect',dueDate:'2025-01-02',status:'pending'}]);
    ids.planB=await createPlan(ids.b,'QA Plan B','2027-03-01',[{id:'b1',title:'QA internal readiness',owner:'rep',dueDate:'2027-02-01',status:'pending'}]);
    const person=await request('/api/stakeholders','rep','POST',{company:prefix,name:'QA Economic Buyer',role:'economic_buyer',engaged:false});
    assert.equal(person.status,201);
  });
  after(async()=>{
    if(server)await new Promise(resolve=>server.close(resolve));
    if(!db)return;
    try {
      if(ids.team)await db.query('DELETE FROM sales_teams WHERE id=$1',[ids.team]);
      if(Object.keys(users).length){
        const owned=[Object.values(users).map(u=>u.id)];
        await db.query('DELETE FROM mutual_action_plans WHERE owner_id=ANY($1::uuid[])',owned);
        await db.query('DELETE FROM scenarios WHERE owner_id=ANY($1::uuid[])',owned);
        await db.query('DELETE FROM customers WHERE owner_id=ANY($1::uuid[])',owned);
        await db.query('DELETE FROM users WHERE id=ANY($1::uuid[])',owned);
      }
    }finally{await db.pool.end();}
  });

  test('personal authorization precedes aggregation, and direct identifiers fail closed',async()=>{
    assert.equal((await request('/api/my-deals/dashboard')).status,401);
    assert.equal((await request('/api/my-deals/dashboard','se')).status,403);
    assert.equal((await request('/api/my-deals/dashboard','admin')).status,403);
    assert.equal((await request('/api/my-deals/dashboard','manager')).json.summary.active,0);
    assert.equal((await request('/api/sales-manager/dashboard','rep')).status,403);
    const a=await request('/api/my-deals/dashboard','rep'), b=await request('/api/my-deals/dashboard','mixed');
    assert.equal(a.status,200);
    assert.equal(a.headers.get('cache-control'),'private, no-store');
    assert.deepEqual(a.json.deals.map(x=>x.id).sort(),[ids.a,ids.b,ids.c].sort());
    assert.deepEqual(a.json.summary.commercial.totals,{USD:1000,GBP:2000});
    assert.equal(a.json.summary.commercial.missingValueCount,1);
    assert.equal(b.status,200);
    assert.deepEqual(b.json.deals.map(x=>x.id),[ids.other]);
    assert.equal((await request('/api/my-deals/opportunities/'+ids.other,'rep')).status,404);
    assert.equal((await request('/api/my-deals/opportunities/'+ids.old,'rep')).status,404);
    assert.equal((await request('/api/my-deals/opportunities/'+ids.aBase,'rep')).json.id,ids.a);
    assert.equal((await request('/api/my-deals/dashboard','empty')).json.summary.active,0);
    assert.doesNotMatch(JSON.stringify(a.json),/Foreign|token|stakeholderRecords|managerActions/);
  });

  test('versions, JPPs, Buyer Evidence, Solution Fit scope and manager facts agree',async()=>{
    const p=(await request('/api/my-deals/dashboard','rep')).json;
    const m=await request('/api/sales-manager/dashboard','manager');
    assert.equal(m.status,200);
    assert.equal(m.json.deals.length,3);
    const a=p.deals.find(x=>x.id===ids.a), b=p.deals.find(x=>x.id===ids.b), c=p.deals.find(x=>x.id===ids.c);
    assert.deepEqual([a.planId,b.planId,c.planId],[ids.planA,ids.planB,null]);
    assert.deepEqual([a.closeDate,b.closeDate,c.closeDate],['2027-01-12','2027-03-01',null]);
    assert.equal(a.plan.overdueCustomer,1);
    assert.equal(c.plan.level,'Not yet applicable');
    assert.equal(a.stakeholders.buyerEngaged,false);
    assert.equal(a.solutionFit.status,'Not started');
    for(const d of p.deals){
      const same=m.json.deals.find(x=>x.id===d.id);
      for(const field of ['health','managementPriority','stageGovernance','evidence','commercial','closeDate','stakeholders','solutionFit','executive']){
        if(field==='stageGovernance'){
          const {outcomeDetails,...common}=same[field];
          assert.deepEqual(d[field],common,field);
        }else assert.deepEqual(d[field],same[field],field);
      }
    }
    assert.equal((await request('/api/maps?planId='+ids.planA,'mixed')).json.length,0);
    assert.equal((await request('/api/maps?planId='+ids.planA,'rep')).json[0].canEditPlan,true);
    assert.equal((await request('/api/maps?all=true&planId='+ids.planA,'manager')).json[0].canEditPlan,false);
  });

  test('saved source changes refresh portfolio and resolve the exact Hybrid prerequisite',async()=>{
    const before=(await request('/api/my-deals/opportunities/'+ids.a,'rep')).json;
    const result=await request('/api/stage-readiness/'+ids.a+'/evidence/implementation','rep','PUT',{
      evidence:'Synthetic QA evidence for agreed implementation assumptions',stakeholder:'QA buyer',source:'Customer conversation',
      evidenceDate:new Date().toISOString().slice(0,10),quality:'strong',customerValidated:true,status:'Complete'
    });
    assert.equal(result.status,200,result.json?.error);
    const after=(await request('/api/my-deals/opportunities/'+ids.a,'rep')).json;
    assert.notDeepEqual(before.risks,after.risks);
    assert.equal(after.risks.find(x=>x.criterionId==='implementation').target,'solfit');
    assert.match(after.risks.find(x=>x.criterionId==='implementation').label,/Solution Fit must be Ready/);
    const sibling=(await request('/api/my-deals/opportunities/'+ids.b,'rep')).json;
    assert.ok(!sibling.risks.some(x=>x.criterionId==='implementation'));
    const data=readyMep(prefix);
    const conditional={...data,turnover:{...data.turnover,projectManager:''}};
    await db.query(`INSERT INTO handoffs(customer_id,owner_id,primary_se_id,data,readiness,status,last_edited_by)
      VALUES($1,$2,$2,$3::jsonb,0,'not_ready',$2)`,[ids.customer,users.rep.id,JSON.stringify(conditional)]);
    const waiting=(await request('/api/my-deals/opportunities/'+ids.a,'rep')).json;
    assert.equal(waiting.solutionFit.status,'Conditional');
    assert.match(waiting.risks.find(x=>x.criterionId==='implementation').label,/Conditional/);
    await db.query('UPDATE handoffs SET data=$2::jsonb WHERE customer_id=$1',[ids.customer,JSON.stringify(data)]);
    const ready=(await request('/api/my-deals/opportunities/'+ids.a,'rep')).json;
    assert.equal(ready.solutionFit.status,'Ready to hand off');
    assert.equal(ready.stageGovernance.mandatoryCriteria.find(x=>x.id==='implementation').complete,true);
    assert.ok(!ready.risks.some(x=>x.criterionId==='implementation'));
    const manager=(await request('/api/sales-manager/dashboard','manager')).json.deals.find(x=>x.id===ids.a);
    assert.deepEqual(ready.solutionFit,manager.solutionFit);
    assert.deepEqual(ready.health,manager.health);
  });

  test('an owned deal gains no Solution Fit facts for an inaccessible account',async()=>{
    const foreignDeal=await addScenario('Foreign Account Assigned Deal',{customer:ids.foreignCustomer,stage:6});
    await db.query(`INSERT INTO handoffs(customer_id,owner_id,primary_se_id,data,readiness,status,last_edited_by)
      VALUES($1,$2,$2,$3::jsonb,100,'ready',$2)`,[ids.foreignCustomer,users.mixed.id,JSON.stringify(readyMep(prefix+' Other'))]);
    const result=await request('/api/my-deals/opportunities/'+foreignDeal,'rep');
    assert.equal(result.status,200);
    assert.equal(result.json.solutionFit.status,'Unavailable');
    assert.equal(result.json.health.level,'Unknown');
    assert.equal(Object.hasOwn(result.json.solutionFit,'readiness'),false);
    assert.ok(result.json.risks.some(x=>x.kind==='source'&&/current scope/.test(x.label)));
    assert.equal((await request('/api/my-deals/opportunities/'+foreignDeal,'mixed')).status,404);
  });

  test('measure real HTTP portfolios at 0, 10, 25, 50, 100 and 250 opportunities',async(t)=>{
    let count=0;
    for(const size of [0,10,25,50,100,250]){
      if(size>count){
        await db.query(`INSERT INTO scenarios(base_id,version,is_current,name,company,owner_id,deal_stage,data)
          SELECT gen_random_uuid(),1,TRUE,$1 || n,$2,$3,'Stage 2','{"modelVersion":28}'::jsonb
          FROM generate_series($4::int,$5::int) n`,[prefix+' Scale ',prefix+' Scale',users.empty.id,count+1,size]);
        count=size;
      }
      const timings=[];
      for(let i=0;i<3;i++){
        const start=performance.now(), result=await request('/api/my-deals/dashboard','empty');
        timings.push(performance.now()-start);
        assert.equal(result.status,200);
        assert.equal(result.json.summary.active,size);
      }
      timings.sort((a,b)=>a-b);
      t.diagnostic('my-deals HTTP '+size+' opportunities median '+Math.round(timings[1])+' ms');
    }
  });
});
