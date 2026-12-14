# My Deals architecture

Both dashboards call loadDealPortfolio. It applies authorization in SQL before selecting current opportunity versions, batching source reads, or aggregating. The personal capability comes from the effective Rep role. It selects opportunities owned by the rep even when another role grants team access. Sales Manager retains its role gate and team scope. Personal responses omit raw scenario data, stakeholder notes, JPP tokens and manager actions.

| Fact | Authority |
|---|---|
| Opportunity identity | Current saved scenario per base ID |
| Commercial value | Saved Estimated Opportunity Value and native currency |
| Close date and milestones | JPP linked to the same opportunity and owner |
| Buyer Evidence and gates | Existing v6.9.55 authoritative stage-readiness service |
| Stakeholders | Account-level per owner, with stable customer identity where present and unique legacy associations only |
| Solution Fit | Active customer-owned handoff and canonical saved-state evaluator |
| Executive story | Canonical Executive model, immutable Discovery submissions, saved Value History |

Unlinked or multiply linked plans report an unresolved association. They provide no close date or milestones. Customer or joint ownership, prospect activity and internal actions are distinct. The priority queue uses management priority, presence of overdue work, stage gap, close date and stable opportunity ID. The viewer’s calendar governs date window boundaries and all saved DATE facts retain their date-only strings.

Stakeholder drill-down checks the unique customer association before opening the existing name-based workspace. An ambiguous association stays visible as an unresolved item or an unavailable action until the account can be identified safely.

Database round trips are bounded independently of deal count. Per-deal evaluation runs on the server. Search and sort run on the authorized projection. Core-source failure returns a retryable error. Executive-source failures identify the unavailable section. Christie opens on the selected scenario and its existing authorized context reloads saved evidence on request.

Sales Engineers retain independent cross-account Solution Fit authority only. It grants no new commercial portfolio access.
