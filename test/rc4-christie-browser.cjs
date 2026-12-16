'use strict';

const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const { mkdir, writeFile } = require('node:fs/promises');
const { join } = require('node:path');
const { chromium } = require(process.env.MY_DEALS_PLAYWRIGHT || 'playwright');
const bcrypt = require('bcrypt');
const { query, pool } = require('../src/db');
const { mockPortfolioAnthropic, selectionEnvelope } = require('./fixtures/portfolio-anthropic.cjs');
const { mock } = require('node:test');
const https = require('node:https');
const { Writable } = require('node:stream');

const db = new URL(process.env.DATABASE_URL);
assert.ok(['localhost','127.0.0.1'].includes(db.hostname) && /_test$/.test(db.pathname));
assert.notEqual(process.env.NODE_ENV, 'production');
assert.ok(!process.env.ANTHROPIC_API_KEY);
const evidence=process.env.RC4_CHRISTIE_OUTPUT;
assert.ok(evidence);
const run=randomUUID().slice(0,8);
const password=randomUUID()+'Aa1!';
const roleSpecs=[
 ['Rep','rep',['rep'],[null,null]],
 ['Rep + Sales Leader','rep',['rep','sales_manager'],[null,null]],
 ['Rep + SE','rep',['rep','se'],[null,null]],
 ['SE only','se',['se'],[]],
 ['Admin only','admin',['admin'],[]],
 ['Empty','rep',['rep'],[]],
 ['Closed Won','rep',['rep'],['won']],
 ['Closed Lost','rep',['rep'],['lost']],
 ['Won and Lost','rep',['rep'],['won','lost']]
];
const workflows=[['analysis','Analyze my portfolio','Portfolio analysis'],['weekly','Build my weekly plan','Weekly execution plan']];
const actors={};
const results=[];
let browser, server, origin, providerMode='valid', calls=[], activeLog=null;
const events=[];
const priorInfo=console.info;
console.info=(event,...rest)=>{if(event==='christie_portfolio.request')events.push(rest[0]);return priorInfo(event,...rest);};
const transport = mockPortfolioAnthropic(mock, body=>{
  assert.equal(body.output_config?.format?.type,'json_schema');
  assert.ok(activeLog);
  const payload=JSON.parse(body.messages[0].content);
  calls.push({case:activeLog,mode:payload.mode,deals:payload.deals.length});
  const chosen=providerMode==='valid'?payload.deals.map(deal=>deal.options[0].id):providerMode==='empty'?[]:['o9a9'];
  const result=providerMode==='malformed'?{...selectionEnvelope([]),content:[{type:'text',text:'unparseable'}]}:selectionEnvelope(chosen);
  return {body:JSON.stringify(result), requestId:'req_local_rc4_'+calls.length};
});
const fixtureRequest=https.request;
https.request=(options,callback)=>{
  if(providerMode!=='timeout')return fixtureRequest(options,callback);
  assert.equal(options.hostname,'api.anthropic.com');
  const stalled=new Writable({write(chunk,encoding,done){
    const payload=JSON.parse(JSON.parse(chunk.toString()).messages[0].content);
    calls.push({case:activeLog,mode:payload.mode,deals:payload.deals.length});
    done();
  }});
  stalled.setTimeout=()=>stalled;
  return stalled;
};
process.env.ANTHROPIC_API_KEY='local-mock-only';

async function seed(){
  const hash=await bcrypt.hash(password,8);
  for (const [label,role,roles,outcomes] of roleSpecs) {
    const username='rcqac-'+run+'-'+label.toLowerCase().replaceAll(/[^a-z]/g,'');
    const {rows:[user]}=await query('INSERT INTO users(username,email,password_hash,role,roles,first_login) VALUES($1,$2,$3,$4,$5,FALSE) RETURNING id',[username,username+'@example.invalid',hash,role,roles]);
    const deals=[];
    for (const [i,outcome] of outcomes.entries()) {
      const company='QA '+run+' '+label+' '+(i+1);
      const name=company+' Opportunity';
      const amount=115000+(Object.keys(actors).length+1)*1000+(i+1)*25;
      const {rows:[customer]}=await query('INSERT INTO customers(name,owner_id) VALUES($1,$2) RETURNING id',[company,user.id]);
      const {rows:[scenario]}=await query('INSERT INTO scenarios(base_id,name,company,owner_id,customer_id,deal_stage,data) VALUES($1,$2,$3,$4,$5,$6,$7) RETURNING id,base_id',[randomUUID(),name,company,user.id,customer.id,outcome?'Stage 7':'Stage 2',JSON.stringify({modelVersion:28,name,company,currency:i?'EUR':'GBP'})]);
      await query('INSERT INTO scenario_stage_governance(scenario_id,current_stage,rep_assessed_stage,outcome,updated_by,opportunity_profile) VALUES($1,$2,$2,$3,$4,$5)',[scenario.id,outcome?7:2,outcome,user.id,JSON.stringify({estimatedOpportunityValue:amount,currency:i?'EUR':'GBP'})]);
      deals.push({company,name,amount,id:scenario.id,baseId:scenario.base_id,outcome});
    }
    actors[label]={username,id:user.id,deals};
  }
}

