# Cloud Inventory ROI v6.9.57-UI2 local certification

UI2 is a corrective package built from the certified UI1 Render-ready ZIP. The two Backlog 4 wording defects are corrected. The release archive identifies the package commit and the detached checksum identifies the exact ZIP.

| Finding | Outcome |
| --- | --- |
| BL4-001, Contract Economics basis | Uses the same saved-model label as the report authority. A saved v2.7 scenario keeps v2.7 wording and saved economics. |
| BL4-002, inventory carrying overlap note | Uses the saved-model label whether the engine removes overlap or records zero overlap. The engine continues to own the calculated adjustment. |

The production diff is one file, `src/shared/roi-assumptions-report.js`. The UI1 Save now, currency and Rep Confirmed fixes, existing access rules, ROI formulas, output owners, Christie, R2 code, dependency lock and 46 migrations carry forward. The application version remains 6.9.57. The archive name and release lineage use the UI2 packaging identifier.

The new report regression failed on UI1 and passed after the correction. All 13 focused report tests passed. The test checks v2.7 and v2.8, all eight Contract Economics inputs, both carrying overlap cases, the Web markup, PDF text and economics reconciliation. Chrome opened the real saved Web report, clicked Download PDF and validated both downloaded files. Both QA scenarios retained their saved JSON and version. A direct comparison of four parent and corrected fixtures found identical economics and evidence summaries. [Report browser results](report-browser-results.json) · [Parent and corrected report comparison](report-before-after.json)

The complete 22-case Chrome Calculator matrix exercises the existing UI and server with its isolated fixture, including exact-value Rep Confirmed and the five native currencies. Christie uses a deterministic provider fixture and covers 25 browser cases. [Calculator results](calculator-results.json) · [Christie results](christie-browser-results.json)

All 40 mandatory release gates passed. The full application suite passed 858 tests, dedicated PostgreSQL 16.15 integration passed 83, and production locks passed 504. PS Turnover passed all 181 fixture-based cases. The output runtime matrix passed 30 tests covering all 29 active registry entries and one registry control. These suites recorded zero failures and skips, and all 46 migrations applied. Counts overlap across commands. [Release gate results](../../RELEASE_GATE_RESULTS_v6.9.57.json) · [PostgreSQL integration](../../POSTGRES_INTEGRATION_RESULTS_v6.9.57.json) · [Output runtime](../../OUTPUT_RUNTIME_RESULTS_v6.9.57.json)

Real R2 integration remains NOT TESTED because approved isolated credentials were unavailable. The previous release demonstrated live Anthropic and R2 behavior on its deployed build. Both services require fresh live evidence on the exact UI2 deployment. True Sales Leader-only accounts remain a separate deferred authorization decision. No Render deployment was performed. [R2 status](../../R2_INTEGRATION_RESULTS_v6.9.57.json)
