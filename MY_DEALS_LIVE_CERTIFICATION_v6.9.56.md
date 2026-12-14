# My Deals certification record

## Local execution

The candidate was tested on Windows using Node 22.22.0, npm 10.9.0 and disposable loopback PostgreSQL 16.15. A separate QA database was used for installed Chrome. All fixture records were synthetic. The browser signed in through the app, exercised My Deals, used keyboard controls, generated screen captures, navigated to an exact JPP, prefixed Christie with the exact blocker context, refreshed, signed out, and signed in as another Rep. It added a synthetic engaged Economic Buyer and revalidated stale Commercial evidence through the production screens. My Deals reflected both changes. The Sales Leader and SE paths were exercised. Windows desktop control separately clicked My Deals in installed Chrome and verified the empty portfolio for the synthetic Sales Leader account's personal role.

The PostgreSQL fixture tested distinct base IDs, older scenario versions, same-customer plans, Hybrid readiness, Solution Fit access scope and shared health facts. A Conditional Solution Fit kept the Hybrid requirement blocked. When the QA Solution Fit became Ready, the affected Buyer Evidence criterion completed and the blocker was removed in My Deals. The tested opportunity with a source outside the viewer's scope reported unavailable Solution Fit and unknown health without revealing the source facts. The stale criterion was verified separately in Chrome.

See the generated `RELEASE_GATE_RESULTS_v6.9.56.json`, `POSTGRES_INTEGRATION_RESULTS_v6.9.56.json`, `OUTPUT_RUNTIME_RESULTS_v6.9.56.json` and `R2_INTEGRATION_RESULTS_v6.9.56.json` for machine evidence. `test/my-deals-chrome-check.cjs` records the executed local browser workflow. The [regression matrix](MY_DEALS_REGRESSION_MATRIX_v6.9.56.md) distinguishes verified local cases and coverage gaps.

The release runner recorded 37 passing gates, zero failed gates and one gate not tested. `npm test` reported 804 passing TAP checks across its phases. Dedicated PostgreSQL integration reported 81 passed with zero failures, cancellations or skips across 19 suite files. The separately reported production locks and routes passed 450 and 12 checks. The active output runtime matrix recorded 29 successful active outputs and one inactive-output check. Counts across suites overlap.

## Local HTTP timing

Three authenticated requests at each size, measured against disposable PostgreSQL with saved synthetic scenarios in the focused run covering Conditional and Ready Solution Fit. Median timings in milliseconds were 11 at 0 opportunities, 105 at 10, 113 at 25, 206 at 50, 371 at 100 and 1,015 at 250. These were API timings, including authorization and projection. They do not measure browser time to usable at scale, and the fixture was lighter than a fully populated real portfolio. A before and after Sales Manager performance comparison was not run.

## Live deployment

**BLOCKED.** This candidate was built and checked locally. Render promotion and candidate-specific production sessions were outside the authorized scope. External Christie generation and live R2 object storage were not exercised. The inherited live PS Turnover Package issue remains open. The local output matrix uses the production generator with test storage for that path.

Final production approval belongs to the Product Owner.
