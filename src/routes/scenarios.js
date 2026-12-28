/* ═══════════════════════════════════════════════════════════════════
   src/routes/scenarios.js  —  Scenario persistence API

   GET    /api/scenarios               — list user's scenarios (current versions)
   POST   /api/scenarios               — save (new or new version)
   GET    /api/scenarios/:id           — single scenario
   GET    /api/scenarios/:id/versions  — all versions for a base_id
   PATCH  /api/scenarios/:id/narrative — autosave executive Three Whys
   PATCH  /api/scenarios/:id/share     — share with other users
   DELETE /api/scenarios/:id           — soft-delete one version
   DELETE /api/scenarios/group/:baseId — soft-delete all versions of a group

   Admin: GET /api/scenarios?all=true returns all users' scenarios.
   ═══════════════════════════════════════════════════════════════════ */

const express   = require('express');
const { query, transaction } = require('../db');
const { log, ACTIONS } = require('../audit');
const { requireAuth, hasRole } = require('../middleware/auth');
const { projectScenarioData } = require('../shared/scenario-roi-projection');
const { ensureCustomer } = require('../customers');
const { hasPermission, scenarioAccess, customerScopeSql } = require('../authorization');
const { BUYCYCLE_MIN_STAGE, parseBuyCycleStage, getBuyCycleStageLabel } = require('../shared/buycycle-stage');
const { parseOpportunityValue, validateOpportunityCurrency, buildOpportunityProfile } = require('../shared/opportunity-value');
const { normalizeProposalDraft, proposalMeta } = require('../shared/proposal-state');
const { validateSelection, resolveApproved, relevant } = require('../shared/customer-proof-catalog');
const { buildCustomerROIReportData } = require('../shared/customer-roi-report');
const { evaluateExecutiveOutputReadiness } = require('../shared/executive-output-readiness');
const { buildExecutivePptx } = require('../exports/executive-pptx');
const { buildExecutivePdf } = require('../exports/executive-pdf');
const { buildExecutiveDocx } = require('../exports/executive-docx');
const { buildRoiAssumptionsReportBundle } = require('../shared/roi-assumptions-report');
const { buildRoiAssumptionsPdf } = require('../exports/roi-assumptions-pdf');
const { loadExecutiveSource, executiveOutputModelFor, executiveReportFor } = require('../shared/executive-source');
const { FINANCIAL_INPUTS, EVENT_TYPES, normalizeValue, sameValue, freshness, isFinancialInput, isCustomerEvent, unitFor, savedScenarioCurrency, buildSnapshotRows, enforceProvenance, summarize } = require('../shared/value-history');
const { sendProblem, problem } = require('../shared/api-problem');
const { scenarioDisplayValue, historicalSnapshotMatches } = require('../shared/scenario-input-storage');
const { loadProspectEvidenceReview } = require('../shared/prospect-evidence-review');
const { applyRoiValueEvent } = require('../shared/roi-value-application');
const { persistExecutiveNarrative, resolveExecutiveNarrative } = require('../shared/executive-narrative');
const { executiveNarrativeRevision } = require('../shared/executive-output-model');
const { scenarioFinancialSummary } = require('../shared/scenario-financial-summary');

const router = express.Router();
router.use(requireAuth);

async function authorizedScenario(user,id,mode='view'){
  const access=await scenarioAccess(user,id,mode);
  if(!access.exists)return{error:'Scenario not found.',status:404};
  if(!access.allowed)return{error:'Access denied.',status:403};
  const {rows}=await query(`SELECT s.id,s.base_id,s.version,s.is_current,s.owner_id,s.customer_id,s.company,s.data,s.created_at,s.outcome,g.outcome governed_outcome FROM scenarios s LEFT JOIN scenario_stage_governance g ON g.scenario_id=s.id WHERE s.id=$1 AND s.deleted_at IS NULL`,[id]);
  return rows[0]||{error:'Scenario not found.',status:404};
}

async function canSaveScenarioVersion(user, scenario, dataQuery = query) {
  if (scenario.owner_id !== user.id && !hasRole(user, 'admin')) return false;
  const access = await scenarioAccess(user, scenario.id, 'edit', dataQuery);
  return access.allowed;
}

async function captureScenarioValueHistory(client,{scenario,sourceScenarioId,data,userId}){
  const rows=buildSnapshotRows(data),ids=rows.map(x=>x.originEventId).filter(Boolean);
  const events=ids.length?(await client.query(`SELECT e.*,u.is_active AS internal_actor_valid FROM roi_value_events e LEFT JOIN users u ON u.id=e.actor_user_id WHERE e.id=ANY($1::uuid[]) AND e.base_id=$2`,[ids,scenario.base_id])).rows:[];
  const byId=new Map(events.map(e=>[String(e.id),e]));
  const prior=sourceScenarioId?(await client.query(`SELECT * FROM scenario_roi_value_snapshots WHERE scenario_id=$1`,[sourceScenarioId])).rows:[];
  const priorByInput=new Map(prior.map(x=>[x.canonical_input,x]));
  const fieldStates={...(data.fieldStates||{})},fieldProvenance={...(data.fieldProvenance||{})};
  for(let row of rows){
    row.baseId=scenario.base_id;
    row=enforceProvenance(row,byId.get(String(row.originEventId)));
    const old=priorByInput.get(row.canonicalInput),historicalValue=old?.normalized_value??old?.value_text,currentValue=row.normalizedValue??row.valueText;
    const changed=old&&!historicalSnapshotMatches(row.canonicalInput,historicalValue,currentValue);
    let origin=row.originEventId&&byId.has(String(row.originEventId))?row.originEventId:null;
    if((changed||!old)&&!origin){
      const created=await client.query(`INSERT INTO roi_value_events(base_id,canonical_input,event_type,value_text,normalized_value,currency,unit,source_scenario_id,source_scenario_version,evidence_source,evidence_date,actor_user_id,provenance_state) VALUES($1,$2,'rep_updated',$3,$4,$5,$6,$7,$8,'Scenario save',CURRENT_DATE,$9,'estimated') RETURNING id`,[scenario.base_id,row.canonicalInput,row.valueText,row.normalizedValue,row.currency,row.unit,scenario.id,scenario.version,userId]);
      origin=created.rows[0].id;row.fieldState='estimated';row.provenance={state:'estimated',eventId:origin,source:'Rep updated — needs customer validation',date:new Date().toISOString().slice(0,10)};
    }else if(!changed&&old?.origin_event_id&&!origin){origin=old.origin_event_id;row.provenance=old.provenance||row.provenance;row.fieldState=old.field_state||row.fieldState;}
    fieldStates[row.canonicalInput]=row.fieldState;fieldProvenance[row.canonicalInput]={...(row.provenance||{}),eventId:origin||undefined};
    await client.query(`INSERT INTO scenario_roi_value_snapshots(scenario_id,base_id,scenario_version,canonical_input,value_text,normalized_value,unit,currency,field_state,provenance,origin_event_id,captured_at) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)`,[scenario.id,scenario.base_id,scenario.version,row.canonicalInput,row.valueText,row.normalizedValue,row.unit,row.currency,row.fieldState,JSON.stringify(fieldProvenance[row.canonicalInput]),origin,scenario.created_at||new Date()]);
  }
  const {rows:[saved]}=await client.query(`UPDATE scenarios SET data=jsonb_set(jsonb_set(data,'{fieldStates}',$2::jsonb,true),'{fieldProvenance}',$3::jsonb,true) WHERE id=$1 RETURNING data`,[scenario.id,JSON.stringify(fieldStates),JSON.stringify(fieldProvenance)]);
  return saved.data;
}

const WHY_META_KEYS=Object.freeze({threeWhysAct:'whyChange',threeWhysCi:'whyCloudInventory',threeWhysNow:'whyNow'});
function normalizeNarrativeMeta(narrative,requestedMeta={},submittedAnswers=[]){
  const submitted=new Map(submittedAnswers.map(a=>[String(a.question_id),a]));
  const evidence={whyChange:submitted.get('ve5')||submitted.get('ve6')||null,whyNow:submitted.get('ve2')||null},out={};
  for(const [field,key] of Object.entries(WHY_META_KEYS)){
    if(!Object.prototype.hasOwnProperty.call(narrative,field))continue;
    const value=String(narrative[field]||'').trim(),requested=requestedMeta?.[key]||{},reference=evidence[key],matches=key!=='whyCloudInventory'&&value&&reference&&sameValue(value,String(reference.answer_text||reference.answer||'').trim());
    const source=!value?'empty':matches?'customer_discovery':requested.source==='ai_draft'?'ai_draft':requested.source==='historical_unknown'?'historical_unknown':'rep_authored';
    out[key]={source,validationStatus:source==='customer_discovery'?'Customer supported':source==='ai_draft'?'AI draft — review and validate':source==='empty'?'To validate':'Needs validation',updatedAt:new Date().toISOString(),...(source==='customer_discovery'?{discoverySubmissionId:reference.submission_id,submissionNumber:Number(reference.submission_number),questionId:String(reference.question_id),submittedAt:reference.submitted_at,sourceScenarioId:reference.source_scenario_id||null,sourceScenarioVersion:reference.source_scenario_version==null?null:Number(reference.source_scenario_version)}:{})};
  }
  return out;
}

