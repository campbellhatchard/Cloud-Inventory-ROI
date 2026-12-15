'use strict';

const express = require('express');
const { requireAuth } = require('../middleware/auth');
const { hasPermission } = require('../authorization');
const { loadDealPortfolio } = require('../shared/deal-portfolio-service');
const { createPortfolioCoach } = require('../shared/portfolio-coach-service');

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
function personalOnly(req,res,next) {
  if (!hasPermission(req.user, 'view_personal_deals')) return res.status(403).json({ error: 'My Deals is available to Sales Reps.' });
  next();
}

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

const coachErrors = {
  INVALID_REQUEST:'Check the request and try again.',
  INVALID_QUESTION:'Enter a question of up to 600 characters.',
  OPPORTUNITY_UNAVAILABLE:'Opportunity or source unavailable.',
  STALE_CONTEXT:'The saved portfolio or your access changed. Refresh before continuing.',
  FORBIDDEN:'Portfolio coaching is available to Sales Reps.',
  SESSION_EXPIRED:'Your session expired. Sign in to continue.',
  IN_PROGRESS:'A Christie request is already running. Try again when it finishes.'
};

function createMyDealsRouter({callAnthropicDirect,aiLimiter,coach}={}) {
  const router=express.Router();
  const service=coach||createPortfolioCoach({callProvider:callAnthropicDirect,
    metrics(data){console.info('christie_portfolio.request',data);}});
  router.use((req,res,next) => { res.set('Cache-Control', 'private, no-store'); next(); },requireAuth,personalOnly);
  router.get('/dashboard',getPortfolio);
  router.get('/opportunities/:id',getPortfolio);
  function handleCoaching(action) {
    return async (req,res)=>{
      const controller=new AbortController();
      const cancel=()=>{if(!res.writableEnded)controller.abort();};
      res.once('close',cancel);
      try {
        const result=await action(req.user,req.body,{signal:controller.signal});
        if(!controller.signal.aborted)res.json(result);
      } catch(error) {
        if(controller.signal.aborted)return;
        const message=coachErrors[error.code];
        if(!message)console.error('christie_portfolio.unavailable');
        res.status(message?error.status:503).json({code:message?error.code:'UNAVAILABLE',
          error:message||'Portfolio coaching could not load saved data. Try again.'});
      } finally { res.off('close',cancel); }
    };
  }
  router.post('/coach',...(aiLimiter?[aiLimiter]:[]),handleCoaching(service.generate));
  router.post('/coach/source',handleCoaching(service.resolveSource));
  return router;
}
module.exports={createMyDealsRouter};
