# QA results for v6.9.57

The exact v6.9.56 archive and frozen v6.9.57 source were tested separately on Windows with Node 22.22.0, npm 10.9.0 and PostgreSQL 16.15. All existing migrations through 046 applied on disposable non-production databases. No migration or ROI Model v2.8 formula was added or modified.

| Executed command | v6.9.56 passed | v6.9.57 passed | v6.9.57 failed | v6.9.57 skipped |
|---|---:|---:|---:|---:|
| `npm test` | 804 | 812 | 0 | 0 |
| `npm run test:postgres` | 81 | 82 | 0 | 0 |
| `npm run test:production-locks` | 450 | 458 | 0 | 0 |
| `npm run test:routes` | 12 | 12 | 0 | 0 |
| `npm run test:brand` | 19 | 19 | 0 | 0 |
| `node --test test/v6956-my-deals.test.js` | 9 | 9 | 0 | 0 |
| `node --test test/v6957-portfolio-coach.test.js` | N/A | 8 | 0 | 0 |
| `node --test test/output-runtime-matrix.test.js` | 30 | 30 | 0 | 0 |

The executable counts overlap. The output matrix verified 29 active artifacts and one inactive state. Inherited production locks cover Proposal, Executive narrative, JPP dates and capabilities, Solution Fit, Buyer Evidence and ROI. `npm test` reports TAP totals across its phases and also executes the non-TAP ROI engine check. The candidate release runner records 38 passing commands, zero failures and one gate not tested. Two dedicated R2 suite files did not run because approved isolated storage was unavailable.

The installed Chrome certificate distinguishes browser automation from native desktop input. The original browser script passed on v6.9.56 and the frozen candidate, and the new Coach script passed. The old 66-case register contains additional archived manual observations. This release independently exercised the available executable coverage and original browser script. It did not independently replay each archived manual observation.

Focused v6.9.57 acceptance comprises 66 cases with 55 PASS, 9 PARTIAL, 2 BLOCKED and 0 FAIL. See the regression matrix for individual criteria. Freeze and checkout start checks are in the deployment validation. The release-gate JSON records exact commands, exit codes, duration and environment. The screenshot and timing evidence contains synthetic QA data only.

## Comparable API timings

Each cell is median / sample p95 in milliseconds from five timed requests after one warmup in local loopback PostgreSQL. See the evidence JSON for raw timings.

| Active deals | My Deals v6.9.56 | My Deals v6.9.57 | Sales Manager v6.9.56 | Sales Manager v6.9.57 |
|---:|---:|---:|---:|---:|
| 0 | 8 / 9 | 8 / 9 | 9 / 10 | 10 / 13 |
| 1 | 20 / 25 | 20 / 21 | 16 / 22 | 17 / 20 |
| 25 | 73 / 109 | 81 / 124 | 68 / 84 | 90 / 97 |
| 100 | 273 / 309 | 186 / 270 | 197 / 209 | 202 / 276 |
| 250 | 440 / 465 | 509 / 618 | 489 / 600 | 525 / 708 |

Both 250-deal routes were slower in this sample. The normal routes retain their prior projection and do not build provider or coaching context. Short samples under concurrent local release testing do not isolate the cause. Browser time-to-usable at scale, repeat timing on controlled infrastructure and real provider latency remain outstanding.
