/* ═══════════════════════════════════════════════════
   Cloud Inventory ROI Builder — app.js v5
   Core engine + integration of all 13 features
   ═══════════════════════════════════════════════════ */

/* ── Industry benchmark data ── */
/* IND (industry defaults) and COMP (competitor data) now live in
   industry-data.js, loaded before app.js — shared with the PDF print page. */

/* ════════════════════════════════════════
   Storage
   ════════════════════════════════════════ */
/* OVERLAP_METHOD + calcROI now provided by shared roi-engine.js */

/* ── Scenario in-memory cache ──────────────────────────────────────
   savedScenarios is populated from /api/scenarios on page load and
   after every save/delete. Features that read it (analytics, compare)
   always see a current snapshot.
   ────────────────────────────────────────────────────────────────── */
let savedScenarios = [];
let _scenariosLoading = false;
window._scenarioLoadResolved = false;
window._currentBuyCycleStage=2;
window._currentBuyCycleStageLabel='Stage 2 — Define Economic Consequences';
window._currentOpportunityOutcome=null;
window.getCurrentBuyCycleStage=()=>window._currentBuyCycleStage||2;
window.getCurrentBuyCycleStageLabel=()=>window._currentOpportunityOutcome&&window._currentBuyCycleStage===7?`Closed ${window._currentOpportunityOutcome==='won'?'Won':'Lost'}`:window._currentBuyCycleStageLabel;
function updateCurrentBuyCycleStageDisplay(saved=false){
  const label=document.getElementById('currentBuyCycleStageDisplay'),help=document.getElementById('currentBuyCycleStageHelp');
  if(label)label.textContent=window.getCurrentBuyCycleStageLabel();
  if(help)help.textContent=saved?'Governed through Buyer Evidence & Stage Readiness.':'New opportunities begin at Stage 2. Save the scenario to activate Buyer Evidence.';
}

async function fetchScenarios() {
  if (_scenariosLoading) return;
  _scenariosLoading = true;
  try {
    /* Admins see all users' scenarios so the customer → scenario lookup
       works across the whole team, not just their own deals. */
    const user    = window.ciAuth ? window.ciAuth.getUser() : {};
    const canViewTeam = (typeof clientHasRole==='function'&&clientHasRole(user,'admin','Admin')) || (user.roleKeys||[]).includes('sales_manager') || (user.roles||[]).some(r=>r==='Sales Leader'||r==='Sales Manager');
    const url     = canViewTeam ? '/api/scenarios?all=true' : '/api/scenarios';
    const resp = await apiFetch(url);
    if (!resp || !resp.ok) return;
    const rows = await resp.json();
    /* Normalise DB row shape to match the legacy shape used by features.js */
    savedScenarios = rows.map(normaliseRow);
    window._scenarioLoadResolved = true;
    updateSavedBadge();
    if (typeof renderListVersioned === 'function') renderListVersioned();
    else renderList();
    if (typeof refreshCalcScenarioPicker === 'function') refreshCalcScenarioPicker();
    window.maybeShowOnboarding?.();
    if(location.hash!=='#my-deals'&&!window._activeCustomerRestoreAttempted&&!window._calcScenarioId)window.restoreLastCustomerContext?.();
  } catch(e) {
    console.error('fetchScenarios error:', e.message);
  } finally {
    _scenariosLoading = false;
  }
}

/* Map DB column_case → camelCase used by the rest of the app */
function normaliseRow(r) {
  return {
    id:            r.id,
    baseId:        r.base_id,
    version:       r.version       || 1,
    isCurrent:     r.is_current    !== false,
    versionNote:   r.version_note  || '',
    name:          r.name,
    company:       r.company,
    industry:      r.industry,
    currentBuyCycleStage: Number(r.current_buy_cycle_stage||2),
    currentBuyCycleStageLabel: r.current_buy_cycle_stage_label || r.deal_stage || 'Stage 2 — Define Economic Consequences',
    repAssessedStage: Number(r.rep_assessed_stage||r.current_buy_cycle_stage||2),
    dealStage:     r.deal_stage,
    currency:      r.currency || 'USD',
    execAudience:  r.exec_audience || 'mixed',
    solution:      r.solution || 'cip',
    ownerUsername: r.owner_username,
    sharedWith:    r.shared_with   || [],
    date:          r.updated_at
      ? new Date(r.updated_at).toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric'})
      : '—',
    dateISO:       r.updated_at,
    annualBenefit: r.annual_benefit == null ? null : Number(r.annual_benefit),
    year1Benefit: r.year1_benefit == null ? null : Number(r.year1_benefit),
    historicalSnapshot: r.historical_financial_snapshot === true,
    modelVersion: r.model_version == null ? null : Number(r.model_version),
    roi:           r.roi == null ? null : Number(r.roi),
    npv3:          r.npv3 == null ? null : Number(r.npv3),
    npv5:          r.npv5 == null ? null : Number(r.npv5),
    payback:       r.payback !== null ? parseFloat(r.payback) : null,
    outcome:       r.buy_cycle_outcome || '',
    legacyOutcome: r.legacyOutcome || r.legacy_outcome || '',
    legacyOutcomeReason: r.legacyOutcomeReason || r.outcome_reason || '',
    realizedValue: r.realized_value !== null && r.realized_value !== undefined ? parseFloat(r.realized_value) : null,
    outcomeAt:     r.outcome_at || null,
    customerId:    r.customer_id || null,
    /* Compare receives explicit governed projections rather than the full
       scenario JSON. This keeps the list response small without losing the
       contract metrics and inputs the comparison UI needs. */
    totalContractBenefit: r.total_contract_benefit == null ? null : Number(r.total_contract_benefit),
    totalContractInvestment: r.total_contract_investment == null ? null : Number(r.total_contract_investment),
    totalContractNetBenefit: r.total_contract_net_benefit == null ? null : Number(r.total_contract_net_benefit),
    totalContractRoi: r.total_contract_roi == null ? null : Number(r.total_contract_roi),
    totalContractNpv: r.total_contract_npv == null ? null : Number(r.total_contract_npv),
    contractPayback: r.contract_payback == null ? null : Number(r.contract_payback),
    contractMonths: r.contract_months == null ? null : Number(r.contract_months),
    inputs: {
      invest: r.annual_subscription == null ? null : Number(r.annual_subscription),
      otc: r.one_time_costs == null ? null : Number(r.one_time_costs),
      revenue: r.revenue == null ? null : Number(r.revenue),
      users: r.users == null ? null : Number(r.users)
    }
  };
}

function isSavedLegacyEconomics(scenario) {
  return scenario?.historicalSnapshot===true||(scenario?.modelVersion>0&&scenario.modelVersion<28);
}

function savedContractNpvLabel(scenario) {
  return isSavedLegacyEconomics(scenario)&&scenario.totalContractNpv==null
    ? 'Unavailable' : moneyFull(scenario.totalContractNpv,scenario.currency);
}
function scenarioMatchesStageFilter(s,key){return !key||(key==='won'||key==='lost'?s.currentBuyCycleStage===7&&s.outcome===key:String(s.currentBuyCycleStage)===String(key));}
function scenarioStageDisplay(s){if(s.currentBuyCycleStage===7&&s.outcome)return `Closed ${s.outcome==='won'?'Won':'Lost'}`;const short={2:'Economic Consequences',3:'Funding',4:'Decision Criteria',5:'Evaluation',6:'Vendor Selection',7:'Closed'};return `Stage ${s.currentBuyCycleStage||2} · ${short[s.currentBuyCycleStage||2]}`;}

/* No-op stubs — keep callers working without errors */
function loadSaved()         { return []; }
function persistSaved(arr)   { savedScenarios = arr; updateSavedBadge(); }

/* ════════════════════════════════════════
   Navigation
   ════════════════════════════════════════ */
const ALL_TABS = ['calc','disc','comp','exec','proposal','coach','readiness','saved','compare','sensitivity','analytics','manager','mydeals','map','stake','solfit','admincustomers','admin','help','impact','profile'];

function switchTab(name, options = {}) {
  ALL_TABS.forEach(n => {
    const tab = document.getElementById('tab-' + n);
    const nav = document.getElementById('nav-' + n);
    if (tab) tab.classList.toggle('active', n === name);
    if (nav) nav.classList.toggle('active', n === name);
  });
  document.body.classList.toggle('impact-active', name === 'impact');
  if (name === 'comp') {
    syncCompDropdowns();
    if(options.portfolioBattlecard)window.openPortfolioBattlecard?.(options.portfolioBattlecard);
    else window.renderCompFilter?.();
  }
  if (name === 'exec')        renderExec();
  if (name === 'saved')       { renderList(); renderStageFilters(); }
  if (name === 'compare')     renderComparison();
  if (name === 'sensitivity') renderSensitivity();
  if (name === 'analytics')   renderAnalytics();
  if (name === 'manager' && typeof initSalesManagerDashboard === 'function') initSalesManagerDashboard();
  if (name === 'mydeals') {
    if(location.hash!=='#my-deals')history.replaceState(history.state,'','#my-deals');
    window.CIMyDeals?.open();
  } else {
    if(location.hash==='#my-deals')history.replaceState(history.state,'',location.pathname+location.search);
    window.CIMyDeals?.leave();
  }
  if (name === 'admin')       adminUnlocked && renderAdminEditor();
  if (name === 'coach')       renderDealCoach();
  if (name === 'readiness' && typeof renderBuyerReadiness === 'function') renderBuyerReadiness();
  if (name === 'disc' && typeof clearDiscNotif === 'function') clearDiscNotif();
  if (name === 'calc' && window._appliedValueDrafts) {
    Object.entries(window._appliedValueDrafts).forEach(([id,value]) => { const el=document.getElementById(id); if(el)el.value=value; });
    recalc?.();
    renderConfidence?.();
  }
  if (window.innerWidth <= 900) closeSidebar();
  trackEvent('tab_view', { tab: name });
}

function syncCompDropdowns() {
  const scenarioKey=window._calcScenarioId||window._calcLoadedScenarioMeta?.id||'unsaved';
  const savedProduct=(document.getElementById('solution')||{}).value||'cip';
  const productSelect=document.getElementById('compSolutionFilter');
  if(productSelect)productSelect.value=window.CICompetitiveContext?.resolve({scenarioKey,savedProduct,currentProduct:productSelect.value})||savedProduct;
  const cv = document.getElementById('competitor').value;
  const cs = document.getElementById('compSelect');
  if (cv && cs) cs.value = cv;
}
window.competitiveProductChanged=function(){
  const scenarioKey=window._calcScenarioId||window._calcLoadedScenarioMeta?.id||'unsaved';
  const selected=(document.getElementById('compSolutionFilter')||{}).value||'cip';
  window.CICompetitiveContext?.setOverride(scenarioKey,selected);
  window.renderCompFilter?.();
};

