'use strict';

const companyKey = value => String(value || '').trim().toLowerCase();
const ownerCompany = (owner, company) => JSON.stringify([String(owner), companyKey(company)]);

function group(rows, keyOf) {
  const index = new Map();
  for (const row of rows) {
    const key = keyOf(row);
    if (!index.has(key)) index.set(key, []);
    index.get(key).push(row);
  }
  return index;
}

// Legacy stakeholder maps are account-level per owner. Use the legacy label
// only when it resolves to one account across the owner's whole history.
async function loadDealAssociations(query, scenarios) {
  const bases = [...new Set(scenarios.map(row => row.base_id).filter(Boolean))];
  const ids = scenarios.map(row => row.id);
  const owners = [...new Set(scenarios.map(row => row.owner_id))];
  const companies = [...new Set(scenarios.map(row => companyKey(row.company)).filter(Boolean))];
  const [plans, people, accounts] = await Promise.all([
    query(`SELECT p.id,p.scenario_id,p.owner_id,p.company,p.title,p.target_close_date,
        p.milestones,p.updated_at,(p.is_active AND p.token IS NOT NULL) AS shared,
        linked.base_id,linked.customer_id,linked.owner_id AS linked_owner_id
      FROM mutual_action_plans p LEFT JOIN scenarios linked ON linked.id=p.scenario_id
      WHERE linked.base_id=ANY($1::uuid[]) OR p.scenario_id=ANY($4::uuid[])
        OR (p.owner_id=ANY($2::uuid[]) AND lower(btrim(p.company))=ANY($3::text[])
          AND (p.scenario_id IS NULL OR linked.id IS NULL))`, [bases, owners, companies, ids]),
    query(`SELECT p.*, linked.customer_id AS linked_customer_id FROM stakeholders p
      LEFT JOIN scenarios linked ON linked.id=p.scenario_id AND linked.owner_id=p.owner_id
      WHERE p.owner_id=ANY($1::uuid[]) AND (lower(btrim(p.company))=ANY($2::text[])
        OR linked.customer_id IN (SELECT customer_id FROM scenarios WHERE id=ANY($3::uuid[])))`,
    [owners, companies, ids]),
    query(`SELECT DISTINCT s.owner_id,lower(btrim(s.company)) AS label,s.customer_id,
        CASE WHEN s.customer_id IS NULL THEN COALESCE(s.base_id,s.id) END AS unlinked_base
      FROM scenarios s WHERE s.owner_id=ANY($1::uuid[]) AND lower(btrim(s.company))=ANY($2::text[])
      UNION SELECT DISTINCT c.owner_id,lower(btrim(c.name)),c.id,NULL::uuid
      FROM customers c WHERE c.owner_id=ANY($1::uuid[]) AND lower(btrim(c.name))=ANY($2::text[])`,
    [owners, companies])
  ]);
  const plansByBase = group(plans.rows.filter(p => p.base_id || p.linked_owner_id), p => String(p.base_id || p.scenario_id));
  const unlinkedPlans = group(plans.rows.filter(p => !p.linked_owner_id), p => ownerCompany(p.owner_id, p.company));
  const legacyPeople = group(people.rows.filter(p => !p.scenario_id), p => ownerCompany(p.owner_id, p.company));
  const linkedPeople = group(people.rows.filter(p => p.linked_customer_id), p => JSON.stringify([String(p.owner_id), String(p.linked_customer_id)]));
  const orphanPeople = group(people.rows.filter(p => p.scenario_id && !p.linked_customer_id), p => ownerCompany(p.owner_id, p.company));
  const accountsByLabel = group(accounts.rows, a => ownerCompany(a.owner_id, a.label));

  return new Map(scenarios.map(s => {
    const label = ownerCompany(s.owner_id, s.company);
    const exact = (plansByBase.get(String(s.base_id || s.id)) || [])
      .filter(p => String(p.owner_id) === String(s.owner_id)
        && String(p.linked_owner_id) === String(s.owner_id)
        && String(p.customer_id) === String(s.customer_id));
    const plan = exact.length === 1 ? exact[0] : null;
    const legacy = legacyPeople.get(label) || [];
    const accountMatches = accountsByLabel.get(label) || [];
    const legacySafe = !!s.customer_id && accountMatches.length === 1
      && String(accountMatches[0].customer_id) === String(s.customer_id);
    const mapped = linkedPeople.get(JSON.stringify([String(s.owner_id), String(s.customer_id)])) || [];
    return [String(s.id), {
      plan,
      planAssociation: plan ? 'linked' : (exact.length || unlinkedPlans.has(label)) ? 'unresolved' : 'missing',
      people: mapped.concat(legacySafe ? legacy : []),
      stakeholderNavigationSafe: legacySafe,
      stakeholderAssociation: ((!legacySafe && legacy.length) || orphanPeople.has(label)) ? 'unresolved' : 'customer'
    }];
  }));
}

module.exports = { loadDealAssociations, group };
