'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { loadDealAssociations } = require('../src/shared/deal-associations');
const { projectDeal, portfolio, portfolioDate, closingWindow, planHealth, stakeholderHealth } = require('../src/shared/deal-health');
const { filterDeals, sortDeals, filtersDefault } = require('../public/my-deals');
const { hasPermission } = require('../src/authorization');

const now = new Date('2026-12-14T12:00:00Z');
const today = '2026-12-14';
function fixture(id, { stage=2, value=null, currency='USD', plan=null, people=[], handoff=null, evidence={}, cfg=[], outcome=null } = {}) {
  const sc = { id, base_id:'base-'+id, name:'Opportunity '+id, company:'QA-6956-MY-DEALS', version:2, customer_id:'account', owner_id:'owner', updated_at:now, data:{modelVersion:28} };
  const gov = { current_stage:stage, rep_assessed_stage:stage, outcome, opportunity_profile:{ estimatedOpportunityValue:value,currency }, evidence };
  const config = cfg.length ? cfg : [{stage_order:stage,stage_name:'Test stage',criteria:[],minimum_roi_maturity:0,minimum_commitment:'weak'}];
  const ctx = { sc, gov, cfg:config, plan, people, handoff, history:[], overrides:[], prospectInputs:0 };
  return projectDeal(ctx,{today,now,executiveSource:{scenario:sc,governance:gov,stakeholders:people,solutionFit:handoff,jointProjectPlan:plan}});
}

test('personal capability follows effective Rep role', () => {
  assert.equal(hasPermission({role:'rep'},'view_personal_deals'),true);
  assert.equal(hasPermission({role:'se',roleKeys:['se','rep']},'view_personal_deals'),true);
  for (const role of ['se','sales_manager','admin','value_engineering']) assert.equal(hasPermission({role},'view_personal_deals'),false);
});

test('exclusive closing buckets preserve date-only boundaries and the viewer calendar',()=>{
  const matrix = {'2026-12-13':'past','2026-12-14':'30','2027-01-13':'30','2027-01-14':'60','2027-02-12':'60','2027-02-13':'90','2027-03-14':'90','2027-03-15':'beyond','2027-02-29':'undated','2027-02-02T00:00:00Z':'undated'};
  for(const [input,bucket] of Object.entries(matrix)) assert.equal(closingWindow(input,today),bucket,input);
  const time=new Date('2026-12-14T02:00:00Z');
  assert.equal(portfolioDate(time,'America/Chicago'),'2026-12-13');
  assert.equal(portfolioDate(time,'Europe/London'),'2026-12-14');
  assert.equal(portfolioDate(time,'Invalid/Zone'),portfolioDate(time));
});

test('a plan linked to an older version follows its opportunity, while unlinked records and colliding maps remain unresolved',async()=>{
  const rows = [{id:'new',base_id:'A',customer_id:'C',owner_id:'U',company:'Same'},
    {id:'other',base_id:'B',customer_id:'C',owner_id:'U',company:'Same'},
    {id:'collision',base_id:'Z',customer_id:'D',owner_id:'U',company:'Same'}];
  const data = [
    [{id:'matching',scenario_id:'historical',base_id:'A',customer_id:'C',owner_id:'U',linked_owner_id:'U'},
      {id:'legacy',company:'Same',owner_id:'U'}],
    [{id:'linked-buyer',scenario_id:'historical',linked_customer_id:'C',owner_id:'U',company:'Same'},
      {id:'ambiguous-buyer',company:'Same',owner_id:'U'}],
    ['C','D'].map(customer_id=>({owner_id:'U',label:'same',customer_id}))
  ];
  const result=await loadDealAssociations(async()=>({rows:data.shift()}),rows);
  assert.equal(result.get('new').plan.id,'matching');
  assert.equal(result.get('other').plan,null);
  assert.equal(result.get('other').planAssociation,'unresolved');
  assert.deepEqual(result.get('other').people.map(p=>p.id),['linked-buyer']);
  assert.deepEqual(result.get('collision').people,[]);
  assert.equal(result.get('collision').stakeholderAssociation,'unresolved');
  assert.equal(result.get('collision').stakeholderNavigationSafe,false);
});

test('missing plans and Solution Fit are stage-aware, with distinct stakeholder engagement risks',()=>{
  const early=fixture('early');
  assert.equal(early.plan.level,'Not yet applicable');
  assert.equal(early.solutionFit.status,'Not yet applicable');
  assert.ok(!early.risks.some(x=>['plan','fit','close'].includes(x.kind)));
  const late=fixture('late',{stage:4,people:[{role:'economic_buyer',engaged:false},{role:'champion',engaged:true,support:3}]});
  assert.equal(late.plan.level,'Missing');
  assert.equal(late.solutionFit.status,'Not started');
  assert.match(late.stakeholders.reasons.join(' '),/identified but not engaged.*Champion engagement and support.*Technical Buyer missing/);
  assert.equal(stakeholderHealth([],null,4).level,'Missing');
  assert.ok(late.executive.blockers.some(x=>x.id==='whyChange'));
});

