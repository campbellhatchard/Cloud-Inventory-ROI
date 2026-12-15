# QA results for v6.9.57-RC2

The corrective source passed the release runner on Windows with Node 22.22.0, npm 10.9.0 and PostgreSQL 16.15. All 46 existing migrations applied to a disposable PostgreSQL database. Every command below was rerun on the exact corrective source. It inherits the ROI Model v2.8 non-TAP checks, all output owners, protected authorization and storage boundaries. Counts overlap.

| Executed command | Original v6.9.57 | RC2 passed | RC2 failed | RC2 skipped |
|---|---:|---:|---:|---:|
| `npm test` | 812 | 817 | 0 | 0 |
| `npm run test:postgres` | 82 | 82 | 0 | 0 |
| `npm run test:production-locks` | 458 | 463 | 0 | 0 |
| `npm run test:routes` | 12 | 12 | 0 | 0 |
| `npm run test:brand` | 19 | 19 | 0 | 0 |
| `node --test test/v6956-my-deals.test.js` | 9 | 9 | 0 | 0 |
| `node --test test/v6957-portfolio-coach.test.js` | 8 | 13 | 0 | 0 |
| `node --test test/output-runtime-matrix.test.js` | 30 | 30 | 0 | 0 |

The release runner recorded 38 passing commands, zero failed gates, and one gate not tested. Two dedicated R2 suites did not execute. The output matrix verified 29 active artifacts and one inactive state. The browser replay checked exact saved JPP and Battlecard, correct date and name answers, labels and reflow, and two actual account sessions. The inherited 66-case My Deals matrix retains its historical manual observations. Its executable service, integration and original Chrome checks were replayed for RC2. Archived manual-only observations did not all get a fresh independent replay.

The 68-case Coach register includes 58 PASS, 8 PARTIAL, 1 BLOCKED, 1 DEFERRED and 0 FAIL. See the matrix and the evidence register for each open subcondition. The 14-gate ledger has 6 PASS, 5 PARTIAL, 2 BLOCKED, 1 DEFERRED and 0 FAIL. The separate release-runner commands are a different count.

## Paired local timings

Median / sample p95 in ms from 30 measured successful requests and three warmups per size and route. Timings include actual localhost HTTP and PostgreSQL. Synthetic records, same workstation, explicit Chicago timezone and existing rate limits were used. Other local QA activity overlapped the measurements, so this is not a controlled performance acceptance result.

| Active deals | Original My Deals | RC2 My Deals | Original Manager | RC2 Manager |
|---:|---:|---:|---:|---:|
| 0 | 6 / 10 | 7.5 / 9 | 9 / 10 | 9 / 12 |
| 1 | 26 / 38 | 14.5 / 22 | 16 / 24 | 17.5 / 29 |
| 25 | 81 / 137 | 74.5 / 103 | 72.5 / 109 | 73 / 102 |
| 100 | 301.5 / 730 | 227 / 363 | 305.5 / 603 | 222 / 274 |
| 250 | 566 / 1184 | 563 / 785 | 618.5 / 1435 | 566 / 1663 |

Both 250-deal medians improved in this run. The Sales Manager p95 increased about 16% at 250 and results were variable. The normal dashboard data projection and routes have no new coaching lookup. Raw timings are stored under `certification/portfolio-rc2/`. Actual provider latency and usage remain blocked.

The separate installed Chrome comparative timing harness hit wait timeouts on dashboard readiness. Its partial observations are excluded from timing claims. The functional Chrome replay passed. A stable, controlled dashboard time-to-usable comparison remains open.
