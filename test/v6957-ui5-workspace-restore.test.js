'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const app = fs.readFileSync(path.join(__dirname,'../public/app.js'),'utf8');
const save = app.slice(app.indexOf('async function _doSave('),app.indexOf('async function loadScenario('));
const fixtures = { name:'New QA case',company:'Customer B' };
const saved = {id:'saved-v1',customer_id:'customer-b',version:1,name:fixtures.name,company:fixtures.company};

function exercise(request) {
  const events = { writes:[], messages:[], commits:0, clean:0 };
  const button = {disabled:false};
  let generation = 1;
  const window = {
    _calcScenarioId:null,
    currentScenarioCustomerId:'customer-b',
    _appliedValueDrafts:{revenue:1},
    CIWorkspaceContext:{
      capture:()=>generation,
      isCurrent:token=>token===generation,
      commit:(token,value)=>{
        assert.equal(token,generation);
        assert.equal(value.scenarioId,saved.id);
        events.commits++;
        return true;
      }
    },
    persistActiveCustomerContext:(item,id)=>events.writes.push([item.id,id]),
    clearAllWorkingDirty:()=>events.clean++
  };
  const context = {
    window, document:{querySelectorAll:()=>[button]},
    apiFetch:request, trackEvent:()=>{}, fetchScenarios:async()=>{},
    showToast:message=>events.messages.push(message), clearAllWorkingDirty:window.clearAllWorkingDirty, console
  };
  vm.createContext(context);
  vm.runInContext(save,context);
  return {
    window,events,button,
    begin:()=>context._doSave(fixtures,{},null,null),
    switchWorkspace:()=>{
      generation++;
      window.currentScenarioCustomerId='customer-c';
      window._calcScenarioId='other-v1';
      window._appliedValueDrafts={revenue:10};
    }
  };
}

test('save confirms the server customer and exact revision for refresh',async()=>{
  const run = exercise(async()=>({ok:true,json:async()=>saved}));
  assert.equal(await run.begin(),saved);
  assert.deepEqual(run.events.writes,[['customer-b','saved-v1']]);
  assert.equal(run.window._calcScenarioId,saved.id);
  assert.equal(run.events.commits,1);
  assert.equal(run.events.clean,1);
});

test('a delayed save response cannot replace the workspace now open',async()=>{
  let resolve;
  const run = exercise(()=>new Promise(ready=>{resolve=ready;}));
  const response = run.begin();
  assert.ok(run.button.disabled);
  run.switchWorkspace();
  resolve({ok:true,json:async()=>saved});
  assert.equal(await response,saved);
  assert.equal(run.window._calcScenarioId,'other-v1');
  assert.deepEqual(run.window._appliedValueDrafts,{revenue:10});
  assert.deepEqual(run.events,{writes:[],messages:[],commits:0,clean:0});
  assert.equal(run.window._scenarioSaveInFlight,false);
  assert.equal(run.button.disabled,true);
});

test('a failed save preserves the draft and prior restoration target',async()=>{
  const run=exercise(async()=>({ok:false,json:async()=>({error:'QA failure'})}));
  assert.equal(await run.begin(),null);
  assert.equal(run.window._calcScenarioId,null);
  assert.deepEqual(run.window._appliedValueDrafts,{revenue:1});
  assert.deepEqual(run.events,{writes:[],messages:['Save failed: QA failure'],commits:0,clean:0});
});