function toggleSidebar() {
  const sb = document.getElementById('sidebar');
  const ov = document.getElementById('sidebarOverlay');
  const open = sb.classList.toggle('open');
  ov.classList.toggle('open', open);
}
function closeSidebar() {
  document.getElementById('sidebar').classList.remove('open');
  document.getElementById('sidebarOverlay').classList.remove('open');
}
function toggleAcc(btn) {
  btn.classList.toggle('open');
  btn.nextElementSibling.classList.toggle('closed');
}

function expandAllCalcSections() {
  /* Open all closed accordions and hide the expand toggle */
  document.querySelectorAll('.accordion .acc-head:not(.open)').forEach(h => {
    h.classList.add('open');
    if (h.nextElementSibling) h.nextElementSibling.classList.remove('closed');
  });
  const row = document.getElementById('showAllSectionsRow');
  if (row) row.style.display = 'none';
}

/* ════════════════════════════════════════
   Toast
   ════════════════════════════════════════ */
let _toastTimer=null;
function showToast(msg) {
  if (window.AppAlerts) {
    const severity = window.AppAlerts.inferSeverity(msg);
    return window.AppAlerts[severity](msg, { persist: severity === 'warning' || severity === 'error' });
  }
  document.getElementById('toastMsg').textContent = msg;
  const t = document.getElementById('toast');
  t.classList.add('show');
  clearTimeout(_toastTimer);
  _toastTimer=setTimeout(() => t.classList.remove('show'), 4200);
}
function clearTransientNotices(){clearTimeout(_toastTimer);document.getElementById('toast')?.classList.remove('show');window.AppAlerts?.clearTransient();for(const id of ['confWarningBanner','unsavedBanner','pdfPopupFallback','pptxRetryNotice'])document.getElementById(id)?.remove();}
window.clearTransientNotices=clearTransientNotices;

function updateSavedBadge() {
  const b = document.getElementById('savedCount');
  if (b) b.textContent = savedScenarios.length;
}

/* ════════════════════════════════════════
   Industry defaults
   ════════════════════════════════════════ */
function applyDefaults() {
  const ind = document.getElementById('industry').value;
  if (typeof updateBenchmarkBanner === 'function') updateBenchmarkBanner();
  if (!ind) return;
  const d = IND[ind];

  // Industry selection updates benchmark labels and reference baseline/target
  // fields (otifTarget, invTurnsBenchmark — these are research data points a
  // rep would otherwise have to look up, not improvement-assumption inputs).
  // It does NOT pre-populate any improvement assumption field, including the
  // rate fields below — blank assumption inputs are treated as industry-
  // estimated in the model via metricPct() until rep/prospect data confirms
  // them, and the "Avg: X%" badge shows the benchmark as guidance only.
  const fallbackMap = {
    otifTarget:d.otifTarget,
    invTurnsBenchmark:d.invTurns
  };
  Object.entries(fallbackMap).forEach(([id,v]) => {
    const el=document.getElementById(id);
    if(el && !el.value) el.value=v;
  });

  const bmap = {
    b_labor:d.labor+'%', b_shrinkage:d.shrinkage+'%', b_carrying:d.carrying+'%',
    b_otif:d.otif+'%', b_it:d.it+'%', b_shrinkRate:d.shrinkRate+'%',
    b_carryRate:d.carryRate+'%', b_otifRisk:d.otifRisk+'%',
    b_otifBaseline:d.otifBaseline+'%', b_invTurns:d.invTurns+'x',
    b_downtime:(d.downtime||0)+'%', b_expedite:(d.expedite||0)+'%', b_count:(d.count||0)+'%',
    b_throughput:(d.throughput||0)+'%', b_accuracy:(d.accuracy||0)+'%',
    b_firstfix:(d.firstFix||0)+'%', b_utilization:(d.utilization||0)+'%', b_leakage:(d.leakage||0)+'%'
  };
  /* Map bench span IDs to BENCHMARK_CITATIONS keys so tooltips show source */
  const citMap = {
    b_shrinkRate:'shrinkRate', b_shrinkage:'mShrinkage', b_carryRate:'carryRate',
    b_carrying:'mCarrying', b_otifRisk:'otifRisk', b_otif:'mOtif',
    b_labor:'mLabor', b_invTurns:'invTurns'
  };
  Object.entries(bmap).forEach(([id,v]) => {
    const el = document.getElementById(id);
    if (!el) return;
    el.textContent = 'Avg: ' + v;
    const citKey = citMap[id];
    const cite = (typeof BENCHMARK_CITATIONS !== 'undefined') ? BENCHMARK_CITATIONS[citKey] : null;
    if (cite) {
      el.title = cite.note + '\nSource: ' + cite.source + ' (' + cite.year + ')';
      el.style.cursor = 'help';
      el.style.textDecoration = 'underline dotted';
    }
  });
  const badge = document.getElementById('benchBadge');
  if (badge) badge.style.display = 'inline-flex';
  renderProofPoints(ind);
  if (typeof renderCalcIndustryQuestions === 'function') renderCalcIndustryQuestions();
  if (typeof autoFlagIndustryEstimates === 'function') autoFlagIndustryEstimates();
  recalc();
  autoFlagConfidence();
}

/* ════════════════════════════════════════
   Discovery sync
   ════════════════════════════════════════ */
function syncDisc(discId, calcId) {
  const raw = document.getElementById(discId).value;
  const num = parseFloat(raw.replace(/[^0-9.]/g, ''));
  if (!isNaN(num) && num > 0) document.getElementById(calcId).value = num;
  recalc();
}

/* ════════════════════════════════════════
   Form values
   ════════════════════════════════════════ */
function g(id) {
  const el = document.getElementById(id);
  if (!el) return 0;
  /* Strip commas (from live thousands-formatting) and $ before parsing, so a
     displayed "27,000,000" reads as 27000000, not 27. */
  const raw = String(el.value).replace(/[$,\s]/g, '');
  return Math.max(0, parseFloat(raw) || 0);
}
function gs(id) { return document.getElementById(id)?.value || ''; }

function metricPct(id, industryKey) {
  const el = document.getElementById(id);
  const raw = el?.value;
  if (raw !== undefined && raw !== null && String(raw).trim() !== '') return Math.max(0, parseFloat(raw) || 0) / 100;
  const ind = gs('industry');
  const d = ind && IND[ind] ? IND[ind] : null;
  return d && d[industryKey] !== undefined ? d[industryKey] / 100 : 0;
}

function metricVal(id, industryKey) {
  const el = document.getElementById(id);
  const raw = el?.value;
  if (raw !== undefined && raw !== null && String(raw).trim() !== '') return Math.max(0, parseFloat(raw) || 0);
  const ind = gs('industry');
  const d = ind && IND[ind] ? IND[ind] : null;
  return d && d[industryKey] !== undefined ? d[industryKey] : 0;
}

window._roiModelVersion = Number(window._roiModelVersion) || 28;
window._explicitRecoveryInputs = Array.isArray(window._explicitRecoveryInputs) ? window._explicitRecoveryInputs : [];
function markExplicitRecovery(name){
  if(!window._explicitRecoveryInputs.includes(name)) window._explicitRecoveryInputs.push(name);
}
window.markExplicitRecovery=markExplicitRecovery;

function refreshRoiModelUpgradeControl(){
  const button=document.getElementById('roiModelUpgradeBtn');if(!button)return;
  button.style.display=window._calcScenarioId&&Number(window._roiModelVersion)<28?'inline-flex':'none';
}
function previewRoiModelUpgrade(){
  if(Number(window._roiModelVersion)>=28)return;
  if(window._currentOpportunityOutcome){showToast('Closed opportunities cannot be upgraded. Create a new active business case if new analysis is required.');return;}
  const prior=getVals(),snapshot=window._calcLoadedScenarioMeta?.savedLegacyEconomics;
  const legacy=snapshot||calcROI({...prior,modelVersion:Number(window._roiModelVersion)||27}),modern=calcROI({...prior,modelVersion:28});
  const currency=prior.currency||'USD',money=n=>new Intl.NumberFormat('en-US',{style:'currency',currency,maximumFractionDigits:0}).format(Number(n)||0);
  const wrap=document.createElement('div');wrap.className='modal-overlay open';wrap.id='roiUpgradeModal';
  wrap.innerHTML=`<div class="modal" role="dialog" aria-modal="true"><button class="modal-close" onclick="document.getElementById('roiUpgradeModal').remove()">✕</button><div class="modal-title">Preview ROI Model v2.8</div><p>This preview does not change the saved historical record. Upgrading creates a new scenario version.</p><table style="width:100%;margin:14px 0"><tr><th></th><th>Saved historical revision</th><th>Preview v2.8</th></tr><tr><td>Annual benefit</td><td>${money(legacy.annualBenefit)}</td><td>${money(modern.annualBenefit)}</td></tr><tr><td>Contract ROI</td><td>${legacy.totalContractRoi==null?'Not available':Math.round(legacy.totalContractRoi)+'%'}</td><td>${modern.totalContractRoi==null?'Not available':Math.round(modern.totalContractRoi)+'%'}</td></tr></table><p style="font-size:12px;color:var(--gray-500)">v2.8 applies contribution-margin service economics, accuracy calibration, and governed overlap rules. Review assumptions before saving.</p><div class="btn-row"><button class="btn btn-ghost" onclick="document.getElementById('roiUpgradeModal').remove()">Keep saved revision</button><button class="btn btn-primary" onclick="confirmRoiModelUpgrade()">Create v2.8 version</button></div></div>`;
  document.body.appendChild(wrap);
}
function confirmRoiModelUpgrade(){document.getElementById('roiUpgradeModal')?.remove();window._roiModelVersion=28;refreshRoiModelUpgradeControl();recalc();saveScenario();}
window.previewRoiModelUpgrade=previewRoiModelUpgrade;window.confirmRoiModelUpgrade=confirmRoiModelUpgrade;

