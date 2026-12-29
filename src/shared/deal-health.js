'use strict';
const {isLegacyFinancialSnapshot,scenarioFinancialSummary}=require('./scenario-financial-summary');

const { parseDateOnly, normalizeDateOnly } = require('./date-only');
const { projectSolutionFitReadiness } = require('./solution-fit-readiness');
const { parseOpportunityValue, validateOpportunityCurrency } = require('./opportunity-value');
const { summarizeOpportunityValues } = require('./sales-manager-deals');
const { deriveStageReadiness, liveReadinessSummary } = require('./stage-readiness-service');
const { buildExecutiveOutputModel } = require('./executive-output-model');
const SolutionFitState = require('../../public/solution-fit-state');

const DAY = 86_400_000;
const text = value => String(value ?? '').trim();
const lower = value => text(value).toLowerCase();
const compare = (a, b) => String(a ?? '').localeCompare(String(b ?? ''));
const num = value => value == null || value === '' || !Number.isFinite(Number(value)) ? null : Number(value);
const SOURCES = Object.freeze({
  calc: 'ROI Calculator', readiness: 'Buyer Evidence', solfit: 'Solution Fit', stake: 'Stakeholders',
  map: 'Joint Project Plan', exec: 'Executive Outputs', disc: 'Discovery', proposal: 'Proposal', comp: 'Competitive'
});
const OPEN = status => !['done', 'complete', 'completed', 'closed', 'cancelled', 'canceled'].includes(lower(status));
const priorityRank = ['Immediate Attention', 'Review This Week', 'Monitor', 'No Intervention Needed'];

function portfolioDate(now = new Date(), zone) {
  const format={year:'numeric',month:'2-digit',day:'2-digit'};
  let formatter;
  if (typeof zone==='string' && zone.length<=80) {
    try { formatter=new Intl.DateTimeFormat('en-CA',{...format,timeZone:zone}); }
    catch (_) { /* Invalid client timezone falls back to the server calendar. */ }
  }
  const parts = Object.fromEntries((formatter || new Intl.DateTimeFormat('en-CA',format)).formatToParts(now).map(({ type, value }) => [type, value]));
  return `${parts.year}-${parts.month}-${parts.day}`;
}

function calendarDays(date, today) {
  const a = parseDateOnly(date), b = parseDateOnly(today);
  return a && b ? (a.date - b.date) / DAY : null;
}

function closingWindow(date, today) {
  const days = calendarDays(date, today);
  if (days === null) return 'undated';
  if (days < 0) return 'past';
  if (days <= 30) return '30';
  if (days <= 60) return '60';
  if (days <= 90) return '90';
  return 'beyond';
}

function planHealth(plan, association, stage, today) {
  if (!plan) {
    const level = association === 'unresolved' ? 'Unresolved' : stage < 3 ? 'Not yet applicable' : 'Missing';
    const reason = { Unresolved: 'The saved plan could not be linked to one opportunity.', Missing: 'No opportunity-linked Joint Project Plan saved', 'Not yet applicable': 'A saved plan is not yet required' }[level];
    return { level, overdue: 0, open: 0, reasons: [reason], commitments: [] };
  }
  const milestones = Array.isArray(plan.milestones) ? plan.milestones : [];
  const open = milestones.filter(m => OPEN(m.status));
  const commitments = open.filter(m => text(m.title || m.task)).map(m => ({
    title: text(m.title || m.task), dueDate: normalizeDateOnly(m.dueDate),
    pastDue: calendarDays(normalizeDateOnly(m.dueDate),today) < 0,
    party: ({ prospect: 'Customer', customer: 'Customer', joint: 'Joint', rep: 'Internal', vendor: 'Internal', cloud_inventory: 'Internal' })[lower(m.owner)] || 'Unassigned',
    confirmed: m.updatedBy === 'prospect' && ['prospect', 'customer', 'joint'].includes(lower(m.owner))
  }));
  const late = commitments.filter(m => m.pastDue);
  const missingDates = open.filter(m => !normalizeDateOnly(m.dueDate)).length;
  const missingOwners = open.filter(m => !text(m.owner)).length;
  const level = late.length ? 'Past Due' : (!commitments.length || missingDates || missingOwners || !normalizeDateOnly(plan.target_close_date)) ? 'Incomplete' : 'On Track';
  return {
    level, overdue: late.length, overdueCustomer: late.filter(m => ['Customer', 'Joint'].includes(m.party)).length,
    overdueInternal: late.filter(m => m.party === 'Internal').length, open: open.length, missingDates, missingOwners,
    shared: !!plan.shared, commitments,
    reasons: [`${open.length} open milestones`, `${late.length} past due`, `${missingDates} missing dates · ${missingOwners} missing owners`]
  };
}

