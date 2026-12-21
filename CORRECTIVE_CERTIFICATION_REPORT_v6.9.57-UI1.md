# Cloud Inventory ROI v6.9.57-UI1 — corrective certification report

December 16, 2026 • Application version 6.9.57 • **NOT CERTIFIED / HOLD DEPLOYMENT**

## Executive decision
Two Calculator UI defects have been addressed in source. The candidate passes the focused executable tests, but the required real browser, PostgreSQL, storage and full release gate evidence is incomplete. This is a source certification candidate for completing local QA in Codex, not a production-certified or Render-ready release. No production configuration, deployment, data or credentials were changed.

## Baseline and inheritance
- Exact supplied final parent: `cloud-inventory-roi-v6.9.57-render-ready(1).zip`.
- SHA-256: `9D07933389FD04E96E58F493A4E48979F07FF88AB8C7889AFC687E8DEB98841F`.
- Parent archive comment: `d44a5a68034be8bd8dd91470708c31efdb474cc7`; embedded final report source revision: `4addcedad171e55131e72c8893df931947e23dee`.
- Reported Render deployment commit: `a7ac3f6aa3c59e6432b5abf53fe7632b8fcb13e0`. Direct comparison with that commit's repository tree is **NOT TESTED** (tree not available here). The archive itself was frozen and imported unchanged into a local baseline commit `4d6c20f672928033d78c2ac0578a0515dd4ad7e2`.
- All 116 server source files, all 46 migrations, lockfile, Render configuration, Christie and Solution Fit evidence modules are byte-identical to the supplied parent. ROI Model v2.8 (28), role policy, provider and fallback logic, save handler and R2/PS Turnover backend retained.
- The separate Sales Leader-only authorization design is not included. SE's existing cross-account Solution Fit permission remains separate from general customer or Calculator permissions.

## Defect-specific outcomes
| ID | Corrective change | Verification |
|---|---|---|
| UI1-01 | While the unsaved reminder is present the tour is relocated to the upper right, with bounded scrolling and responsive reminder wrapping; keyboard focus for tour Next survives step changes. The save handler is unchanged. | Source change; real mouse/keyboard and server persistence **NOT TESTED**. |
| UI1-02 | Use scenario currency authority for existing Calculator money affixes and refresh on programmatic saved-scenario load as well as direct selection. Input conventions: USD $, GBP £, EUR €, AUD A$, NZD NZ$. Existing output conventions remain unchanged. Additional hints use the formatter or neutral units. No conversion, parsing or provenance logic changed. | Six isolated presentation tests PASS; corresponding parent tests detected 5 expected failures and 1 pass. Real browser and server persistence **NOT TESTED**. |

## Exact test counts
These are separate executions, not additive unique tests. The release runner repeats inherited suites, and its failure counters also include two mandatory unexecuted DB sentinels.

| Execution | Pass | Fail | Skip | NOT TESTED |
|---|---:|---:|---:|---:|
| Focused candidate Node test command (including 6 UI1 and 14 inherited Calculator save tests) | 68 | 0 | 0 | 0 |
| Parent presentation regression (expected negative control) | 1 | 5 | 0 | 0 |
| Full release gate statuses (41 gates) | 12 | 25 | 0 | 4 |
| Full runner raw aggregated counters | 2,021 | 83 | 2 | 4 gates |
| Full runner executed counters excluding two DB sentinels | 2,021 | 81 | 2 | — |
| Real Calculator browser matrix (13 inherited and 9 new planned cases) | 0 | 0 | 0 | 22 |
| Real Christie browser matrix | 0 | 0 | 0 | 25 |
| PostgreSQL integration suites | 0 | 0 | 0 | 20 |
| R2 integration suites | 0 | 0 | 0 | 2 |
| Active output runtime items | 0 | 0 | 0 | 29 |

The full runner exited nonzero. Local installation failed because the lockfile dependency zip-stream was not cached and registry access was unavailable. Missing pg, express, bcrypt and archiver prevented runtime tests; the installed chromium wrapper did not have its backing executable. Node 24.24.0 was available instead of the required 22.22.0. No local PostgreSQL or approved isolated R2 credentials were provided. Browser scripts failed before application launch. Failed runner checks are not waived or counted as passes. Inspect the raw test logs and gate JSON in the archive.

## Browser and live acceptance
Before: Product Owner's supplied final-production smoke confirms the tour intercepted the center of Save now and GBP money fields showed dollars. Exact viewport dimensions and screenshots were not supplied. Independent parent and candidate Chrome captures are **NOT TESTED**. The new real browser regression checks 1440x1000, 1280x800, 390x844 and optional exact reproduction dimensions, unforced pointer hit tests, keyboard, tour controls, failure/retry and duplicate-version protection. The six independent save-and-reload scenarios, all five currency displays, Value History and shared read-only 403 are **NOT TESTED** against the candidate server. The local test assertions do not replace these checks.

The previous final v6.9.57 production smoke is historical parent evidence: Christie both modes succeeded, the six Calculator inputs saved on the reported retest, and synthetic PNG/DOCX were byte-identical in the exported Turnover ZIP and listed in Word/CSV. For UI1, both real live Christie requests and the R2/Turnover round trip remain **NOT TESTED** until after Product Owner deployment. No provider or storage configuration was changed. Production sign-off remains with the Product Owner.

## Deliverables and remaining actions
- Exact production-file patch, complete changed-file list, protected-source comparison, initial reproduction and candidate regression logs, gate output and defect matrix in `certification/ui1/`.
- Replaced current generated output, PG, R2 and gate status files with candidate outcomes; original parent JSON preserved under `certification/ui1/parent-results/`. Inherited historical release documentation remains historical.
- Run every remaining local test and capture before/after screenshots following `certification/ui1/LOCAL_CERTIFICATION_AND_RENDER_RETEST.md`. The Product Owner should not deploy until that local certification passes. Then execute the live Render retest in that document.
- Package integrity is checked separately in the delivered detached checksum and packaging verification. Clean dependency installation and local health remain **NOT TESTED**.