const executiveNoStore=res=>{res.set('Cache-Control','private, no-store, max-age=0');res.set('Pragma','no-cache');res.set('Expires','0');};
router.get('/:id/executive-output-model',async(req,res)=>{const started=Date.now(),requestId=String(req.get('X-Executive-Request-Id')||'').slice(0,80)||null;try{const outputType=String(req.query.output||'executive_view'),model=await executiveOutputModelFor(req.user,req.params.id,{outputType});if(model.error)return res.status(model.status).json({error:model.error});executiveNoStore(res);res.set('X-Executive-Model-Revision',model.revision.modelRevision);console.info('executive_model.completed',{scenarioId:req.params.id,userId:req.user.id,scenarioVersion:model.revision.scenarioVersion,narrativeRevision:model.revision.narrativeRevision,modelRevision:model.revision.modelRevision,requestId,elapsedMs:Date.now()-started});res.json(model);}catch(err){console.error('executive_model.failed',{scenarioId:req.params.id,userId:req.user.id,requestId,elapsedMs:Date.now()-started,message:err.message});res.status(err.status||500).json({error:'Unable to load the current Executive Value Story. Please retry.'});}});
router.get('/:id/executive-value-story',async(req,res)=>{try{const model=await executiveOutputModelFor(req.user,req.params.id,{outputType:'executive_view'});if(model.error)return res.status(model.status).json({error:model.error});executiveNoStore(res);res.json(model.story);}catch(err){console.error('Executive Value Story error:',err.message);res.status(500).json({error:'Failed to build Executive Value Story.'});}});
router.get('/:id/executive-output-readiness',async(req,res)=>{try{const model=await executiveOutputModelFor(req.user,req.params.id,{outputType:String(req.query.output||'executive_view')});if(model.error)return res.status(model.status).json({error:model.error});executiveNoStore(res);res.json(model.readiness);}catch(err){res.status(err.status||500).json({error:err.message||'Failed to evaluate executive output readiness.'});}});
router.post('/:id/executive-output-readiness/acknowledge',async(req,res)=>{try{const outputType=String(req.body?.outputType||'pptx'),model=await executiveOutputModelFor(req.user,req.params.id,{outputType});if(model.error)return res.status(model.status).json({error:model.error});const {story,readiness}=model;if(readiness.status!=='review')return res.status(409).json({error:'Acknowledgement is only available for Review Before Sharing outputs.',readiness});await log({userId:req.user.id,action:'executive_output.review_acknowledged',entityType:'scenario',entityId:req.params.id,detail:{outputType,storyRevision:story.storyRevision,warningIds:readiness.warnings.map(x=>x.id)},ipAddress:req.ip});res.json({acknowledged:true,storyRevision:story.storyRevision});}catch(err){res.status(500).json({error:'Failed to record review acknowledgement.'});}});

const EXECUTIVE_EXPORT_SERVER_TIMEOUT_MS=25000;
function withExecutiveExportTimeout(label,task){
  let timer;
  const timeout=new Promise((_,reject)=>{timer=setTimeout(()=>{const error=new Error(`${label} generation timed out.`);error.status=504;reject(error);},EXECUTIVE_EXPORT_SERVER_TIMEOUT_MS);});
  return Promise.race([Promise.resolve().then(task),timeout]).finally(()=>clearTimeout(timer));
}

async function governedRoiAssumptions(req){
  const source=await loadExecutiveSource(req.user,req.params.id);
  if(source.error)throw Object.assign(new Error(source.error),{status:source.status});
  const bundle=buildRoiAssumptionsReportBundle(source),readiness=evaluateExecutiveOutputReadiness(bundle.story,{outputType:'roi_assumptions'});
  const internalDraft=req.query.internalDraft==='true',reviewAcknowledged=req.query.reviewAcknowledged==='true';
  if(readiness.status==='draft_only'&&!internalDraft)throw Object.assign(new Error('This output is available only as an internal draft.'),{status:409,readiness});
  if(readiness.status==='review'&&!reviewAcknowledged)throw Object.assign(new Error('Review acknowledgement is required before creating this output.'),{status:409,readiness});
  const draft=readiness.status==='draft_only',audience=draft?'internal':'customer';
  return{...bundle,readiness,presentation:{status:readiness.status,label:readiness.label,audience,draft,review:readiness.status==='review'}};
}
router.get('/:id/roi-assumptions-report',async(req,res)=>{const started=Date.now();try{const output=await governedRoiAssumptions(req);res.set('Cache-Control','private, no-store');console.info('roi_assumptions_web.completed',{scenarioId:req.params.id,userId:req.user.id,status:output.readiness.status,elapsedMs:Date.now()-started});return res.json({report:output.report,presentation:output.presentation});}catch(err){console.error('roi_assumptions_web.failed',{scenarioId:req.params.id,userId:req.user.id,status:err.status||500,message:err.message});return res.status(err.status||500).json({error:err.message||'ROI Assumptions & Results could not be loaded.',...(err.readiness?{readiness:err.readiness}:{})});}});
router.get('/:id/export-roi-assumptions-pdf',async(req,res)=>{const started=Date.now();try{const output=await withExecutiveExportTimeout('ROI Assumptions PDF',()=>governedRoiAssumptions(req)),buffer=await withExecutiveExportTimeout('ROI Assumptions PDF',()=>buildRoiAssumptionsPdf(output.report,output.presentation));if(!Buffer.isBuffer(buffer)||buffer.length<500)throw new Error('PDF generation returned an invalid file.');const safe=value=>String(value||'Saved-Scenario').replace(/[^a-z0-9]+/gi,'-').replace(/^-|-$/g,'').slice(0,70)||'Saved-Scenario',prefix=output.presentation.draft?'Cloud_Inventory_INTERNAL_DRAFT_ROI_Assumptions':'Cloud_Inventory_ROI_Assumptions',name=`${prefix}_${safe(output.report.identity.customer)}_${safe(output.report.identity.scenario)}.pdf`;res.set('Content-Type','application/pdf');res.set('Content-Disposition',`attachment; filename="${name}"`);res.set('Cache-Control','private, no-store');res.set('X-Executive-Readiness',output.readiness.status);console.info('roi_assumptions_pdf.completed',{scenarioId:req.params.id,userId:req.user.id,status:output.readiness.status,bytes:buffer.length,elapsedMs:Date.now()-started});return res.send(buffer);}catch(err){const errorId=`roi-assumptions-${Date.now().toString(36)}`;console.error('roi_assumptions_pdf.failed',{scenarioId:req.params.id,userId:req.user.id,errorId,status:err.status||500,elapsedMs:Date.now()-started,message:err.message});return res.status(err.status||500).json({error:err.status===504?'ROI Assumptions & Results PDF generation timed out. Please retry.':(err.message||'ROI Assumptions & Results PDF could not be generated. Please retry.'),errorId,...(err.readiness?{readiness:err.readiness}:{})});}});

router.get('/:id/export-pptx',async(req,res)=>{
  const started=Date.now(),scenarioId=String(req.params.id),internalDraft=req.query.internalDraft==='true',reviewAcknowledged=req.query.reviewAcknowledged==='true';
  console.info('executive_pptx.started',{scenarioId,internalDraft});
  try{
    const report=await withExecutiveExportTimeout('PowerPoint',()=>executiveReportFor(req.user,scenarioId,{outputType:'pptx'}));
    if(report.error)return res.status(report.status).json({error:report.error});
    const story=report.story;
    const readiness=report.outputModel.readiness;
    if(readiness.status==='draft_only'&&!internalDraft)return res.status(409).json({error:'This output is available only as an internal draft.',readiness});
    if(readiness.status==='review'&&!reviewAcknowledged)return res.status(409).json({error:'Review acknowledgement is required before export.',readiness});
    const buffer=await withExecutiveExportTimeout('PowerPoint',()=>buildExecutivePptx(report,{internalDraft:readiness.status==='draft_only'||internalDraft}));
    const customer=String(story.meta.customer||'Prospect').replace(/[^a-z0-9]+/gi,'-').replace(/^-|-$/g,'').slice(0,80)||'Prospect';
    res.set('Content-Type','application/vnd.openxmlformats-officedocument.presentationml.presentation');
    res.set('Content-Disposition',`attachment; filename="Cloud-Inventory-ROI-${customer}-Executive-Review-${new Date().toISOString().slice(0,10)}.pptx"`);
    res.set('X-Executive-Readiness',readiness.status);
    console.info('executive_pptx.completed',{scenarioId,status:readiness.status,bytes:buffer.length,elapsedMs:Date.now()-started});
    return res.send(buffer);
  }catch(err){
    const errorId=`pptx-${Date.now().toString(36)}`;
    console.error('executive_pptx.failed',{scenarioId,errorId,elapsedMs:Date.now()-started,message:err.message});
    return res.status(err.status||500).json({error:err.status===504?'PowerPoint generation timed out. Please retry.':'PowerPoint could not be generated. Please retry.',errorId});
  }
});

async function exportReport(req,res,kind){
  const started=Date.now(),scenarioId=String(req.params.id),internalDraft=req.query.internalDraft==='true',reviewAcknowledged=req.query.reviewAcknowledged==='true';
  console.info(`executive_${kind}.started`,{scenarioId,userId:req.user.id,internalDraft});
  try{
    const report=await withExecutiveExportTimeout(kind.toUpperCase(),()=>executiveReportFor(req.user,scenarioId,{outputType:kind}));
    if(report.error){console.warn(`executive_${kind}.denied`,{scenarioId,userId:req.user.id,status:report.status});return res.status(report.status).json({error:report.error});}
    console.info(`executive_${kind}.source_ready`,{scenarioId,userId:req.user.id,elapsedMs:Date.now()-started});
    const readiness=report.outputModel.readiness;
    if(readiness.status==='draft_only'&&!internalDraft)return res.status(409).json({error:'This output is available only as an internal draft.',readiness});
    if(readiness.status==='review'&&!reviewAcknowledged)return res.status(409).json({error:'Review acknowledgement is required before export.',readiness});
    const draft=readiness.status==='draft_only'||internalDraft;
    console.info(`executive_${kind}.generation_started`,{scenarioId,userId:req.user.id,status:readiness.status});
    const buffer=await withExecutiveExportTimeout(kind.toUpperCase(),()=>kind==='pdf'?buildExecutivePdf(report,{internalDraft:draft}):buildExecutiveDocx(report,{internalDraft:draft}));
    if(!Buffer.isBuffer(buffer)||buffer.length<500)return res.status(500).json({error:`${kind.toUpperCase()} generation returned an invalid file.`});
    const customer=String(report.customer.name||'Prospect').replace(/[^a-z0-9]+/gi,'-').replace(/^-|-$/g,'').slice(0,80)||'Prospect',date=new Date().toISOString().slice(0,10);
    if(kind==='pdf'){
      res.set('Content-Type','application/pdf');
      res.set('Content-Disposition',`attachment; filename="Cloud-Inventory-ROI-${customer}-${date}.pdf"`);
    }else{
      res.set('Content-Type','application/vnd.openxmlformats-officedocument.wordprocessingml.document');
      res.set('Content-Disposition',`attachment; filename="Cloud-Inventory-ROI-${customer}-Business-Case-${date}.docx"`);
    }
    res.set('Cache-Control','private, no-store');res.set('X-Executive-Readiness',readiness.status);
    console.info(`executive_${kind}.generation_completed`,{scenarioId,userId:req.user.id,status:readiness.status,bytes:buffer.length,elapsedMs:Date.now()-started});
    res.once('finish',()=>console.info(`executive_${kind}.response_completed`,{scenarioId,userId:req.user.id,status:readiness.status,bytes:buffer.length,elapsedMs:Date.now()-started}));
    console.info(`executive_${kind}.response_started`,{scenarioId,userId:req.user.id,bytes:buffer.length});
    return res.send(buffer);
  }catch(err){const errorId=`${kind}-${Date.now().toString(36)}`;console.error(`executive_${kind}.failed`,{scenarioId,userId:req.user.id,errorId,elapsedMs:Date.now()-started,message:err.message});return res.status(err.status||500).json({error:err.status===504?`${kind.toUpperCase()} generation timed out. Please retry.`:`${kind.toUpperCase()} could not be generated. Please retry.`,errorId});}
}
router.get('/:id/export-pdf',(req,res)=>exportReport(req,res,'pdf'));
router.get('/:id/export-docx',(req,res)=>exportReport(req,res,'docx'));