function stakeholderHealth(people, association, stage) {
  const find = role => people.filter(person => person.role === role);
  const buyer = find('economic_buyer'), champions = find('champion'), technical = find('technical_buyer');
  const buyerEngaged = buyer.some(person => person.engaged);
  const championValidated = champions.some(person => person.engaged && Number(person.support) >= 4);
  const blockers = people.filter(p => p.role === 'blocker' || (Number(p.influence) >= 4 && Number(p.support) <= 2)).length;
  const reasons = [];
  if (association === 'unresolved') reasons.push('Some legacy stakeholder records cannot be linked to a unique account.');
  if (!people.length) reasons.push('Stakeholder map missing');
  if (stage >= 3 && !buyerEngaged) reasons.push(buyer.length ? 'Economic Buyer identified but not engaged' : 'Economic Buyer missing');
  if (stage >= 3 && !championValidated) reasons.push(champions.length ? 'Champion engagement and support are not established' : 'Champion missing');
  if (stage >= 4 && !technical.length) reasons.push('Technical Buyer missing');
  if (stage >= 4 && !buyer.length) reasons.push('Decision authority has not been mapped');
  if (blockers) reasons.push(`${blockers} stakeholder blockers identified`);
  const level = association === 'unresolved' ? 'Unresolved' : !people.length ? 'Missing'
    : blockers ? 'Weak' : stage >= 3 && !buyerEngaged && !championValidated ? 'Critical'
      : reasons.length ? 'Developing' : 'Strong';
  return { level, reasons, coverage: people.length, buyerIdentified: !!buyer.length, buyerEngaged, championIdentified: !!champions.length, championValidated, blockers };
}

function solutionFitHealth(handoff, stage) {
  if (!handoff) return { level: 'Not Assessed', status: stage < 4 ? 'Not yet applicable' : 'Not started', reasons: ['No Solution Fit assessment saved'] };
  const state = projectSolutionFitReadiness(handoff.data, { primarySeId: handoff.primary_se_id });
  const open = SolutionFitState.activeGaps(state.data).filter(g => !['resolved', 'done', 'closed', 'accepted exception', 'accepted_exception'].includes(lower(g.status)));
  const critical = open.filter(g => lower(g.priority).includes('must') || lower(g.severity).includes('critical') || lower(g.goLive) === 'yes');
  const level = critical.length >= 2 ? 'Critical Risk' : critical.length || state.status === 'not_ready' ? 'High Risk'
    : open.length || state.status === 'conditional' ? 'Moderate Risk' : 'Low Risk';
  const status = state.status === 'ready' ? 'Ready to hand off' : critical.length ? 'Blocked'
    : state.status === 'conditional' ? 'Conditional' : 'In progress';
  return {
    level, status, readiness: state.readiness, complete: state.complete.length,
    total: state.complete.length + state.missing.length, unresolvedGaps: open.length,
    integrationGaps: open.filter(g => lower(g.classification || g.type) === 'integration').length,
    reasons: [`${state.readiness}% readiness`, `${open.length} unresolved gaps`, ...state.missing.map(x => `${x.label} ${x.msg}`.trim())]
  };
}

function commercialValue(profile, fallbackCurrency) {
  let currency;
  try {
    currency = validateOpportunityCurrency(profile.currency || fallbackCurrency);
    return { opportunityValue: parseOpportunityValue(profile.estimatedOpportunityValue), currency };
  } catch (_) {
    return { opportunityValue: null, currency: currency || null };
  }
}

function executiveHealth(source, coaching) {
  const model = buildExecutiveOutputModel(source);
  const { status, label, blockers, warnings } = model.readiness;
  if (coaching) {
    const { currency, economics, threeWhys, currentState } = model.story;
    coaching.storyRevision = model.revision.storyRevision;
    coaching.value = {
      currency, maturity: economics.maturity.label,
      annualBenefit: economics.maturity.level >= 3 && economics.annualBenefit > 0 ? economics.annualBenefit : null,
      assumptions: economics.activeDrivers.filter(driver => !driver.customerSupported).slice(0, 3).map(driver => driver.label),
      threeWhys: Object.fromEntries(Object.entries(threeWhys).map(([key, why]) => [key, why.status])),
      fieldFootprint: currentState.facts.some(fact=>fact.id==='fi1' && Number(String(fact.text).replace(/,/g,''))>0)
    };
  }
  return {
    status, label,
    blockers: blockers.map(({ id, title }) => ({ id, title })),
    warnings: warnings.map(({ id, title }) => ({ id, title }))
  };
}

