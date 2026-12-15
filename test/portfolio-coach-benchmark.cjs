'use strict';

const assert=require('node:assert/strict');
const path=require('node:path');
const {performance}=require('node:perf_hooks');
const {randomBytes}=require('node:crypto');
const {setTimeout:wait}=require('node:timers/promises');

async function main(){
  const root=path.resolve(process.argv[2]||'.');
  const database=new URL(process.env.DATABASE_URL);
  assert.ok(['localhost','127.0.0.1'].includes(database.hostname)&&/^\/(baseline|candidate|rc2)_6957_test$/.test(database.pathname));
  const {app}=require(path.join(root,'server'));
  const {query,pool}=require(path.join(root,'src/db'));
  const server=await new Promise(resolve=>{const listener=app.listen(0,'127.0.0.1',()=>resolve(listener));});
  const url='http://127.0.0.1:'+server.address().port, label='QA-6957-Benchmark-'+randomBytes(4).toString('hex');
  const password=randomBytes(20).toString('hex')+'Aa1!', hash=await require('bcrypt').hash(password,8), users={};
  let customer,team;
  try{
    for(const [name,roles] of Object.entries({rep:['rep'],leader:['sales_manager']})){
      const username=label+'-'+name;
      const record=(await query("INSERT INTO users(username,email,password_hash,role,roles,first_login) VALUES($1,$2,$3,'rep',$4,FALSE) RETURNING id",
        [username,username+'@example.invalid',hash,roles])).rows[0];
      const auth=await fetch(url+'/api/auth/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({username,password})});
      assert.equal(auth.status,200);
      users[name]={id:record.id,token:(await auth.json()).token};
    }
    customer=(await query('INSERT INTO customers(name,owner_id) VALUES($1,$2) RETURNING id',[label,users.rep.id])).rows[0].id;
    team=(await query("INSERT INTO sales_teams(name,status,primary_leader_id) VALUES($1,'active',$2) RETURNING id",[label,users.leader.id])).rows[0].id;
    await query("INSERT INTO sales_team_memberships(team_id,user_id,membership_functions,is_active) VALUES($1,$2,ARRAY['sales_manager'],TRUE),($1,$3,ARRAY['rep'],TRUE)",
      [team,users.leader.id,users.rep.id]);
    const rows=[];
    const samplesPerCase=Number(process.env.PORTFOLIO_BENCHMARK_SAMPLES)||30;
    assert.ok(samplesPerCase>=5&&samplesPerCase<=30);
    let prior=0;
    for(const size of [0,1,25,100,250]){
      if(size>prior){
        await query(`INSERT INTO scenarios(base_id,version,is_current,name,company,owner_id,deal_stage,data,customer_id)
          SELECT gen_random_uuid(),1,TRUE,$1||n,$1,$2,'Stage 2','{"modelVersion":28,"currency":"GBP"}'::jsonb,$3
          FROM generate_series($4::int,$5::int) n`,[label,users.rep.id,customer,prior+1,size]);
        prior=size;
      }
      for(const [role,endpoint] of [['rep','my-deals'],['leader','sales-manager']]){
        const samples=[];
        for(let i=0;i<3+samplesPerCase;i++){
          const request=()=>fetch(url+'/api/'+endpoint+'/dashboard?timeZone=America%2FChicago',{headers:{Authorization:'Bearer '+users[role].token}});
          let start=performance.now();
          let res=await request();
          if(res.status===429){
            const retry=Number(res.headers.get('retry-after'));
            assert.ok(retry>0&&retry<=60);
            await res.text();
            await wait((retry+1)*1000);
            start=performance.now();
            res=await request();
          }
          assert.equal(res.status,200);
          assert.equal((await res.json()).deals.length,size);
          if(i>=3)samples.push(Math.round(performance.now()-start));
        }
        samples.sort((a,b)=>a-b);
        const mid=Math.floor(samples.length/2);
        rows.push({size,endpoint,samples,median:samples.length%2?samples[mid]:(samples[mid-1]+samples[mid])/2,
          p95:samples[Math.ceil(samples.length*.95)-1],min:samples[0],max:samples.at(-1),errors:0});
      }
    }
    console.log('PORTFOLIO_BENCHMARK '+JSON.stringify({release:require(path.join(root,'package.json')).version,
      candidate:require(path.join(root,'release-lineage.json')).candidate||'original',
      node:process.version,environment:'Loopback HTTP and PostgreSQL on Windows',warmupsPerCase:3,samplesPerCase,rows}));
  }finally{
    await new Promise(resolve=>server.close(resolve));
    if(users.rep)await query('DELETE FROM scenarios WHERE owner_id=$1',[users.rep.id]);
    if(customer)await query('DELETE FROM customers WHERE id=$1',[customer]);
    if(team)await query('DELETE FROM sales_teams WHERE id=$1',[team]);
    if(Object.keys(users).length)await query('DELETE FROM users WHERE id=ANY($1::uuid[])',[Object.values(users).map(user=>user.id)]);
    await pool.end();
  }
}
main().catch(error=>{console.error(error.message);process.exit(1);});