function getVals() {
  const psvc = g('psvcCost'), hw = g('hwCost'), train = g('trainCost');
  const writeOffDollars = g('annualWriteOff');
  const inventoryVal    = g('inventoryValue');
  const shrinkRate      = metricPct('m_shrinkRate', 'shrinkRate');
  const effectiveShrinkBase = writeOffDollars > 0 ? writeOffDollars : inventoryVal * shrinkRate;
  const otifBaseline = g('otifBaseline');
  const otifTarget   = g('otifTarget');
  const invTurnsCurrent   = g('invTurnsCurrent');
  const invTurnsBenchmark = g('invTurnsBenchmark');
  // Implementation timeline & ramp
  const valueOrDefault = (id, fallback) => {
    const raw = document.getElementById(id)?.value;
    return raw === undefined || raw === null || String(raw).trim() === '' ? fallback : g(id);
  };
  const implMonths = Math.max(0, Math.min(18, valueOrDefault('implMonths', 3)));
  const ramp1 = Math.min(100, valueOrDefault('ramp1', 40)) / 100;
  const ramp2 = Math.min(100, valueOrDefault('ramp2', 75)) / 100;
  const ramp3 = Math.min(100, valueOrDefault('ramp3', 100)) / 100;

  const opportunityRaw=String(document.getElementById('opportunityValue')?.value||'').replace(/,/g,'').trim();
  const opportunityValue=opportunityRaw===''?null:Number(opportunityRaw);
  const storedOpportunityValue=window._opportunityValueOriginal;
  const opportunityValueCurrency=opportunityValue!==storedOpportunityValue
    ? ((typeof getCurrency==='function')?getCurrency():'USD')
    : (window._opportunityValueStoredCurrency||((typeof getCurrency==='function')?getCurrency():'USD'));
  return {
    name: gs('scenarioName') || 'Unnamed scenario',
    company: gs('companyName') || 'Prospect',
    rep: gs('repName'),
    industry: gs('industry'),
    competitor: gs('competitor') || gs('compSelect'),
    execAudience: gs('execAudience') || 'mixed',
    solution: gs('solution') || 'cip',
    currency: (typeof getCurrency === 'function') ? getCurrency() : 'USD',
    opportunityValue:Number.isFinite(opportunityValue)?opportunityValue:null,
    opportunityValueCurrency,
    revenue: g('revenue'), users: g('userCount'), labor: g('laborCost'),
    inventory: inventoryVal, itCost: g('itCost'), invest: g('invest'),
    contractMonths: Math.max(1, Math.min(60, valueOrDefault('contractMonths', 36))),
    psvc, hw, train, otc: psvc+hw+train,
    discRate: g('discRate')/100,
    mLabor: metricPct('m_labor','labor'), mShrinkage: metricPct('m_shrinkage','shrinkage'),
    mCarrying: metricPct('m_carrying','carrying'), mOtif: metricPct('m_otif','otif'), mIt: metricPct('m_it','it'),
    shrinkRate, carryRate: metricPct('m_carryRate','carryRate'), otifRisk: metricPct('m_otifRisk','otifRisk'),
    annualWriteOff: writeOffDollars, effectiveShrinkBase,
    otifBaseline, otifTarget,
    invTurnsCurrent, invTurnsBenchmark,
    /* ── v2.5 new calculation levers ── */
    modelVersion: Number(window._roiModelVersion) || 28,
    laborWastePct:       g('laborWastePct') / 100,  // measured productivity waste (Option B)
    currentAccuracy:     g('currentAccuracy'),        // measured inventory accuracy % (Option A)
    explicitRecoveryInputs: Array.isArray(window._explicitRecoveryInputs) ? window._explicitRecoveryInputs.slice() : [],
    /* ── Field inventory levers (opt-in) ── */
    /* The customer flag is the source of truth. The visible switch mirrors it;
       keeping this independent from the selected product prevents MEP/CIP from
       silently adding or removing value drivers. */
    hasFieldInventory:   window._hasFieldInventory === true,
    fieldInvValue:       g('fieldInvValue'),
    fieldLeakageRate:    g('fieldLeakageRate'),
    mFieldLeakage:       g('mFieldLeakage') / 100,
    fieldLocations:      g('fieldLocations'),
    fieldReconcileCost:  g('fieldReconcileCost'),
    fieldReconcilePerYr: g('fieldReconcilePerYr'),
    fieldReconcilePersonHours: g('fieldReconcilePersonHours'),
    mFieldCount:         g('mFieldCount') / 100,
    /* ── v2.6 WMS levers ── */
    ordersPerYr:         g('ordersPerYr'),
    costPerOrder:        g('costPerOrder'),
    pickRateGainPct:     g('pickRateGainPct') / 100,
    mThroughput:         metricPct('m_throughput', 'throughput'),
    orderErrorPct:       g('orderErrorPct') / 100,
    costPerError:        g('costPerError'),
    mAccuracy:           metricPct('m_accuracy', 'accuracy'),
    downtimeEventsYr:    g('downtimeEventsYr'),
    downtimeHrsPerEvent: g('downtimeHrsPerEvent'),
    downtimeCostPerHr:   g('downtimeCostPerHr'),
    mDowntime:           metricPct('m_downtime', 'downtime'),
    expediteSpendYr:     g('expediteSpendYr'),
    mExpedite:           metricPct('m_expedite', 'expedite'),
    servicePenaltyCostYr:g('servicePenaltyCostYr'),
    mServicePenalty:     metricPct('m_servicePenalty', 'servicePenalty'),
    lostSalesYr:         g('lostSalesYr'),
    contributionMarginPct:g('contributionMarginPct') / 100,
    repeatVisitsYr:      g('repeatVisitsYr'),
    costPerTruckRoll:    g('costPerTruckRoll'),
    mFirstFix:           metricPct('m_firstFix', 'firstFix'),
    countDaysYr:         g('countDaysYr'),
    countPeople:         g('countPeople'),
    mCount:              metricPct('m_count', 'count'),
    implMonths, ramp1, ramp2, ramp3,
    prospectLogoDataUrl: (typeof prospectLogoDataUrl !== 'undefined') ? prospectLogoDataUrl : null,
    confidence: (typeof confirmedFields !== 'undefined') ? [...confirmedFields] : []
  };
}

/* ════════════════════════════════════════
   ROI + NPV Engine
   ════════════════════════════════════════ */
/* calcROI is defined in src/shared/roi-engine.js (loaded before app.js) */

/* ════════════════════════════════════════
   Formatters
   ════════════════════════════════════════ */
/* fmt, fmtFull, fmtPct now live in format-utils.js (loaded before app.js),
   shared with narrative.js and the PDF print page. */
function rClass(n) { if (!n&&n!==0) return 'r-neu'; return n>0?'r-pos':n<0?'r-neg':'r-neu'; }
function lbClass(n) { return n>=0?'pos':'neg'; }

function renderSavedLegacyEconomics(snapshot) {
  const {currency,annualBenefit,year1Benefit,npv3,npv5,totalContractNpv,totalContractRoi,totalContractNetBenefit}=snapshot;
  const amount=value=>value==null?'Unavailable':moneyFull(value,currency);
  const roi=totalContractRoi==null?'Unavailable':fmtPct(totalContractRoi);
  const metric=(id,value)=>{
    const node=document.getElementById(id);
    if(node)node.textContent=value;
  };
  metric('lb-benefit',amount(annualBenefit));
  metric('lb-roi-label','Contract ROI');
  metric('lb-roi',roi);
  metric('lb-npv3',amount(totalContractNetBenefit));
  metric('lb-npv5',amount(totalContractNpv));
  const values=[['ROI Model',snapshot.modelVersion==null?'Unknown':'v'+(snapshot.modelVersion/10).toFixed(1)],['Saved annual benefit',amount(annualBenefit)],['Saved year-one benefit',amount(year1Benefit)],
    ['Contract term',snapshot.contractMonths==null?'Unavailable':snapshot.contractMonths+' months'],['Contract NPV',amount(totalContractNpv)],['Three-year NPV',amount(npv3)],['Five-year NPV',amount(npv5)],
    ['Contract ROI',roi]];
  const results=document.getElementById('roiGrid');
  if(results)results.innerHTML=values.map(([label,value])=>`<div class="result-card r-neu"><div class="r-label">${label}</div><div class="r-value">${value}</div></div>`).join('');
  const details=document.getElementById('contractEconomics');
  if(details)details.innerHTML='<p class="field-hint">Historical figures are shown as saved. Use Preview v2.8 upgrade to review a new calculation.</p>';
  const ramp=document.getElementById('rampPreview');
  if(ramp)ramp.innerHTML='';
  metric('implHint','Saved implementation inputs are shown above.');
  window.CIAppContext?.sync();
}

/* ════════════════════════════════════════
   Recalculate
   ════════════════════════════════════════ */
