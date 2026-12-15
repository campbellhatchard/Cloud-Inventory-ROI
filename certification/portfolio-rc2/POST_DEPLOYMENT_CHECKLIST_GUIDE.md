# Post-deployment certification guide

James Spivey deploys the verified v6.9.57-RC2 archive through the service’s existing linked repository and branch. The detached checklist distributed alongside the archive records its exact SHA-256 and release commit. Record the Render deploy ID, actual deployed Git SHA, release time and health response. Version 6.9.57 alone is shared with the predecessor and cannot identify RC2.

Keep the existing Render service, configuration and database. Verify the staged file diff, then commit/push the exact extracted release contents from the connected repository, including `.github`. If auto-deploy is enabled, watch for the release commit. For manual operation, use Deploy latest commit when the verified commit is the current branch tip, or Deploy a specific commit for the reviewed SHA. Record the prior successful deployment before changing versions. If sign-in, health or a critical workflow breaks, use the previous successful deploy’s Rollback action when its artifact is available. Check auto-deploy settings after a dashboard rollback. See [Render deployments](https://render.com/docs/deploys) and [Render rollbacks](https://render.com/docs/rollbacks).

| Deferred check | Expected behavior and evidence |
|---|---|
| G13, PC-T066 | Exact candidate commit and health show 6.9.57, healthy PostgreSQL and expected startup. Keep the detached archive hash and deployment log. |
| PC-T067, PC-T068 | With approved test records verify the 31–60-day count/details and exact saved JPP. An unavailable name receives the same clarification as a nonexistent one. Check focus conflict, follow-up, refresh and source scope. |
| PC-T037, PC-T045, PC-T049/050, PC-T059/064 | Verify exact approved read-only Battlecard, SE/manager/rep boundaries, access changes, cancellation, no prior-account results and no automatic record edits. Use disposable fixtures for any mutation. |
| G06, PC-T065 | With the approved configured Christie provider and synthetic data, execute the ten quality trial groups with at least three independent trials each. Reconcile facts and aliases and retain sanitized timing and usage. |
| G08, G09 and prior turnover failure | When separately authorized for isolated storage, run both R2 suites and verify the PS Turnover ZIP, expected revision and attachment scope, artifact bytes, permissions and clear failure behavior. Recheck the original blank-gap autosave and presentation observations. |
| G07, G09 and inherited role coverage | Check PostgreSQL date-only JPP display, ROI Model v2.8, Buyer Evidence and Solution Fit sources, representative customer/internal artifacts, My Deals and Sales Manager scope. |

All checks above are deferred. Before starting, identify the exact deployed commit and the agreed test roles, and use read-only inspection for real business records. Do changing operations only on preapproved disposable fixtures in authorized scope. Keep redacted logs and screenshots. This corrective phase made no deployment or live checks.
