'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),JSZip=require('jszip');
const {calcROI}=require('../src/shared/roi-engine');
const {scenarioFinancialSummary,isLegacyFinancialSnapshot}=require('../src/shared/scenario-financial-summary');
const {buildRoiAssumptionsReportBundle}=require('../src/shared/roi-assumptions-report');
const {buildRoiAssumptionsPdf}=require('../src/exports/roi-assumptions-pdf');
const {buildRoiAssumptionsHtml}=require('../public/roi-assumptions-report');
const {buildCustomerROIReportData}=require('../src/shared/customer-roi-report');
const {buildExecutivePdf}=require('../src/exports/executive-pdf');
const {buildExecutiveDocx}=require('../src/exports/executive-docx');
const {buildExecutivePptx}=require('../src/exports/executive-pptx');
const {evaluateExecutiveOutputReadiness}=require('../src/shared/executive-output-readiness');
const {preparePublication}=require('../src/shared/business-case-publication');
const brand=require('../src/shared/brand-system');
const base={carryRate:.2,mCarrying:.05,mShrinkage:.4,invest:65700,otc:150000,discRate:.1,implMonths:5};
const fixtures=[
 {...base,version:17,users:30,labor:65000,mLabor:.15,inventory:10000000,effectiveShrinkBase:40000,annualWriteOff:40000,annualBenefit:393500,year1Benefit:0.0026725208333333327,npv3:314420.54,npv5:778458.50},
 {...base,version:8,users:15,labor:85000,mLabor:.15,inventory:15000000,effectiveShrinkBase:105000,annualWriteOff:105000,revenue:307700000,otifBaseline:95,otifTarget:97,mOtif:.02,annualBenefit:483830,year1Benefit:3286.012083333333,npv3:452969.25,npv5:998183.50}
];
const source=(data,version=data.version||1)=>({scenario:{id:'qa-v'+version,base_id:'qa-base',customer_id:'qa-customer',version,company:'Synthetic Planet',name:'Planet_BM',data}});
test('classification requires a historical tag or untagged persisted result, including explicit zero',()=>{
 assert.equal(isLegacyFinancialSnapshot({users:2,inventory:2000000}),false);
 assert.equal(isLegacyFinancialSnapshot({annualBenefit:null,npv5:null}),false);
 assert.equal(isLegacyFinancialSnapshot({annualBenefit:0}),true);
 assert.equal(isLegacyFinancialSnapshot({modelVersion:28,annualBenefit:0}),false);
 assert.equal(isLegacyFinancialSnapshot({modelVersion:27}),true);
 const values=scenarioFinancialSummary({annualBenefit:0,year1Benefit:0,contractMonths:0,totalContractNpv:0,totalContractRoi:0,roi:99,npv5:-12.123456789});
 assert.equal(values.modelVersion,null);assert.equal(values.currency,'USD');assert.equal(values.annualCustomerBenefit,0);assert.equal(values.year1Benefit,0);assert.equal(values.NPV,0);assert.equal(values.contractROI,0);assert.equal(values.fiveYearNpv,-12.123456789);
 assert.equal(scenarioFinancialSummary({annualBenefit:0,roi:99,payback:12,netBenefit:10}).contractROI,null);
});
for(const [i,data] of fixtures.entries())test('untagged historical v'+data.version+' preserves exact values in governed story, Web and generated PDF/Office',async()=>{
 const spec=source(data),original=structuredClone(spec),{story,report}=buildRoiAssumptionsReportBundle(spec);
 assert.equal(calcROI(data).annualBenefit,[408500,506330][i]);
 assert.equal(story.economics.annualBenefit,data.annualBenefit);assert.equal(story.reportEconomics.year1Benefit,data.year1Benefit);
 assert.equal(report.summary.threeYearNpv,data.npv3);assert.equal(report.summary.fiveYearNpv,data.npv5);
 assert.equal(report.identity.modelVersion,null);assert.match(report.authority.roiModel,/Unknown/);
 assert.equal(report.summary.npv,null);assert.equal(report.summary.contractRoi,null);assert.equal(report.summary.contractMonths,null);
 assert.equal(report.summary.totalContractBenefit,null);assert.deepEqual(report.drivers,[]);assert.deepEqual(story.economics.contractYears,[]);
 assert.equal(evaluateExecutiveOutputReadiness(story).status,'draft_only');
 const options={audience:'internal',draft:true},html=buildRoiAssumptionsHtml(report,{...options,brand}),pdf=buildRoiAssumptionsPdf(report,options).toString('latin1');
 for(const output of [html,pdf]){assert.ok(output.includes(data.annualBenefit.toLocaleString('en-US')));assert.match(output,/ROI Model Unknown/);assert.match(output,/Five-year NPV/i);assert.match(output,/Three-year NPV/i);assert.match(output,/Unavailable/i);assert.ok(!output.includes([408500,506330][i].toLocaleString('en-US')));}
 const office=buildCustomerROIReportData(spec,{story}),execPdf=buildExecutivePdf(office,{internalDraft:true}).toString('latin1');
 const doc=await JSZip.loadAsync(await buildExecutiveDocx(office,{internalDraft:true})),ppt=await JSZip.loadAsync(await buildExecutivePptx(office,{internalDraft:true}));
 const slides=(await Promise.all(ppt.file(/^ppt\/slides\/slide\d+\.xml$/).map(file=>file.async('string')))).join('');
 for(const rendered of [execPdf,await doc.file('word/document.xml').async('string'),slides]){assert.ok(rendered.includes(data.annualBenefit.toLocaleString('en-US')));assert.match(rendered,/Five-year NPV/i);assert.match(rendered,/Unavailable/i);}
 await assert.rejects(preparePublication({user:{id:'qa'},scenarioId:spec.scenario.id,reviewAcknowledged:true,loadSource:async()=>spec,customerAccess:async()=>({exists:true,allowed:true})}),e=>e.status===409);
 assert.deepEqual(spec,original);
});
test('tagged driver trace must reconcile by allocation and overlap detail is taken only from verified saved data',()=>{
 for(const version of [27,28])for(const turns of [0,4]){
  const inputs={modelVersion:version,currency:'GBP',contractMonths:36,invest:20000,inventory:10000000,carryRate:.2,mCarrying:.05,mCarryingExplicit:true,invTurnsCurrent:turns?2:0,invTurnsBenchmark:turns},data={...inputs,...calcROI(inputs)};
  const report=buildRoiAssumptionsReportBundle(source(data)).report,carry=report.drivers.find(d=>/Inventory carrying benefit/i.test(d.label));assert.ok(carry);
  assert.match(carry.overlapNote,new RegExp('ROI Model v2\\.'+(version-20)));
  assert.match(carry.overlapNote,turns?/included only once/:/Included once/);
  if(version===27){const mismatch=structuredClone(data);mismatch.activeValueDrivers[0].annualValue+=1;assert.deepEqual(buildRoiAssumptionsReportBundle(source(mismatch)).report.drivers,[]);const omitted={...data,overlapAdjustments:undefined};const without=buildRoiAssumptionsReportBundle(source(omitted)).report.drivers.find(d=>/Inventory carrying benefit/i.test(d.label));assert.equal(without.overlapNote,'');}
 }
});