function recalc() {
  if (window._workspaceLoading) {
    const set=(id,value)=>{const node=document.getElementById(id);if(node)node.textContent=value;};
    ['lb-benefit','lb-roi','lb-npv3','lb-npv5'].forEach(id=>set(id,'—'));
    const grid=document.getElementById('roiGrid');if(grid)grid.innerHTML='<div class="empty-state"><p>Loading the customer’s authoritative scenario…</p></div>';
    return;
  }
  const v=getVals(), r=calcROI(v);
  const el=id=>document.getElementById(id);

  const activeCustomerId = window.currentScenarioCustomerId || window._currentCustomerId || window._activeCustomerMeta?.id || null;
  if (!activeCustomerId) {
    const lb=(id,value)=>{const node=el(id);if(node){node.textContent=value;node.className='lb-value r-neu';}};
    lb('lb-benefit','No business case'); lb('lb-roi','—'); lb('lb-npv3','—'); lb('lb-npv5','—');
    const roiLabel=el('lb-roi-label');if(roiLabel)roiLabel.textContent='Contract ROI';
    if(el('roiGrid'))el('roiGrid').innerHTML='<div class="empty-state"><p>Select or create a customer to begin a business case.</p></div>';
    if(el('contractEconomics'))el('contractEconomics').innerHTML='';
    window.CIAppContext?.sync();
    return;
  }

  if (typeof updateCompletenessMeter === 'function') updateCompletenessMeter();
  if (typeof renderAccuracySuggestion === 'function') renderAccuracySuggestion(v);

  el('totalOTC').textContent = fmtFull(v.otc);
  const snapshot=window._calcLoadedScenarioMeta?.savedLegacyEconomics;
  if(v.modelVersion<28&&snapshot&&window._calcScenarioId===snapshot.id){
    renderSavedLegacyEconomics(snapshot);
    if(typeof isGuidedOn==='function'&&isGuidedOn()&&typeof stampSectionNumbers==='function')stampSectionNumbers(true);
    return;
  }

  // Write-off baseline hint
  const woHint = el('writeOffHint');
  if (woHint) {
    if (v.annualWriteOff > 0) {
      const sourceState=typeof fieldStates!=='undefined'?fieldStates.annualWriteOff:null;
      const sourceLabel=sourceState==='confirmed_prospect'?'Prospect submitted':sourceState==='confirmed_customer'?'Customer revalidated':sourceState==='confirmed'?'Internally confirmed':sourceState==='estimated'?'Rep estimate':'Source not yet classified';
      woHint.textContent = `Using ${fmtFull(v.annualWriteOff)} — ${sourceLabel}`;
      woHint.style.color = ['confirmed_prospect','confirmed_customer'].includes(sourceState)?'var(--green)':'var(--amber)';
    } else if (v.inventory > 0) {
      woHint.textContent = `Derived: ${fmtFull(v.inventory)} × ${fmtPct(v.shrinkRate*100)} = ${fmtFull(v.effectiveShrinkBase)} — enter actual figure to improve accuracy`;
      woHint.style.color = 'var(--amber)';
    } else { woHint.textContent = ''; }
  }

  // Write-off savings live preview
  const shrinkPrev = el('shrinkSavPreview');
  if (shrinkPrev) shrinkPrev.textContent = r.shrinkSav > 0 ? `= ${fmtFull(r.shrinkSav)}/yr` : '';

  // OTIF gap preview
  const otifGap = el('otifGapPreview');
  if (otifGap) {
    if (v.otifBaseline > 0 && v.otifTarget > 0 && v.otifTarget > v.otifBaseline) {
      const gap = (v.otifTarget - v.otifBaseline).toFixed(1);
      otifGap.textContent = `+${gap} pp gap — using baseline/target method (${fmtFull(r.otifSav)}/yr)`;
    } else if (v.otifBaseline > 0) {
      otifGap.textContent = 'Enter target OTIF % to use gap method';
      otifGap.style.color = 'var(--amber)';
    } else {
      if (otifGap) otifGap.textContent = '';
    }
  }

  // Inventory turns insight panel
  const turnsPanel = el('turnsInsightPanel');
  if (turnsPanel) {
    if (v.invTurnsCurrent > 0 && v.invTurnsBenchmark > 0) {
      if (v.invTurnsCurrent < v.invTurnsBenchmark) {
        const dioProspect = Math.round(365 / v.invTurnsCurrent);
        const dioBenchmark = Math.round(365 / v.invTurnsBenchmark);
        turnsPanel.innerHTML = `
          <div class="turns-insight">
            <div class="turns-insight-icon">📦</div>
            <div>
              <div class="turns-insight-title">Working capital opportunity identified</div>
              <div class="turns-insight-body">At <strong>${v.invTurnsCurrent}× turns</strong> vs industry benchmark of <strong>${v.invTurnsBenchmark}×</strong>, the prospect holds <strong>${fmtFull(r.capitalFreed)}</strong> in excess inventory (${dioProspect} days on hand vs ${dioBenchmark}-day benchmark). Carrying cost on that excess: <strong>${fmtFull(r.turnsSav)}/yr</strong>. Improving velocity and visibility through Cloud Inventory can free this capital.</div>
            </div>
          </div>`;
      } else if (v.invTurnsCurrent >= v.invTurnsBenchmark) {
        turnsPanel.innerHTML = `<div class="turns-insight turns-insight-ok"><div class="turns-insight-icon">✓</div><div><strong>Turns at or above benchmark</strong> — no excess working capital identified from velocity gap. Strong operational baseline.</div></div>`;
      }
    } else { turnsPanel.innerHTML = ''; }
  }

  const lb=(id,val,cls)=>{ const e=el(id); if(!e)return; e.textContent=val; e.className='lb-value '+cls; };
  /* Gate the headline KPIs: they read $0 / 0% until a customer is selected AND
     meaningful inputs have been entered (or a saved scenario is loaded). This
     avoids showing live numbers for an empty, customer-less exploratory form. */
  const _companySelected = Boolean(activeCustomerId);
  const _hasInputs = (v.revenue>0 || v.users>0 || v.inventory>0 || v.labor>0 || v.invest>0 || v.otc>0);
  const _kpiLive = window._scenarioLoaded === true || (_companySelected && _hasInputs);
  if (!_kpiLive) {
    lb('lb-benefit', '—', lbClass(0));
    lb('lb-roi',     '—', lbClass(0));
    lb('lb-npv3',    '—', lbClass(0));
    lb('lb-npv5',    '—', lbClass(0));
  } else {
    lb('lb-benefit', fmt(r.annualBenefit), lbClass(r.annualBenefit));
    lb('lb-roi',     r.totalContractRoi===null?'—':fmtPct(r.totalContractRoi), lbClass(r.totalContractRoi));
    lb('lb-npv3',    fmt(r.totalContractNetBenefit), lbClass(r.totalContractNetBenefit));
    lb('lb-npv5',    fmt(r.totalContractNpv), lbClass(r.totalContractNpv));
    const roiLabel = el('lb-roi-label'); if (roiLabel) roiLabel.textContent = `Total ${r.contractMonths}-month ROI`;
  }
  window.CIAppContext?.sync();

  const paySignStr  = r.paybackFromSigning  === null ? '—' : r.paybackFromSigning  >= 60 ? '60+ mo' : r.paybackFromSigning.toFixed(1)  + ' mo';
  const payLiveStr  = r.paybackFromGoLive   === null ? '—' : r.paybackFromGoLive   >= 60 ? '60+ mo' : r.paybackFromGoLive.toFixed(1)   + ' mo';
  const year1Pct    = Math.round(r.year1Factor * 100);
  const rampNote    = v.implMonths > 0
    ? `Incl. ${v.implMonths}mo impl + ramp (${year1Pct}% of full year)`
    : year1Pct < 99 ? `Ramp-up applied (${year1Pct}% of full year)` : '';

  if (el('roiGrid')) el('roiGrid').innerHTML = `
    <div class="result-card r-hero"><div class="r-label">Annual benefit (steady-state)</div><div class="r-value">${fmtFull(r.annualBenefit)}</div></div>
    <div class="result-card ${rClass(r.netY1)}"><div class="r-label">Net benefit year 1${rampNote ? '<br><span style="font-size:10px;font-weight:400;opacity:.8">'+rampNote+'</span>' : ''}</div><div class="r-value">${fmtFull(r.netY1)}</div></div>
    <div class="result-card r-blue"><div class="r-label">Total ${r.contractMonths}-month contract ROI</div><div class="r-value">${fmtPct(r.totalContractRoi)}</div></div>
    <div class="result-card ${rClass(r.totalContractNetBenefit)}"><div class="r-label">Total contract net benefit</div><div class="r-value">${fmtFull(r.totalContractNetBenefit)}</div></div>
    <div class="result-card r-neu"><div class="r-label">Payback from signing</div><div class="r-value">${r.contractPayback===null?'Not in term':r.contractPayback.toFixed(1)+' mo'}</div></div>
    <div class="result-card ${rClass(r.totalContractNpv)}"><div class="r-label">Contract NPV (${fmtPct(v.discRate*100)})</div><div class="r-value">${fmtFull(r.totalContractNpv)}</div></div>
    <div class="result-card r-pos" title="Economic value of recovered capacity; cashable only when overtime, contractors, or headcount cost is avoided"><div class="r-label">Labor capacity value</div><div class="r-value">${fmtFull(r.laborSav)}</div></div>
    <div class="result-card r-pos" title="Write-off baseline (${fmtFull(v.effectiveShrinkBase)}) × ${fmtPct(v.mShrinkage*100)} reduction"><div class="r-label">Write-off reduction</div><div class="r-value">${fmtFull(r.shrinkSav)}</div></div>
    <div class="result-card r-pos" title="Incremental carrying-cost benefit after removing overlap with turns"><div class="r-label">Additional carrying-cost savings</div><div class="r-value">${fmtFull(r.carrySav)}</div></div>
    ${r.turnsSav > 0 ? `<div class="result-card r-pos" title="Annual carrying-cost avoidance on ${fmtFull(r.capitalFreed)} of working capital identified"><div class="r-label">Turns: annual carrying savings</div><div class="r-value">${fmtFull(r.turnsSav)}</div></div>` : ''}
    ${r.capitalFreed > 0 ? `<div class="result-card r-neu" title="Balance-sheet opportunity; not added directly to annual ROI"><div class="r-label">Working capital identified</div><div class="r-value">${fmtFull(r.capitalFreed)}</div></div>` : ''}
    <div class="result-card r-blue" title="${v.otifBaseline > 0 && v.otifTarget > 0 ? 'OTIF gap '+v.otifBaseline+'%→'+v.otifTarget+'% × revenue × improvement' : 'Revenue × at-risk % assumption'}"><div class="r-label">OTIF protection</div><div class="r-value">${fmtFull(r.otifSav)}</div></div>
    <div class="result-card r-pos"><div class="r-label">IT displaced</div><div class="r-value">${fmtFull(r.itSav)}</div></div>`;

  const contractEl = el('contractEconomics');
  if (contractEl && Array.isArray(r.contractYears)) {
    const heads = r.contractYears.map(y => `<th>Year ${y.year}${y.months<12?`<br><small>${y.months} months</small>`:''}</th>`).join('');
    const cells = (key, formatter, cls) => r.contractYears.map(y => `<td class="${cls?cls(y[key]):''}">${formatter(y[key])}</td>`).join('');
    contractEl.innerHTML = `<div class="contract-economics card">
      <div class="contract-summary-head"><div><div class="card-title">Complete ${r.contractMonths}-month contract economics</div><div class="field-hint">Annual, cumulative, and total-contract views use the same implementation and ramp assumptions.</div></div><div class="contract-term-pill">${r.contractMonths} months</div></div>
      <div class="contract-total-grid">
        <div><span>Total contract benefit</span><strong>${fmtFull(r.totalContractBenefit)}</strong></div>
        <div><span>Total investment</span><strong>${fmtFull(r.totalContractInvestment)}</strong></div>
        <div><span>Net economic benefit</span><strong>${fmtFull(r.totalContractNetBenefit)}</strong></div>
        <div class="contract-total-roi"><span>Total contract ROI</span><strong>${fmtPct(r.totalContractRoi)}</strong></div>
        <div><span>Payback</span><strong>${r.contractPayback===null?'Not achieved in term':r.contractPayback.toFixed(1)+' months'}</strong></div>
      </div>
      <div class="contract-table-wrap"><table class="contract-table"><thead><tr><th class="left">Annual economics</th>${heads}</tr></thead><tbody>
        <tr><td class="left">Gross benefit</td>${cells('grossBenefit',fmtFull)}</tr>
        <tr><td class="left">Investment</td>${cells('investment',fmtFull)}</tr>
        <tr><td class="left">Net benefit</td>${cells('netBenefit',fmtFull,x=>x>=0?'pos':'neg')}</tr>
        <tr><td class="left">Annual ROI</td>${cells('annualRoi',fmtPct)}</tr>
        <tr><td class="left">Payback status</td>${cells('paybackStatus',x=>x)}</tr>
      </tbody></table></div>
      <div class="contract-table-wrap"><table class="contract-table"><thead><tr><th class="left">Cumulative economics</th>${heads}</tr></thead><tbody>
        <tr><td class="left">Cumulative benefit</td>${cells('cumulativeBenefit',fmtFull)}</tr>
        <tr><td class="left">Cumulative investment</td>${cells('cumulativeInvestment',fmtFull)}</tr>
        <tr><td class="left">Cumulative net benefit</td>${cells('cumulativeNetBenefit',fmtFull,x=>x>=0?'pos':'neg')}</tr>
        <tr><td class="left">Cumulative ROI</td>${cells('cumulativeRoi',fmtPct)}</tr>
      </tbody></table></div>
    </div>`;
  }

  // Implementation hint — always show
  const implHint = el('implHint');
  if (implHint) {
    if (v.implMonths > 0) {
      const goLiveMonth = v.implMonths + 1;
      const governedPayback = r.contractPayback;
      const fromGoLive = governedPayback == null ? null : Math.max(0, governedPayback - Number(v.implMonths || 0));
      implHint.textContent = `Go-live month ${goLiveMonth}. Months 1–${v.implMonths}: ${fmtFull(0)} benefit. Payback from signing: ${governedPayback == null ? '—' : governedPayback.toFixed(1)+' mo'} (${fromGoLive == null ? '—' : fromGoLive.toFixed(1)+' mo from go-live'}).`;
      implHint.style.color = 'var(--blue)';
    } else {
      implHint.textContent = 'Set delivery months above 0 to account for implementation time before ROI begins.';
      implHint.style.color = 'var(--gray-400)';
    }
  }

  // Ramp preview bar
  const rampEl = el('rampPreview');
  if (rampEl && r.monthlyProfile) {
    const months = r.monthlyProfile.slice(0,12);
    rampEl.innerHTML = `
      <div class="ramp-bar-wrap">
        ${months.map(m => {
          const isPre = m.postGoLive <= 0;
          const pct   = Math.round(m.eff * 100);
          return `<div class="ramp-month" title="Month ${m.month}: ${isPre ? 'Implementation ('+fmtFull(0)+')' : pct+'% efficiency → '+fmtFull(m.benefit)+''}">
            <div class="ramp-fill" style="height:${isPre ? 0 : pct}%;background:${isPre ? '#E2E8F0' : pct===100 ? 'var(--green)' : 'var(--cyan)'}"></div>
            <div class="ramp-month-label">${m.month}</div>
          </div>`;
        }).join('')}
      </div>
      <div class="ramp-legend">
        <span style="color:var(--gray-400)">■ Implementation</span>
        <span style="color:var(--cyan)">■ Ramp-up</span>
        <span style="color:var(--green)">■ Full efficiency</span>
        <span style="margin-left:auto;font-weight:600;color:var(--navy)">Year 1 benefit: ${fmtFull(r.year1Benefit)} (${Math.round(r.year1Factor*100)}% of ${fmtFull(r.annualBenefit)})</span>
      </div>`;
  }

  if (typeof autoFlagConfidence === 'function') autoFlagConfidence();
  if (typeof renderConfidence  === 'function') renderConfidence();
  /* roiGrid was just rebuilt via innerHTML, which drops the guided number
     badge — restamp it if guided mode is active. */
  if (typeof isGuidedOn === 'function' && isGuidedOn() && typeof stampSectionNumbers === 'function') {
    stampSectionNumbers(true);
  }
}

