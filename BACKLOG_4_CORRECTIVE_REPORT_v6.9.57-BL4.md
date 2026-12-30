# Cloud Inventory ROI — Backlog 4 corrective build
**Release identifier:** v6.9.57-BL4 (application 6.9.57)
**Review:** December 29, 2026, Central time
**Authority:** Product Owner deploys and closes the live items.

## Baseline and scope
The sole starting archive was cloud-inventory-roi-v6.9.57-UI5-render-ready.zip. Verified SHA-256:
`933B2E94F4F6719FD1BD21A778A2B15E7BCC268C14E8FCACDF18CF48FEFBD62F`.
ZIP comment: `712e8e5941f43d558025fcd518499db798b232ae`; local import commit `2e798ff68ffa4e2f141e38198881044b0689bf82`; local imported tree `f552b08e1ec9d2da479244a108d42ea827245dc3`. Product Owner reported Render UI5 commit `47e8bee3392b609064cb7b78a700eb61120baf40`; remote commit-to-archive equivalence was not independently verified.

Only production source changed: `src/exports/roi-assumptions-pdf.js`. The PDF now groups existing Contract Economics rows with a single clearly labeled calculation-basis explanation supplied directly from the shared report model. The PDF pagination block keeps the explanation and contract input group together. No model, wording owner, authorization, ROI formula, overlap rule, schema, saved source data, Render configuration, or dependency lock was changed.

## Backlog disposition

| Item | Reproduction / acceptance evidence | Disposition |
|---|---|---|
| BL4-001: missing Contract Economics calculation-basis text in ROI Assumptions & Results PDF | Reproduced on unmodified UI5 locally and in the two downloaded production PDFs. Corrected in both local actual PDF outputs; verified exact text in Inputs & Assumptions, with the contract rows. | Corrected locally; **OPEN pending live corrected PDF verification** in both model versions. |
| BL4-002: legacy carrying overlap note model label | Local v2.7 and v2.8 tests cover overlap removed and not removed; source values and model-owned benefit amounts unchanged. Live Northstar v5 v2.8 Web/PDF note matches. Nine live saved v2.7 revisions reviewed: all lack reconciled historical driver details. | **OPEN — live v2.7 NOT TESTED.** No mislabeled live note reproduced and no correction made. |

## Production UI5 baseline evidence

| Saved revision | Model / governance | Web report | Actual downloaded PDF |
|---|---|---|---|
| Ramp UP Test → Round One v1 | v2.7 / Internal draft only | basis present | model identity correct; basis absent |
| Northstar Inventory Transformation — Baseline v5 | v2.8 / review acknowledged | basis present | model identity correct; basis absent |

Exact v2.7 Contract Economics basis: “Inputs preserved with the original saved version under ROI Model v2.7 (legacy saved scenario).”

Exact v2.8 Contract Economics basis: “Saved commercial assumptions and benefit-realization timing are applied by ROI Model v2.8 to the authoritative annual benefits.”

Northstar v5 live Web and PDF match: “Overlapping carrying-cost and inventory-turns estimates are included only once in total modeled benefit under ROI Model v2.8.” Its inventory carrying benefit is USD 2,158,333. Round One v1 report/PDF preserved annual benefit USD 1,335,600, year-one benefit USD 684,495, three-year NPV USD −221,225,153, Five-year NPV USD −336,837,748, and Contract NPV Unavailable.

The nine visible legacy candidates were Round One v1, Planet_BM v47, Kings III v5, Denver International Airport v1, JM Bullion: WMS v3, Round Two v2, Frontmatec 260722 v2, Manual to digital v1, and GGR Group - supporting Business Case v1. Each report confirmed v2.7 and unavailable reconciled historical driver details. No saved production records were edited, saved, duplicated, upgraded, recalculated, or backfilled. Only saved workspace read/display and report download controls were used. Exact receipts/excerpts and downloaded PDF hashes are retained in `certification/bl4/UI5_LIVE_BASELINE_EVIDENCE.json`. Actual production PDFs containing business data are not bundled in the source archive.

## Local PDF and historical evidence