test('historical downstream Proposal and Executive Web and one-pager consume the exact canonical snapshot',async()=>{
 const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),PptxGenJS=require('pptxgenjs');
 const economic=require('../public/economic-availability'),proposalBuilder=require('../public/proposal-output-builder');
 const {buildProposalPdfResponse}=require('../src/exports/proposal-pdf'),{buildProposalDocx}=require('../src/exports/proposal-docx'),{resolveProposalOutput}=require('../src/shared/proposal-output');
 const customerBrand={...brand,logo:()=>'',audience:a=>brand.audience(a,2027)};
 for(const data of fixtures){
  const original=source(data),{story}=buildRoiAssumptionsReportBundle(original),proposal={title:'Synthetic proposal',situation:'QA only',recommendation:'QA only'},readiness=evaluateExecutiveOutputReadiness(story);
  assert.equal(readiness.status,'draft_only');assert.throws(()=>resolveProposalOutput(readiness),e=>e.status===409);
  const output=resolveProposalOutput(readiness,{internalDraft:true});
  const proposalHtml=proposalBuilder.buildProposalOutputHtml({story,proposal,audience:output.audience,draft:output.draft,brand:customerBrand,economicAvailability:economic});
  const proposalPdf=buildProposalPdfResponse({story,proposal,readiness,output});assert.equal(proposalPdf.headers['X-Output-Audience'],'internal');
  const proposalDoc=await JSZip.loadAsync(await buildProposalDocx({story,proposal,audience:output.audience,draft:output.draft}));
  const document={getElementById:()=>null,querySelector:()=>null,querySelectorAll:()=>[],createElement:()=>({style:{},querySelector:()=>null,appendChild(){},remove(){},click(){}}),body:{appendChild(){},removeChild(){},prepend(){}},head:{appendChild(){}}};
  const c={document,location:{origin:'https://app.example'},navigator:{clipboard:{writeText:async()=>{}}},URL:{createObjectURL:()=>'',revokeObjectURL(){}},Blob,Date,Intl,Number,Math,Promise,JSON,console,setTimeout:f=>{if(typeof f==='function')f();},clearTimeout(){},showToast(){},trackEvent(){},confirm:()=>true,apiFetch:async()=>({ok:true,json:async()=>({})})};
  c.window=c;c.CIBrand={logo:()=>'',audience:a=>brand.audience(a,2027),documentTheme:a=>brand.documentTheme(a),documentCss:()=>'',officeTheme:()=>brand.officeTheme()};
  c.CIEconomicAvailability=economic;vm.createContext(c);
  for(const f of ['executive-output-adapters.js','pptx-export.js','deal-export.js'])vm.runInContext(fs.readFileSync(path.join(__dirname,'../public',f),'utf8'),c);
  c.initializeProposalOutputControls=()=>{};
  const execHtml=c.renderExecutiveStoryDocument(story,{audience:'internal',draft:true});
  c._calcScenarioId=original.scenario.id;c.ensurePptxReady=async()=>true;c.loadExecutiveValueStory=async()=>story;c.getVals=()=>({execAudience:'cfo'});
  let ppt;c.pptxgen=function(){const deck=new PptxGenJS(),add=deck.addSlide.bind(deck);deck.addSlide=()=>{const slide=add();slide.addImage=()=>slide;return slide;};deck.writeFile=async()=>{ppt=Buffer.from(await deck.write({outputType:'nodebuffer'}));};return deck;};
  await c.exportOnePager();assert.ok(ppt);
  const zip=await JSZip.loadAsync(ppt),slides=(await Promise.all(zip.file(/^ppt\/slides\/slide\d+\.xml$/).map(f=>f.async('string')))).join('');
  for(const [label,actual] of Object.entries({proposalHtml,proposalPdf:proposalPdf.buffer.toString('latin1'),proposalDoc:await proposalDoc.file('word/document.xml').async('string'),execHtml})){
   assert.ok(actual.includes(data.annualBenefit.toLocaleString('en-US')),label+' missing saved amount: '+actual.match(/.{0,25}(?:393|483).{0,25}/g)?.join('; '));assert.ok(!actual.includes(calcROI(data).annualBenefit.toLocaleString('en-US')));
  }
  assert.ok(slides.includes('$'+Math.round(data.annualBenefit/1000)+'K'));assert.ok(!slides.includes('$'+Math.round(calcROI(data).annualBenefit/1000)+'K'));
  for(const actual of [execHtml,slides]){assert.match(actual,/Five-year NPV/i);assert.match(actual,/Unavailable|Not yet established/i);}
 }
});