/* ════════════════════════════════════════
   Competitive tab
   ════════════════════════════════════════ */
/* LEGACY_CURATED_COMPETITIVE_CONTENT compatibility renderer. Persistent
   competitive-intelligence-v662.js is the only active screen authority. */
function legacyRenderCompFilter() {
  /* Rebuild the competitor dropdown based on selected solution */
  const sol = (document.getElementById('compSolutionFilter') || {}).value || 'cip';
  const sel = document.getElementById('compSelect');
  if (!sel || typeof COMP === 'undefined') return;
  const prev = sel.value;
  sel.innerHTML = '<option value="">\u2014 Select competitor \u2014</option>';
  Object.entries(COMP).forEach(function([key, c]) {
    if (!c.solution || c.solution === sol) {
      const opt = document.createElement('option');
      opt.value = key;
      opt.textContent = c.name;
      sel.appendChild(opt);
    }
  });
  /* Restore previous selection if still valid */
  if (prev && sel.querySelector('option[value="' + prev + '"]')) {
    sel.value = prev;
  } else {
    sel.value = '';
  }
  legacyRenderComp();
}

function legacyRenderComp() {
  const key = (document.getElementById('compSelect') || {}).value || gs('compSelect') || gs('competitor');
  const el  = document.getElementById('compContent');
  const pdfBtn  = document.getElementById('compPdfBtn');
  const docxBtn = document.getElementById('compDocxBtn');

  if (!key) {
    if (el) el.innerHTML = '<div class="empty-state"><p>Select a competing solution above to load the battlecard and talking points.</p></div>';
    if (pdfBtn)  pdfBtn.style.display  = 'none';
    if (docxBtn) docxBtn.style.display = 'none';
    return;
  }

  const c = COMP[key];
  if (!c) return;
  /* Sync hidden competitor field used by exec view */
  const compHidden = document.getElementById('competitor');
  if (compHidden && gs('competitor') !== key) compHidden.value = key;
  if (pdfBtn)  pdfBtn.style.display  = 'inline-flex';
  if (docxBtn) docxBtn.style.display = 'inline-flex';

  const TALK_TRACKS = {
    sap:        '\u201cMost SAP shops we talk to are spending 20%+ of their WMS budget just keeping the system running \u2014 consultants, customizations, and upgrade projects that never quite end. Cloud Inventory gives you the same inventory control with zero ABAP and a fraction of the maintenance cost. Our last SAP displacement went live in 11 weeks.\u201d',
    rf:         '\u201cRF-gun systems were built for a world where warehouses didn\u2019t move. Your team is managing field inventory on clipboards and radio calls, which means your shrinkage numbers are really just guesses. We give you real-time visibility across every truck, van, and job site \u2014 same platform as the warehouse.\u201d',
    oracle:     '\u201cOracle WMS is a serious product, but it\u2019s engineered for Oracle shops. The moment you\u2019re connecting to a non-Oracle ERP or you want your field teams on mobile, the integration cost explodes. We\u2019re ERP-agnostic, API-first, and we deploy in months, not years.\u201d',
    excel:      '\u201cSpreadsheets are really a hidden cost center \u2014 we typically find $80K to $200K a year in labor waste just from reconciliation, write-offs, and the time it takes to answer \u2018where is this inventory right now?\u2019 The ROI math is usually under six months, which is why this tends to be an easy buy-in.\u201d',
    erp:        '\u201cERP inventory modules are great at recording transactions, but they\u2019re not designed for execution \u2014 no directed put-away, limited scanning, and zero support for field inventory. We sit on top of your ERP and handle the execution layer it was never built for.\u201d',
    mep_lowcode:'\u201cLow-code platforms give you a blank canvas \u2014 which sounds good until you realize someone has to build and maintain every single workflow. MEP is purpose-built for governed enterprise workflow mobilization. No-code configuration, offline-first, and ERP-connected out of the box. Most of our customers are live in weeks, not quarters.\u201d',
    mep_rfgen:  '\u201cRFgen is evaluated as a distinct product. Validate its current ERP, workflow, and offline capabilities from governed sources before positioning MEP.\u201d',
    mep_rfsmart:'\u201cRF-SMART is evaluated as a distinct product. Validate current product-specific evidence before positioning MEP.\u201d',
    other:      '\u201cMost WMS platforms were built to be configured once and frozen. If your business changes \u2014 new sites, new workflows, new ERP \u2014 you\u2019re back in a services engagement. We\u2019re no-code and cloud-native, so your team can adapt the system without calling us.\u201d'
  };
  const talk = TALK_TRACKS[key] || '';

  function esc(s) { return String(s||'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;'); }
  function listItems(arr) {
    return (arr||[]).map(function(x){ return '<li>' + esc(x) + '</li>'; }).join('');
  }

  /* Determine product label */
  const isMEP = c.solution === 'mep';
  const productLabel = isMEP ? 'Mobile Enterprise Platform (MEP)' : 'Cloud Inventory Platform (CIP)';

  el.innerHTML =
    '<div class="comp-card">'
    + '<div class="comp-card-head">'
    +   '<div>'
    +     '<span class="comp-card-name">' + esc(c.name) + '</span>'
    +     '<span class="comp-product-tag">' + esc(productLabel) + '</span>'
    +   '</div>'
    +   '<span class="comp-current-tag">Current solution</span>'
    + '</div>'
    + '<div class="comp-meta-strip">'
    +   '<div class="comp-meta-cell"><div class="comp-meta-lbl">Typical cost</div><div class="comp-meta-val">' + esc(c.cost) + '</div></div>'
    +   '<div class="comp-meta-cell"><div class="comp-meta-lbl">Time to value</div><div class="comp-meta-val">' + esc(c.time) + '</div></div>'
    +   '<div class="comp-meta-cell"><div class="comp-meta-lbl">Ongoing maintenance</div><div class="comp-meta-val">' + esc(c.maint) + '</div></div>'
    + '</div>'
    + '<div class="comp-battle-grid">'
    +   '<div class="comp-battle-col comp-pain-col">'
    +     '<div class="comp-battle-head">'
    +       '<div class="comp-battle-icon comp-battle-icon-pain">!</div>'
    +       '<div><div class="comp-battle-title">Pain points with ' + esc(c.name) + '</div>'
    +       '<div class="comp-battle-sub">What the prospect is living with today</div></div>'
    +     '</div>'
    +     c.pain.map(function(p){ return '<div class="comp-item"><div class="comp-dot comp-dot-pain">\u2715</div><div class="comp-item-text">' + esc(p) + '</div></div>'; }).join('')
    +   '</div>'
    +   '<div class="comp-battle-col comp-adv-col">'
    +     '<div class="comp-battle-head">'
    +       '<div class="comp-battle-icon comp-battle-icon-adv">\u2713</div>'
    +       '<div><div class="comp-battle-title">Why Cloud Inventory wins</div>'
    +       '<div class="comp-battle-sub">How we win this displacement</div></div>'
    +     '</div>'
    +     c.adv.map(function(a){ return '<div class="comp-item"><div class="comp-dot comp-dot-adv">\u2713</div><div class="comp-item-text">' + esc(a) + '</div></div>'; }).join('')
    +   '</div>'
    + '</div>'
    + '</div>'

    /* Discovery + context detail strip */
    + '<div class="comp-detail-grid">'
    +   (c.targetProfile ? '<div class="comp-detail-card"><div class="comp-detail-lbl">Target account profile</div><p class="comp-detail-text">' + esc(c.targetProfile) + '</p></div>' : '')
    +   (c.targetBuyers  ? '<div class="comp-detail-card"><div class="comp-detail-lbl">Target buyers</div><p class="comp-detail-text">' + esc(c.targetBuyers) + '</p></div>' : '')
    +   (c.compLandscape ? '<div class="comp-detail-card"><div class="comp-detail-lbl">Competitive landscape</div><p class="comp-detail-text">' + esc(c.compLandscape) + '</p></div>' : '')
    +   (c.compReframe   ? '<div class="comp-detail-card"><div class="comp-detail-lbl">Competitive reframe</div><p class="comp-detail-text">' + esc(c.compReframe) + '</p></div>' : '')
    + '</div>'

    /* Discovery questions */
    + ((c.discPrequalify||[]).length || (c.discQualify||[]).length ? '<div class="comp-disc-grid">'
    +   (c.discPrequalify ? '<div class="comp-disc-col"><div class="comp-disc-head">Discovery \u2014 prequalify</div><ul class="comp-disc-list">' + listItems(c.discPrequalify) + '</ul></div>' : '')
    +   (c.discQualify    ? '<div class="comp-disc-col"><div class="comp-disc-head">Discovery \u2014 qualify</div><ul class="comp-disc-list">' + listItems(c.discQualify) + '</ul></div>' : '')
    + '</div>' : '')

    /* Talk track */
    + (talk
      ? '<div class="comp-talk-track">'
        + '<div class="comp-talk-label">Talk track</div>'
        + '<div class="comp-talk-text" id="compTalkText">' + esc(talk) + '</div>'
        + '<button class="btn btn-ghost btn-sm" id="compTalkCopyBtn" onclick="_copyCompTalk()">Copy talk track</button>'
        + '</div>'
      : '');
}


