'use strict';

const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const JSZip=require('jszip');
const {calcROI}=require('../src/shared/roi-engine');
const {scenarioFinancialSummary}=require('../src/shared/scenario-financial-summary');
const {buildRoiAssumptionsReportBundle}=require('../src/shared/roi-assumptions-report');
const {buildCustomerROIReportData}=require('../src/shared/customer-roi-report');
const {evaluateExecutiveOutputReadiness}=require('../src/shared/executive-output-readiness');
const {buildRoiAssumptionsHtml}=require('../public/roi-assumptions-report');
const {buildRoiAssumptionsPdf}=require('../src/exports/roi-assumptions-pdf');
const {buildExecutivePdf}=require('../src/exports/executive-pdf');
const {buildExecutiveDocx}=require('../src/exports/executive-docx');
const {buildExecutivePptx}=require('../src/exports/executive-pptx');
const currency=require('../public/currency');
const economic=require('../public/economic-availability');
const brand=require('../src/shared/brand-system');

const saved=Object.freeze({modelVersion:27,currency:'USD',annualBenefit:1335600,year1Benefit:684495,roi:-99.24061439126672,
 npv3:-221225153.3057851,npv5:-336837748.073902,inventory:21000000,carryRate:.3,mCarrying:.22,mShrinkage:.5,
 effectiveShrinkBase:315000,invest:90000000,otc:138000,discRate:.1,implMonths:5,ramp1:.4,ramp2:.75,ramp3:1});
const source=data=>({scenario:{id:'legacy-fixture',base_id:'fixture',version:1,company:'Historical QA',name:'Round One',data}});
const read=file=>fs.readFileSync(path.resolve(__dirname,'..',file),'utf8');

test('fixed-horizon NPVs retain their own horizon and missing contract amounts stay missing',()=>{
 const s=scenarioFinancialSummary(saved,{scenarioVersion:1});
 assert.equal(s.NPV,null);
 assert.equal(s.contractTermMonths,null);
 assert.equal(s.contractROI,null);
 assert.equal(s.threeYearNpv,saved.npv3);
 assert.equal(s.fiveYearNpv,saved.npv5);
 assert.equal(s.annualCustomerBenefit,saved.annualBenefit);
 for(const code of ['USD','GBP','EUR','AUD','NZD']){
  const explicit=scenarioFinancialSummary({...saved,currency:code,totalContractNpv:0,totalContractRoi:0});
  assert.equal(explicit.currency,code);
  assert.equal(explicit.NPV,0);
  assert.equal(explicit.contractROI,0);
 }
});

test('original legacy economics drive the governed view and PDF/Word/PowerPoint with incomplete detail kept internal',async()=>{
 const spec=source(saved),before=structuredClone(spec),{report,story}=buildRoiAssumptionsReportBundle(spec);
 assert.equal(calcROI(saved).annualBenefit,1543500);
 assert.equal(story.meta.modelVersion,27);
 assert.equal(story.economics.annualBenefit,1335600);
 assert.equal(story.economics.npv,null);
 assert.equal(report.summary.fiveYearNpv,saved.npv5);
 assert.equal(report.summary.threeYearNpv,saved.npv3);
 assert.equal(report.summary.year1Benefit,684495);
 assert.equal(report.identity.contractMonths,null);
 assert.equal(report.authority.reconciledAnnualBenefit,false);
 assert.deepEqual(report.drivers,[]);
 assert.equal(evaluateExecutiveOutputReadiness(story).status,'draft_only');
 assert.ok(evaluateExecutiveOutputReadiness(story).blockers.some(x=>x.id==='financial_validity'&&/Historical/.test(x.title)));
 const html=buildRoiAssumptionsHtml(report,{audience:'internal',draft:true,brand});
 const printable=buildRoiAssumptionsPdf(report,{audience:'internal',draft:true}).toString('latin1');
 const officeReport=buildCustomerROIReportData(spec,{story});
 const executivePdf=buildExecutivePdf(officeReport,{internalDraft:true}).toString('latin1');
 const docx=await JSZip.loadAsync(await buildExecutiveDocx(officeReport,{internalDraft:true}));
 const pptx=await JSZip.loadAsync(await buildExecutivePptx(officeReport,{internalDraft:true}));
 const presentation=(await Promise.all(pptx.file(/^ppt\/slides\/slide\d+\.xml$/).map(part=>part.async('string')))).join('');
 for(const output of [html,printable,executivePdf,await docx.file('word/document.xml').async('string'),presentation]){
  assert.match(output,/1,335,600/);assert.match(output,/Five-year NPV/i);assert.match(output,/336,837,748/);
  assert.match(output,/Contract NPV/i);assert.match(output,/Unavailable/i);assert.doesNotMatch(output,/230,757,102|1,543,500/);
 }
 assert.deepEqual(spec,before);
});

test('saved v2.7 contract figures and the model v2.8 calculation retain separate authority',()=>{
 const inputs={...saved,contractMonths:36};
 const legacy=calcROI(inputs);
 const complete=buildRoiAssumptionsReportBundle(source({...inputs,...legacy}));
 assert.equal(complete.report.summary.npv,legacy.totalContractNpv);
 assert.equal(complete.report.authority.reconciledAnnualBenefit,true);
 assert.equal(complete.story.economics.contractYears.length,3);
 const v28={...inputs,modelVersion:28};
 const current=buildRoiAssumptionsReportBundle(source(v28));
 assert.equal(current.report.summary.annualCustomerBenefit,calcROI(v28).annualBenefit);
 assert.equal(current.report.summary.npv,calcROI(v28).totalContractNpv);
 assert.equal(current.story.economics.savedSnapshot,undefined);
});

test('actual Calculator and version history render historical and contract NPV separately',()=>{
 const nodes=new Map(), appended=[];
 const context={window:null,document:{getElementById:id=>nodes.get(id),createElement:()=>({}),body:{appendChild:node=>appended.push(node)}},
  moneyFull:currency.moneyFull,fmtPct:value=>value==null?'—':value+'%',CIEconomicAvailability:economic};
 context.window=context;
 vm.createContext(context);
 for(const id of ['roiGrid','contractEconomics','rampPreview','lb-npv5'])nodes.set(id,{});
 for(const file of ['public/app.js','public/versioning.js'])vm.runInContext(read(file),context);
 const row={id:'legacy-fixture',name:'Round One',date:'Aug 24',currency:'USD',modelVersion:27,annualBenefit:saved.annualBenefit,
  year1Benefit:saved.year1Benefit,npv3:saved.npv3,npv5:saved.npv5,totalContractNpv:null,totalContractRoi:null,isCurrent:true};
 context.renderSavedLegacyEconomics(row);
 context.renderVersionHistoryModal([row]);
 assert.match(nodes.get('roiGrid').innerHTML,/Contract NPV<\/div><div class="r-value">Unavailable/);
 assert.match(nodes.get('roiGrid').innerHTML,/Five-year NPV<\/div><div class="r-value">-\$336,837,748 USD/);
 assert.match(appended[0].innerHTML,/<th>Contract NPV<\/th><th>Five-year NPV<\/th>/);
 assert.match(appended[0].innerHTML,/>Unavailable<\/td><td>-\$336,837,748 USD<\/td>/);
});
