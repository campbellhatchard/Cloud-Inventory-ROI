'use strict';

const express = require('express');
const { requireAuth } = require('../middleware/auth');
const { hasPermission } = require('../authorization');
const { loadDealPortfolio } = require('../shared/deal-portfolio-service');

const router = express.Router();
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
router.use((req,res,next) => { res.set('Cache-Control', 'private, no-store'); next(); }, requireAuth, (req,res,next) => {
  if (!hasPermission(req.user, 'view_personal_deals')) return res.status(403).json({ error: 'My Deals is available to Sales Reps.' });
  next();
});

async function getPortfolio(req,res) {
  const scenarioId = req.params.id || null;
  if (scenarioId && !uuid.test(scenarioId)) return res.status(404).json({ error: 'Opportunity unavailable.' });
  try {
    const result = await loadDealPortfolio(req.user, { scope:'personal', scenarioId, dateZone:req.query.timeZone });
    if (result.denied) return res.status(403).json({ error: 'My Deals is available to Sales Reps.' });
    if (scenarioId) return result.deals.length ? res.json(result.deals[0]) : res.status(404).json({ error:'Opportunity unavailable.' });
    return res.json(result);
  } catch (_) {
    console.error('my_deals.dashboard_unavailable');
    return res.status(503).json({ error: 'My Deals could not load the saved portfolio. Try again.' });
  }
}

router.get('/dashboard', getPortfolio);
router.get('/opportunities/:id', getPortfolio);
module.exports = router;
