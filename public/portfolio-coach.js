(function(root){
  'use strict';
  const date=value=>root.CIJppDateOnly?.formatDateOnly(value)||value||'Unknown';
  const labels={past:'Overdue',today:'Today','30':'1–30 days','60':'31–60 days','90':'61–90 days',beyond:'Beyond 90 days',undated:'No date'};
  const states={complete:'Christie reviewed the available actions.',unavailable:'Christie is unavailable. Showing suggested actions from saved deal facts.',
    no_selection:'Christie did not select an action. Showing suggested actions from saved deal facts.',
    timeout:'Christie timed out. Showing suggested actions from saved deal facts.',rate_limited:'Christie reached its request limit. Showing saved-data guidance.',
    invalid_response:'Christie’s response could not be verified. Showing saved-data guidance.',not_requested:'No Christie request was needed for this result.'};
  const text=(tag,value,css)=>{
    const element=document.createElement(tag);
    element.textContent=value;
    if(css)element.className=css;
    return element;
  };
  const button=(label,handler,kind='secondary')=>{
    const element=text('button',label,`btn btn-${kind} btn-sm`);
    element.type='button';
    element.addEventListener('click',handler);
    return element;
  };
  const add=(parent,...items)=>{parent.append(...items);return parent;};
  const proofLabels={DERIVED:'Uses saved application facts',CUSTOMER_EVIDENCE:'Customer evidence required',HYBRID:'Customer evidence and saved prerequisite'};
  const money=(value,currency)=>value==null||!currency?'Not established':new Intl.NumberFormat(undefined,{style:'currency',currency}).format(value);
  const zone=()=>Intl.DateTimeFormat().resolvedOptions().timeZone;
  let mounted, pending, current, lastRequest, conversation=[], historicalActor;

  function stop(){
    const previous=pending;
    pending=null;
    previous?.abort();
  }
  function reset(){
    stop();
    current=null;
    lastRequest=null;
    conversation=[];
    historicalActor=null;
    mounted?.questionForm.reset();
    if(mounted){
      mounted.questionForm.hidden=true;
      mounted.result.hidden=true;
      mounted.result.replaceChildren();
      mounted.status.textContent='';
      busy(false);
    }
  }
  function unmount(){reset();mounted=null;}
  function actor(){return root.ciAuth?.getUser?.()?.id||null;}
  function busy(value){
    if(!mounted)return;
    mounted.analyze.disabled=value;
    mounted.plan.disabled=value;
    mounted.ask.disabled=value;
    mounted.submit.disabled=value;
    mounted.cancel.hidden=!value;
    mounted.panel.setAttribute('aria-busy',String(value));
  }

  function mount(panel,navigate,portfolio){
    if(!panel)return;
    stop();
    const heading=text('h2','Christie Portfolio Coach');
    const actions=text('div','','pc-actions');
    const status=text('p','','pc-status');
    status.setAttribute('role','status');
    status.setAttribute('aria-live','polite');
    const result=text('section','','pc-result');
    result.hidden=true;
    const questionForm=text('form','','pc-question');
    questionForm.hidden=true;
    const question=text('textarea','');
    question.rows=2;
    question.maxLength=600;
    question.required=true;
    const focus=document.createElement('select');
    focus.append(new Option('Use my authorized portfolio',''));
    portfolio.deals.filter(deal=>deal.baseId).forEach(deal=>focus.append(new Option(`${deal.company} · ${deal.name}`,deal.baseId)));
    const submit=text('button','Send question','btn btn-primary btn-sm');
    const ask=button('Ask Christie',()=>{
      questionForm.hidden=false;
      question.focus();
    });
    ask.setAttribute('aria-controls','pc-question');
    questionForm.id='pc-question';
    questionForm.addEventListener('submit',event=>{
      event.preventDefault();
      if(!question.value.trim()||pending)return;
      request({mode:'ask',question:question.value.trim(),focus:focus.value?[focus.value]:[]},true);
    });
    const analyze=button('Analyze my portfolio',()=>request({mode:'analysis'}),'primary');
    const plan=button('Build my weekly plan',()=>request({mode:'weekly'}));
    const cancel=button('Cancel',()=>{
      stop();
      busy(false);
      status.textContent='Request canceled. Your saved portfolio is available below.';
    });
    cancel.hidden=true;
    add(questionForm,add(text('label','Question'),question),add(text('label','Opportunity focus'),focus),submit);
    add(actions,analyze,plan,ask,cancel);
    panel.replaceChildren(heading,actions,questionForm,status,result);
    mounted={panel,result,status,questionForm,question,focus,analyze,plan,ask,submit,cancel,navigate};
    if(current&&historicalActor===actor()){
      status.textContent=states[current.providerStatus]||'';
      render(current);
    }
  }

  async function request(requestBody,isQuestion=false){
    if(!mounted||pending)return;
    const node=mounted,user=actor(),controller=new AbortController();
    const same=()=>mounted===node&&pending===controller&&actor()===user&&!controller.signal.aborted;
    pending=controller;
    historicalActor=user;
    const prior=current;
    const continuing=isQuestion&&conversation.length&&prior;
    const body={...requestBody,timeZone:zone(),...(continuing?{revision:prior.revision,contextId:prior.contextId,history:prior.history}:{})};
    current=null;
    if(!continuing)conversation=[];
    node.result.replaceChildren();
    node.result.hidden=true;
    node.status.textContent='Reviewing saved opportunities…';
    busy(true);
    const timeout=setTimeout(()=>{
      if(same()){
        stop();
        busy(false);
        node.status.textContent='This request took too long. Try again. Your saved portfolio is still available.';
      }
    },24000);
    try{
      const response=await root.apiFetch('/api/my-deals/coach',{method:'POST',signal:controller.signal,
        cache:'no-store',body:JSON.stringify(body)});
      if(!same())return;
      const data=await response?.json().catch(()=>null);
      if(!same())return;
      if(!response?.ok||data?.schemaVersion!=='1.0'){
        if(response?.status===409||response?.status===401||response?.status===403)conversation=[];
        node.status.textContent=data?.error||'Portfolio coaching could not load. Try again.';
        if(response?.status===409)node.result.replaceChildren(button('Refresh coaching',()=>request(requestBody)));
        node.result.hidden=node.result.childElementCount===0;
        return;
      }
      current=data;
      lastRequest=data.followed&&data.facts.length?{...requestBody,focus:data.facts.map(item=>item.baseId)}:requestBody;
      if(data.closingScope||isQuestion&&!data.followed&&prior&&
        data.facts.map(item=>item.baseId).join()!==prior.facts.map(item=>item.baseId).join())conversation=[];
      if(isQuestion&&data.history){
        conversation=[...conversation.slice(-3),{question:requestBody.question,answer:data.notice||answerSummary(data)}];
      }
      if(!data.history)conversation=[];
      if(isQuestion)node.question.value='';
      node.status.textContent=states[data.providerStatus]||'';
      render(data,true);
    }catch(_){
      if(same())node.status.textContent='Portfolio coaching could not load. Try again.';
    }finally{
      clearTimeout(timeout);
      if(pending===controller){pending=null;busy(false);}
    }
  }

  function answerSummary(data){
    return data.answer.length?data.answer.map(item=>item.reason).join(' · '):'No saved evidence supports a specific action for this question.';
  }

  async function go(data,action){
    if(!mounted||pending||current!==data)return;
    const node=mounted,user=actor(),controller=new AbortController();
    pending=controller;
    try{
      const res=await root.apiFetch('/api/my-deals/coach/source',{method:'POST',signal:controller.signal,cache:'no-store',
        body:JSON.stringify({revision:data.revision,contextId:data.contextId,actionId:action.id,sourceProof:action.sourceProof,timeZone:zone()})});
      const link=await res?.json().catch(()=>null);
      if(mounted!==node||current!==data||actor()!==user||controller.signal.aborted)return;
      if(!res?.ok){
        if(res?.status===409||res?.status===401||res?.status===403){
          current=null;
          conversation=[];
          node.result.replaceChildren(button('Refresh coaching',()=>request(lastRequest)));
        }
        node.status.textContent=link?.error||'Source unavailable.';
        return;
      }
      return node.navigate(link);
    }catch(_){if(mounted===node&&!controller.signal.aborted)node.status.textContent='Source unavailable. Try again.';}
    finally{if(pending===controller)pending=null;}
  }

  function factCard(facts){
    const item=text('section','','pc-card');
    add(item,text('h4',`${facts.company} · ${facts.name}`),
      text('p',`Saved facts · Stage ${facts.stage} · Evidence supports Stage ${facts.evidenceStage} · ${facts.health} · Target close ${date(facts.closeDate)}`),
      text('p',`Estimated commercial value ${money(facts.value.opportunityValue,facts.value.currency)} · ${facts.priority}`),
      text('p',`Buyer Evidence ${facts.readiness.completed??'Unknown'}/${facts.readiness.total??'Unknown'} · JPP ${facts.plan.status} · Solution Fit ${facts.solutionFit}`));
    for(const gate of facts.readiness.mandatoryGates)add(item,text('p',`Mandatory gate · ${gate}`));
    add(item,text('p',`Stakeholder coverage · ${Object.entries(facts.stakeholderRoles).map(([role,state])=>`${role.replace(/_/g,' ')}: ${state}`).join(' · ')||'Unknown'}`));
    if(facts.roi){
      add(item,text('p',`ROI · ${facts.roi.maturity} · ${facts.roi.annualBenefit==null?'Customer-validated annual benefit not established':`Modeled annual benefit ${money(facts.roi.annualBenefit,facts.roi.currency)}`}`));
      if(facts.roi.assumptions.length)add(item,text('p','Validate assumptions · '+facts.roi.assumptions.join(', ')));
      add(item,text('p','Three Whys · '+Object.entries(facts.roi.threeWhys).map(([key,status])=>key.replace(/([A-Z])/g,' $1')+' '+status).join(' · ')));
    }
    if(facts.competitive)add(item,text('p',`Current approved Battlecard · ${facts.competitive.product}, revision ${facts.competitive.version}`));
    else add(item,text('p','Competitive intelligence · Unknown'));
    if(facts.plan.missingOwners!==null||facts.plan.missingDates!==null)
      add(item,text('p',`JPP · ${facts.plan.overdue} overdue · ${facts.plan.missingOwners??'Unknown'} without owner · ${facts.plan.missingDates??'Unknown'} without date`));
    add(item,text('p','Executive readiness · '+(facts.executive||'Unknown')));
    return item;
  }

  function actionCard(data,action,withTitle=true){
    const item=text('article','','pc-card');
    const facts=data.facts.find(entry=>entry.baseId===action.baseId);
    if(withTitle&&facts)add(item,text('h4',`${facts.company} · ${facts.name}`));
    add(item,text('p',`Saved reason · ${action.reason}`));
    if(action.evidence)add(item,text('p',proofLabels[action.evidence]||action.evidence,'pc-meta'));
    add(item,text('p',`Proposed action · ${action.action}`),
      text('p',`Verify success · ${action.outcome}`),
      text('p',`Suggested owner · ${action.owner}${action.suggestedDate?' · '+date(action.suggestedDate):''}`,'pc-meta'));
    if(action.source)add(item,button('Open '+action.source.label,()=>go(data,action)));
    return item;
  }

  function section(label,items,empty,expanded=false){
    const content=document.createElement('details');
    content.open=expanded;
    add(content,text('summary',label),...(items.length?items:[text('p',empty)]));
    return content;
  }

  function copyPlan(data){
    const rows=[`My Deals weekly plan · ${data.week.range}`,`As of ${data.asOf} · ${data.timeZone} · ${data.coverage.detailed} of ${data.coverage.total} opportunities`,
      'Proposed internal activities',...data.week.activities.map(action=>{
        const facts=data.facts.find(item=>item.baseId===action.baseId);
        return `${action.suggestedDate} · ${facts?.company} · ${facts?.name} · Suggested owner: ${action.owner}\nSaved reason: ${action.reason}\nAction: ${action.action}\nVerify: ${action.outcome}\nSource: ${action.source?.label||'Unavailable'}`;
      }),'Existing saved commitments',...data.commitments.map(item=>`${item.dueDate||'No saved date'} · ${item.company} · ${item.opportunity} · ${item.party} · ${item.title} · ${item.confirmed?'Customer activity recorded':item.party==='Internal'?'Internal action':'Customer confirmation unavailable'}`)];
    return root.navigator.clipboard?.writeText(rows.join('\n\n'));
  }

  function render(data,focus=false){
    if(!mounted)return;
    const node=mounted,heading=text('h3',({weekly:'Weekly execution plan',ask:'Christie’s answer',analysis:'Portfolio analysis'})[data.mode]);
    heading.tabIndex=-1;
    const detail=data.closingScope
      ? `${data.closingScope.label} · ${data.coverage.matched} matching · ${data.coverage.detailed} reviewed in detail · ${data.coverage.excluded} additional matches · ${data.coverage.total} active in My Deals.`
      : data.history || data.mode!=='ask' ? `${data.coverage.detailed} of ${data.coverage.total} opportunities reviewed in detail.` : '';
    const coverage=text('p',`Saved facts as of ${new Date(data.asOf).toLocaleString()} · ${data.timeZone}${detail?' · '+detail:''}`,'pc-meta');
    const refresh=button('Refresh coaching',()=>request(lastRequest));
    const clear=button('Clear coaching',()=>{reset();node.analyze.focus();},'ghost');
    const actions=add(text('div','','pc-actions'),refresh,clear);
    if(data.mode!=='ask'&&data.week.activities.length)add(actions,button('Copy weekly plan',async()=>{
      try {const copied=copyPlan(data);if(!copied)throw Error();await copied;node.status.textContent='Weekly plan copied.';}
      catch(_){node.status.textContent='Copy is unavailable in this browser.';}
    }));
    node.result.replaceChildren(heading,coverage,actions);
    if(data.notice)add(node.result,text('p',data.notice));
    if(data.mode==='ask'&&!data.history&&!data.closingScope&&data.intent!=='close'){
      node.result.hidden=false;
      if(focus)heading.focus();
      return;
    }
    if(data.partial?.length)add(node.result,text('p',data.partial.join(' ')));
    if(data.closingScope){
      const matches=data.closingScope.matches.map(({facts,next,reference})=>{
        const card=add(text('article','','pc-card'),text('h4',`${facts.company} · ${facts.name}`),
          text('p',`Saved target close · ${date(facts.closeDate)}`));
        if(next)add(card,actionCard(data,next,false));
        else add(card,text('p','No specific corrective action is supported by the saved facts.'));
        if(reference)add(card,button('View saved source · '+reference.source.label,()=>go(data,reference)));
        return card;
      });
      if(matches.length)add(node.result,section('Matching opportunities',matches,'',true));
      add(node.result,section('Full portfolio closing outlook',data.closing.map(item=>
        text('p',`${labels[item.key]} · ${item.count}`)),''));
      node.result.hidden=false;
      if(focus)heading.focus();
      return;
    }
    if(data.mode==='ask'){
      if(conversation.length>1)add(node.result,section('Earlier in this conversation',conversation.slice(0,-1).map(turn=>
        add(text('div','','pc-card'),text('p',turn.question),text('p',turn.answer))),''));
      add(node.result,section('Recommended next actions',data.answer.map(item=>actionCard(data,item)),
        'No specific recommendation is supported by the saved facts in scope.',true));
    }
    const plan=data.week.activities.length ? data.week.dates.map(day=>{
      const actionsForDay=data.week.activities.filter(item=>item.suggestedDate===day).map(item=>actionCard(data,item));
      return add(text('section','','pc-day'),text('h4',date(day)),...(actionsForDay.length?actionsForDay:[text('p','No proposed activity.')]));
    }) : [];
    add(node.result,section('Priorities',data.priority.map(entry=>entry.next?actionCard(data,entry.next):factCard(entry.facts)),
      'No saved priority requires an action in the reviewed scope.',data.mode==='analysis'),
      section(data.week.range,plan,'No weekly objective is supported by the saved facts.',data.mode==='weekly'),
      section('Today’s focus',data.dailyFocus.map(item=>actionCard(data,item)),
        data.week.weekend?'Today is outside the working week. See the next working week for suggestions.':'No suggested actions for today.',data.mode==='weekly'),
      section('Full portfolio closing outlook',data.closing.map(item=>add(text('section','','pc-card'),
        text('h4',`${labels[item.key]} · ${item.count}`),...item.reviews.map(review=>text('p',`${review.company} · ${review.name} · ${date(review.date)} · ${review.guidance}`)))),''),
      section('Existing commitments',data.commitments.map(item=>text('p',
        `${item.company} · ${item.opportunity} · ${item.title} · ${date(item.dueDate)} · ${item.party}${item.pastDue?' · Overdue':''}${item.confirmed?' · Customer activity recorded':item.party==='Internal'?' · Internal action':' · Customer confirmation unavailable'}`)),
        'No saved commitments in the reviewed scope.'),
      section('Suggested leadership and SE support',data.assistance.map(item=>actionCard(data,item)),'No specific support request was identified.'),
      section('Saved facts and unknowns',data.facts.map(factCard),'No opportunity details in scope.'));
    node.result.hidden=false;
    if(focus)heading.focus();
  }
  root.CIPortfolioCoach={mount,unmount};
})(window);