test('saved Hybrid evidence exposes its exact system prerequisite as an action',()=>{
  const cfg=[{stage_order:6,stage_name:'Select Vendor Solution',minimum_roi_maturity:4,minimum_commitment:'very_strong',criteria:[
    {id:'implementation',name:'Implementation assumptions and handoff readiness',required:true,minQuality:'strong',customerValidation:true}
  ]}];
  const evidence={implementation:{evidence:'Synthetic QA evidence for delivery',stakeholder:'Buyer',source:'Customer conversation',evidenceDate:today,quality:'strong',customerValidated:true}};
  const deal=fixture('hybrid',{stage:6,cfg,evidence});
  const risk=deal.risks.find(r=>r.criterionId==='implementation');
  assert.equal(risk.target,'solfit');
  assert.match(risk.label,/Solution Fit must be Ready/);
  assert.equal(deal.evidence.mandatoryGates.length,2);
});

test('complete criterion coverage preserves independent advancement gates',()=>{
  const cfg=[{stage_order:6,stage_name:'Select Vendor Solution',minimum_roi_maturity:4,minimum_commitment:'very_strong',criteria:[
    {id:'selected',name:'Customer selected Cloud Inventory',required:true,minQuality:'strong',customerValidation:true}
  ]}];
  const evidence={selected:{evidence:'Synthetic QA selection evidence',stakeholder:'QA Buyer',source:'Customer meeting',evidenceDate:today,quality:'strong',customerValidated:true}};
  const deal=fixture('mandatory-gates',{stage:6,cfg,evidence});
  assert.equal(deal.evidence.total,1);
  assert.equal(deal.evidence.completed,1);
  assert.equal(deal.stageGovernance.readiness,100);
  assert.equal(deal.stageGovernance.readyToAdvance,false);
  assert.deepEqual(deal.evidence.mandatoryGates,[deal.stageGovernance.roiMaturityBlockingReason]);
});

test('commitments distinguish dates, ownership and customer activity',()=>{
  const plan={target_close_date:'2027-01-08',milestones:[
    {title:'QA customer item',owner:'prospect',dueDate:'2026-12-13'},
    {title:'QA internal item',owner:'rep',dueDate:'2026-12-12'},
    {title:'QA joint item',owner:'joint',dueDate:today,updatedBy:'prospect'},
    {title:'QA draft item'},
    {title:'QA completed item',owner:'joint',status:'done',dueDate:'2026-12-12'}
  ]};
  const result=planHealth(plan,'linked',4,today);
  assert.equal(result.overdue,2);
  assert.equal(result.overdueCustomer,1);
  assert.equal(result.overdueInternal,1);
  assert.equal(result.missingOwners,1);
  assert.equal(result.missingDates,1);
  assert.equal(result.commitments.find(m=>m.title==='QA customer item').confirmed,false);
  const model=portfolio([fixture('commitments',{stage:4,plan})],today);
  assert.equal(model.summary.overdue,2);
  assert.equal(model.commitments.today[0].confirmed,true);
});

test('aggregates count authorized active records once, preserve zero and split currencies',()=>{
  const rows=[fixture('A',{value:100}),fixture('B',{value:200,currency:'GBP'}),fixture('C',{value:0}),fixture('D'),
    fixture('E',{stage:7,outcome:'won',value:10000})];
  const model=portfolio(rows,today);
  assert.equal(model.summary.active,4);
  assert.deepEqual(model.summary.commercial.totals,{USD:100,GBP:200});
  assert.equal(model.summary.commercial.missingValueCount,1);
  assert.equal(model.closing.undated,4);
  assert.equal(model.deals.find(d=>d.id==='C').commercial.opportunityValue,0);
  assert.equal(model.deals.find(d=>d.id==='D').commercial.opportunityValue,null);
  assert.equal(Object.hasOwn(model.deals[0],'stakeholderRecords'),false);
  assert.equal(Object.hasOwn(model.deals[0],'actions'),false);
});

test('filters, sorting, queue order and empty/partial snapshots use the returned facts',()=>{
  const rows=[fixture('B',{stage:4,value:80}),fixture('A',{stage:6,value:10}),fixture('C')];
  const model=portfolio(rows,today,['Executive readiness unavailable']);
  assert.deepEqual(model.priorityIds,portfolio([...rows].reverse(),today).priorityIds);
  assert.deepEqual(filterDeals(model.deals,{...filtersDefault(),search:'opportunity A'}).map(d=>d.id),['A']);
  assert.deepEqual(filterDeals(model.deals,{...filtersDefault(),risk:'plan'}).map(d=>d.id).sort(),['A','B']);
  assert.deepEqual(sortDeals(model.deals,'value').map(d=>d.id),['B','A','C']);
  assert.equal(model.partial.length,1);
  assert.equal(portfolio([],today).summary.active,0);
});
