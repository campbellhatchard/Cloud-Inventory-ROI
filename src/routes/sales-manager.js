/* Sales Manager portfolio dashboard. Read-only synthesis of persisted deal data;
   it deliberately never imports or invokes the ROI calculation engine. */
const express = require('express');
const { query } = require('../db');
const { requireAuth, requireAnyRole } = require('../middleware/auth');
const { scenarioAccess } = require('../authorization');
const { loadDealPortfolio } = require('../shared/deal-portfolio-service');

const router = express.Router();
router.use(requireAuth, requireAnyRole('sales_manager', 'admin'));

const text = value => String(value || '').trim();

router.get('/dashboard', async (req, res) => {
  res.set('Cache-Control', 'private, no-store');
  try {
    return res.json(await loadDealPortfolio(req.user, { scope: 'management', dateZone:req.query.timeZone }));
  } catch (e) {
    console.error('Sales manager dashboard:', e.message);
    return res.status(500).json({ error:'Failed to load the sales manager dashboard.' });
  }
});

router.post('/actions', async (req,res) => {
  const b=req.body||{};
  if (!b.scenarioId || !text(b.action)) return res.status(400).json({error:'Scenario and action are required.'});
  try {
    const access=await scenarioAccess(req.user,b.scenarioId,'view');
    if(!access.exists)return res.status(404).json({error:'Scenario not found.'});
    if(!access.allowed)return res.status(403).json({error:'This scenario is outside your Sales Team scope.'});
    const {rows}=await query(`INSERT INTO sales_manager_actions
      (scenario_id,customer_id,created_by,action,owner,due_date,priority,status,related_risk,expected_outcome,customer_commitment_sought)
      VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) RETURNING *`,
      [b.scenarioId,b.customerId||null,req.user.id,text(b.action),text(b.owner)||null,b.dueDate||null,b.priority||'medium',b.status||'open',text(b.relatedRisk)||null,text(b.expectedOutcome)||null,text(b.customerCommitmentSought)||null]);
    res.status(201).json(rows[0]);
  } catch(e){res.status(500).json({error:'Failed to save the manager action.'});}
});

router.patch('/actions/:id', async (req,res) => {
  const b=req.body||{};
  try { const existing=await query('SELECT scenario_id FROM sales_manager_actions WHERE id=$1',[req.params.id]);
    if(!existing.rows.length)return res.status(404).json({error:'Action not found.'});
    const access=await scenarioAccess(req.user,existing.rows[0].scenario_id,'view');
    if(!access.allowed)return res.status(403).json({error:'This action is outside your Sales Team scope.'});
    const {rows}=await query(`UPDATE sales_manager_actions SET action=COALESCE($1,action),owner=COALESCE($2,owner),due_date=$3,
    priority=COALESCE($4,priority),status=COALESCE($5,status),related_risk=COALESCE($6,related_risk),expected_outcome=COALESCE($7,expected_outcome),customer_commitment_sought=COALESCE($8,customer_commitment_sought)
    WHERE id=$9 RETURNING *`,[b.action||null,b.owner||null,b.dueDate||null,b.priority||null,b.status||null,b.relatedRisk||null,b.expectedOutcome||null,b.customerCommitmentSought||null,req.params.id]);
    if(!rows.length)return res.status(404).json({error:'Action not found.'}); res.json(rows[0]);
  } catch(e){res.status(500).json({error:'Failed to update the manager action.'});}
});

router.delete('/actions/:id', async(req,res)=>{try{const existing=await query('SELECT scenario_id FROM sales_manager_actions WHERE id=$1',[req.params.id]);if(!existing.rows.length)return res.status(404).json({error:'Action not found.'});const access=await scenarioAccess(req.user,existing.rows[0].scenario_id,'view');if(!access.allowed)return res.status(403).json({error:'This action is outside your Sales Team scope.'});const {rows}=await query('DELETE FROM sales_manager_actions WHERE id=$1 RETURNING id',[req.params.id]);res.json({ok:true});}catch(e){res.status(500).json({error:'Failed to delete the manager action.'});}});

module.exports = router;
