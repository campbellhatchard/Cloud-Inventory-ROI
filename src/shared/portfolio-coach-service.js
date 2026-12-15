'use strict';

const {randomBytes,createHmac,timingSafeEqual}=require('node:crypto');
const {query}=require('../db');
const {hasPermission}=require('../authorization');
const {loadDealPortfolio}=require('./deal-portfolio-service');
const {
  cleanRequest,issueContext,selectedContext,offerOptions,aliasOptions,providerRequest,providerSelections,present,capabilityError
}=require('./portfolio-coach');

const MAX_PROVIDER_MS=12000;
const STOP_REASONS=new Set(['end_turn','max_tokens','stop_sequence','tool_use','pause_turn','refusal','model_context_window_exceeded']);
const BLOCK_TYPES=new Set(['text','thinking','redacted_thinking','tool_use','server_tool_use','web_search_tool_result','web_fetch_tool_result']);
const processSecret=process.env.JWT_SECRET
  ? createHmac('sha256',process.env.JWT_SECRET).update('christie-portfolio-context-v1').digest()
  : randomBytes(32);
const processRequests=new Set();

function timeZone(value) {
  const supplied=typeof value==='string'&&value.length<=80 ? value : undefined;
  try { return new Intl.DateTimeFormat('en-US',{timeZone:supplied}).resolvedOptions().timeZone; }
  catch (_) { return new Intl.DateTimeFormat().resolvedOptions().timeZone; }
}

async function currentActor(actor) {
  const {rows}=await query(`SELECT u.id,u.role,u.roles,u.is_active,s.id AS "sessionId"
    FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.id=$1 AND u.id=$2 AND s.expires_at>NOW()`,[actor.sessionId,actor.id]);
  if(!rows[0]?.is_active)throw capabilityError(401,'SESSION_EXPIRED');
  const {id,role,roles,sessionId}=rows[0];
  return {id,role,roleKeys:roles?.length?roles:[role],sessionId};
}

// Join only the previously authorized base IDs, and recheck the owner before
// reading the current published revision metadata. No finding text is needed.
async function approvedCards(actor,bases) {
  if(!bases.length)return new Map();
  const {rows}=await query(`SELECT DISTINCT ON (l.opportunity_base_id) l.opportunity_base_id,p.product_name,p.id product_id,
    l.ci_product_key,r.version,r.id revision_id
    FROM competitive_opportunity_links l JOIN competitive_products p ON p.id=l.product_id
    JOIN competitive_battlecards b ON b.product_id=l.product_id AND b.ci_product_key=l.ci_product_key
    JOIN competitive_battlecard_revisions r ON r.id=b.current_revision_id AND r.battlecard_id=b.id
    WHERE l.opportunity_base_id=ANY($1::uuid[]) AND l.status='active'
      AND p.status='active' AND p.merged_into_id IS NULL AND b.status='current'
      AND r.published_at IS NOT NULL AND EXISTS (
        SELECT 1 FROM scenarios s WHERE s.base_id=l.opportunity_base_id AND s.is_current AND s.deleted_at IS NULL AND s.owner_id=$2)
      AND EXISTS (
        SELECT 1 FROM competitive_findings f JOIN competitive_sources x ON x.id=f.source_id
        WHERE f.id=ANY(r.finding_ids) AND f.product_id=b.product_id AND f.status='approved' AND x.source_status='approved'
          AND f.last_verified_at >= NOW()-INTERVAL '90 days')
    ORDER BY l.opportunity_base_id,r.published_at DESC,r.id`,[bases,actor.id]);
  return new Map(rows.map(row=>[row.opportunity_base_id,{product:row.product_name,version:row.version,revisionId:row.revision_id,
    productId:row.product_id,ciProductKey:row.ci_product_key}]));
}

function allowed(actor) {
  if(!actor?.sessionId||!hasPermission(actor,'view_personal_deals'))throw capabilityError(403,'FORBIDDEN');
}