/* ── Shared columns (never return full JSONB on list to keep payload small) ── */
const LIST_COLS = `
  s.id, s.base_id, s.version, s.is_current, s.name, s.company,
  s.owner_id, s.shared_with, s.industry, s.deal_stage, s.exec_audience, s.solution,
  s.version_note, s.created_at, s.updated_at,
  s.outcome, s.outcome_reason, s.realized_value, s.outcome_at,
  s.customer_id,
  s.data AS financial_source,
  (s.data->>'annualBenefit')::numeric AS annual_benefit,
  COALESCE((s.data->>'totalContractRoi')::numeric,(s.data->>'roi')::numeric) AS roi,
  (s.data->>'npv3')::numeric          AS npv3,
  COALESCE((s.data->>'totalContractNpv')::numeric,(s.data->>'npv5')::numeric) AS npv5,
  COALESCE((s.data->>'contractPayback')::numeric,(s.data->>'paybackFromSigning')::numeric,(s.data->>'payback')::numeric) AS payback,
  (s.data->>'totalContractBenefit')::numeric AS total_contract_benefit,
  (s.data->>'totalContractInvestment')::numeric AS total_contract_investment,
  (s.data->>'totalContractNetBenefit')::numeric AS total_contract_net_benefit,
  (s.data->>'totalContractRoi')::numeric AS total_contract_roi,
  (s.data->>'totalContractNpv')::numeric AS total_contract_npv,
  (s.data->>'contractPayback')::numeric AS contract_payback,
  (s.data->>'contractMonths')::numeric AS contract_months,
  (s.data->>'invest')::numeric AS annual_subscription,
  (s.data->>'otc')::numeric AS one_time_costs,
  (s.data->>'revenue')::numeric AS revenue,
  (s.data->>'users')::numeric AS users,
  u.username AS owner_username
  ,COALESCE(g.current_stage, 2) AS current_buy_cycle_stage
  ,COALESCE(g.rep_assessed_stage, COALESCE(g.current_stage, 2)) AS rep_assessed_stage
  ,g.outcome AS buy_cycle_outcome
  ,g.opportunity_profile
`;

/* Governed stage/outcome are the current workflow state. The older scenario
   columns remain compatibility mirrors only and are named explicitly. */
function presentScenario(row) {
  const {
    outcome: legacyOutcome,
    outcome_reason: legacyOutcomeReason,
    outcome_at: legacyOutcomeAt,
    buy_cycle_outcome: governedOutcome,
    opportunity_profile: opportunityProfile,
    financial_source: financialSource,
    ...scenario
  } = row;
  const narrative=resolveExecutiveNarrative(scenario.data||{});
  scenario.data={...(scenario.data||{}),threeWhysAct:narrative.whyChange.value||null,threeWhysNow:narrative.whyNow.value||null,threeWhysCi:narrative.whyCloudInventory.value||null,threeWhysMeta:{whyChange:narrative.whyChange.meta,whyNow:narrative.whyNow.meta,whyCloudInventory:narrative.whyCloudInventory.meta}};
  const narrativeRevision=executiveNarrativeRevision(scenario.data);
  const financial=scenarioFinancialSummary(financialSource||{},{scenarioVersion:row.version,currency:scenario.data.currency});
  const stage = parseBuyCycleStage(row.current_buy_cycle_stage, BUYCYCLE_MIN_STAGE);
  return {
    ...scenario,
    narrativeRevision,
    currency:financial.currency,
    annual_benefit:financial.annualCustomerBenefit,
    roi:financial.contractROI,
    npv3:financial.NPV,
    npv5:financial.NPV,
    payback:financial.paybackMonths,
    total_contract_benefit:financial.totalContractBenefit,
    total_contract_investment:financial.modeledCustomerInvestment,
    total_contract_net_benefit:financial.netEconomicBenefit,
    total_contract_roi:financial.contractROI,
    total_contract_npv:financial.NPV,
    contract_payback:financial.paybackMonths,
    contract_months:financial.contractTermMonths,
    annual_subscription:financial.annualSubscription,
    one_time_costs:financial.oneTimeCosts,
    revenue:financial.revenue,
    users:financial.users,
    legacyOutcome: legacyOutcome || null,
    legacyOutcomeReason: legacyOutcomeReason || null,
    legacyOutcomeAt: legacyOutcomeAt || null,
    currentBuyCycleStage: stage,
    currentBuyCycleStageLabel: getBuyCycleStageLabel(stage),
    repAssessedStage: parseBuyCycleStage(row.rep_assessed_stage, stage),
    outcome: governedOutcome || null,
    opportunityProfile: opportunityProfile || {}
  };
}

/* ═══════════════════════════════════════
   GET /api/scenarios
   ═══════════════════════════════════════ */
router.get('/', async (req, res) => {
  try {
    const isAdmin  = hasPermission(req.user,'view_all_customers');
    const canViewTeam = isAdmin || hasPermission(req.user,'view_team_customers');
    const showAll  = canViewTeam && req.query.all === 'true';
    const baseId   = req.query.base_id;

    let sql, params;

    if (baseId) {
      /* All versions for one base_id */
      sql = `
        SELECT ${LIST_COLS}
        FROM scenarios s
        JOIN users u ON u.id = s.owner_id
        LEFT JOIN scenario_stage_governance g ON g.scenario_id=s.id
        LEFT JOIN customers c ON c.id=s.customer_id
        WHERE s.base_id = $1
          AND s.deleted_at IS NULL
          AND (s.owner_id = $2 OR $2 = ANY(s.shared_with) OR $3 OR ($4 AND s.customer_id IS NOT NULL AND ${customerScopeSql('c','$2')}))
        ORDER BY s.version DESC`;
      params = [baseId, req.user.id, isAdmin, canViewTeam];

    } else if (showAll) {
      /* Scoped team/global current scenarios. */
      sql = `
        SELECT ${LIST_COLS}
        FROM scenarios s
        JOIN users u ON u.id = s.owner_id
        LEFT JOIN scenario_stage_governance g ON g.scenario_id=s.id
        LEFT JOIN customers c ON c.id=s.customer_id
        WHERE s.is_current = TRUE AND s.deleted_at IS NULL AND ($2 OR (c.id IS NOT NULL AND ${customerScopeSql('c','$1')}))
        ORDER BY s.updated_at DESC`;
      params = [req.user.id,isAdmin];

    } else {
      /* Normal: user's own + shared — current versions only */
      sql = `
        SELECT ${LIST_COLS}
        FROM scenarios s
        JOIN users u ON u.id = s.owner_id
        LEFT JOIN scenario_stage_governance g ON g.scenario_id=s.id
        WHERE s.is_current = TRUE
          AND s.deleted_at IS NULL
          AND (s.owner_id = $1 OR $1 = ANY(s.shared_with) OR ($2 AND s.customer_id IS NOT NULL AND EXISTS(SELECT 1 FROM customers c WHERE c.id=s.customer_id AND ${customerScopeSql('c','$1')})))
        ORDER BY s.updated_at DESC`;
      params = [req.user.id,canViewTeam];
    }

    const { rows } = await query(sql, params);
    res.json(rows.map(presentScenario));

  } catch (err) {
    console.error('List scenarios error:', err.message);
    res.status(500).json({ error: 'Failed to load scenarios.' });
  }
});

/* Opportunity-wide immutable evidence, resolved from any scenario version. */
router.get('/:id/discovery-submissions',async(req,res)=>{try{
  const sc=await authorizedScenario(req.user,req.params.id);if(sc.error)return res.status(sc.status).json({error:sc.error});
  const {rows}=await query(`SELECT ds.id,ds.discovery_session_id,ds.source_scenario_id,ds.source_scenario_version,ds.submission_number,ds.submitted_at,ds.answer_count,ds.submitted_by,ds.created_at,(ds.source_scenario_id=$2) selected_scenario_source FROM discovery_submissions ds WHERE ds.base_id=$1 ORDER BY ds.submitted_at DESC,ds.submission_number DESC`,[sc.base_id,sc.id]);
  res.json({baseId:sc.base_id,selectedScenario:{id:sc.id,version:sc.version},submissions:rows});
}catch(err){console.error('Submission history error:',err.message);res.status(500).json({error:'Failed to load submission history.'});}});