- Extended `test/v6937-roi-assumptions-report.test.js` to extract actual PDF page text, require the exact shared-model explanation inside Inputs & Assumptions, require the text to share a page with its first contract row, and assert that original source data remains identical.
- Baseline with new assertions: 11 PASS, 3 FAIL, 0 skipped. Corrected focused suite: 14 PASS, 0 FAIL, 0 skipped.
- Four synthetic before/after Web/PDF fixtures (two models × overlap removed/not removed) confirm original artifacts lacked the basis, corrected PDFs contain it, report models remain identical apart from generatedAt, and carrying benefit amounts and overlap wording are unchanged. Visual inspection of rendered page 3 in both six-page corrected reports found the explanation legible with the inputs; the legacy fixture gained one page to avoid splitting the group. See `certification/bl4/REPORT_ARTIFACT_EVIDENCE.json`, fixture PDFs and rendered screenshots.
- Historical financial authority browser suite: 6 PASS, 0 FAIL, 0 skipped.
- Initial combined UI5 first-refresh browser run: 1 PASS (Rep Confirmed), 2 FAIL due to timeouts (save alone and failed-save). Both failures passed in separate fresh disposable database retries (save alone restores exact v1; failure preserves draft, creates zero versions and returns 503). All attempts retained. Actual local Chromium was used via external Playwright adapter, not installed native desktop Chrome. See `certification/bl4/LOCAL_BROWSER_ENVIRONMENT.md`, `ui5-browser/results.json`, `ui5-retry-save-only/results.json`, `ui5-retry-failed-save/results.json`, and `ui4-historical-browser.json`.

## Remaining production verification

After the Product Owner deploys the approved candidate, open the two exact saved revisions read-only. Generate their Web reports and download PDFs, verify PDF Inputs & Assumptions displays the respective exact calculation-basis text, compare it with Web and model identity, and confirm Round One's exact saved figures and internal-draft gate. Recheck Northstar's carrying note in both formats. Close BL4-001 only after both corrected live PDFs pass. BL4-002 remains open until an authorized saved v2.7 revision with already reconciled carrying-driver detail can be tested in both formats; never create or modify production data to manufacture the test. Candidate live tests are NOT TESTED before deployment.

## Final mandatory release gate results

All 40 mandatory local gates passed on the corrected candidate. The single optional R2 gate was NOT TESTED (no approved isolated object-storage credentials); its two dedicated suites were NOT TESTED. No application test or PostgreSQL integration test was skipped, failed, or cancelled in the final run. Do not add the individual gate test counts to the full-suite count because many gates repeat tests.

| Scope | PASS | FAIL | SKIP | NOT TESTED |
|---|---:|---:|---:|---:|
| Mandatory release gates | 40 | 0 | 0 | 0 |
| Optional R2 gate | 0 | 0 | 0 | 1 |
| Full application suite | 867 | 0 | 0 | 0 |
| PostgreSQL integration suite | 84 | 0 | 0 | 0 |
| Focused report suite | 14 | 0 | 0 | 0 |
| Dedicated R2 suites | 0 | 0 | 0 | 2 |
| Local historical browser suite | 6 | 0 | 0 | 0 |
| UI5 local restoration browser cases (final outcomes after isolated retries) | 3 | 0 | 0 | 0 |
| Candidate live corrected PDF checks, one per model | 0 | 0 | 0 | 2 |
| BL4-002 saved v2.7 live overlap case | 0 | 0 | 0 | 1 |

Node 22.22.0; PostgreSQL 16.16, disposable database, all 46 inherited migrations. All 29 active output implementations passed runtime validation; 30 runtime-matrix tests passed including inactive registry checks. The release gate first attempt encountered test environment failures; the subsequent full run passed after correcting the disposable fixture's admin credentials and providing a functioning Chromium headless binary via an external adapter. No product/test harness source changed to bypass execution. Native local desktop Chrome was not available. The production UI5 baseline was checked in the signed-in browser. Evidence for initial failures and clean retry outcomes is retained. Candidate live provider or R2 calls were not attempted; this is a PDF-only patch and no production deployment was performed.