async function login(actor){
  const ctx=await browser.newContext({timezoneId:'America/Chicago',permissions:['clipboard-read','clipboard-write']});
  await ctx.route(u=>u.hostname!=='127.0.0.1',route=>route.abort());
  const page=await ctx.newPage();
  page.setDefaultTimeout(45000);
  await page.goto(origin+'/login.html',{waitUntil:'domcontentloaded'});
  await page.getByLabel('Username').fill(actor.username);
  await page.getByLabel('Password',{exact:true}).fill(password);
  const submit=async()=> (await Promise.all([
    page.waitForResponse(r => r.request().method() === 'POST' && new URL(r.url()).pathname === '/api/auth/login'),
    page.getByRole('button',{name:'Sign in',exact:true}).click()
  ]))[0];
  let response=await submit();
  if(response.status()===429){
    const retryAfter=Number(response.headers()['retry-after']);
    assert.ok(Number.isFinite(retryAfter)&&retryAfter>0&&retryAfter<=60);
    await new Promise(resolve=>setTimeout(resolve,(retryAfter+1)*1000));
    response=await submit();
  }
  assert.equal(response.status(),200);
  await page.waitForURL(origin+'/',{waitUntil:'domcontentloaded'});
  await page.waitForFunction(() => Boolean(window.ciAuth?.getUser?.()?.id));
  const close=page.locator('.help-tour').getByRole('button',{name:'Close',exact:true});
  await close.waitFor({state:'visible',timeout:4000}).catch(()=>{});
  if(await close.isVisible())await close.click();
  const skip=page.locator('#onboardSkip');if(await skip.isVisible())await skip.click();
  const token=await page.evaluate(()=>sessionStorage.getItem('ci_token'));
  assert.ok(token);
  return {ctx,page,token};
}
async function report(name,fn){
  activeLog=name;
  try{results.push({name,result:'PASS',...await fn()});}
  catch(error){results.push({name,result:'FAIL',error:error.message});}
  finally{console.log(JSON.stringify(results.at(-1)));activeLog=null;}
}
async function snapshot(){
  const ids=Object.values(actors).map(x=>x.id);
  return (await query(`SELECT
  (SELECT jsonb_agg(to_jsonb(s) ORDER BY s.id) FROM scenarios s WHERE s.owner_id=ANY($1::uuid[])) AS scenarios,
  (SELECT jsonb_agg(to_jsonb(c) ORDER BY c.id) FROM customers c WHERE c.owner_id=ANY($1::uuid[])) AS customers,
  (SELECT jsonb_agg(to_jsonb(g) ORDER BY g.scenario_id) FROM scenario_stage_governance g JOIN scenarios s ON s.id=g.scenario_id WHERE s.owner_id=ANY($1::uuid[])) AS governance`,[ids])).rows[0];
}
async function coach(pg){
  if(!(await pg.getByRole('region',{name:'Christie Portfolio Coach'}).isVisible())){
    await pg.getByRole('button',{name:/My Deals/}).click();
  }
  return pg.getByRole('region',{name:'Christie Portfolio Coach'});
}
async function clickWorkflow(page,panel,label,heading){
  const [response]=await Promise.all([
    page.waitForResponse(r=>new URL(r.url()).pathname==='/api/my-deals/coach'),panel.getByRole('button',{name:label,exact:true}).click()
  ]);
  assert.equal(response.status(),200);
  await panel.getByRole('heading',{name:heading,exact:true}).waitFor();
  return response.json();
}
async function main(){
  await mkdir(evidence,{recursive:true});
  pool.options.connectionTimeoutMillis=30000;
  pool.options.idleTimeoutMillis=180000;
  await require('../src/migrate').runMigrations();
  const connections=[];
  for(let i=0;i<pool.options.max;i++)connections.push(await pool.connect());
  for(const c of connections)c.release();
  await seed();
  const {app}=require('../server');
  server=await new Promise(resolve=>{const listener=app.listen(0,'127.0.0.1',()=>resolve(listener));});
  origin='http://127.0.0.1:'+server.address().port;
  browser=await chromium.launch({headless:true,...(process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH}:{channel:'chrome'})});
  const start=await snapshot();

  for(const [role] of roleSpecs){
    try {
      const actor=actors[role];
      const {page,ctx,token}=await login(actor);
      try {
        if(['SE only','Admin only'].includes(role)){
          await report(role+' browser and server deny',async()=>{
            assert.equal(await page.getByRole('button',{name:/My Deals/}).isVisible(),false);
            for (const [path,mode] of [['coach','analysis'],['coach','weekly'],['coach/source','analysis']]){
              const resp=await fetch(origin+'/api/my-deals/'+path,{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+token},body:JSON.stringify({mode,timeZone:'America/Chicago'})});
              assert.equal(resp.status,403);
            }
            return {httpStatus:403};
          });
          continue;
        }

        const panel=await coach(page);
        const own=actor.deals.filter(d=>!d.outcome);
        const foreign=Object.values(actors).filter(item=>item!==actor).flatMap(item=>item.deals);
        for(const [mode,label,heading] of workflows){
          const before=calls.length;
          await report(role+' '+mode,async()=>{
            const data=await clickWorkflow(page,panel,label,heading);
            assert.equal(data.providerStatus,own.length?'complete':'not_requested');
            assert.equal(calls.length-before,own.length?1:0);
            assert.equal(calls.at(-1)?.deals===own.length || !own.length,true);
            const facts=data.facts||[];
            assert.deepEqual(new Set(facts.map(d=>d.baseId)),new Set(own.map(d=>d.baseId)));
            const ownIds=new Set(own.map(d=>d.baseId));
            const serialized=JSON.stringify(data);
            for(const bad of foreign){assert.ok(!serialized.includes(bad.company));assert.ok(!serialized.includes(bad.id));assert.ok(!serialized.includes(String(bad.amount)));}
            if(own.length){
              const dashboard=await fetch(origin+'/api/my-deals/dashboard',{headers:{Authorization:'Bearer '+token}}).then(r=>r.json());
              assert.deepEqual(facts.map(f=>f.baseId),dashboard.deals.map(d=>d.baseId));
              for(const row of facts){const entry=own.find(d=>d.baseId===row.baseId);assert.equal(row.value.opportunityValue,entry.amount);}
              assert.match(await panel.getByRole('status').innerText(),/Christie reviewed/);
              if(mode==='weekly'){
                await panel.getByRole('button',{name:'Copy weekly plan'}).click();
                assert.match(await page.evaluate(()=>navigator.clipboard.readText()),/Proposed internal activities/);
              }
            }else{
              assert.match(await panel.getByRole('status').innerText(),/No Christie request was needed/);
            }
            return {providerStatus:data.providerStatus,providerCalls:calls.length-before,ownDeals:own.length};
          });
        }
        if(role==='Rep'){
          for (const [behavior,status,code,notice] of [
            ['empty','no_selection',null,/did not select an action/],
            ['invalid','invalid_response','UNKNOWN_ACTION_ID',/could not be verified/],
            ['timeout','timeout','PROVIDER_TIMEOUT',/timed out/],
            ['malformed','invalid_response','OUTPUT_JSON',/could not be verified/]
          ]){
            providerMode=behavior;
            for(const [mode,label,heading] of workflows)await report(behavior+' '+mode,async()=>{
              const total=events.length;
              const data=await clickWorkflow(page,panel,label,heading);
              assert.equal(data.providerStatus,status);
              assert.match(await panel.getByRole('status').innerText(),notice);
              assert.match(await panel.innerText(),/Proposed action/);
              const selected=data.facts.map(d=>d.baseId);
              assert.equal(selected.length,2);
              assert.ok(selected.every(id=>own.some(d=>d.baseId===id)));
              assert.equal(events.length,total+1);
              assert.equal(events.at(-1).failureCode,code);
              assert.equal(events.at(-1).selectionCount,0);
              return {providerStatus:status,failureCode:code,accepted:0};
            });
            providerMode='valid';
          }
        }
      }finally{await ctx.close();}
    }catch(error){results.push({name:role+' browser setup',result:'FAIL',error:error.message});console.log(JSON.stringify(results.at(-1)));}
  }
  await report('coach, fallback and copy do not write saved opportunity data',async()=>{assert.deepEqual(await snapshot(),start);return {savedWrites:0};});
}
main().catch(err=>{console.error(err);process.exitCode=1;}).finally(async()=>{
  await browser?.close();
  if(server){server.closeAllConnections();await new Promise(resolve=>server.close(resolve));}
  https.request=fixtureRequest;transport.mock.restore();
  console.info=priorInfo;
  await pool.end();
  const passed=results.filter(r=>r.result==='PASS').length,failed=results.filter(r=>r.result==='FAIL').length;
  const summary={passed,failed,skipped:Math.max(0,25-results.length),providerCalls:calls,results,events};
  await writeFile(join(evidence,'christie-role-fallback-results.json'),JSON.stringify(summary,null,2)+'\n');
  console.log(JSON.stringify({passed:summary.passed,failed:summary.failed}));
  if(summary.failed||summary.passed!==25)process.exitCode=1;
});