router.get('/:id/discovery-submissions/:submissionId',async(req,res)=>{try{
  const sc=await authorizedScenario(req.user,req.params.id);if(sc.error)return res.status(sc.status).json({error:sc.error});
  const head=await query(`SELECT * FROM discovery_submissions WHERE id=$1 AND base_id=$2`,[req.params.submissionId,sc.base_id]);if(!head.rows.length)return res.status(404).json({error:'Submission not found.'});
  const answers=await query(`SELECT question_id,question_text,section,classification,canonical_input,answer_text,normalized_value,unit FROM discovery_submission_answers WHERE submission_id=$1 ORDER BY section,question_id`,[req.params.submissionId]);
  res.json({submission:head.rows[0],answers:answers.rows,immutable:true});
}catch(err){res.status(500).json({error:'Failed to load submission snapshot.'});}});

/* One server-owned review projection replaces the former browser-side join of
   three independently timed responses. Empty submissions remain a successful
   response; route/database failures remain distinguishable failures. */
router.get('/:id/prospect-evidence-review',async(req,res)=>{try{
  const sc=await authorizedScenario(req.user,req.params.id);if(sc.error)return res.status(sc.status).json({error:sc.error});
  const editAccess=await scenarioAccess(req.user,req.params.id,'edit');
  const review=await transaction(async client=>{
    await client.query('SET TRANSACTION ISOLATION LEVEL REPEATABLE READ READ ONLY');
    const fresh=await client.query(`SELECT s.id,s.base_id,s.version,s.is_current,s.data,s.outcome,g.outcome governed_outcome FROM scenarios s LEFT JOIN scenario_stage_governance g ON g.scenario_id=s.id WHERE s.id=$1 AND s.deleted_at IS NULL`,[sc.id]);
    if(!fresh.rows[0])throw Object.assign(new Error('Scenario not found.'),{status:404});
    return loadProspectEvidenceReview({client,scenario:fresh.rows[0],canEdit:!!editAccess.allowed});
  });
  res.json(review);
}catch(err){console.error('Prospect evidence review error:',err.message);res.status(err.status||500).json({error:err.status?err.message:'Prospect evidence could not be loaded.'});}});

router.get('/:id/value-history',async(req,res)=>{try{
  const sc=await authorizedScenario(req.user,req.params.id);if(sc.error)return res.status(sc.status).json({error:sc.error});
  const editAccess=await scenarioAccess(req.user,req.params.id,'edit');
  const input=req.query.input?String(req.query.input):null;if(input&&!isFinancialInput(input))return res.status(400).json({error:'Unknown financial input.'});
  const events=(await query(`SELECT e.*,ds.submission_number,u.username actor_username FROM roi_value_events e LEFT JOIN discovery_submissions ds ON ds.id=e.discovery_submission_id LEFT JOIN users u ON u.id=e.actor_user_id WHERE e.base_id=$1 ${input?'AND e.canonical_input=$2':''} ORDER BY e.created_at DESC`,input?[sc.base_id,input]:[sc.base_id])).rows;
  const snapshots=(await query(`SELECT * FROM scenario_roi_value_snapshots WHERE base_id=$1 ${input?'AND canonical_input=$2':''} ORDER BY scenario_version DESC,canonical_input`,input?[sc.base_id,input]:[sc.base_id])).rows;
  const applications=(await query(`SELECT a.*,u.username applied_by_username FROM roi_value_applications a LEFT JOIN users u ON u.id=a.actor_user_id WHERE a.target_scenario_id=$1 ${input?'AND a.canonical_input=$2':''} ORDER BY a.created_at DESC`,input?[sc.id,input]:[sc.id])).rows,applicationByEvent=new Map(applications.map(a=>[String(a.source_value_event_id),a]));
  const selected=sc.is_current?buildSnapshotRows(sc.data||{}).map(x=>({scenario_id:sc.id,base_id:sc.base_id,scenario_version:sc.version,canonical_input:x.canonicalInput,value_text:x.valueText,normalized_value:x.normalizedValue,unit:x.unit,currency:x.currency,field_state:x.fieldState,provenance:x.provenance,origin_event_id:x.originEventId,working_value:true})):snapshots.filter(x=>String(x.scenario_id)===String(sc.id));const grouped={};for(const key of new Set([...events.map(x=>x.canonical_input),...selected.map(x=>x.canonical_input)])){const used=selected.find(x=>x.canonical_input===key),ev=events.filter(x=>x.canonical_input===key).map(x=>({...x,application:applicationByEvent.get(String(x.id))||null,isApplied:String(used?.origin_event_id||'')===String(x.id),freshness:isCustomerEvent(x)?freshness(x.evidence_date||x.created_at):{status:'Needs Review',days:null,customerSupported:false},occurredAfterScenario:(Number(x.source_scenario_version)||0)>Number(sc.version)}));grouped[key]=summarize(ev,used);}
  res.json({baseId:sc.base_id,selectedScenario:{id:sc.id,version:sc.version,isCurrent:sc.is_current,isClosed:!!(sc.governed_outcome||sc.outcome),canEdit:!!editAccess.allowed},inputs:grouped,events,snapshots,applications});
}catch(err){console.error('Value history error:',err.message);res.status(500).json({error:'Failed to load Value History.'});}});

router.post('/:id/value-history/:canonicalInput/revalidate',async(req,res)=>{try{
  const sc=await authorizedScenario(req.user,req.params.id,'edit');if(sc.error)return res.status(sc.status).json({error:sc.error});if(!sc.is_current||sc.governed_outcome||sc.outcome)return res.status(409).json({error:'Revalidation is recorded from an active current scenario; historical and closed scenarios remain read-only.'});
  const input=String(req.params.canonicalInput),b=req.body||{};if(!isFinancialInput(input))return res.status(400).json({error:'This field is not a financial ROI input.'});
  const value=normalizeValue(b.value);if(value===null)return res.status(400).json({error:'A valid value is required.'});if(!b.stakeholderId||!b.evidenceDate||!String(b.source||'').trim())return res.status(400).json({error:'Validating stakeholder, evidence date, and source are required.'});
  const date=new Date(b.evidenceDate+'T00:00:00Z');if(!Number.isFinite(date.getTime())||date>new Date())return res.status(400).json({error:'Evidence date must be valid and cannot be in the future.'});
  const stakeholder=await query(`SELECT st.id,st.name,st.title FROM stakeholders st WHERE st.id=$1 AND ((st.scenario_id IN(SELECT id FROM scenarios WHERE base_id=$2)) OR (st.owner_id=$3 AND LOWER(st.company)=LOWER($4)))`,[b.stakeholderId,sc.base_id,sc.owner_id,sc.company]);if(!stakeholder.rows.length)return res.status(400).json({error:'The validating stakeholder must belong to this opportunity.'});const person=stakeholder.rows[0];
  const created=await query(`INSERT INTO roi_value_events(base_id,canonical_input,event_type,value_text,normalized_value,currency,unit,source_scenario_id,source_scenario_version,stakeholder_id,stakeholder_name_snapshot,stakeholder_title_snapshot,evidence_source,evidence_note,evidence_date,actor_user_id,provenance_state,supersedes_event_id) VALUES($1,$2,'customer_revalidated',$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,'confirmed_customer',$16) RETURNING *`,[sc.base_id,input,String(b.value),value,b.currency||sc.data?.currency||null,unitFor(input),sc.id,sc.version,person.id,person.name,person.title,String(b.source).trim(),String(b.note||'').trim()||null,b.evidenceDate,req.user.id,b.supersedesEventId||null]);
  await log({userId:req.user.id,action:'roi_value.revalidated',entityType:'roi_value_event',entityId:created.rows[0].id,detail:{baseId:sc.base_id,canonicalInput:input,scenarioId:sc.id},ipAddress:req.ip});res.status(201).json({...created.rows[0],freshness:freshness(b.evidenceDate)});
}catch(err){console.error('Value revalidation error:',err.message);res.status(err.code==='23503'?400:500).json({error:err.message||'Failed to revalidate value.'});}});

router.post('/:id/value-history/:canonicalInput/rep-confirm',async(req,res)=>{try{
  const access=await authorizedScenario(req.user,req.params.id,'edit');if(access.error)return res.status(access.status).json({error:access.error});
  const input=String(req.params.canonicalInput),b=req.body||{};if(!isFinancialInput(input))return res.status(400).json({error:'This field is not a financial ROI input.'});
  const value=normalizeValue(b.value);if(value===null)return res.status(400).json({error:'A valid current value is required.'});
  const note=String(b.note||'').trim().slice(0,1000)||null;
  const result=await transaction(async client=>{
    const locked=await client.query(`SELECT s.id,s.base_id,s.version,s.is_current,s.data,s.outcome,g.outcome governed_outcome FROM scenarios s LEFT JOIN scenario_stage_governance g ON g.scenario_id=s.id WHERE s.id=$1 AND s.deleted_at IS NULL FOR UPDATE OF s`,[access.id]);const sc=locked.rows[0];
    if(!sc||!sc.is_current||sc.governed_outcome||sc.outcome)throw Object.assign(new Error('Rep confirmation is available only on an active current scenario.'),{status:409});
    if(!sameValue(scenarioDisplayValue(sc.data||{},input),value))throw Object.assign(new Error('Save the current working value before confirming it.'),{status:409});
    const actor=await client.query('SELECT id,username FROM users WHERE id=$1 AND is_active=TRUE',[req.user.id]);if(!actor.rows.length)throw Object.assign(new Error('An active internal user is required to confirm this value.'),{status:403});
    const previous=await client.query(`SELECT id FROM roi_value_events WHERE base_id=$1 AND canonical_input=$2 AND event_type='rep_confirmed' ORDER BY created_at DESC LIMIT 1`,[sc.base_id,input]);
    const created=await client.query(`INSERT INTO roi_value_events(base_id,canonical_input,event_type,value_text,normalized_value,currency,unit,source_scenario_id,source_scenario_version,evidence_source,evidence_note,evidence_date,actor_user_id,provenance_state,supersedes_event_id) VALUES($1,$2,'rep_confirmed',$3,$4,$5,$6,$7,$8,'Internal review',$9,CURRENT_DATE,$10,'confirmed',$11) RETURNING *`,[sc.base_id,input,String(b.value),value,savedScenarioCurrency(sc.data),unitFor(input),sc.id,sc.version,note,req.user.id,previous.rows[0]?.id||null]);
    const event=created.rows[0],provenance={state:'confirmed',eventId:event.id,source:'Internally confirmed',value:event.normalized_value??event.value_text,confirmedBy:actor.rows[0].username,confirmedAt:event.created_at,note:event.evidence_note};
    await client.query(`UPDATE scenarios SET data=jsonb_set(jsonb_set(COALESCE(data,'{}'::jsonb),'{fieldStates}',COALESCE(data->'fieldStates','{}'::jsonb)||jsonb_build_object($2::text,'confirmed'),true),'{fieldProvenance}',COALESCE(data->'fieldProvenance','{}'::jsonb)||jsonb_build_object($2::text,$3::jsonb),true),updated_at=NOW() WHERE id=$1`,[sc.id,input,JSON.stringify(provenance)]);
    return{event,actor:actor.rows[0],provenance,sc};
  });
  await log({userId:req.user.id,action:'roi_value.rep_confirmed',entityType:'roi_value_event',entityId:result.event.id,detail:{baseId:result.sc.base_id,canonicalInput:input,scenarioId:result.sc.id,normalizedValue:value},ipAddress:req.ip});
  res.status(201).json({...result.event,actor_username:result.actor.username,provenance:result.provenance});
}catch(err){console.error('Rep confirmation error:',err.message);res.status(err.status||500).json({error:err.status?err.message:'Rep confirmation could not be recorded.'});}});

