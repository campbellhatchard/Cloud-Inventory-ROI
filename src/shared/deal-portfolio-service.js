'use strict';

const { query } = require('../db');
const { hasPermission, customerScopeSql, resolveSolutionFitDecision } = require('../authorization');
const { loadStageReadinessContexts } = require('./stage-readiness-service');
const { loadExecutiveOutputEvidence, executiveSourceFromContext } = require('./executive-source');
const { dedupeCurrentScenarioRows } = require('./sales-manager-deals');
const { projectDeal, portfolio, portfolioDate } = require('./deal-health');
const { group } = require('./deal-associations');

async function loadDealPortfolio(user, { scope, dateZone, scenarioId = null, includeCoaching = false } = {}) {
  const personal = scope === 'personal';
  if (!hasPermission(user, personal ? 'view_personal_deals' : 'view_team_dashboard')) {
    return { denied: true };
  }
  const global = !personal && hasPermission(user, 'view_all_customers');
  const customerScope = `c.id IS NOT NULL AND ${customerScopeSql('c','$1')}`;
  const result = await query(`SELECT s.id,s.base_id,s.version,s.name,s.company,s.customer_id,
      s.owner_id,c.owner_id customer_owner_id,(${customerScope}) customer_in_scope,
      s.industry,s.deal_stage,s.solution,s.data,s.updated_at,u.username owner_username
    FROM scenarios s JOIN users u ON u.id=s.owner_id LEFT JOIN customers c ON c.id=s.customer_id
    WHERE s.is_current=TRUE AND s.deleted_at IS NULL AND (c.id IS NULL OR c.deleted_at IS NULL)
      AND ($2::boolean AND s.owner_id=$1 OR NOT $2::boolean AND ($3::boolean OR (${customerScope})))
      AND ($4::uuid IS NULL OR s.id=$4::uuid OR s.base_id=$4::uuid)`, [user.id, personal, global, scenarioId]);
  const scenarios = dedupeCurrentScenarioRows(result.rows);
  const now = new Date(), today = portfolioDate(now, dateZone);
  if (!scenarios.length && personal) return portfolio([], today);
  const ids = scenarios.map(s => s.id);
  const [contexts, executive, managerActions, reps] = await Promise.all([
    loadStageReadinessContexts(scenarios),
    ids.length ? loadExecutiveOutputEvidence(query, scenarios).catch(() => null) : null,
    !personal && ids.length ? query('SELECT * FROM sales_manager_actions WHERE scenario_id=ANY($1::uuid[]) ORDER BY due_date NULLS LAST,created_at DESC', [ids]) : null,
    !personal ? query(`SELECT DISTINCT u.id,u.username FROM users u
      LEFT JOIN sales_team_memberships tm ON tm.user_id=u.id AND tm.is_active=TRUE
      LEFT JOIN sales_teams t ON t.id=tm.team_id AND t.status='active'
      LEFT JOIN sales_team_memberships me ON me.team_id=t.id AND me.user_id=$1 AND me.is_active=TRUE
      WHERE u.is_active=TRUE AND (u.role='rep' OR 'rep'=ANY(u.roles))
        AND ($2 OR u.id=$1 OR (me.id IS NOT NULL AND tm.effective_start<=CURRENT_DATE
          AND (tm.effective_end IS NULL OR tm.effective_end>=CURRENT_DATE)
          AND me.effective_start<=CURRENT_DATE AND (me.effective_end IS NULL OR me.effective_end>=CURRENT_DATE)))
      ORDER BY u.username`, [user.id,global]) : null
  ]);
  const actions = group(managerActions?.rows || [], a => String(a.scenario_id));
  const deals = scenarios.map(scenario => {
    const savedContext = contexts.get(String(scenario.id));
    const fit = savedContext.handoff;
    const fitScope = {
      owned: String(scenario.customer_owner_id) === String(user.id),
      assigned: [fit?.primary_se_id, ...(fit?.additional_se_ids || [])].some(id => String(id) === String(user.id)),
      teamScoped: scenario.customer_in_scope
    };
    // For view decisions, explicit sharing and team scope have the same effect.
    const fitUnavailable = Boolean(scenario.customer_id && !resolveSolutionFitDecision(user, fitScope));
    const ctx = fitUnavailable ? {...savedContext,handoff:null,fitUnavailable} : savedContext;
    return projectDeal(ctx, {
      now, today, executiveSource: executive && executiveSourceFromContext(ctx,executive), actions: actions.get(String(scenario.id)),
      includeCoaching: personal && includeCoaching
    });
  });
  const partial = deals.some(d => d.executive === null) ? ['Executive readiness is unavailable for some opportunities.'] : [];
  return personal ? portfolio(deals, today, partial) : { generatedAt: now.toISOString(), reps: reps.rows, deals, partial };
}

module.exports = { loadDealPortfolio };