function executionRisks(deal, now) {
  const { stageGovernance: g, plan, stakeholders, solutionFit, executive } = deal;
  const risks = [], add = (kind, label, target, action, criterionId) => risks.push({
    kind, label, target, action: action || `Open ${SOURCES[target]}`, ...(criterionId ? { criterionId } : {})
  });
  if (!deal.active) return risks;
  for (const c of g.blockingCriteria) {
    const system = c.semanticState === 'EVIDENCE_SAVED_PREREQUISITE_BLOCKED'
      ? c.prerequisites.find(p => !p.complete && p.required !== false) : null;
    const stale = ['Stale', 'Needs Review'].includes(c.freshness);
    const target = system?.navigationTarget || (c.proofType === 'DERIVED' ? c.navigationTarget : 'readiness');
    add(stale ? 'stale' : 'evidence', system?.blockingReason || `${c.name}: ${c.blockingReasons[0] || 'Requirement incomplete'}`,
      SOURCES[target] ? target : 'readiness', system?.actionLabel || (stale ? 'Review evidence' : undefined), c.id);
  }
  if (g.currentStage > g.evidenceStage || g.repAssessmentStage > g.evidenceStage) {
    add('stage', `Stage alignment needs review. Current ${g.currentStage}, rep assessment ${g.repAssessmentStage}, evidence-supported ${g.evidenceStage}.`, 'readiness');
  }
  if (g.buyerCommitmentBlockingReason) add('gate', g.buyerCommitmentBlockingReason, 'readiness', 'Review Buyer Commitment');
  if (g.roiMaturityBlockingReason) add('roi', g.roiMaturityBlockingReason, 'calc', 'Review ROI inputs');
  if (['Missing', 'Unresolved'].includes(plan.level)) add('plan', plan.reasons[0], 'map', plan.level === 'Missing' ? 'Create Joint Project Plan' : 'Review Joint Project Plan');
  if (plan.overdue) add('overdue', `${plan.overdue} overdue plan milestones`, 'map', 'Review overdue milestones');
  if (plan.missingOwners || plan.missingDates || plan.level === 'Incomplete') add('plan', plan.reasons.at(-1), 'map', 'Review milestone owners and dates');
  for (const reason of stakeholders.reasons) add('stake', reason, 'stake');
  if (solutionFit.status === 'Unavailable' && g.currentStage >= 4) add('source', solutionFit.reasons[0], 'readiness', 'Review available Buyer Evidence');
  if (!['Ready to hand off', 'Not yet applicable', 'Unavailable'].includes(solutionFit.status)) add('fit', `Solution Fit: ${solutionFit.status}${solutionFit.reasons[2] ? ' · ' + solutionFit.reasons[2] : ''}`, 'solfit');
  if (g.currentStage >= 3 && !deal.closeDate && plan.level !== 'Unresolved') add('close', 'Target close date missing', 'map');
  if (deal.closeWindow === 'past') add('close', 'Target close date has passed', 'map');
  if (g.currentStage >= 4 && executive?.blockers.length) add('exec', executive.blockers[0].title, 'exec', 'Review Executive readiness');
  if (g.currentStage >= 4 && !executive) add('source', 'Executive readiness unavailable', 'exec');
  if (g.currentStage >= 3 && !(deal.roi.annualBenefit > 0) && !risks.some(r => r.kind === 'roi')) add('roi', deal.roi.nextRequirement || 'Quantified ROI benefit is missing', 'calc', 'Review ROI inputs');
  const age = Math.floor((now - new Date(deal.updatedAt)) / DAY);
  if (age > 30) add('activity', `No saved scenario update for ${age} days`, 'calc', 'Review scenario');
  return risks;
}

function priority(deal) {
  const g = deal.stageGovernance;
  if (!deal.active) return { level: 'No Intervention Needed', reasons: ['Closed opportunity'] };
  const immediate = g.alignmentRisk === 'Red' || deal.solutionFit.level === 'Critical Risk' || g.stageGap >= 2;
  const weekly = g.alignmentRisk==='Yellow' || g.blockingCriteria.length || g.roiMaturityBlockingReason
    || g.buyerCommitmentBlockingReason || g.freshnessSummary.stale || g.freshnessSummary.needsReview
    || deal.plan.overdue || ['High Risk','Critical Risk'].includes(deal.solutionFit.level)
    || deal.solutionFit.status==='Not started' || ['Critical','Missing','Weak','Unresolved'].includes(deal.stakeholders.level);
  const level = immediate ? 'Immediate Attention' : weekly ? 'Review This Week' : deal.risks.length ? 'Monitor' : 'No Intervention Needed';
  return { level, reasons: deal.health.reasons };
}