router.post('/:id/value-history/:canonicalInput/apply',async(req,res)=>{try{
  const sc=await authorizedScenario(req.user,req.params.id,'edit');if(sc.error)return res.status(sc.status).json({error:sc.error});
  const input=String(req.params.canonicalInput);
  const result=await transaction(client=>applyRoiValueEvent({client,scenarioId:sc.id,authorizedBaseId:sc.base_id,canonicalInput:input,eventId:req.body?.eventId,userId:req.user.id,ipAddress:req.ip,idempotencyKey:req.body?.idempotencyKey}));
  if(!result.ok){console.warn('roi_value.apply_rejected',{scenarioId:sc.id,baseId:sc.base_id,canonicalInput:input,eventId:req.body?.eventId||null,code:result.problem.code,phase:result.problem.phase});return sendProblem(res,result.problem);}
  res.status(result.alreadyApplied?200:201).json({apply:result.apply,application:result.application,alreadyApplied:result.alreadyApplied});
}catch(err){console.error('roi_value.apply_failed',{scenarioId:req.params.id,canonicalInput:req.params.canonicalInput,eventId:req.body?.eventId||null,phase:'value-application',message:err.message});return sendProblem(res,problem({status:500,code:'VALUE_APPLICATION_FAILED',title:'Value application failed',detail:'The verified value could not be applied. Please try again or contact an administrator.',phase:'value-application'}));}});

/* ═══════════════════════════════════════
   GET /api/scenarios/:id
   ═══════════════════════════════════════ */
router.get('/:id', async (req, res) => {
  try {
    const access=await scenarioAccess(req.user,req.params.id,'view');
    if(!access.exists)return res.status(404).json({error:'Scenario not found.'});
    if(!access.allowed)return res.status(403).json({error:'Access denied.'});
    const { rows } = await query(
      `SELECT s.*, u.username AS owner_username,
              COALESCE(g.current_stage,2) AS current_buy_cycle_stage,
              COALESCE(g.rep_assessed_stage,COALESCE(g.current_stage,2)) AS rep_assessed_stage,
              g.outcome AS buy_cycle_outcome,
              g.opportunity_profile
       FROM scenarios s JOIN users u ON u.id = s.owner_id
       LEFT JOIN scenario_stage_governance g ON g.scenario_id=s.id
       WHERE s.id = $1 AND s.deleted_at IS NULL
         `,
      [req.params.id]
    );
    if (!rows.length) return res.status(404).json({ error: 'Scenario not found.' });

    await log({
      userId: req.user.id, action: ACTIONS.SCENARIO_LOADED,
      entityType: 'scenario', entityId: req.params.id,
      detail: { name: rows[0].name, company: rows[0].company }, ipAddress: req.ip
    });

    res.json({ ...presentScenario(rows[0]), canSaveVersion: await canSaveScenarioVersion(req.user, rows[0]) });
  } catch (err) {
    console.error('Get scenario error:', err.message);
    res.status(500).json({ error: 'Failed to load scenario.' });
  }
});

/* Scenario-scoped proposal artifact. Proposal edits update JSON in place and
   deliberately do not create ROI versions or mutate governance state. */
router.get('/:id/proposal', async (req,res)=>{
  try{
    const access=await scenarioAccess(req.user,req.params.id,'view');
    if(!access.exists)return res.status(404).json({error:'Scenario not found.'});
    if(!access.allowed)return res.status(403).json({error:'Access denied.'});
    const {rows}=await query(`SELECT id,version,data->'proposalDraft' proposal,data->'proposalMeta' metadata FROM scenarios WHERE id=$1 AND deleted_at IS NULL`,[req.params.id]);
    if(!rows.length)return res.status(404).json({error:'Scenario not found.'});
    res.json({scenarioId:rows[0].id,scenarioVersion:rows[0].version,proposal:rows[0].proposal||null,metadata:rows[0].metadata||null});
  }catch(err){console.error('Get proposal error:',err.message);res.status(500).json({error:'Failed to load proposal.'});}
});

router.put('/:id/proposal',async(req,res)=>{
  try{
    const access=await scenarioAccess(req.user,req.params.id,'edit');
    if(!access.exists)return res.status(404).json({error:'Scenario not found.'});
    if(!access.allowed)return res.status(403).json({error:'Proposal is read-only for this user.'});
    const draft=normalizeProposalDraft(req.body?.proposal);
    const expected=req.body?.revision==null?0:Number(req.body.revision);
    if(!Number.isInteger(expected)||expected<0)return res.status(400).json({error:'A valid proposal revision is required.'});
    const current=await query(`SELECT version,data->'proposalMeta' metadata FROM scenarios WHERE id=$1 AND deleted_at IS NULL`,[req.params.id]);
    if(!current.rows.length)return res.status(404).json({error:'Scenario not found.'});
    const currentRevision=Number(current.rows[0].metadata?.revision)||0;
    if(currentRevision!==expected)return res.status(409).json({error:'This proposal was updated in another session. Reload the latest version before saving your changes.',currentRevision});
    const metadata=proposalMeta(current.rows[0].metadata,{userId:req.user.id,scenarioId:req.params.id,scenarioVersion:current.rows[0].version,storyRevisionReviewed:req.body?.storyRevisionReviewed||null});
    const {rows}=await query(`UPDATE scenarios SET data=jsonb_set(jsonb_set(COALESCE(data,'{}'::jsonb),'{proposalDraft}',$1::jsonb,true),'{proposalMeta}',$2::jsonb,true),updated_at=NOW() WHERE id=$3 AND COALESCE((data->'proposalMeta'->>'revision')::int,0)=$4 AND deleted_at IS NULL RETURNING updated_at`,[JSON.stringify(draft),JSON.stringify(metadata),req.params.id,expected]);
    if(!rows.length)return res.status(409).json({error:'This proposal was updated in another session. Reload the latest version before saving your changes.'});
    res.json({saved:true,scenarioId:req.params.id,proposal:draft,metadata});
  }catch(err){if(err.status)return res.status(err.status).json({error:err.message});console.error('Save proposal error:',err.message);res.status(500).json({error:'Failed to save proposal.'});}
});

router.get('/:id/customer-proof',async(req,res)=>{
  try{const access=await scenarioAccess(req.user,req.params.id,'view');if(!access.exists)return res.status(404).json({error:'Scenario not found.'});if(!access.allowed)return res.status(403).json({error:'Access denied.'});const {rows}=await query(`SELECT data->'customerProofSelection' selection,industry,solution FROM scenarios WHERE id=$1 AND deleted_at IS NULL`,[req.params.id]);const selectedIds=Array.isArray(rows[0]?.selection)?rows[0].selection:[],selected=resolveApproved(selectedIds),resolvedIds=new Set(selected.map(x=>x.id));res.json({selectedIds:selectedIds.filter(id=>resolvedIds.has(id)),selected,unavailableSelectedIds:selectedIds.filter(id=>!resolvedIds.has(id)),available:relevant({industry:rows[0]?.industry,product:rows[0]?.solution}),maximumSelection:3});}catch(err){res.status(500).json({error:'Failed to load customer proof.'});}
});
router.put('/:id/customer-proof',async(req,res)=>{
  try{const access=await scenarioAccess(req.user,req.params.id,'edit');if(!access.exists)return res.status(404).json({error:'Scenario not found.'});if(!access.allowed)return res.status(403).json({error:'Customer proof selection is read-only for this user.'});const ids=validateSelection(req.body?.proofIds);await query(`UPDATE scenarios SET data=jsonb_set(COALESCE(data,'{}'::jsonb),'{customerProofSelection}',$1::jsonb,true),updated_at=NOW() WHERE id=$2 AND deleted_at IS NULL`,[JSON.stringify(ids),req.params.id]);res.json({saved:true,selectedIds:ids,selected:resolveApproved(ids)});}catch(err){if(err.status)return res.status(err.status).json({error:err.message});res.status(500).json({error:'Failed to save customer proof selection.'});}
});

/* ═══════════════════════════════════════
   GET /api/scenarios/:id/versions
   All versions of the same base_id
   ═══════════════════════════════════════ */