function _copyCompTalk() {
  const el = document.getElementById('compTalkCopyBtn');
  const text = (document.getElementById('compTalkText') || {}).textContent || '';
  if (navigator.clipboard) navigator.clipboard.writeText(text).catch(function(){});
  if (el) {
    el.textContent = 'Copied!';
    el.style.color = 'var(--green)';
    setTimeout(function(){ el.textContent = 'Copy talk track'; el.style.color = ''; }, 2000);
  }
}

/* ════════════════════════════════════════
   Executive presentation
   ════════════════════════════════════════ */
/* ── Scenario comparison table helper ── */
/* ── Three Whys UI helpers (v5.5.1) ── */

function setExecAudience(chip, val) {
  /* Sync pill chips with the hidden select */
  document.querySelectorAll('.whys-aud-chip').forEach(function(c){ c.classList.remove('active'); });
  if (chip) chip.classList.add('active');
  const sel = document.getElementById('execAudience');
  if (sel) { sel.value = val; }
  if (typeof refreshExec === 'function') refreshExec();
}

function _whysUpdateComp() {
  const ids = ['why_act','why_ci','why_now'];
  const filled = ids.filter(function(id){
    const el = document.getElementById(id);
    return el && el.value.trim().length > 15;
  }).length;
  const pct = Math.round(filled / ids.length * 100);
  const fill = document.getElementById('whysCompFill');
  const pctEl = document.getElementById('whysCompPct');
  if (fill) fill.style.width = pct + '%';
  if (pctEl) pctEl.textContent = pct + '%';
}

function _whysMicToggle(fieldId, btnId) {
  /* Use existing SFDictation if available; otherwise degrade gracefully */
  const field = document.getElementById(fieldId);
  const btn   = document.getElementById(btnId);
  if (!field || !btn) return;
  if (typeof SFDictation !== 'undefined' && SFDictation.supported) {
    /* Ensure the field is enhanced (idempotent) then trigger click on its dictate-btn */
    SFDictation.enhance(field);
    const dictBtn = field.closest('.dictate-wrap') && field.closest('.dictate-wrap').querySelector('.dictate-btn');
    if (dictBtn) { dictBtn.click(); return; }
  }
  /* Fallback: toggle the visual state and show a toast */
  if (btn.classList.contains('dictating')) {
    btn.classList.remove('dictating');
  } else {
    btn.classList.add('dictating');
    if (typeof showToast === 'function') showToast('Voice input requires Chrome or Edge with microphone permission.');
    setTimeout(function(){ btn.classList.remove('dictating'); }, 2000);
  }
}

function _execPopulateSidebar(valueRows, annualBenefit) {
  /* Value breakdown sidebar card */
  const bodyEl   = document.getElementById('execSideBreakdown');
  const totalEl  = document.getElementById('execSideTotal');
  const totalVal = document.getElementById('execSideTotalVal');
  if (bodyEl && valueRows && valueRows.length > 0) {
    const maxVal = Math.max.apply(null, valueRows.map(function(r){ return r.val; }).concat([1]));
    const colors = ['#0089A6','#2E7D32','#12786F','#A6791E','#6A4C93','#45688A'];
    bodyEl.innerHTML = valueRows.map(function(row, i) {
      return '<div class="exec-side-bar-row">'
        + '<span class="exec-side-bar-lbl">' + (row.label.length > 16 ? row.label.slice(0,16) + '…' : row.label) + '</span>'
        + '<div class="exec-side-bar-track"><div class="exec-side-bar-fill" style="width:' + Math.round(row.val/maxVal*100) + '%;background:' + (colors[i]||colors[0]) + ';"></div></div>'
        + '<span class="exec-side-bar-val">' + (typeof fmtFull === 'function' ? fmtFull(row.val) : '$-') + '</span>'
        + '</div>';
    }).join('');
    if (totalEl) totalEl.style.display = 'flex';
    if (totalVal) totalVal.textContent = typeof fmtFull === 'function' ? fmtFull(annualBenefit) : '';
  }

  /* Sync completeness bar on render */
  _whysUpdateComp();
}

function showExecutiveValueStoryUnavailable() {
  const el=document.getElementById('execDoc');
  if(el)el.innerHTML='<div class="card executive-story-error"><h2>Executive Value Story unavailable</h2><p>The governed Executive Value Story could not be loaded. Customer output is unavailable until the authoritative service is restored.</p><div class="btn-row"><button class="btn btn-primary" onclick="window.renderExec?.()">Retry</button><button class="btn btn-ghost" onclick="switchTab(\'calc\')">Return to ROI</button></div></div>';
}

/* ════════════════════════════════════════
   Save / Load / Delete  —  DB-backed
   ════════════════════════════════════════ */
async function saveScenario() {
  const v = getVals(), r = calcROI(v);

  const missingCompany  = !v.company || !v.company.trim() || v.company.trim() === 'Prospect';
  const missingScenario = !v.name    || !v.name.trim()    || v.name.trim() === 'Unnamed scenario';
  if (missingCompany || missingScenario) {
    const missing = [];
    if (missingCompany)  missing.push('Company name');
    if (missingScenario) missing.push('Scenario name');
    showToast('⚠️ Required: ' + missing.join(' and ') + ' must be entered before saving.');
    if (missingCompany)  { const el=document.getElementById('companyName');  if(el){el.style.borderColor='var(--red)';el.focus();setTimeout(()=>{el.style.borderColor='';},3000);} }
    if (missingScenario) { const el=document.getElementById('scenarioName'); if(el){el.style.borderColor='var(--red)';if(!missingCompany)el.focus();setTimeout(()=>{el.style.borderColor='';},3000);} }
    return;
  }
  if (!v.revenue && !v.inventory && !v.users) { showToast('Add some inputs before saving.'); return; }

  const dataBlob = {
    ...v,
    /* Three Whys are edited on the Exec view but aren't part of getVals(), so
       capture them here — otherwise Save (incl. the Exec view's Save button)
       would silently drop exec-view narrative edits. */
    threeWhysAct: document.getElementById('why_act') ? document.getElementById('why_act').value : (typeof threeWhys !== 'undefined' ? threeWhys.act : ''),
    threeWhysCi:  document.getElementById('why_ci')  ? document.getElementById('why_ci').value  : (typeof threeWhys !== 'undefined' ? threeWhys.ci : ''),
    threeWhysNow: document.getElementById('why_now') ? document.getElementById('why_now').value : (typeof threeWhys !== 'undefined' ? threeWhys.now : ''),
    threeWhysMeta: typeof threeWhysMeta !== 'undefined' ? threeWhysMeta : {},
    fieldStates:        typeof fieldStates !== 'undefined' ? { ...fieldStates } : {},
    fieldProvenance:    typeof fieldProvenance !== 'undefined' ? { ...fieldProvenance } : {},
    annualBenefit:      r.annualBenefit,
    roi:                r.roi,
    npv3:               r.npv3,
    npv5:               r.npv5,
    payback:            r.payback,
    paybackFromSigning: r.paybackFromSigning,
    year1Benefit:       r.year1Benefit,
    contractMonths:     r.contractMonths,
    contractYears:      r.contractYears,
    totalContractBenefit: r.totalContractBenefit,
    totalContractInvestment: r.totalContractInvestment,
    totalContractNetBenefit: r.totalContractNetBenefit,
    totalContractRoi:   r.totalContractRoi,
    totalContractNpv:   r.totalContractNpv,
    contractPayback:    r.contractPayback
  };

  const existing = savedScenarios.find(s => s.company === v.company && s.name === v.name && s.isCurrent);
  if (existing && !document.getElementById('saveVersionModal')) {
    showSaveVersionDialog(v, r, existing.baseId, (existing.version || 1) + 1);
    return;
  }

  await _doSave(v, dataBlob, existing ? existing.baseId : null, '');
}

