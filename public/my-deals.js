(function (root) {
  'use strict';

  const esc = value => String(value ?? '').replace(/[&<>"']/g, ch => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' })[ch]);
  const sources = { calc:'ROI Calculator', readiness:'Buyer Evidence', solfit:'Solution Fit', stake:'Stakeholders', map:'Joint Project Plan', exec:'Executive Outputs', disc:'Discovery', proposal:'Proposal', comp:'Competitive', coach:'Deal Coach' };
  const closing = { '30':'0–30 days', '60':'31–60 days', '90':'61–90 days', beyond:'Over 90 days', past:'Past due', undated:'No date' };
  const periods = { overdue:'Overdue', today:'Due today', week:'Next seven days', month:'Days 8–30' };
  const compare = (a,b) => String(a || '').localeCompare(String(b || ''));
  const dealRisk = d => ['At Risk','Stalled'].includes(d.health.level);
  const quick = {
    attention: ['Needs attention', d=>d.risks.length>0],
    atRisk: ['At risk or stalled',dealRisk],
    overdue: ['Overdue commitments',d=>d.plan.overdue>0],
    plan: ['Missing JPP',d=>d.plan.level==='Missing'],
    stake: ['Stakeholder risk',d=>d.stakeholders.reasons.length>0],
    buyer: ['Economic Buyer gap',d=>d.stageGovernance.currentStage>=3&&!d.stakeholders.buyerEngaged],
    champion: ['Champion gap',d=>d.stageGovernance.currentStage>=3&&!d.stakeholders.championValidated],
    stale: ['Stale Buyer Evidence',d=>d.evidence.freshness.stale>0],
    stage: ['Stage alignment',d=>d.risks.some(r=>r.kind==='stage')],
    fit: ['Conditional or blocked Solution Fit',d=>['Conditional','Blocked'].includes(d.solutionFit.status)],
    value: ['Known opportunity value',d=>d.commercial.opportunityValue!==null]
  };

  const filtersDefault = () => ({ search:'', stage:'', health:'', close:'', risk:'', fit:'', maturity:'', sort:'priority' });
  function filterDeals(deals, f) {
    const search = f.search.trim().toLowerCase();
    return deals.filter(d => (!search || `${d.company} ${d.name}`.toLowerCase().includes(search))
      && (!f.stage || String(d.stageGovernance.currentStage)===f.stage)
      && (!f.health || d.health.level===f.health)
      && (!f.close || d.closeWindow===f.close)
      && (!f.fit || d.solutionFit.status===f.fit)
      && (!f.maturity || String(d.stageGovernance.roiMaturity)===f.maturity)
      && (!f.risk || quick[f.risk]?.[1](d)));
  }

  function sortDeals(rows, sort) {
    if (sort==='priority') return rows;
    return [...rows].sort((a,b) => {
      if (sort==='value') {
        if (a.commercial.opportunityValue===null) return b.commercial.opportunityValue===null ? compare(a.id,b.id) : 1;
        if (b.commercial.opportunityValue===null) return -1;
        return compare(a.commercial.currency,b.commercial.currency) || b.commercial.opportunityValue-a.commercial.opportunityValue || compare(a.id,b.id);
      }
      if (sort==='close') return compare(a.closeDate || '9999',b.closeDate || '9999') || compare(a.id,b.id);
      if (sort==='health') {
        const order=['Stalled','At Risk','Unknown','Healthy'];
        return order.indexOf(a.health.level)-order.indexOf(b.health.level) || compare(a.id,b.id);
      }
      return compare(a.company,b.company) || compare(a.name,b.name) || compare(a.id,b.id);
    });
  }

  let filters = filtersDefault(), model, host, request, userKey, loading = false, allPriorities = false, navigating = false;
  const expanded = new Set();
  const money = (value, currency) => value===null || !currency ? 'Not entered' : new Intl.NumberFormat(undefined, {
    style:'currency',currency,currencyDisplay:'code',maximumFractionDigits:2
  }).format(value);
  const date = value => root.CIJppDateOnly?.formatDateOnly(value) || 'No date';
  const badge = status => {
    const tone = ['Healthy','Strong','On Track','Ready to hand off','Ready to Share'].includes(status) ? 'good'
      : ['Stalled','Blocked','Past Due'].includes(status) ? 'danger'
        : ['Unknown','Not yet applicable','Unavailable'].includes(status) ? 'quiet' : 'warn';
    return `<span class="md-status md-${tone}">${esc(status)}</span>`;
  };
  const button = (d,target,label, riskIndex) => `<button type="button" class="btn btn-secondary btn-sm" data-md-open="${esc(d.id)}" data-md-target="${esc(target)}"${riskIndex===undefined?'':` data-md-risk="${riskIndex}"`}>${esc(label || `Open ${sources[target]}`)}</button>`;

  function kpis() {
    const s = model.summary;
    const totals = Object.entries(s.commercial.totals).sort(([a],[b])=>compare(a,b));
    const cards = [
      ['all','Active opportunities',s.active,'Current saved opportunities'],
      ['value','Estimated opportunity value','Not entered',`${s.commercial.missingValueCount} without a value`],
      ['attention','Needs attention',s.attention,'Open execution risks'],
      ['atRisk','At risk or stalled',s.atRisk,'Governed health status'],
      ['close30','Closing in 30 days',s.closingSoon,'Today through day 30'],
      ['overdue','Overdue commitments',s.overdue,`Across ${s.overdueDeals} opportunit${s.overdueDeals===1?'y':'ies'}`]
    ];
    return cards.map(([key,label,value,detail])=>{
      const content = key==='value' && totals.length ? `<div class="md-kpi-totals">${totals.map(([code,amount])=>{
        const parts = new Intl.NumberFormat(undefined,{maximumFractionDigits:2}).format(amount);
        return `<div><span>${esc(code)}</span> <strong>${esc(parts)}</strong></div>`;
      }).join('')}</div>` : `<strong>${esc(value)}</strong>`;
      return `<button type="button" class="md-kpi" data-md-filter="${key}"><span>${label}</span>${content}<small>${detail}</small></button>`;
    }).join('');
  }

  function priorityRow(d) {
    const first = d.risks[0];
    return `<li><div class="md-priority-name"><strong>${esc(d.company)}</strong><span>${esc(d.name)}</span></div>
      <div class="md-priority-reason"><strong>${esc(first.label)}</strong><small>${esc(d.buyingStage)} · ${esc(d.health.level)} · ${esc(money(d.commercial.opportunityValue,d.commercial.currency))} · ${esc(date(d.closeDate))}${d.risks.length>1?` · ${d.risks.length-1} more risks`:''}</small></div>
      ${button(d,first.target,first.action,0)}</li>`;
  }

  function outlook() {
    const lookup = new Map(model.deals.map(d=>[d.id,d]));
    return `<section class="md-panel"><h2>Closing outlook</h2><div class="md-windows">${Object.entries(closing).map(([key,label])=>
      `<button type="button" data-md-window="${key}" aria-pressed="${filters.close===key}"><strong>${model.closing[key]}</strong><span>${label}</span></button>`).join('')}</div></section>
      <section class="md-panel"><h2>Commitments and milestones</h2><div class="md-commitments">${Object.entries(periods).map(([key,label])=>{
        const items = model.commitments[key];
        return `<details${key==='overdue'&&items.length?' open':''}><summary>${label} · ${items.length}</summary>
          ${items.length?`<ul>${items.map(m=>`<li><strong>${esc(m.title)}</strong><small>${esc(m.company)} · ${esc(m.opportunity)} · ${esc(date(m.dueDate))} · ${esc(m.party)}${m.party==='Internal'?' action':m.confirmed?' · Customer activity recorded':' · Confirmation not recorded'}</small>${button(lookup.get(m.dealId),'map','Open plan')}</li>`).join('')}</ul>`:'<p>No dated items in this window.</p>'}</details>`;
      }).join('')}</div></section>`;
  }

  function select(key,label,choices,all='All') {
    return `<label>${label}<select aria-label="${esc(label)}" data-md-field="${key}">${all?`<option value="">${all}</option>`:''}${choices.map(([value,name])=>
      `<option value="${esc(value)}"${filters[key]===value?' selected':''}>${esc(name)}</option>`).join('')}</select></label>`;
  }
  const pairs = labels => labels.map(x=>[x,x]);

  function detail(d) {
    const g = d.stageGovernance;
    return `<div class="md-detail"><div><h3>Open actions and blockers</h3>${d.risks.length?
      `<ul>${d.risks.map((r,i)=>`<li><span>${esc(r.label)}</span>${button(d,r.target,r.action,i)}</li>`).join('')}</ul>`:'<p>No current risks in the available sources.</p>'}
      ${button(d,'coach','Open Deal Coach')}${d.risks.length?button(d,'coach','Ask Christie about the top blocker',0):''}</div>
      <div><h3>Saved source status</h3><dl>
      <dt>Rep assessment</dt><dd>Stage ${esc(g.repAssessmentStage)}</dd>
      <dt>Buyer Commitment</dt><dd>${esc(g.buyerCommitmentLabel || 'Unknown')}</dd>
      <dt>Mandatory gates</dt><dd>${esc(d.evidence.mandatoryGates.join(' · ') || (d.evidence.total===null?'Unknown':'No additional maturity or commitment gate open'))}</dd>
      <dt>Joint Project Plan</dt><dd>${esc(d.plan.reasons.join(' · '))}${d.plan.shared?' · Sharing active':''}</dd>
      <dt>Solution Fit</dt><dd>${esc(d.solutionFit.status)}${d.solutionFit.total===undefined?'':` · ${d.solutionFit.complete}/${d.solutionFit.total} checks · ${d.solutionFit.integrationGaps} integration gaps`}</dd>
      <dt>ROI maturity</dt><dd>${esc(d.roi.nextRequirement || 'No additional maturity action recorded')}</dd>
      <dt>Executive readiness</dt><dd>${esc(d.executive?.label || 'Unavailable')}${d.executive?.blockers.length?' · '+esc(d.executive.blockers.map(b=>b.title).join(' · ')):''}</dd></dl></div></div>`;
  }

  function opportunityRows(rows) {
    return rows.map(d=>{
      const g = d.stageGovernance, first = d.risks[0], open = expanded.has(d.id);
      const evidence = d.evidence.total===null?'Unknown':`${d.evidence.completed}/${d.evidence.total}`;
      return `<tr><th scope="row"><button type="button" class="md-deal" data-md-detail="${esc(d.id)}" aria-expanded="${open}">${esc(d.company)}<small>${esc(d.name)} · v${esc(d.version)}</small></button></th>
        <td class="md-numeric">${esc(money(d.commercial.opportunityValue,d.commercial.currency))}</td><td>${esc(date(d.closeDate))}</td>
        <td>${esc(d.buyingStage)}<small>Evidence · Stage ${esc(g.evidenceStage)}</small></td><td>${badge(d.health.level)}</td>
        <td>${esc(evidence)}${d.evidence.freshness.stale?`<small>${d.evidence.freshness.stale} stale</small>`:''}${d.evidence.mandatoryGates.length?`<small>${d.evidence.mandatoryGates.length} additional gates open</small>`:''}</td>
        <td>${badge(d.stakeholders.level)}</td><td>${badge(d.plan.level)}</td><td>${badge(d.solutionFit.status)}</td><td>Level ${esc(g.roiMaturity)}</td>
        <td>${first?button(d,first.target,first.action,0):'<span>Review deal</span>'}</td></tr>
        ${open?`<tr><td colspan="11">${detail(d)}</td></tr>`:''}`;
    }).join('');
  }

  function matrix() {
    return `<section class="md-panel" id="mdMatrix"><h2 tabindex="-1">Opportunity health</h2><div class="md-filters">
      <label>Search<input type="search" data-md-field="search" placeholder="Customer or opportunity" value="${esc(filters.search)}"></label>
      ${select('stage','Stage',[2,3,4,5,6].map(n=>[String(n),`Stage ${n}`]))}
      ${select('health','Health',pairs(['Healthy','At Risk','Stalled','Unknown']))}
      ${select('close','Closing window',Object.entries(closing))}
      ${select('risk','Execution risk',Object.entries(quick).map(([k,[l]])=>[k,l]))}
      ${select('fit','Solution Fit',pairs(['Not yet applicable','Not started','In progress','Conditional','Blocked','Ready to hand off']))}
      ${select('maturity','ROI maturity',['0','1','2','3','4'].map(v=>[v,`Level ${v}`]))}
      ${select('sort','Sort',[['priority','Priority'],['value','Value by currency'],['close','Target close'],['health','Health'],['name','Customer name']],false)}
      </div><div class="md-results"><span role="status" id="mdCount"></span><button type="button" class="btn btn-ghost btn-sm" data-md-clear>Clear filters</button></div>
      <div class="md-table-scroll" role="region" aria-label="Opportunity health table" tabindex="0" id="mdTable"></div></section>`;
  }

  function updateRows() {
    const rows = sortDeals(filterDeals(model.deals,filters),filters.sort);
    const filtered = Object.entries(filters).some(([key,v])=>key!=='sort'&&v);
    host.querySelector('#mdCount').textContent = `${rows.length} of ${model.deals.length} opportunities${filtered?' · Filters active':''}`;
    for (const button of host.querySelectorAll('[data-md-filter],[data-md-window]')) {
      const key=button.dataset.mdFilter, value=button.dataset.mdWindow;
      button.setAttribute('aria-pressed',String(value?filters.close===value:key==='all'?!filtered:key==='close30'?filters.close==='30':filters.risk===key));
    }
    const container = host.querySelector('#mdTable');
    const scroll = [container.scrollLeft,container.scrollTop];
    container.innerHTML = rows.length?`<table><thead><tr>${['Customer / Opportunity','Estimated value','Target close','Current stage','Deal health','Buyer Evidence','Stakeholders','Joint Project Plan','Solution Fit','ROI maturity','Next action'].map(h=>`<th scope="col">${h}</th>`).join('')}</tr></thead><tbody>${opportunityRows(rows)}</tbody></table>`
      : '<p class="md-empty">No opportunities match these filters.</p>';
    [container.scrollLeft,container.scrollTop]=scroll;
  }

  function paint() {
    const priorities = model.priorityIds.map(id=>model.deals.find(d=>d.id===id));
    host.innerHTML = `<header class="md-header"><div><h1>My Deals</h1><p>Your active opportunities and next actions.</p></div><button type="button" class="btn btn-secondary btn-sm" data-md-refresh>Refresh saved data</button></header>
      ${model.partial.length?`<p class="md-notice" role="status">${esc(model.partial.join(' '))}</p>`:''}
      ${!model.deals.length?'<section class="md-panel md-empty"><h2>No active opportunities</h2><p>Save a business case on an opportunity you own to see it here.</p><button type="button" class="btn btn-primary" data-md-saved>Open Saved Scenarios</button></section>':
      `<section class="md-kpis" aria-label="Portfolio summary">${kpis()}</section>
      <section class="md-panel md-priorities"><div class="md-section-head"><h2>My priorities</h2>${priorities.length>3?`<button type="button" class="btn btn-ghost btn-sm" data-md-priorities aria-expanded="${allPriorities}">${allPriorities?'Show fewer':`View all ${priorities.length} priorities`}</button>`:''}</div>
      ${priorities.length?`<ol>${priorities.slice(0,allPriorities?priorities.length:3).map(priorityRow).join('')}</ol>`:'<p>No current risks in the available sources.</p>'}</section>
      ${matrix()}<div class="md-outlook">${outlook()}</div>`}`;
    const panel=document.createElement('section');
    panel.className='md-panel pc-panel';
    panel.setAttribute('aria-label','Christie Portfolio Coach');
    const before=host.querySelector('#mdMatrix')||host.querySelector('.md-empty');
    host.insertBefore(panel,before);
    root.CIPortfolioCoach?.mount(panel,navigateCoach,model);
    if (model.deals.length) updateRows();
  }

  function announce(message, retry=false) {
    host.innerHTML = `<header class="md-header"><h1>My Deals</h1></header><div class="md-panel md-empty" role="${retry?'alert':'status'}">${esc(message)}${retry?' <button type="button" class="btn btn-secondary" data-md-refresh>Retry</button>':''}</div>`;
  }

  async function open() {
    host=document.getElementById('myDealsDashboard');
    if (!host) return;
    root.CIPortfolioCoach?.unmount();
    const currentUser=root.ciAuth?.getUser?.();
    const key=currentUser?.id || currentUser?.username || null;
    if (key!==userKey) { filters=filtersDefault(); expanded.clear(); allPriorities=false; userKey=key; }
    host.onclick=handleClick;
    host.oninput=event=>{ if(event.target.dataset.mdField==='search'){filters.search=event.target.value;updateRows();} };
    host.onchange=event=>{ const name=event.target.dataset.mdField;if(name&&name!=='search'){filters[name]=event.target.value;updateRows();} };
    request?.abort();
    const controller = new AbortController();
    request=controller;
    const timeout=setTimeout(()=>controller.abort(),15000);
    loading=true;
    model=null;
    announce('Loading your saved opportunities…');
    try {
      const timeZone=Intl.DateTimeFormat().resolvedOptions().timeZone;
      const res=await root.apiFetch('/api/my-deals/dashboard?'+new URLSearchParams({timeZone}),{ signal:controller.signal,cache:'no-store' });
      if (request!==controller) return;
      if (res?.status===401 || res?.status===403) { announce('My Deals is available to Sales Reps.'); return; }
      if (!res?.ok) throw new Error('Portfolio unavailable');
      const next=await res.json();
      if (request!==controller || key!==(root.ciAuth?.getUser?.()?.id || root.ciAuth?.getUser?.()?.username || null)) return;
      model=next;
      paint();
    } catch (_) { if(request===controller)announce('My Deals could not load your saved opportunities.',true); }
    finally { clearTimeout(timeout); if(request===controller){request=null;loading=false;} }
  }

  function leave() {
    root.CIPortfolioCoach?.unmount();
    const last=request;
    request=null;
    last?.abort();
    if(host) host.replaceChildren();
    loading=false;
    model=null;
  }

  function applyFilter(key, windowKey) {
    filters=filtersDefault();
    if (windowKey || key==='close30') filters.close=windowKey || '30';
    else if (key && key!=='all') filters.risk=key;
    for (const field of host.querySelectorAll('[data-md-field]')) field.value=filters[field.dataset.mdField];
    updateRows();
    const heading=host.querySelector('#mdMatrix h2');
    heading.focus();
    heading.scrollIntoView({block:'start'});
  }

  async function navigate(d, target, risk) {
    if (navigating || !sources[target]) return;
    if (target==='stake' && !d.stakeholders.navigationSafe) {
      root.showToast?.('My Deals cannot identify a unique customer for this Stakeholder Map.');
      return;
    }
    if (target==='map' && root.hasUnsavedJointPlan?.()) {
      root.showToast?.('Save the open Joint Project Plan before opening another plan.');
      return;
    }
    if (root.hasUnsavedChanges?.()) {
      if (!root.confirmDiscardChanges?.()) return;
    }
    if (typeof root.loadScenario!=='function') return;
    navigating=true;
    try {
      // Clear working changes only after explicit confirmation. The loader uses
      // the exact row ID and owns the normal workspace generation checks.
      const loaded = await root.loadScenario(d.id, { preserveWorkspace:true,targetTab:target,customerId:d.customerId,discardWorkingChanges:true,
        portfolioBattlecard:target==='comp'&&risk?.productId?risk:null });
      if (!loaded || String(root._calcScenarioId)!==String(d.id)) return;
      if (target==='map') {
        if (d.planId) await root.openPortfolioPlan?.(d.planId,d.id);
          else if (d.plan.level==='Missing'&&!risk?.viewOnly) root.newMap?.();
      }
      if (target==='readiness' && risk?.criterionId) await root.openPortfolioEvidence?.(risk.criterionId,d.id);
      if (target==='coach' && risk) root.prefillPortfolioCoaching?.(d.id,risk);
    } finally { navigating=false; }
  }

  function navigateCoach(link) {
    const d=model?.deals.find(deal=>deal.baseId===link.baseId&&deal.id===link.scenarioId&&deal.customerId===link.customerId);
    if(!d){root.showToast?.('The saved opportunity changed. Refresh My Deals before opening it.');return;}
    return navigate(d,link.target,link);
  }

  function handleClick(event) {
    const button=event.target.closest('button'), data=button?.dataset;
    if (!data) return;
    if ('mdRefresh' in data) { if(!loading)open(); return; }
    if ('mdSaved' in data) { root.switchTab('saved'); return; }
    if (!model) return;
    if ('mdFilter' in data || 'mdWindow' in data || 'mdClear' in data) { applyFilter(data.mdFilter,data.mdWindow); return; }
    if ('mdPriorities' in data) {
      allPriorities=!allPriorities; paint(); host.querySelector('[data-md-priorities]')?.focus(); return;
    }
    if (data.mdDetail) {
      if(expanded.has(data.mdDetail))expanded.delete(data.mdDetail);else expanded.add(data.mdDetail);
      updateRows();
      Array.from(host.querySelectorAll('[data-md-detail]')).find(btn=>btn.dataset.mdDetail===data.mdDetail)?.focus();
      return;
    }
    if (data.mdOpen) {
      const d=model.deals.find(row=>row.id===data.mdOpen);
      if (d) navigate(d,data.mdTarget,d.risks[Number(data.mdRisk)]);
    }
  }
  if (typeof module==='object'&&module.exports) module.exports={filterDeals,sortDeals,filtersDefault};
  else {
    root.CIMyDeals={open,leave,restore(){
      if(root.location.hash==='#my-deals'&&!document.getElementById('tab-mydeals')?.classList.contains('active'))root.switchTab('mydeals');
    }};
    root.addEventListener('pagehide',leave);
    root.addEventListener('pageshow',event=>{ if(event.persisted&&document.getElementById('tab-mydeals')?.classList.contains('active'))open(); });
  }
})(typeof window==='undefined'?globalThis:window);