router.get('/:id/versions', async (req, res) => {
  try {
    /* First get the base_id */
    const { rows: base } = await query(
      'SELECT base_id, owner_id FROM scenarios WHERE id = $1 AND deleted_at IS NULL',
      [req.params.id]
    );
    if (!base.length) return res.status(404).json({ error: 'Scenario not found.' });

    const access=await scenarioAccess(req.user,req.params.id,'view');
    if (!access.allowed) return res.status(403).json({ error: 'Access denied.' });

    const { rows } = await query(
      `SELECT ${LIST_COLS}
       FROM scenarios s JOIN users u ON u.id = s.owner_id
       LEFT JOIN scenario_stage_governance g ON g.scenario_id=s.id
       WHERE s.base_id = $1 AND s.deleted_at IS NULL
       ORDER BY s.version DESC`,
      [base[0].base_id]
    );
    res.json(rows.map(presentScenario));
  } catch (err) {
    console.error('Get versions error:', err.message);
    res.status(500).json({ error: 'Failed to load versions.' });
  }
});

/* ═══════════════════════════════════════
   PATCH /api/scenarios/:id/narrative
   Autosave the editable executive narrative in place. This deliberately does
   not create a scenario version for every keystroke; explicit scenario saves
   remain the versioning boundary.
   ═══════════════════════════════════════ */
router.patch('/:id/narrative', async (req, res) => {
  const body = req.body || {};
  const narrative = {};
  for(const field of Object.keys(WHY_META_KEYS)){
    if(!Object.prototype.hasOwnProperty.call(body,field))continue;
    if(body[field]!==null&&typeof body[field]!=='string')return res.status(400).json({error:'Narrative fields must contain text or an explicit null clear.'});
    narrative[field]=body[field]===null?null:body[field].trim()||null;
  }
  if (!Object.keys(narrative).length) return res.status(400).json({ error: 'At least one narrative field must be supplied.' });
  if (Object.values(narrative).some(value => value!==null&&value.length > 8000)) {
    return res.status(400).json({ error: 'Narrative sections must be 8,000 characters or fewer.' });
  }

  try {
    const access=await authorizedScenario(req.user,req.params.id,'edit');if(access.error)return res.status(access.status).json({error:access.error});
    const target=await query('SELECT id,base_id,version,data FROM scenarios WHERE base_id=$1 AND is_current=TRUE AND deleted_at IS NULL',[access.base_id]);if(!target.rows.length)return res.status(404).json({error:'Current scenario not found.'});
    const submitted=await query(`SELECT a.question_id,a.answer_text,s.id submission_id,s.submission_number,s.submitted_at,s.source_scenario_id,s.source_scenario_version FROM discovery_submissions s JOIN discovery_submission_answers a ON a.submission_id=s.id WHERE s.id=(SELECT id FROM discovery_submissions WHERE base_id=$1 ORDER BY submitted_at DESC,submission_number DESC LIMIT 1)`,[access.base_id]);
    narrative.threeWhysMeta=normalizeNarrativeMeta(narrative,body.threeWhysMeta,submitted.rows);
    const narrativeProjection=persistExecutiveNarrative(target.rows[0].data||{},narrative,narrative.threeWhysMeta);
    const governedProjection={executiveNarrative:narrativeProjection.executiveNarrative,threeWhysAct:narrativeProjection.threeWhysAct,threeWhysCi:narrativeProjection.threeWhysCi,threeWhysNow:narrativeProjection.threeWhysNow,threeWhysMeta:narrativeProjection.threeWhysMeta};
    const { rows } = await query(
      `WITH current_target AS (SELECT id FROM scenarios WHERE id=$2 AND is_current=TRUE AND deleted_at IS NULL)
       UPDATE scenarios s SET data = s.data || $1::jsonb, updated_at = NOW()
       FROM current_target t WHERE s.id=t.id
       RETURNING s.id, s.version, s.updated_at, s.data`,
      [JSON.stringify(governedProjection), target.rows[0].id]
    );
    if (!rows.length) return res.status(404).json({ error: 'Scenario not found or access denied.' });
    executiveNoStore(res);
    const authoritative=resolveExecutiveNarrative(rows[0].data||{});
    const outputModel=await executiveOutputModelFor(req.user,rows[0].id,{outputType:'executive_view'});
    if(outputModel.error)return res.status(outputModel.status).json({error:outputModel.error});
    res.json({ saved: true, id: rows[0].id, scenarioVersion:rows[0].version, updatedAt: rows[0].updated_at,
      narrativeRevision:executiveNarrativeRevision(rows[0].data||{}),
      modelRevision:outputModel.revision.modelRevision,outputModelRevision:outputModel.revision,
      canonicalNarrative:outputModel.canonicalNarrative,
      executiveNarrative:rows[0].data?.executiveNarrative||null,
      threeWhysAct:authoritative.whyChange.value||null, threeWhysCi:authoritative.whyCloudInventory.value||null,
      threeWhysNow:authoritative.whyNow.value||null, threeWhysMeta:rows[0].data?.threeWhysMeta||{} });
  } catch (err) {
    console.error('Autosave scenario narrative error:', err.message);
    res.status(500).json({ error: 'Failed to save executive narrative.' });
  }
});

/* ═══════════════════════════════════════
   POST /api/scenarios
   Save a scenario — creates a new version if base_id exists,
   otherwise creates a new scenario group.
   Body: { name, company, data, industry?, dealStage?, execAudience?,
           versionNote?, baseId? }
   ═══════════════════════════════════════ */