function createPortfolioCoach({
  load=loadDealPortfolio, refreshActor=currentActor, cards=approvedCards, callProvider, secret=processSecret,
  active=processRequests, providerMs=MAX_PROVIDER_MS, now=()=>Date.now(), metrics=()=>{}
}={}) {
  async function read(actor,zone) {
    const current=await refreshActor(actor);
    allowed(current);
    const portfolio=await load(current,{scope:'personal',dateZone:zone,includeCoaching:true});
    if(portfolio.denied)throw capabilityError(403,'FORBIDDEN');
    const approved=await cards(current,portfolio.deals.map(deal=>deal.baseId).filter(Boolean));
    return issueContext(portfolio,approved,current,zone,secret);
  }

  function check(expected,context) {
    if(expected.revision!==context.revision||expected.contextId!==context.contextId)
      throw capabilityError(409,'STALE_CONTEXT');
  }

  async function generate(actor,body,{signal}={}) {
    allowed(actor);
    const request=cleanRequest(body);
    const zone=timeZone(body.timeZone);
    const key=actor.id;
    if(active.has(key))throw capabilityError(429,'IN_PROGRESS');
    active.add(key);
    try {
      const before=await read(actor,zone);
      if(body.revision!==undefined||body.contextId!==undefined)check(body,before);
      const selection=selectedContext(request,before);
      const offered=aliasOptions(offerOptions(selection));
      if (!offered.some(entry=>entry.options.length)) {
        check(before,await read(actor,zone));
        return present(before,request,selection,offered,[],'not_requested');
      }
      let status='unavailable', chosen=[];
      if (callProvider) {
        const args=providerRequest(offered,selection.intent,request.mode);
        const deadline=new AbortController();
        const controller=signal?AbortSignal.any([deadline.signal,signal]):deadline.signal;
        const started=now();
        const timer=setTimeout(()=>deadline.abort(),providerMs);
        const cancelled=new Promise((_,reject)=>{
          if(controller.aborted)reject(capabilityError(499,'CANCELLED'));
          else controller.addEventListener('abort',()=>reject(capabilityError(499,'CANCELLED')),{once:true});
        });
        const diagnostics={requestId:null,model:null,httpStatus:null,responseBytes:null};
        let usage, stopReason=null, contentBlockTypes=[], failureCode=null;
        try {
          const result=await Promise.race([callProvider(args.messages,args.system,args.maxTokens,{
            signal:controller,maxBytes:8000,strict:true,outputFormat:args.outputFormat,diagnostics
          }),cancelled]);
          usage=result?.usage;
          stopReason=result?.stop_reason==null?null:STOP_REASONS.has(result.stop_reason)?result.stop_reason:'other';
          if(Array.isArray(result?.content)){
            contentBlockTypes=result.content.slice(0,8).map(block=>BLOCK_TYPES.has(block?.type)?block.type:'other');
          }
          chosen=providerSelections(result,offered);
          status=chosen.length?'complete':'no_selection';
        } catch(error) {
          if(signal?.aborted){
            status='cancelled';
            failureCode='CANCELLED';
            throw capabilityError(499,'CANCELLED');
          }
          status=deadline.signal.aborted?'timeout':error.code==='PROVIDER_RATE_LIMIT'?'rate_limited':error.code==='INVALID_RESPONSE'?'invalid_response':'unavailable';
          failureCode=status==='timeout'?'PROVIDER_TIMEOUT':error.failureCode||
            (status==='invalid_response'?'INVALID_RESPONSE':status==='rate_limited'?'HTTP_STATUS':'PROVIDER_TRANSPORT');
        } finally {
          clearTimeout(timer);
          metrics({status,mode:request.mode,ms:now()-started,bytes:args.bytes,...diagnostics,
            stopReason,contentBlockTypes,failureCode,selectionCount:chosen.length,
            inputTokens:Number.isSafeInteger(usage?.input_tokens)?usage.input_tokens:null,
            outputTokens:Number.isSafeInteger(usage?.output_tokens)?usage.output_tokens:null});
        }
      }
      if(signal?.aborted)throw capabilityError(499,'CANCELLED');
      check(before,await read(actor,zone));
      return present(before,request,selection,offered,chosen,status);
    } finally { active.delete(key); }
  }

  async function resolveSource(actor,body) {
    allowed(actor);
    if(!body||typeof body.actionId!=='string'||body.actionId.length>100)throw capabilityError(400,'INVALID_REQUEST');
    const context=await read(actor,timeZone(body.timeZone));
    check(body,context);
    if(typeof body.sourceProof!=='string'||!/^[a-f0-9]{64}$/.test(body.sourceProof)||
       !timingSafeEqual(Buffer.from(body.sourceProof,'hex'),Buffer.from(context.sign('source:'+body.actionId),'hex')))
      throw capabilityError(404,'OPPORTUNITY_UNAVAILABLE');
    const entry=context.entries.find(item=>item.options.some(option=>option.id===body.actionId));
    const option=entry?.options.find(item=>item.id===body.actionId);
    if(!option?.source)throw capabilityError(404,'OPPORTUNITY_UNAVAILABLE');
    const card=option.source.target==='comp'?entry.facts.competitive:null;
    return {baseId:entry.baseId,scenarioId:entry.facts.scenarioId,customerId:entry.facts.customerId,...option.source,
      ...(card ? {productId:card.productId,ciProductKey:card.ciProductKey,revisionId:card.revisionId} : {})};
  }
  return {generate,resolveSource};
}

module.exports={createPortfolioCoach,approvedCards,currentActor,timeZone,MAX_PROVIDER_MS};
