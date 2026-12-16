'use strict';
// Isolated production browser-script behavior. The API transport is a disposable
// in-memory fixture, NOT PostgreSQL or full-browser integration evidence.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'), path=require('node:path'), vm=require('node:vm');
const root=process.env.RC4_TEST_SOURCE || path.join(__dirname,'..');
const read=f=>fs.readFileSync(path.join(root,f),'utf8');
const app=read('public/app.js'), index=read('public/index.html');
const slice=(s,a,b)=>{const i=s.indexOf(a),j=s.indexOf(b,i+1);assert.ok(i>=0&&j>i,a);return s.slice(i,j);};
const banner=slice(index,'function _showUnsavedBanner()','/* Escape closes the active modal.');
const saveOverride=index.match(/^window\.saveScenario = function\(options\).*$/m)?.[0];
assert.ok(saveOverride);

function fixture({name='QA formatted input',revenue='',inventoryValue='',userCount='',readonly=false,fail=false}={}){
  const nodes=new Map(), controls=[], records=[], messages=[];
  const node=(id,value='')=>{
    const attrs=new Map();
    const n={id,value,disabled:false,style:{},hidden:false,setAttribute:(k,v)=>attrs.set(k,v),removeAttribute:k=>attrs.delete(k),getAttribute:k=>attrs.get(k),focus(){},remove(){nodes.delete(n.id);if(n.id==='unsavedBanner')controls.splice(1);}};
    return n;
  };
  Object.entries({companyName:'Synthetic QA customer',scenarioName:name,revenue,inventoryValue,userCount}).forEach(([id,value])=>nodes.set(id,node(id,value)));
  const save=node('calcSaveBtn');nodes.set(save.id,save);controls.push(save);
  const classes=new Set(readonly?['customer-readonly']:[]);
  const document={getElementById:id=>nodes.get(id)||null,querySelectorAll:sel=>sel.includes('data-context-action="save"')?controls:sel.includes('#calcSaveBtn')?[save]:[],addEventListener(){},createElement:()=>node(''),body:{
    classList:{contains:c=>classes.has(c)},dataset:{},appendChild(n){
      nodes.set(n.id,n);
      if(n.id==='unsavedBanner'){
        const b=node('banner-save');b.onclick=n.innerHTML.match(/<button[^>]*onclick="([^"]+)"[^>]*>Save now<\/button>/)?.[1];
        assert.ok(b.onclick,'actual Save now onclick must be present');
        controls.push(b);
      }
    }
  }};
  let dirty=true,tab='saved',failSave=fail;
  const c=vm.createContext({document,console,addEventListener(){},setTimeout(){return 1;},clearTimeout(){},currentScenarioCustomerId:'fixture-customer',getCurrency:()=> 'GBP',hasUnsavedChanges:()=>dirty,fieldProvenance:{revenue:{source:'rep',note:'QA fixture'}},fieldStates:{revenue:'rep'},apiFetch:async(url,opts)=>{
    if(opts?.method==='POST'){
      assert.equal(url,'/api/scenarios');
      const body=JSON.parse(opts.body);
      if(failSave)return {ok:false,json:async()=>({error:'Fixture rejection'})};
      const saved={id:'fixture-scenario-'+(records.length+1),version:1,name:body.name,customerId:'fixture-customer',data:body.data};
      records.push(JSON.parse(JSON.stringify(saved)));
      return {ok:true,json:async()=>JSON.parse(JSON.stringify(saved))};
    }
    assert.match(url,/^\/api\/scenarios\//);
    const stored=records.find(r=>url.endsWith(r.id));return {ok:!!stored,json:async()=>JSON.parse(JSON.stringify(stored))};
  }});
  c.window=c;
  vm.runInContext(read('src/shared/roi-engine.js'),c,{filename:'roi-engine.js'});
  vm.runInContext(app,c,{filename:'app.js'});
  vm.runInContext(read('public/versioning.js'),c,{filename:'versioning.js'});
  vm.runInContext(read('public/app-context.js'),c,{filename:'app-context.js'});
  vm.runInContext(saveOverride+'\n'+banner,c,{filename:'index.html save functions'});
  // Substitute unrelated UI, telemetry and transport side effects only.
  c.showToast=m=>messages.push(m);c.trackEvent=()=>{};c.fetchScenarios=async()=>{};
  c.switchTab=n=>{tab=n;c.CIAppContext.sync();};
  c.clearAllWorkingDirty=()=>{dirty=false;c.CIAppContext.sync();};
  c.CIAppContext.sync();
  const click=async(control,code)=>control.disabled?null:vm.runInContext(code,c);
  return {c,save,controls,records,messages,get dirty(){return dirty;},get tab(){return tab;},
    showBanner(){c._showUnsavedBanner();return controls[1];},
    saveMain:()=>click(save,'window.saveScenario()'),
    async saveBanner(){const b=this.showBanner();return click(b,b.onclick);},
    async reload(id){return (await c.apiFetch('/api/scenarios/'+id)).json();}
  };
}
const valid=[['revenue','revenue','1,250,000',1250000],['inventoryValue','inventory','250,000',250000],['userCount','users','23',23]];
for(const [id,field,display,expected] of valid){
  for(const action of ['saveMain','saveBanner']){
    test(`${id} independently enables and saves through ${action}`,async()=>{
      const f=fixture({[id]:display});
      assert.equal(f.save.disabled,false);
      assert.equal(f.c.CIAppContext.snapshot().hasValidWorkingScenario,true);
      assert.equal(vm.runInContext('getVals()',f.c)[field],expected);
      await f[action]();assert.equal(f.records.length,1);
      const saved=await f.reload(f.records[0].id);
      assert.equal(saved.data[field],expected);
      for(const other of ['revenue','inventory','users'].filter(k=>k!==field))assert.equal(saved.data[other],0);
      assert.equal(saved.data.currency,'GBP');assert.equal(saved.data.modelVersion,28);
      assert.equal(saved.data.fieldProvenance.revenue.note,'QA fixture');
      assert.equal(f.c._calcScenarioId,saved.id);assert.equal(f.dirty,false);
      assert.equal(f.c.CIAppContext.sync(),'saved_scenario');
    });
  }
}
for(const [label,opts] of [
  ['missing name',{name:'  ',revenue:'1,000'}],
  ['placeholder name',{name:'Unnamed scenario',revenue:'1,000'}],
  ['all blank',{}],['all zero',{revenue:'0',inventoryValue:'0',userCount:'0'}],
  ['read-only',{readonly:true,revenue:'1000'}]
]){
  test(`${label} disables both save controls and sends no save`,async()=>{
    const f=fixture(opts);assert.equal(f.save.disabled,true);await f.saveMain();
    const b=f.showBanner();assert.equal(b.disabled,true);assert.equal(f.records.length,0);
    if(label==='read-only') {await f.c.saveScenarioWithVersion(false);assert.equal(f.records.length,0);}
  });
}
test('Save now reports a failed save without adopting a scenario or losing dirty draft',async()=>{
  const f=fixture({revenue:'1000',fail:true});
  await f.saveBanner();
  assert.equal(f.records.length,0);assert.equal(f.c._calcScenarioId,undefined);assert.equal(f.dirty,true);
  assert.ok(f.messages.some(x=>/Save failed/.test(x)));
});
test('A scenario-level read-only capability disables both saves without customer context', async () => {
  const f = fixture({ revenue: '1,000' });
  f.c._calcScenarioId = 'shared-opportunity';
  f.c._calcLoadedScenarioMeta = { canSaveVersion: false };
  f.c.CIAppContext.sync();
  assert.equal(f.save.disabled, true);
  assert.equal(f.showBanner().disabled, true);
  await f.c.saveScenarioWithVersion(false);
  assert.equal(f.records.length, 0);
});
test('production save wrapper only marks confirmed success',()=>{
  const ux=read('public/ux-enhancements.js');
  assert.match(ux,/const r = await origSave\.apply\(this, args\);\s*if \(r\) markSaved\(\);/);
});