function projectDeal(context, { now = new Date(), today = portfolioDate(now), executiveSource, actions = [], includeCoaching = false } = {}) {
  const { sc, gov, plan, people, handoff, associations = {} } = context;
  const data = sc.data || {};
  const saved = isLegacyFinancialSnapshot(data)?scenarioFinancialSummary(data):null;
  const live = deriveStageReadiness(context, { now });
  const governance = liveReadinessSummary(live);
  const stage = governance.currentStage;
  const closeDate = normalizeDateOnly(plan?.target_close_date);
  const coaching = includeCoaching ? {
    roles: Object.fromEntries(['economic_buyer','champion','technical_buyer','influencer','blocker','end_user'].map(role => {
      const records = people.filter(person => person.role === role);
      return [role, records.some(person => person.engaged) ? 'Engaged' : records.length ? 'Mapped, engagement not established' :
        associations.stakeholderAssociation === 'unresolved' ? 'Unknown' : 'Missing'];
    }))
  } : null;
  let executive = null;
  if (executiveSource) {
    try { executive = executiveHealth(executiveSource, coaching); }
    catch (_) { /* One unverifiable story does not hide other saved facts. */ }
  }
  const deal = {
    id: sc.id, baseId: sc.base_id, version: sc.version, name: sc.name, company: sc.company, customerId: sc.customer_id,
    repId: sc.owner_id, rep: sc.rep || sc.owner_username, industry: sc.industry || data.industry || 'Not set',
    buyingStage: governance.outcome ? `Closed ${governance.outcome === 'won' ? 'Won' : 'Lost'}` : `Stage ${stage}`,
    active: stage < 7 && !governance.outcome, solution: sc.solution || data.solution || 'Not set', updatedAt: sc.updated_at,
    closeDate, closeWindow: closingWindow(closeDate, today),
    commercial: commercialValue(gov.opportunity_profile || {}, data.currency),
    roi: saved ? {annualBenefit:saved.annualCustomerBenefit,totalContractBenefit:saved.totalContractBenefit,
      totalContractInvestment:saved.modeledCustomerInvestment,contractNetBenefit:saved.netEconomicBenefit,
      contractRoi:saved.contractROI,contractNpv:saved.NPV,threeYearNpv:saved.threeYearNpv,fiveYearNpv:saved.fiveYearNpv,
      payback:saved.paybackMonths,contractMonths:saved.contractTermMonths,investment:saved.modeledCustomerInvestment,
      nextRequirement:live.roiMaturityDetails?.nextRequirement} : { annualBenefit: num(data.annualBenefit), totalContractBenefit: num(data.totalContractBenefit),
      totalContractInvestment: num(data.totalContractInvestment), contractNetBenefit: num(data.totalContractNetBenefit),
      contractRoi: num(data.totalContractRoi), contractNpv: num(data.totalContractNpv),
      payback: num(data.contractPayback ?? data.paybackFromSigning ?? data.payback), contractMonths: num(data.contractMonths),
      investment: num(data.totalContractInvestment), nextRequirement: live.roiMaturityDetails?.nextRequirement },
    plan: planHealth(plan, associations.planAssociation, stage, today),
    planRecord: plan ? { id: plan.id, title: plan.title, milestones: plan.milestones } : null,
    solutionFit: context.fitUnavailable ? {level:'Not Assessed',status:'Unavailable',reasons:['Solution Fit is outside the current scope']} : solutionFitHealth(handoff, stage),
    stakeholders: {...stakeholderHealth(people, associations.stakeholderAssociation, stage),
      navigationSafe: associations.stakeholderNavigationSafe===true},
    stakeholderRecords: people, actions, stageGovernance: governance, executive,
    evidence: { completed: live.currentStage?.done ?? null, total: live.currentStage?.required ?? null,
      freshness: governance.freshnessSummary, mandatoryGates: [governance.buyerCommitmentBlockingReason, governance.roiMaturityBlockingReason].filter(Boolean) }
  };
  deal.risks = executionRisks(deal, now);
  // Keep the management thresholds over the same governed signal families.
  // Additional rep actions (for example, a missing milestone owner) explain
  // what to do without creating another deal-health score.
  const signalCount = [
    governance.alignmentRisk==='Red' || governance.alignmentRisk==='Yellow',
    governance.blockingCriteria.length>0, !!governance.roiMaturityBlockingReason, !!governance.buyerCommitmentBlockingReason,
    governance.freshnessSummary.stale>0, governance.freshnessSummary.needsReview>0,
    ['Missing','Unresolved'].includes(deal.plan.level) || deal.plan.overdue>0,
    ['High Risk','Critical Risk'].includes(deal.solutionFit.level) || deal.solutionFit.status==='Not started',
    ['Critical','Missing','Weak','Developing','Unresolved'].includes(deal.stakeholders.level),
    (stage>=3 && !closeDate) || deal.closeWindow==='past',deal.risks.some(r=>r.kind==='activity')
  ].filter(Boolean).length;
  deal.health = {
    level: !deal.active ? 'Closed' : !live.currentStage || (stage >= 4 && (!executive || context.fitUnavailable)) ? 'Unknown' : signalCount >= 3 ? 'Stalled' : signalCount ? 'At Risk' : 'Healthy',
    reasons: deal.risks.length ? deal.risks.map(r => r.label) : ['Current data shows no material execution gaps']
  };
  deal.managementPriority = priority(deal);
  deal.missing = deal.risks.filter(r => ['plan', 'stake', 'fit', 'close', 'stage'].includes(r.kind)).map(r => r.label);
  if (coaching) {
    coaching.openCommitments = deal.plan.commitments.slice(0,24);
    coaching.scenarioUpdatedAt = sc.updated_at;
    coaching.evidenceUpdatedAt = gov.updated_at;
    deal.coaching = coaching;
  }
  return deal;
}