async function _doSave(v, dataBlob, baseId, note) {
  if (window._scenarioSaveInFlight) { showToast('Save already in progress.'); return null; }
  const workspace = window.CIWorkspaceContext;
  const saveWorkspace = workspace?.capture();
  const sourceScenarioId = window._calcScenarioId;
  const sourceCustomerId = window.currentScenarioCustomerId || window._activeCustomerMeta?.id || window._currentCustomerId;
  const stillSavingThisWorkspace = () =>
    (!saveWorkspace || workspace.isCurrent(saveWorkspace)) &&
    window._calcScenarioId === sourceScenarioId &&
    (window.currentScenarioCustomerId || window._activeCustomerMeta?.id || window._currentCustomerId) === sourceCustomerId;
  window._scenarioSaveInFlight = true;
  const saveButtons = document.querySelectorAll('#calcSaveBtn, #saveVersionModal button.btn-primary');
  saveButtons.forEach(button => { button.disabled = true; });
  try {
    const resp = await apiFetch('/api/scenarios', {
      method: 'POST',
      body: JSON.stringify({
        name:         v.name,
        company:      v.company,
        data:         dataBlob,
        industry:     v.industry     || null,
        execAudience: v.execAudience || 'mixed',
        solution:     v.solution     || 'cip',
        opportunityValue: v.opportunityValue,
        opportunityValueCurrency: v.opportunityValueCurrency || v.currency,
        versionNote:  note           || null,
        baseId:       baseId         || null
      })
    });
    if (!resp || !resp.ok) {
      const err = resp ? await resp.json() : { error: 'Network error' };
      if (stillSavingThisWorkspace()) showToast('Save failed: ' + (err.error || 'Unknown error'));
      return null;
    }
    const saved = await resp.json();
    if (!stillSavingThisWorkspace()) return saved;
    const savedCustomerId = saved.customer_id || saved.customerId || sourceCustomerId || null;
    window._opportunityValueOriginal=saved.opportunityProfile?.estimatedOpportunityValue??v.opportunityValue??null;
    window._opportunityValueStoredCurrency=saved.opportunityProfile?.currency||v.opportunityValueCurrency||v.currency;
    /* Saving creates a new immutable version. Subsequent Executive View
       autosaves must target that new current row, not the version just left. */
    window._calcScenarioId = saved.id;
    window._calcLoadedScenarioMeta = {
      id:saved.id,
      baseId:saved.baseId||baseId||saved.id,
      customerId:savedCustomerId,
      name:saved.name||v.name,
      version:Number(saved.version||1),
      isCurrent:true,
      canSaveVersion:true
    };
    window._appliedValueDrafts = {};
    window._scenarioLoaded = true;
    window.invalidateExecutiveValueStory?.();
    if (saved.data && typeof loadFromObject === 'function') {
      window._roiModelVersion = Number(saved.data.modelVersion) || 28;
      window._explicitRecoveryInputs = Array.isArray(saved.data.explicitRecoveryInputs) ? saved.data.explicitRecoveryInputs.slice() : [];
      window._loadingScenarioCurrency = true;
      loadFromObject(saved.data);
      window._loadingScenarioCurrency = false;
      recalc();
    }
    if (savedCustomerId && saved.id) {
      window.CIWorkspaceContext?.commit(saveWorkspace,{customerId:savedCustomerId,scenarioId:saved.id});
      window.persistActiveCustomerContext?.({id:savedCustomerId,name:saved.company||v.company},saved.id);
    }
    showToast(`Saved v${saved.version} — "${saved.name}"`);
    /* Only now — after a confirmed successful save — is the form clean. */
    if (typeof clearAllWorkingDirty === 'function') clearAllWorkingDirty();
    else if (typeof clearCalcDirty === 'function') clearCalcDirty();
    trackEvent('scenario_saved', { company: v.company, version: saved.version });
    await fetchScenarios();
    if ((!saveWorkspace || workspace.isCurrent(saveWorkspace)) && window._calcScenarioId === saved.id &&
        typeof refreshCalcScenarioPicker === 'function') refreshCalcScenarioPicker();
    return saved;
  } catch(e) {
    console.error('_doSave error:', e.message);
    if (stillSavingThisWorkspace()) showToast('Save failed — check your connection.');
    return null;
  } finally {
    window._scenarioSaveInFlight = false;
    if ((!saveWorkspace || workspace.isCurrent(saveWorkspace)) &&
        (window.currentScenarioCustomerId || window._activeCustomerMeta?.id || window._currentCustomerId) === sourceCustomerId) {
      saveButtons.forEach(button => { button.disabled = false; });
    }
  }
}

async function loadScenario(id, options = {}) {
  try {
    window._workspaceLoading = true;
    if (!options.discardWorkingChanges) window._appliedValueDrafts = {};
    /* Finish any pending narrative write against the scenario being left
       before changing the active scenario id. */
    if (!options.discardWorkingChanges && window._calcScenarioId && typeof persistThreeWhys === 'function') {
      if (!await persistThreeWhys({onlyIfDirty:true})) { window._workspaceLoading=false; showToast('Narrative could not be saved. Retry or discard the pending edit.'); return false; }
    }
    const workspaceToken = options.workspaceToken || window.CIWorkspaceContext?.begin({
      customerId: options.customerId || null,
      scenarioId: id
    });
    const workspaceCurrent = () => !workspaceToken || window.CIWorkspaceContext?.isCurrent(workspaceToken);
    if (!workspaceCurrent()) return false;
    if (typeof clearProposalContext === 'function') clearProposalContext();
    let scenario = savedScenarios.find(x => x.id === id);
    let inputs   = null;
    let fullData = null;
    /* Scenario selection must load the authoritative server record rather
       than a possibly stale in-memory copy from an earlier customer view. */
    const resp = await apiFetch('/api/scenarios/' + id);
    if (!workspaceCurrent()) return false;
    if (!resp || !resp.ok) { window._workspaceLoading=false; showToast('The requested saved revision is unavailable or access was denied.'); return false; }
    fullData = await resp.json();
    if (!workspaceCurrent()) return false;
    if (options.expectedCustomerId && String(fullData.customer_id || '') !== String(options.expectedCustomerId)) {
      window._workspaceLoading = false;
      return false;
    }
    inputs = fullData.data;
    window._roiModelVersion = Number(inputs && inputs.modelVersion) || 27;
    window._explicitRecoveryInputs = Array.isArray(inputs && inputs.explicitRecoveryInputs) ? inputs.explicitRecoveryInputs.slice() : [];
    window._currentBuyCycleStage=Number(fullData.currentBuyCycleStage||fullData.current_buy_cycle_stage||2);
    window._currentBuyCycleStageLabel=fullData.currentBuyCycleStageLabel||fullData.deal_stage||'Stage 2 — Define Economic Consequences';
    window._currentOpportunityOutcome=fullData.buy_cycle_outcome||null;
    updateCurrentBuyCycleStageDisplay(true);
    if (scenario) scenario.inputs = inputs;
    await fetchScenarios();
    if (!workspaceCurrent()) return false;
    if (!inputs) { window._workspaceLoading=false; showToast('Scenario data not found.'); return false; }
    if (options.discardWorkingChanges) window.clearAllWorkingDirty?.();
    /* Establish scenario identity and its customer-level feature flags before
       loadFromObject recalculates ROI. Previously the prior customer's flag
       could be used for that first calculation; a later product selection then
       exposed the corrected number and looked like the product changed ROI. */
    window._calcScenarioId = id;
    window._calcLoadedScenarioMeta = {
      id,
      baseId: fullData.base_id || scenario?.baseId || id,
      customerId: fullData.customer_id || scenario?.customerId || null,
      name: fullData.name || inputs.name || scenario?.name || 'Untitled',
      version: Number(fullData.version || scenario?.version || 1),
      isCurrent: fullData.is_current !== false,
      canSaveVersion: fullData.canSaveVersion === true,
      savedLegacyEconomics: isSavedLegacyEconomics(normaliseRow(fullData))?normaliseRow(fullData):null
    };
    const cid = (fullData && fullData.customer_id)
             || (scenario && scenario.customerId)
             || (inputs && inputs.customerId)
             || null;
    if (typeof loadFieldInventoryFlag === 'function') {
      if (cid) await loadFieldInventoryFlag(cid);
      else {
        window._hasFieldInventory = inputs.hasFieldInventory === true;
        if (typeof applyFieldInventoryState === 'function') applyFieldInventoryState(window._hasFieldInventory);
      }
    }
    if (!workspaceCurrent()) return false;
    window._loadingScenarioCurrency=true;
    if (typeof loadFromObject === 'function') loadFromObject(inputs);
    window._loadingScenarioCurrency=false;
    window._workspaceLoading=false;
    recalc();
    const profile=fullData.opportunityProfile||{};
    const opportunity=document.getElementById('opportunityValue');
    if(opportunity)opportunity.value=profile.estimatedOpportunityValue??'';
    window._opportunityValueOriginal=profile.estimatedOpportunityValue??null;
    window._opportunityValueStoredCurrency=profile.currency||inputs.currency||'USD';
    if(typeof updateOpportunityValueCurrencyDisplay==='function')updateOpportunityValueCurrencyDisplay();
    window._scenarioLoaded = true;
    refreshRoiModelUpgradeControl();
    if (typeof refreshCalcScenarioPicker === 'function') refreshCalcScenarioPicker();
    /* Remember which customer this scenario belongs to, so the Solution Fit
       tab can attach to it. */
    window.currentScenarioCustomerId = cid;
    window._sfSelectedCustomerId = cid;
    window._currentCustomerId = cid;
    if (typeof refreshCalcScenarioPicker === 'function') refreshCalcScenarioPicker();
    if (workspaceToken && !window.CIWorkspaceContext?.commit(workspaceToken,{customerId:cid,scenarioId:id})) return false;
    window.persistActiveCustomerContext?.({id:cid,name:fullData.company||inputs.company||scenario?.company||''},id);
    if(cid&&(!window._activeCustomerMeta||window._activeCustomerMeta.id!==cid)){
      try{const mr=await apiFetch('/api/customer-switcher?customerId='+encodeURIComponent(cid)+'&state=all&limit=1');if(mr&&mr.ok){const md=await mr.json();if(!workspaceCurrent())return false;window._activeCustomerMeta=(md.items||[])[0]||null;window.applyCustomerPermissionMode?.(window._activeCustomerMeta);}}catch(_){}
    }
    /* Reset + reattach discovery session to THIS scenario — prevents a
       prospect link from a previously-loaded customer being reused.    */
    if (typeof resetDiscoveryForScenario === 'function') await resetDiscoveryForScenario(id);
    if (!workspaceCurrent()) return false;
    if (typeof loadAuthoritativeProposal === 'function') await loadAuthoritativeProposal(id);
    if (!workspaceCurrent()) return false;
    if (typeof renderProofPoints === 'function') await renderProofPoints(inputs.industry);
    if (!workspaceCurrent()) return false;
    showToast('Loaded — "' + (scenario?.name || inputs.name || 'scenario') + '"');
    const targetTab = options.preserveWorkspace ? (options.targetTab || 'calc') : 'calc';
    switchTab(targetTab,{portfolioBattlecard:options.portfolioBattlecard});
    trackEvent('scenario_loaded', { company: inputs.company || '' });
    return true;
  } catch(e) {
    window._workspaceLoading=false;
    console.error('loadScenario error:', e.message);
    showToast('Failed to load scenario.');
    return false;
  }
}
window.loadScenario = loadScenario;

async function deleteScenario(id) {
  const s = savedScenarios.find(x => x.id === id);
  if (!s) return;
  /* Optimistic: hide from the list now, defer the real delete for the undo window. */
  const doDelete = async () => {
    try {
      const resp = await apiFetch('/api/scenarios/' + id, { method: 'DELETE' });
      if (!resp || !resp.ok) { showToast('Delete failed.'); await fetchScenarios(); return; }
      compareIds.delete(id);
      await fetchScenarios();
    } catch(e) { showToast('Delete failed — check your connection.'); await fetchScenarios(); }
  };
  if (typeof undoableAction === 'function') {
    /* Visually remove the row immediately; restore on undo. */
    const row = document.querySelector(`[data-scenario-id="${id}"]`);
    if (row) row.style.display = 'none';
    undoableAction(`Deleted "${s.name}"`, doDelete, () => { if (row) row.style.display = ''; });
  } else {
    if (!confirm('Delete "' + s.name + '"?')) return;
    await doDelete(); showToast('Deleted.');
  }
}

/* ════════════════════════════════════════
   Scenario list render (base version)
   Full version with grouping is in versioning.js
   ════════════════════════════════════════ */