Machine-generated counts (including intentionally repeated suites):
| Gate | Result | PASS | FAIL | SKIP | NOT TESTED |
|---|---|---:|---:|---:|---:|
| production-dependencies | PASS | 0 | 0 | 0 | 0 |
| database-migrations | PASS | 0 | 0 | 0 | 0 |
| postgres-integration | PASS | 84 | 0 | 0 | 0 |
| r2-integration | NOT TESTED | 0 | 0 | 0 | 1 |
| full-test-suite | PASS | 867 | 0 | 0 | 0 |
| my-deals | PASS | 9 | 0 | 0 | 0 |
| ui1-calculator-presentation | PASS | 7 | 0 | 0 | 0 |
| rc4-calculator-save | PASS | 14 | 0 | 0 | 0 |
| christie-portfolio | PASS | 33 | 0 | 0 | 0 |
| v6954-buyer-evidence-proposal-alignment | PASS | 90 | 0 | 0 | 0 |
| v6953-jpp-date-boundary | PASS | 61 | 0 | 0 | 0 |
| v6952-jpp-date-only | PASS | 54 | 0 | 0 | 0 |
| v6951-jpp-capability | PASS | 48 | 0 | 0 | 0 |
| v6950-production-integrity | PASS | 141 | 0 | 0 | 0 |
| v6949-solution-fit-header-sync | PASS | 140 | 0 | 0 | 0 |
| v6948-executive-narrative-authority | PASS | 105 | 0 | 0 | 0 |
| v6947-corrective-release | PASS | 206 | 0 | 0 | 0 |
| v6946-release-stabilization | PASS | 200 | 0 | 0 | 0 |
| v6945-ps-turnover-evidence | PASS | 181 | 0 | 0 | 0 |
| v6944-solution-fit-evidence | PASS | 138 | 0 | 0 | 0 |
| v6943-live-regression-corrections | PASS | 141 | 0 | 0 | 0 |
| v6942-solution-fit-inventory-ui | PASS | 164 | 0 | 0 | 0 |
| v6941-solution-fit-workflow-stabilization | PASS | 158 | 0 | 0 | 0 |
| v6939-solution-fit-guided-workflow | PASS | 85 | 0 | 0 | 0 |
| v6938-roi-assumptions-corrections | PASS | 49 | 0 | 0 | 0 |
| v6937-roi-assumptions-results | PASS | 121 | 0 | 0 | 0 |
| v6936-admin-bulk-cleanup | PASS | 108 | 0 | 0 | 0 |
| v6935-customer-ownership-transfer | PASS | 89 | 0 | 0 | 0 |
| v6934-customer-alert-workflow | PASS | 71 | 0 | 0 | 0 |
| v6933-proposal-pdf-timeout-correction | PASS | 39 | 0 | 0 | 0 |
| v6932-prospect-evidence-count-consistency | PASS | 51 | 0 | 0 | 0 |
| v6931-final-two-defects | PASS | 99 | 0 | 0 | 0 |
| v6930-server-authoritative-prospect-values | PASS | 31 | 0 | 0 | 0 |
| production-locks | PASS | 513 | 0 | 0 | 0 |
| routes | PASS | 12 | 0 | 0 | 0 |
| brand-tests | PASS | 19 | 0 | 0 | 0 |
| lineage | PASS | 0 | 0 | 0 | 0 |
| active-output-audit | PASS | 0 | 0 | 0 | 0 |
| brand-assets | PASS | 0 | 0 | 0 | 0 |
| application-knowledge | PASS | 0 | 0 | 0 | 0 |
| active-output-runtime-matrix | PASS | 30 | 0 | 0 | 0 |

Machine records: `RELEASE_GATE_RESULTS_v6.9.57.json`, `POSTGRES_INTEGRATION_RESULTS_v6.9.57.json`, `R2_INTEGRATION_RESULTS_v6.9.57.json`, `OUTPUT_RUNTIME_RESULTS_v6.9.57.json`. Full focused source diff: `certification/bl4/BL4-001.patch`. Initial gate run: `certification/bl4/INITIAL_GATE_ENVIRONMENT_FAILURES.json`. Definitive changed-file list: `certification/bl4/CHANGED_FILES.txt`. Final package SHA-256 and fresh-extraction validation are supplied in the detached delivery report.