function queueOrder(a, b) {
  return priorityRank.indexOf(a.managementPriority.level) - priorityRank.indexOf(b.managementPriority.level)
    || Number(b.plan.overdue > 0) - Number(a.plan.overdue > 0)
    || b.stageGovernance.stageGap - a.stageGovernance.stageGap
    || compare(a.closeDate || '9999', b.closeDate || '9999')
    || compare(a.baseId || a.id, b.baseId || b.id);
}

function portfolio(deals, today, partial = []) {
  const active = deals.filter(d => d.active).sort(queueOrder);
  const windows = { '30': 0, '60': 0, '90': 0, beyond: 0, past: 0, undated: 0 };
  const commitments = { overdue: [], today: [], week: [], month: [] };
  let overdueDeals = 0;
  for (const deal of active) {
    windows[deal.closeWindow]++;
    if (deal.plan.overdue) overdueDeals++;
    for (const item of deal.plan.commitments) {
      const days = calendarDays(item.dueDate, today);
      if (days === null || days > 30) continue;
      const period = days < 0 ? 'overdue' : days === 0 ? 'today' : days <= 7 ? 'week' : 'month';
      commitments[period].push({ ...item, dealId: deal.id, company: deal.company, opportunity: deal.name });
    }
  }
  for (const items of Object.values(commitments)) items.sort((a, b) => compare(a.dueDate, b.dueDate) || compare(a.dealId, b.dealId) || compare(a.title, b.title));
  const queue = active.filter(d => d.risks.length > 0);
  return {
    today, partial, closing: windows, commitments,
    summary: { active: active.length, commercial: summarizeOpportunityValues(active), attention: queue.length,
      atRisk: active.filter(d => ['At Risk', 'Stalled'].includes(d.health.level)).length, closingSoon: windows['30'],
      overdue: commitments.overdue.length, overdueDeals },
    priorityIds: queue.map(d => d.id),
    deals: active.map(personalDeal)
  };
}

function personalDeal(d) {
  const {outcomeDetails,...stageGovernance}=d.stageGovernance;
  const {commitments,...plan}=d.plan;
  return {
    id:d.id,baseId:d.baseId,version:d.version,name:d.name,company:d.company,customerId:d.customerId,
    buyingStage:d.buyingStage,closeDate:d.closeDate,closeWindow:d.closeWindow,commercial:d.commercial,
    roi:{nextRequirement:d.roi.nextRequirement},plan,planId:d.planRecord?.id||null,solutionFit:d.solutionFit,
    stakeholders:d.stakeholders,stageGovernance,executive:d.executive,evidence:d.evidence,risks:d.risks,
    health:d.health,managementPriority:d.managementPriority,
    ...(d.coaching ? {coaching:d.coaching} : {})
  };
}

module.exports = { portfolioDate, calendarDays, closingWindow, planHealth, stakeholderHealth, solutionFitHealth, projectDeal, portfolio, queueOrder };