function renderList() {
  const el = document.getElementById('scenarioList');
  if (!el) return;
  const current = savedScenarios.filter(s => s.isCurrent !== false);
  const filtered = current.filter(s => scenarioMatchesStageFilter(s,stageFilter));

  if (!filtered.length) {
    el.innerHTML = '<div class="empty-state"><p>No scenarios saved yet. Build one in the Calculator.</p></div>';
    renderStageFilters();
    return;
  }

  const initials    = n => n.trim().split(/\s+/).map(w=>w[0]).slice(0,2).join('').toUpperCase()||'?';
  const payStr      = pb => pb===null?'—':pb>=60?'60+mo':pb.toFixed(1)+'mo';
  const me          = window.ciAuth ? window.ciAuth.getUser() : {};

  el.innerHTML = `<ul class="scenario-list">${filtered.map(s => {
    const isShared = Boolean(s.ownerUsername && s.ownerUsername !== me.username);
    return `
    <li class="scenario-item">
      <label class="compare-check"><input type="checkbox" ${compareIds.has(String(s.id))?'checked':''} onchange="toggleCompare('${s.id}')"/></label>
      <div class="scenario-avatar">${initials(s.company||s.name)}</div>
      <div class="scenario-info">
        <div class="scenario-name">${s.name}
          <span class="version-badge">v${s.version||1}</span>
          ${s.ownerUsername && s.ownerUsername !== me.username ? `<span class="shared-badge">shared by ${s.ownerUsername}</span>` : ''}
        </div>
        <div class="scenario-meta">${s.company}${s.industry&&IND[s.industry]?' · '+IND[s.industry].label:''} · ${s.date} · Payback: ${payStr(s.payback)}</div>
        <span class="stage-pill">${scenarioStageDisplay(s)}</span>
      </div>
      <div class="scenario-kpis">
        <div class="sk-main">${moneyFull(s.annualBenefit, s.currency)}/yr</div>
        <div class="sk-sub">${fmtPct(s.totalContractRoi ?? (isSavedLegacyEconomics(s)?null:s.roi))} contract ROI · Contract NPV: ${savedContractNpvLabel(s)}${isSavedLegacyEconomics(s)&&s.npv5!=null?' · Five-year NPV: '+moneyFull(s.npv5,s.currency):''}</div>
      </div>
      <div class="scenario-actions">
        <button class="btn btn-ghost btn-sm" onclick="loadScenario('${s.id}')">Load</button>
        <button class="btn btn-ghost btn-sm" onclick="generateShareURLFromScenario('${s.id}')" title="Copy share link">🔗</button>
        ${!isShared ? `<button class="btn btn-ghost btn-sm" onclick="openShareModal('${s.id}','${s.name.replace(/'/g,"\\'")}')" title="Share with team">Share</button>` : ''}
        <button class="btn btn-danger btn-sm" onclick="deleteScenario('${s.id}')">Delete</button>
      </div>
    </li>`;}).join('')}
  </ul>
  ${compareIds.size>=2?`<div class="compare-cta"><button class="btn btn-primary" onclick="switchTab('compare')">Compare ${compareIds.size} scenarios →</button></div>`:''}`;
  renderStageFilters();
}

async function generateShareURLFromScenario(id) {
  return shareBusinessCase(id);
}

/* ════════════════════════════════════════
   Clear form
   ════════════════════════════════════════ */
/* ── Option A: accuracy-gap → suggested recovery % ──
   The internal modeling target is 99.5%. The gap (target − current) is mapped to
   a suggested shrink/carrying recovery %. This SUGGESTS only — the rep must
   click Apply; nothing is silently overwritten.                          */
const ACCURACY_MODEL_TARGET = 99.5;
function computeAccuracyRecovery(currentAccuracy) {
  if (!currentAccuracy || currentAccuracy <= 0 || currentAccuracy >= ACCURACY_MODEL_TARGET) return null;
  const gap = ACCURACY_MODEL_TARGET - currentAccuracy;           // percentage points
  /* Map gap → recovery %: each point of gap ≈ 5% recoverable, capped at 60%.
     e.g. 92% accuracy → 7.5pt gap → ~38% suggested recovery.             */
  const suggested = Math.min(60, Math.round(gap * 5));
  return suggested > 0 ? suggested : null;
}
function renderAccuracySuggestion(v) {
  const box = document.getElementById('accuracySuggestion');
  if (!box) return;
  const rec = computeAccuracyRecovery(v.currentAccuracy);
  if (rec === null) { box.style.display = 'none'; return; }
  box.style.display = 'block';
  box.innerHTML =
    `<span>Prospect accuracy <strong>${v.currentAccuracy}%</strong> → internal-model recovery ` +
    `<strong>${rec}%</strong> for shrink &amp; carrying.</span> ` +
    `<button type="button" class="btn btn-ghost btn-sm" onclick="applyAccuracySuggestion(${rec})">Apply</button>`;
}
function applyAccuracySuggestion(rec) {
  ['m_shrinkage','m_carrying'].forEach(id => { const el = document.getElementById(id); if (el) el.value = rec; });
  if (typeof recalc === 'function') recalc();
  if (typeof showToast === 'function') showToast(`Applied ${rec}% recovery to shrink & carrying assumptions.`);
}

/* ── Product/Solution emphasis (v2.6) ──
   Highlights the driver groups most relevant to the selected Cloud
   Inventory solution. Does NOT change the math — every lever still
   calculates identically; this only guides the rep's attention and
   labels the outputs.                                                   */
const SOLUTION_EMPHASIS = {
  cip:    { label: 'Cloud Inventory Platform (CIP)', highlight: ['wms','count'] },
  mep:    { label: 'Mobile Enterprise Platform (MEP)', highlight: ['mep','downtime'] }
};
function applySolutionEmphasis() {
  const sel = document.getElementById('solution');
  const sol = sel ? sel.value : 'all';
  const cfg = SOLUTION_EMPHASIS[sol] || SOLUTION_EMPHASIS.cip;
  document.querySelectorAll('.field-group-label').forEach(el => el.classList.remove('driver-emphasis'));
  if (cfg.highlight.includes('wms')) {
    document.querySelectorAll('.wms-tag').forEach(t => {
      const lbl = t.closest('.field-group-label'); if (lbl) lbl.classList.add('driver-emphasis');
    });
  }
  if (cfg.highlight.includes('mep')) {
    document.querySelectorAll('.mep-tag').forEach(t => {
      const lbl = t.closest('.field-group-label'); if (lbl) lbl.classList.add('driver-emphasis');
    });
  }
  /* Product selection changes guidance and labels only. ROI is driven solely
     by the entered assumptions and explicitly enabled value drivers. */
}

function clearForm() {
  window._scenarioLoaded=false;
  window._calcScenarioId=null;
  window._calcLoadedScenarioMeta=null;
  window._appliedValueDrafts={};
  ['scenarioName','companyName','repName','opportunityValue','revenue','userCount','inventoryValue','itCost',
   'psvcCost','hwCost','trainCost','annualWriteOff','otifBaseline','otifTarget',
   'invTurnsCurrent','invTurnsBenchmark'].forEach(id=>{ const el=document.getElementById(id); if(el) el.value=''; });
  for(let i=1;i<=17;i++){ const el=document.getElementById('dq'+i); if(el) el.value=''; }
  ['industry','competitor','compSelect'].forEach(id=>{ const el=document.getElementById(id); if(el) el.value=''; });
  window._currentBuyCycleStage=2;window._currentBuyCycleStageLabel='Stage 2 — Define Economic Consequences';window._currentOpportunityOutcome=null;updateCurrentBuyCycleStageDisplay(false);
  window._opportunityValueOriginal=null;window._opportunityValueStoredCurrency=null;
  const audEl = document.getElementById('execAudience');
  if (audEl) audEl.value = 'mixed';
  ['why_act','why_ci','why_now'].forEach(id=>{ const el=document.getElementById(id); if(el) el.value=''; });
  if (typeof threeWhys !== 'undefined') { threeWhys.act=''; threeWhys.ci=''; threeWhys.now=''; }
  if (typeof threeWhysMeta !== 'undefined') threeWhysMeta={};
  // Clear assumption fields entirely — they should show "Use industry avg
  // until confirmed" placeholder text, not a hardcoded generic number, so
  // selecting an industry (or leaving it blank) drives the calc-time fallback
  // consistently via metricPct(). Only non-assumption financial/timeline
  // fields get a sensible starting default here.
  ['m_labor','m_shrinkage','m_carrying','m_otif','m_it',
   'm_shrinkRate','m_carryRate','m_otifRisk',
   'downtimeEventsYr','downtimeHrsPerEvent','downtimeCostPerHr','m_downtime',
   'expediteSpendYr','m_expedite','servicePenaltyCostYr','m_servicePenalty','lostSalesYr','contributionMarginPct','repeatVisitsYr','costPerTruckRoll','m_firstFix','countDaysYr','countPeople','m_count',
   'laborWastePct','currentAccuracy',
   'ordersPerYr','costPerOrder','pickRateGainPct','m_throughput','orderErrorPct','costPerError','m_accuracy','fieldReconcilePersonHours'].forEach(id => {
    const el = document.getElementById(id); if (el) el.value = '';
  });
  const defaults={laborCost:55000,invest:80000,discRate:10,contractMonths:36,
    implMonths:3,ramp1:40,ramp2:75,ramp3:100};
  Object.entries(defaults).forEach(([id,v])=>{ const el=document.getElementById(id); if(el) el.value=v; });
  document.getElementById('benchBadge').style.display='none';
  prospectLogoDataUrl=null;
  confirmedFields=new Set();
  fieldStates={};
  fieldProvenance={};
  window._roiModelVersion=28;
  window._explicitRecoveryInputs=[];
  refreshRoiModelUpgradeControl();
  /* New blank scenario — clear any discovery session from a prior load */
  if (typeof resetDiscoveryForScenario === 'function') resetDiscoveryForScenario(null);
  if (typeof updateLogoPreview === 'function') updateLogoPreview();
  if (typeof renderConfidence  === 'function') renderConfidence();
  recalc();
  window.clearCalcScenarioPicker?.();
  window.clearAllWorkingDirty?.();
  showToast('Ready for new scenario.');
}

/* ════════════════════════════════════════
   Init — safe calls only (no cross-file deps)
   Cross-file inits (loadCustomBenchmarks, checkShareURL,
   renderConfidence, renderList) are called from index.html
   after all scripts have loaded.
   ════════════════════════════════════════ */
const _todayEl = document.getElementById('todayDate');
if (_todayEl) _todayEl.textContent =
  new Date().toLocaleDateString('en-US',{year:'numeric',month:'long',day:'numeric'});

updateSavedBadge();
/* recalc() is deferred to the post-load init in index.html: it calls getVals()
   which reads prospectLogoDataUrl / confirmedFields declared in features.js
   (loaded after app.js). Running it here caused a ReferenceError at load. */
