# Cloud Inventory ROI v6.9.57-RC4 — corrective certification report
**Date:** December 15, 2026. **Disposition:** Corrective candidate; local execution incomplete. Do not treat as a certified production release.

## Baseline and scope
Exact supplied archive `cloud-inventory-roi-v6.9.57-RC3-render-ready.zip`, SHA-256 `92D5589E5DD0CB391F57391177A26F0F9E4C890A95BFDD2CE0D1BD9DEA20A003`. ZIP comment: frozen source revision `53cbd37d5d1b3b4a9e02287371a646a4cf8b1761`. User-reported Render RC3 commit: `104a1e4`. The archive is the authorized baseline, but the two revision identifiers cannot be independently reconciled in this environment. An exact archive import was committed as `31b49159babd485ad802ef597019ce32c364e8a1` for the differential audit; it is not the deployed commit. Original v6.9.56 release ancestry remains recorded in release-lineage.json.

RC4 retains application version 6.9.57, ROI Model v2.8 (28), the 46 migrations, lockfile, Render configuration, server authorization and structured Anthropic request/validation implementation. No deployment, live credentials, database changes or actual provider calls occurred during this work.

## Defect dispositions
| ID | Finding and corrective action | Status |
|---|---|---|
| RC3-QA-01 | `Number(input.value)` rejects comma-formatted money; calculator already uses `g(id)`. Eligibility now invokes that exact reader. Banner Save now formerly only navigated to Calculator; it now invokes canonical scenario save, observes the same disabled state and dismisses on confirmed save. Read-only direct save is guarded; failed/blocked save no longer triggers optimistic success. Cache-bust all changed browser scripts. | Source corrected; **13/13 isolated cases pass**, not yet verified through actual browser/server/PostgreSQL. |
| RC3-QA-02 | Source trace confirms primary role must be Admin, Rep or SE; account workflow merges primary into assigned keys. Legacy Rep primary + leader key is effectively mixed, not a true Sales Leader-only test. No cross-account exposure was reported. | Product Owner approved separate scoped design; true leader-only currently unrepresentable. **Open / separate authorization release**; no account or role behavior changed. See SALES_LEADER_ONLY_AUTHORIZATION_DESIGN_v6.9.57-RC4.md. |

## Actual new execution (not cumulative totals)
| Run | Pass | Fail | Skip | Interpretation |
|---|---:|---:|---:|---|
| RC4 calculator isolated script behavior | 13 | 0 | 0 | Actual calculator parser, context, version handler and Save now code invoked; synthetic DOM and in-memory API fixture, no real browser/DB |
| Same new cases applied to RC3 archive | 1 | 12 | 0 | Reproduces missing enablement and save-banner behavior; some negatives fail because old banner lacked disabled integration, not because an invalid row was necessarily saved |
| RC4 Christie + My Deals service harness, with explicit DB guard | 42 | 0 | 0 | 22 inherited + 20 added (two-mode success/role/empty/fallback), DB module replaced by throw-on-use guard; provider and scoped portfolio supplied as fixtures |
| RC4 core isolated regression, with DB guard | 96 | 0 | 0 | 13 calculator cases included; 83 inherited customer/context/ROI/authorization/version/UI checks |
| RC3 comparable core isolated regression, with DB guard | 83 | 0 | 0 | Same inherited suites only |
| ROI engine standalone, RC3 | 34 | 0 | 0 | Unmodified engine |
| ROI engine standalone, RC4 | 34 | 0 | 0 | Unmodified engine |
| RC4 core initial unmodified runner | 85 | 1 | 0 | Authorization suite failed to load pg; retried with explicit DB guard above |
| RC3 npm test (pretest stopped) | 64 | 9 | 0 | Missing pg/express and actual browser binary; main npm test not reached |
| RC4 npm test (pretest stopped) | 77 | 9 | 0 | Same nine cases as RC3; missing pg/express/browser, main npm test not reached |
| RC4 release governance targeted run | 8 | 1 | 0 | Express-dependent case could not load; other checks passed |

Counts overlap between runs and must not be summed as unique cases. Per-test TAP and raw npm console output are in `certification/portfolio-rc4/`. Local standalone ROI engine reports its own 34 checks. The DB guard is included only for transparent replay of unit commands; it is not wired into release tests. It throws if database query/transaction is attempted. Test runner reports environmental load failures as FAIL, not SKIP: they are not evidence of an application defect, nor a pass.

Environment: Node 24.24.0, npm 11.21.3, required Node 22.22.0 unavailable; offline npm ci failed (ENOTCACHED), registry fetch timed out; no test DB/PG executable and Chromium shim points to a missing executable. No authorized isolated R2 or live provider configuration used. Full dependency install, HTTP persistence, installed Chrome and native desktop, clean server boot/health, full release/production-lock gates and real PostgreSQL integration remain incomplete.

## Required remaining acceptance
| Scope | RC4 status |
|---|---|
| Brand/knowledge generated assets, source syntax, active output path audit (42 modules) | Executed locally; passed |
| Actual browser: six independent calculator save transactions and reload, four validation categories, failure and existing version confirmation/cancel | NOT TESTED — execute on local disposable test DB and Chrome. Isolated harness does not substitute. |
| Two-mode Christie access for Rep/mixed roles, no eligible and three fallback cases | Service fixture PASS; actual HTTP/browser/DB candidate replay NOT TESTED. Closed-only persisted portfolio still requires replay; empty projection test alone does not verify closed-deal filtering. |
| Explicit true Leader-only account | BLOCKED pending separate approved design implementation and migration review; legacy mixed shape is not a leader-only test |
| Full inherited regression, production locks, 29 active outputs and inactive registry check, 46 migrations / PG dates, no-write snapshots, role revocation, exact saved action/source browser click, foreign-name HTTP/browser, accessibility/native replay, comparable performance | NOT CERTIFIED for RC4; preceding RC3/RC2 evidence remains historical |
| R2 (two dedicated suites) | NOT TESTED; use authorized isolated credentials |
| Render live provider, four matching two-deal successes plus empty/role checks and calculator | NOT TESTED for RC4; user supplied prior RC3 success; Product Owner deploys only after local gates completed |
| Inherited PS Turnover live generation, blank-gap autosave and presentation observations | Open, outside RC4 correction scope |
| Artifact | Source archive packaged from reviewed Git state; separate extraction/hash validation evidence; cannot claim clean install or production readiness |

## Replay commands
From extracted candidate with Node 22.22.0 and approved dependencies and test DB: `npm ci`, `npm test`, `npm run test:production-locks`, `npm run test:postgres`, `npm run test:portfolio-coach`, `node --test test/v6957-rc4-calculator-save.test.js`, `npm run release:gates`. Run installed Chrome and native browser tests described in `certification/portfolio-rc4/REPRODUCTION_AND_RETEST.md`. For the exact constrained unit replay only: `node --require ./certification/portfolio-rc4/isolated-db-preload.cjs --test test/v6957-portfolio-coach.test.js test/v6956-my-deals.test.js`, and analogous core suite list in raw evidence. Do not use the guard for release gates.

## Release authority
The prior RC3 production provider successes supplied by the Product Owner are valuable regression evidence; they do not certify RC4. Keep RC3 running until the RC4 local environment gate is completed. This archive is a source candidate for that certification, not a production sign-off. Product Owner retains authority for Render deployment and final certification. The separate Sales Leader design requires compatibility and migration review.