router.post('/', async (req, res) => {
  const { name, company, data, industry, execAudience, solution, versionNote, baseId, opportunityValue, opportunityValueCurrency } = req.body || {};

  /* Solution Engineer access is deliberately limited to Solution Fit. A user
     needs an independent Sales Rep or Admin role to create/version ROI work. */
  if (!hasRole(req.user,'rep') && !hasRole(req.user,'admin')) {
    return res.status(403).json({ error: 'Sales Rep or Admin role required to save an ROI scenario.' });
  }

  /* Server-side required field validation (mirrors client-side) */
  if (!name || !name.trim() || name.trim() === 'Unnamed scenario') {
    return res.status(400).json({ error: 'Scenario name is required.' });
  }
  if (!company || !company.trim() || company.trim() === 'Prospect') {
    return res.status(400).json({ error: 'Company name is required.' });
  }
  if (!data || typeof data !== 'object') {
    return res.status(400).json({ error: 'Scenario data is required.' });
  }
  try { if(Object.prototype.hasOwnProperty.call(data,'customerProofSelection'))validateSelection(data.customerProofSelection); }
  catch(err){ return res.status(err.status||400).json({error:err.message}); }

  try {
    const parsedOpportunityValue=parseOpportunityValue(opportunityValue);
    const scenarioCurrency=validateOpportunityCurrency(opportunityValueCurrency||data.currency||'USD');
    const result = await transaction(async (client) => {
      await client.query('SELECT pg_advisory_xact_lock(hashtext($1))', [
        `${req.user.id}:${String(company).trim().toLowerCase()}:${String(name).trim().toLowerCase()}`
      ]);
      let resolvedBaseId = baseId;
      let nextVersion    = 1;
      let adminOnBehalfOwner = null;   // set if an admin edits another user's scenario
      let sourceScenarioId = null;
      let sourceCustomerId = null;

      if (resolvedBaseId) {
        /* Versioning an existing scenario — verify ownership */
        const { rows: existing } = await client.query(
          `SELECT id, version, owner_id, customer_id FROM scenarios
           WHERE base_id = $1 AND deleted_at IS NULL
           ORDER BY version DESC LIMIT 1`,
          [resolvedBaseId]
        );

        if (existing.length) {
          if (!await canSaveScenarioVersion(req.user, existing[0], client.query.bind(client))) {
            throw Object.assign(new Error('Access denied.'), { status: 403 });
          }
          nextVersion = (existing[0].version || 1) + 1;
          sourceScenarioId = existing[0].id;
          sourceCustomerId = existing[0].customer_id || null;
          /* Admin editing another user's scenario: keep the original owner
             (don't let admin silently take over the deal) and flag it. */
          if (existing[0].owner_id !== req.user.id && hasRole(req.user,'admin')) {
            adminOnBehalfOwner = existing[0].owner_id;
          }
        } else {
          /* baseId provided but no existing rows found — treat as new */
          resolvedBaseId = null;
        }
      }

      if (!resolvedBaseId) {
        /* New scenario — check if same name+company already exists for this user */
        const { rows: dupe } = await client.query(
          `SELECT id, base_id, customer_id FROM scenarios
           WHERE owner_id = $1 AND LOWER(name) = LOWER($2) AND LOWER(company) = LOWER($3)
             AND is_current = TRUE AND deleted_at IS NULL
           LIMIT 1`,
          [req.user.id, name.trim(), company.trim()]
        );
        if (dupe.length) {
          /* Auto-version against existing group */
          resolvedBaseId = dupe[0].base_id;
          sourceScenarioId = dupe[0].id;
          sourceCustomerId = dupe[0].customer_id || null;
          const { rows: maxVer } = await client.query(
            'SELECT MAX(version) AS mv FROM scenarios WHERE base_id = $1',
            [resolvedBaseId]
          );
          nextVersion = (maxVer[0].mv || 1) + 1;
        } else {
          /* Brand new scenario */
          const { v4: uuidv4 } = require('uuid');
          resolvedBaseId = uuidv4();
          nextVersion = 1;
        }
      }

      /* Mark all previous versions as not-current */
      await client.query(`SELECT set_config('cloud_inventory.preserve_updated_at','on',TRUE)`);
      await client.query(
        'UPDATE scenarios SET is_current = FALSE WHERE base_id = $1',
        [resolvedBaseId]
      );
      await client.query(`SELECT set_config('cloud_inventory.preserve_updated_at','off',TRUE)`);

      /* ── Server-authoritative ROI recompute ──
         Recompute metrics from the submitted inputs using the SAME shared
         engine the browser uses. The stored figures are the server's, never
         the client's. If the client's numbers differ (stale tab, client bug,
         tampering), we still store ours and log the discrepancy for visibility. */
      let authoritativeRoiData;
      let recomputeDiscrepancy = null;
      try {
        authoritativeRoiData=persistExecutiveNarrative(projectScenarioData(data),data,data.threeWhysMeta||{});
        /* Detect drift vs. what the client sent (>$1 or >0.5% considered drift) */
        const clientBenefit = Number(data.annualBenefit) || 0;
        if (clientBenefit > 0 && Math.abs(clientBenefit - authoritativeRoiData.annualBenefit) > Math.max(1, clientBenefit * 0.005)) {
          recomputeDiscrepancy = {
            clientAnnualBenefit: Math.round(clientBenefit),
            serverAnnualBenefit: Math.round(authoritativeRoiData.annualBenefit)
          };
        }
      } catch (e) {
        throw Object.assign(new Error('The authoritative ROI calculation failed. No scenario version was saved.'),{status:422,cause:e});
      }

      /* Official stage is server-owned. A stale/tampered client dealStage is
         ignored. Versions carry the full governance snapshot forward. */
      let sourceGovernance=null,sourceCompatibility=null;
      if(sourceScenarioId){
        const governance=await client.query(`SELECT * FROM scenario_stage_governance WHERE scenario_id=$1`,[sourceScenarioId]);
        sourceGovernance=governance.rows[0]||null;
        const compatibility=await client.query(`SELECT outcome,outcome_reason,realized_value,outcome_at FROM scenarios WHERE id=$1`,[sourceScenarioId]);
        sourceCompatibility=compatibility.rows[0]||null;
      }
      const officialStage=parseBuyCycleStage(sourceGovernance?.current_stage,BUYCYCLE_MIN_STAGE);
      const officialLabel=getBuyCycleStageLabel(officialStage);
      const { opportunityValue:_clientOpportunityValue, proposalDraft:_clientProposal, proposalMeta:_clientProposalMeta } = data;
      let carriedProposal={};
      if(sourceScenarioId){
        const source=await client.query(`SELECT version,data->'proposalDraft' proposal,data->'proposalMeta' metadata,data->'customerProofSelection' proof_selection FROM scenarios WHERE id=$1`,[sourceScenarioId]);
        if(source.rows[0]?.proposal){
          carriedProposal.proposalDraft=source.rows[0].proposal;
          carriedProposal.proposalMeta=proposalMeta(source.rows[0].metadata,{userId:req.user.id,sourceScenarioId,sourceScenarioVersion:source.rows[0].version,carriedForward:true});
        }
        if(Array.isArray(source.rows[0]?.proof_selection))carriedProposal.customerProofSelection=source.rows[0].proof_selection;
      }
      const dataWithMetrics = { ...authoritativeRoiData, ...carriedProposal, dealStage:officialLabel };
      const sourceProfile=sourceGovernance?.opportunity_profile||{};
      const opportunityProfile=buildOpportunityProfile({existing:sourceProfile,value:parsedOpportunityValue,currency:scenarioCurrency,userId:req.user.id});

      /* Link to a first-class customer (create if new), atomic with the save. */
      const effectiveOwnerId = adminOnBehalfOwner || req.user.id;
      /* A new immutable version remains attached to the same first-class
         customer. This prevents an admin edit from creating an admin-owned
         customer with the same display name as the seller-owned account. */
      const customerId = sourceCustomerId || await ensureCustomer(effectiveOwnerId, company, client.query.bind(client), req.user.id);

      /* Field Inventory is a customer-level modeling fact. Synchronize it in
         the same transaction as the scenario version so a reload can never
         calculate with a customer flag that disagrees with the saved current
         scenario. Product selection remains independent from this flag. */
      if (typeof dataWithMetrics.hasFieldInventory === 'boolean') {
        await client.query(
          'UPDATE customers SET has_field_inventory=$1, updated_at=NOW() WHERE id=$2',
          [dataWithMetrics.hasFieldInventory, customerId]
        );
      }

      const { rows } = await client.query(
        `INSERT INTO scenarios
           (base_id, version, is_current, name, company, owner_id, customer_id,
            industry, deal_stage, exec_audience, solution, data, version_note,
            outcome,outcome_reason,realized_value,outcome_at,created_by)
         VALUES ($1, $2, TRUE, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12,$13,$14,$15,$16,$17)
         RETURNING id, base_id, version, name, company, customer_id, is_current,
                   industry, deal_stage, exec_audience, solution, version_note,
                   created_at, updated_at`,
        [
          resolvedBaseId, nextVersion, name.trim(), company.trim(), effectiveOwnerId, customerId,
          industry || null, officialLabel, execAudience || 'mixed',
          solution || null, JSON.stringify(dataWithMetrics), versionNote || null,
          sourceGovernance?.outcome||null,sourceGovernance?.outcome?sourceCompatibility?.outcome_reason||null:null,
          sourceGovernance?.outcome==='won'?sourceCompatibility?.realized_value||null:null,
          sourceGovernance?.outcome?sourceCompatibility?.outcome_at||new Date():null,
          req.user.id
        ]
      );

      /* Preserve exactly what this version used. This may append a rep_updated
         safety event and downgrade a mismatched customer claim, but never
         changes any ROI formula or any prior scenario. */
      rows[0].data=await captureScenarioValueHistory(client,{scenario:rows[0],sourceScenarioId,data:dataWithMetrics,userId:req.user.id});

      if(sourceGovernance){
        await client.query(`INSERT INTO scenario_stage_governance
          (scenario_id,rep_assessed_stage,evidence,meeting_notes,certifications,updated_by,updated_at,current_stage,opportunity_profile,outcome,stage_at_loss,outcome_details,legacy_setup_needed,stage_entered_at)
          VALUES($1,$2,$3,$4,$5,$6,NOW(),$7,$8,$9,$10,$11,$12,$13)`,[
          rows[0].id,sourceGovernance.rep_assessed_stage,sourceGovernance.evidence||{},sourceGovernance.meeting_notes,sourceGovernance.certifications||{},req.user.id,
          officialStage,opportunityProfile,sourceGovernance.outcome,sourceGovernance.stage_at_loss,sourceGovernance.outcome_details||{},sourceGovernance.legacy_setup_needed,sourceGovernance.stage_entered_at
        ]);
      }else{
        await client.query(`INSERT INTO scenario_stage_governance(scenario_id,current_stage,rep_assessed_stage,outcome,legacy_setup_needed,updated_by,opportunity_profile) VALUES($1,$2,$2,NULL,FALSE,$3,$4)`,[rows[0].id,BUYCYCLE_MIN_STAGE,req.user.id,JSON.stringify(opportunityProfile)]);
      }

      rows[0].currentBuyCycleStage=officialStage;
      rows[0].currentBuyCycleStageLabel=officialLabel;
      rows[0].repAssessedStage=parseBuyCycleStage(sourceGovernance?.rep_assessed_stage,officialStage);
      rows[0].outcome=sourceGovernance?.outcome||null;
      rows[0].opportunityProfile=opportunityProfile;
      /* The response carries the exact projection that was persisted. The
         browser must adopt this object after save rather than continuing to
         display a pre-save calculation from a stale tab or model version. */

      return { row: rows[0], recomputeDiscrepancy, adminOnBehalfOwner };
    });
    const savedRow = result.row;

    await log({
      userId: req.user.id, action: ACTIONS.SCENARIO_SAVED,
      entityType: 'scenario', entityId: savedRow.id,
      detail: { name: savedRow.name, company: savedRow.company, version: savedRow.version },
      ipAddress: req.ip
    });

    /* Admin-on-behalf edit: record who edited whose scenario, for accountability. */
    if (result.adminOnBehalfOwner) {
      await log({
        userId: req.user.id, action: ACTIONS.ADMIN_EDIT_ON_BEHALF,
        entityType: 'scenario', entityId: savedRow.id,
        detail: { editedByAdmin: req.user.id, originalOwner: result.adminOnBehalfOwner, name: savedRow.name, company: savedRow.company },
        ipAddress: req.ip
      });
    }

    /* Visibility into client/server ROI drift (Fix 1, option b) */
    if (result.recomputeDiscrepancy) {
      await log({
        userId: req.user.id, action: ACTIONS.SCENARIO_SAVED,
        entityType: 'scenario', entityId: savedRow.id,
        detail: { roiRecomputeDiscrepancy: result.recomputeDiscrepancy },
        ipAddress: req.ip
      });
    }

    res.status(201).json(savedRow);

  } catch (err) {
    if ([400,403,422].includes(err.status)) return res.status(err.status).json({ error: err.message });
    console.error('Save scenario error:', err.message);
    res.status(500).json({ error: 'Failed to save scenario.' });
  }
});

/* ═══════════════════════════════════════
   PATCH /api/scenarios/:id/share
   Body: { shareWith: [userId, ...] }
   ═══════════════════════════════════════ */
router.patch('/:id/share', async (req, res) => {
  const { shareWith } = req.body || {};
  if (!Array.isArray(shareWith)) {
    return res.status(400).json({ error: 'shareWith must be an array of user IDs.' });
  }

  try {
    /* Only owner or admin can share */
    const { rows: sc } = await query(
      'SELECT id, base_id, owner_id, name FROM scenarios WHERE id = $1 AND deleted_at IS NULL',
      [req.params.id]
    );
    if (!sc.length) return res.status(404).json({ error: 'Scenario not found.' });
    if (sc[0].owner_id !== req.user.id && !hasRole(req.user,'admin')) {
      return res.status(403).json({ error: 'Only the owner can share this scenario.' });
    }

    /* Validate all shareWith IDs exist */
    if (shareWith.length > 0) {
      const { rows: validUsers } = await query(
        'SELECT id FROM users WHERE id = ANY($1) AND is_active = TRUE',
        [shareWith]
      );
      if (validUsers.length !== shareWith.length) {
        return res.status(400).json({ error: 'One or more user IDs are invalid or inactive.' });
      }
    }

    /* Update shared_with on ALL versions of this base_id */
    await query(
      'UPDATE scenarios SET shared_with = $1 WHERE base_id = $2',
      [shareWith, sc[0].base_id]
    );

    await log({
      userId: req.user.id, action: ACTIONS.SCENARIO_SHARED,
      entityType: 'scenario', entityId: req.params.id,
      detail: { name: sc[0].name, sharedWith: shareWith }, ipAddress: req.ip
    });

    res.json({ ok: true, sharedWith: shareWith });

  } catch (err) {
    console.error('Share scenario error:', err.message);
    res.status(500).json({ error: 'Failed to update sharing.' });
  }
});

