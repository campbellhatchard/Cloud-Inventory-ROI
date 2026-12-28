'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=process.env.UI1_TEST_SOURCE || path.resolve(__dirname,'..');
const read=f=>fs.readFileSync(path.join(root,f),'utf8');
const html=read('public/index.html');
const calc=html.slice(html.indexOf('id="tab-calc"'),html.indexOf('id="tab-',html.indexOf('id="tab-calc"')+12));
const moneyFields=['revenue','laborCost','inventoryValue','itCost','fieldInvValue','psvcCost','hwCost','trainCost','invest','annualWriteOff','costPerOrder','costPerError','downtimeCostPerHr','expediteSpendYr','servicePenaltyCostYr','lostSalesYr','costPerTruckRoll'];
// Deliberately test actual markup and currency script, without claiming a browser layout test.
test('all 17 calculator monetary fields preserve the existing affix creation contract',()=>{
  const labels=[...calc.matchAll(/<label\b[^>]*>([\s\S]*?)<\/label>/g)].map(m=>m[1]);
  assert.equal(labels.filter(s=>s.includes('($)')).length,17);
  for(const id of moneyFields){
    const index=calc.indexOf('id="'+id+'"'); assert.ok(index>0,id);
    assert.match(calc.slice(calc.lastIndexOf('<label',index),index),/\(\$\)/);
  }
  assert.match(read('public/ui-v4.js'),/window\.calculatorInputCurrencySymbol/);
});
function fixture(){
  const labels=[],hints=Array.from({length:2},()=>({textContent:'$'}));
  const nodes={currencySelect:{value:'USD',addEventListener(name,fn){this[name]=fn;}},
    opportunityValue:{value:'50,000'},opportunityValueCurrency:{},opportunityValueSymbol:{}};
  const fields=moneyFields.map((id,index)=>{
    const label={childNodes:[{nodeType:3,nodeValue:'Money ($)'}]};
    const input=nodes[id]={value:index%3===0?'':index%3===1?'0':'1,250,000',closest:()=>null};
    const field={querySelector:selector=>selector==='label'?label:input,setAttribute(){},
      insertBefore(wrap,el){assert.equal(el,input);input.closest=()=>wrap;}};
    input.parentNode=field;return field;
  });
  const fieldProvenance={revenue:{source:'rep',note:'Synthetic fixture'}};
  const document={getElementById:id=>nodes[id]||null,
    querySelectorAll(selector){
      if(selector==='.field:not([data-v4-affix])')return fields;
      if(selector==='#tab-calc .affix-pre'||selector==='.affix-pre')return labels;
      assert.equal(selector,'#tab-calc [data-scenario-currency-symbol]');return hints;
    },
    createElement(tag){
      if(tag==='span')return {};
      return {appendChild(node){if(node.className?.includes('affix-pre'))labels.push(node);}};
    }};
  let c=vm.createContext({document,fieldProvenance});
  c.window=c;c._opportunityValueStoredCurrency='GBP';
  vm.runInContext(read('public/currency.js'),c);
  const ui=read('public/ui-v4.js');
  const start=ui.indexOf('  function affix(root)'),end=ui.indexOf('  /* ── Wiring',start);
  assert.ok(start>=0&&end>start);
  // Actual production affix builder and symbol method, in their isolated closure.
  const enhance=vm.runInContext('(function(){'+ui.slice(start,end)+';return {affix,refreshSymbols};})()',c);
  enhance.affix();
  assert.equal(labels.length,17);
  return {c,nodes,labels,hints,fieldProvenance,enhance};
}
for(const [currency,symbol] of Object.entries({USD:'$',GBP:'£',EUR:'€',AUD:'A$',NZD:'NZ$'})){
  test(currency+' selection updates all symbols and never converts amounts or overwrites provenance',()=>{
    const {c,nodes,labels,hints,fieldProvenance,enhance}=fixture();
    const values=moneyFields.map(id=>nodes[id].value);
    c.initCurrency();
    nodes.currencySelect.value=currency;nodes.currencySelect.change();enhance.refreshSymbols();
    assert.equal(c.getCurrency(),currency);
    assert.ok(labels.every(n=>n.textContent===symbol));
    assert.deepEqual(moneyFields.map(id=>nodes[id].value),values);
    assert.equal(nodes.opportunityValue.value,'50,000');
    assert.equal(nodes.opportunityValueSymbol.textContent,'£');
    assert.deepEqual(fieldProvenance,{revenue:{source:'rep',note:'Synthetic fixture'}});
    assert.equal(c.moneyFull(null),'—');
    assert.equal(c.moneyFull(0),c.currencySymbol()+'0 '+currency);
    assert.ok(hints.every(n=>n.textContent===c.currencySymbol()));
    // Saved loader calls this same setter; actual server round-trip is tested in Chrome.
    c.setCurrency('USD');
    assert.ok(labels.every(n=>n.textContent==='$'));
    c.setCurrency(currency);
    assert.ok(labels.every(n=>n.textContent===symbol));
  });
}

test('both Saved Scenarios renderers use each row currency on a fresh page', async () => {
  const list = {};
  const document = {
    getElementById: id => id === 'scenarioList' ? list : null,
    querySelectorAll: () => []
  };
  const rows = [
    { id: 'gbp', name: 'GBP row', currency: 'GBP', annual_benefit: 0, total_contract_npv: -207910 },
    { id: 'eur', name: 'EUR row', currency: 'EUR', annual_benefit: 1250, total_contract_npv: null },
    { id: 'legacy', name: 'Legacy row', annual_benefit: 2500, total_contract_npv: 50 }
  ].map(row => ({ ...row, payback: null }));
  const context = vm.createContext({ document, location: { hash: '#my-deals' }, compareIds: new Set(),
    stageFilter: '', ownershipFilter: 'all', renderStageFilters() {},
    apiFetch: async () => ({ ok: true, json: async () => rows }) });
  context.window = context;
  for (const script of ['currency.js', 'format-utils.js', 'app.js', 'versioning.js']) {
    vm.runInContext(read(`public/${script}`), context, { filename: script });
  }
  await context.fetchScenarios();
  const checkRows = () => {
    const rendered = list.innerHTML.split('<li ').slice(1);
    assert.equal(rendered.length, 3);
    assert.match(rendered[0], /£0 GBP\/yr/);
    assert.match(rendered[0], /Contract NPV: -£207,910 GBP/);
    assert.match(rendered[1], /€1,250 EUR\/yr/);
    assert.match(rendered[1], /Contract NPV: —/);
    assert.match(rendered[2], /\$2,500 USD\/yr/);
  };
  assert.equal(context.getCurrency(), 'USD');
  checkRows();
  context.recalc = () => {};
  context.setCurrency('GBP');
  context.renderList();
  checkRows();
  assert.equal(context.getCurrency(), 'GBP');
});