/* ═══════════════════════════════════════
   DELETE /api/scenarios/:id
   Soft-delete a single version
   ═══════════════════════════════════════ */
router.delete('/:id', async (req, res) => {
  try {
    const { rows } = await query(
      `SELECT id, base_id, owner_id, version, is_current, name
       FROM scenarios WHERE id = $1 AND deleted_at IS NULL`,
      [req.params.id]
    );
    if (!rows.length) return res.status(404).json({ error: 'Scenario not found.' });

    const sc = rows[0];
    if (sc.owner_id !== req.user.id && !hasRole(req.user,'admin')) {
      return res.status(403).json({ error: 'Only the owner can delete this scenario.' });
    }

    await query(
      'UPDATE scenarios SET deleted_at = NOW() WHERE id = $1',
      [req.params.id]
    );

    /* If this was the current version, promote the previous one */
    if (sc.is_current) {
      await query(
        `UPDATE scenarios SET is_current = TRUE
         WHERE id = (
           SELECT id FROM scenarios
           WHERE base_id = $1 AND deleted_at IS NULL AND id != $2
           ORDER BY version DESC LIMIT 1
         )`,
        [sc.base_id, req.params.id]
      );
    }

    await log({
      userId: req.user.id, action: ACTIONS.SCENARIO_DELETED,
      entityType: 'scenario', entityId: req.params.id,
      detail: { name: sc.name, version: sc.version }, ipAddress: req.ip
    });

    res.json({ ok: true });
  } catch (err) {
    console.error('Delete scenario error:', err.message);
    res.status(500).json({ error: 'Failed to delete scenario.' });
  }
});

/* ═══════════════════════════════════════
   DELETE /api/scenarios/group/:baseId
   Soft-delete ALL versions of a scenario group
   ═══════════════════════════════════════ */
router.delete('/group/:baseId', async (req, res) => {
  try {
    /* Verify ownership of at least one version */
    const { rows } = await query(
      `SELECT owner_id, COUNT(*) AS cnt FROM scenarios
       WHERE base_id = $1 AND deleted_at IS NULL GROUP BY owner_id`,
      [req.params.baseId]
    );
    if (!rows.length) return res.status(404).json({ error: 'Scenario group not found.' });

    const ownerIds = rows.map(r => r.owner_id);
    if (!ownerIds.includes(req.user.id) && !hasRole(req.user,'admin')) {
      return res.status(403).json({ error: 'Only the owner can delete this scenario.' });
    }

    const { rowCount } = await query(
      'UPDATE scenarios SET deleted_at = NOW() WHERE base_id = $1 AND deleted_at IS NULL',
      [req.params.baseId]
    );

    await log({
      userId: req.user.id, action: ACTIONS.SCENARIO_DELETED,
      entityType: 'scenario', entityId: null,
      detail: { baseId: req.params.baseId, versionsDeleted: rowCount }, ipAddress: req.ip
    });

    res.json({ ok: true, deletedVersions: rowCount });
  } catch (err) {
    console.error('Delete scenario group error:', err.message);
    res.status(500).json({ error: 'Failed to delete scenario group.' });
  }
});

/* The Phase 1 outcome editor cannot satisfy governed Close Opportunity. */
router.put('/group/:baseId/outcome', (_req, res) => res.status(410).json({
  error:'This legacy outcome endpoint has been retired. Use Buyer Evidence & Stage Readiness → Close Opportunity.'
}));

/* Post-sale value measurement is separate from the Stage 7 outcome. */
router.put('/group/:baseId/realized-value', async (req,res)=>{
  try{
    const value=req.body?.realizedValue;
    const realized=value===null||value===undefined||value===''?null:Number(value);
    if(realized!==null&&(!Number.isFinite(realized)||realized<0))return res.status(400).json({error:'realizedValue must be a non-negative number or blank.'});
    const {rows}=await query(`SELECT s.id,s.owner_id,g.current_stage,g.outcome FROM scenarios s LEFT JOIN scenario_stage_governance g ON g.scenario_id=s.id WHERE s.base_id=$1 AND s.is_current=TRUE AND s.deleted_at IS NULL`,[req.params.baseId]);
    if(!rows.length)return res.status(404).json({error:'Scenario group not found.'});const current=rows[0];
    if(String(current.owner_id)!==String(req.user.id)&&!hasRole(req.user,'admin'))return res.status(403).json({error:'Only the owner or an administrator may record realized value.'});
    if(Number(current.current_stage)!==7||current.outcome!=='won')return res.status(409).json({error:'Realized value can be recorded only for a governed Closed Won opportunity.'});
    const result=await query(`UPDATE scenarios SET realized_value=$2,updated_at=NOW() WHERE base_id=$1 AND deleted_at IS NULL`,[req.params.baseId,realized]);
    await log({userId:req.user.id,action:'scenario.realized_value_updated',entityType:'scenario',entityId:current.id,detail:{baseId:req.params.baseId,realizedValue:realized},ipAddress:req.ip});
    res.json({ok:true,updatedVersions:result.rowCount,realizedValue:realized,outcome:'won'});
  }catch(err){console.error('Set realized value error:',err.message);res.status(500).json({error:'Failed to record realized value.'});}
});

/* ═══════════════════════════════════════════════════════════════════
   Batch C — Driver resonance / learning loop
   GET  /api/scenarios/:id/resonance   — get existing feedback
   PUT  /api/scenarios/:id/resonance   — save/update feedback
   GET  /api/resonance/summary         — admin: patterns across deals
   ═══════════════════════════════════════════════════════════════════ */

router.get('/:id/resonance', async (req, res) => {
  try {
    const { rows } = await query(
      `SELECT r.* FROM driver_resonance r
       JOIN scenarios s ON s.id = r.scenario_id
       WHERE r.scenario_id = $1 AND (s.owner_id = $2 OR $3)`,
      [req.params.id, req.user.id, hasRole(req.user,'admin')]
    );
    res.json(rows[0] || null);
  } catch (err) {
    console.error('Get resonance error:', err.message);
    res.status(500).json({ error: 'Failed to load feedback.' });
  }
});

router.put('/:id/resonance', async (req, res) => {
  try {
    const scenario=await authorizedScenario(req.user,req.params.id,'edit');
    if(scenario.error)return res.status(scenario.status).json({error:scenario.error});
    const { driversResonated, driversQuestioned, meetingNotes, meetingOutcome } = req.body || {};
    const VALID_OUTCOMES = ['progressed','stalled','lost','no_decision','closed_won',null,''];
    if (meetingOutcome !== undefined && !VALID_OUTCOMES.includes(meetingOutcome)) {
      return res.status(400).json({ error: 'Invalid meeting outcome.' });
    }
    /* Upsert — one feedback row per scenario */
    const { rows } = await query(
      `INSERT INTO driver_resonance
         (scenario_id, owner_id, drivers_resonated, drivers_questioned, meeting_notes, meeting_outcome)
       VALUES ($1, $2, $3::jsonb, $4::jsonb, $5, $6)
       ON CONFLICT (scenario_id)
       DO UPDATE SET
         drivers_resonated  = EXCLUDED.drivers_resonated,
         drivers_questioned = EXCLUDED.drivers_questioned,
         meeting_notes      = EXCLUDED.meeting_notes,
         meeting_outcome    = EXCLUDED.meeting_outcome,
         updated_at         = NOW()
       RETURNING *`,
      [
        req.params.id, scenario.owner_id,
        JSON.stringify(driversResonated || []),
        JSON.stringify(driversQuestioned || []),
        meetingNotes || null,
        meetingOutcome || null
      ]
    );
    res.json(rows[0]);
  } catch (err) {
    console.error('Save resonance error:', err.message);
    res.status(500).json({ error: 'Failed to save feedback.' });
  }
});

/* Admin summary — which drivers resonate most, by industry */
router.get('/resonance/summary', async (req, res) => {
  if (!hasRole(req.user,'admin')) return res.status(403).json({ error: 'Admin only.' });
  try {
    const { rows } = await query(
      `SELECT
         s.industry,
         r.meeting_outcome,
         jsonb_array_elements_text(r.drivers_resonated)  AS driver,
         COUNT(*) AS resonance_count
       FROM driver_resonance r
       JOIN scenarios s ON s.id = r.scenario_id
       WHERE r.drivers_resonated != '[]'
       GROUP BY s.industry, r.meeting_outcome, driver
       ORDER BY resonance_count DESC
       LIMIT 200`
    );
    res.json(rows);
  } catch (err) {
    console.error('Resonance summary error:', err.message);
    res.status(500).json({ error: 'Failed to load summary.' });
  }
});

/* AI narrative summary over the resonance data — separate, slower endpoint
   so the bar chart above loads instantly and the summary fills in after.
   Returns null (not an error) if AI isn't configured or the call fails. */
router.get('/resonance/summary/ai', async (req, res) => {
  if (!hasRole(req.user,'admin')) return res.status(403).json({ error: 'Admin only.' });
  try {
    const { rows } = await query(
      `SELECT
         s.industry,
         r.meeting_outcome,
         jsonb_array_elements_text(r.drivers_resonated)  AS driver,
         COUNT(*) AS resonance_count
       FROM driver_resonance r
       JOIN scenarios s ON s.id = r.scenario_id
       WHERE r.drivers_resonated != '[]'
       GROUP BY s.industry, r.meeting_outcome, driver
       ORDER BY resonance_count DESC
       LIMIT 100`
    );
    if (!rows.length) return res.json({ summary: null });
    const { summarizeResonancePatterns } = require('../ai');
    const summary = await summarizeResonancePatterns(rows);
    res.json({ summary });
  } catch (err) {
    console.error('Resonance AI summary error:', err.message);
    res.json({ summary: null });  /* never a hard error — the chart above still works */
  }
});

module.exports = router;
module.exports.loadExecutiveSource = loadExecutiveSource;
module.exports.normalizeNarrativeMeta = normalizeNarrativeMeta;
