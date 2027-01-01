# Cloud Inventory ROI — ROI1 corrective regression report
**Candidate:** v6.9.57-ROI1 (application 6.9.57)
**Status:** local corrective candidate; Product Owner deployment and live verification required. No production data altered.

## Source authority and scope
Verified archive: `cloud-inventory-roi-v6.9.57-BL4-render-ready.zip`. SHA-256: `917EF811B50CB518175D63F520A8A7076411501BDFDDFA3C8DAB717903D7E9CC`. Reported BL4 deployment commit `71d75ccb83b818ef1f450cf56dc24c34ef9e7094`. The source archive, rather than the reported deployment commit, is the code authority; imported baseline Git commit `5f1965734da46e406d8571b9f8feb112e158923f`. The original archive and extraction were left unchanged.

The only application corrections are at saved financial read/presentation boundaries and historical workspace identity, including removal of incidental narrative writes during inspection. All 46 migrations, ROI engine, dependency lock, Render configuration, authorization module and BL4 PDF generator were byte-compared (see `evidence/roi1/protected-files.json`). No production configuration, migration or historical update is required.

## ROI-INTEGRITY-001 — reproduction and correction

Controlled disposable PostgreSQL fixtures reproduce the reported values. They are NOT copies of production rows. NPV inputs are the two-decimal figures supplied in the request; original stored production NPV precision is not known in this environment. The fixture retains the full provided numeric precision and tests additionally cover more precise arbitrary NPV values. Reconstructed inputs reproduce the two reported recalculated annual totals, but do not prove the original per-driver allocations or model.

| Synthetic revision | Stored annual benefit | BL4 report annual benefit | ROI1 report annual benefit | Stored year-one benefit | Fixture three-year NPV | Fixture five-year NPV |
|---|---:|---:|---:|---:|---:|---:|
| Planet_BM v17 | $393,500 | $408,500 | $393,500 | $0.0026725208333333327 | $314,420.54 | $778,458.50 |
| Planet_BM v8 | $483,830 | $506,330 | $483,830 | $3,286.012083333333 | $452,969.25 | $998,183.50 |

The $15,000 and $22,500 differences equal 15% of the reconstructed carrying amounts; they are reconciliation evidence, not proof of a saved driver allocation. Both records have no authoritative model tag, original driver ledger or contract NPV. The shared read boundary treats pre-v2.8 explicitly tagged snapshots and untagged records with finite persisted result fields (including zero) as historical. Untagged snapshots display **Unknown**, never a guessed v2.7. Missing authoritative contract results and reconciled detail are unavailable. Explicit tagged v2.7 remains v2.7, explicit v2.8 remains v2.8. Native currency is preserved; legacy missing currency defaults to USD. No calculation engine changes. Historical snapshots use their exact saved results; calculation may be used solely to verify a saved, model-tagged driver/contract trace. Driver and overlap detail must be documented and match that trace; totals alone are insufficient.

Calculator, Version History, version comparison, actual ROI Assumptions Web and downloaded PDF all displayed the stored annual values, labeled fixed horizons, Unknown model, and missing contract results. Web and PDF remained internal draft. Their dollar display follows existing whole-currency formatting, so the v17 sub-cent year-one benefit displays USD 0, while the route and stored fixture contain 0.0026725208333333327. Historical source records remained equal byte-for-byte at the JSON/database-row level as captured by the test, not simply equal in selected fields. The actual PDF retains BL4 Contract Economics calculation-basis text.

## Workspace correction and read-only inspection
Before, when v47 was current, selecting v17 or v8 loaded the correct Calculator/report revision but the workspace selector showed v47. Two navigation requests issued PATCH narrative and mutated the disposable rows. After, the browser selectors and report use the same exact revision ID, including after first refresh; no scenario mutation requests occurred and complete before/after database rows were identical.

| Fixture | BL4 loaded revision ID | ROI1 loaded revision ID |
|---|---|---|
| v17 | 91fcc1a1-867c-4982-aa0b-3d2a2c3c6cef | 0a05aa68-982a-4b1c-b4c2-21584dda50b7 |
| v8 | 3840c7a6-608f-4519-b548-c5c725975633 | 08f78e7f-4aa6-4ca0-a43e-4589643a4fff |

The separate negative browser test returned HTTP 403 for an unrelated rep, and intercepted an unsuccessful authorized reload: active scenario and header were both cleared, the customer switcher reported unavailability, and records and mutation count remained unchanged. The real version-comparison workflow showed both historical amounts and Unknown / Unavailable semantics. Evidence: `evidence/roi1/baseline-browser2/`, `browser-compare/`, `negative-browser/`.

## Control cases and governed outputs
- Tagged v2.7 Round One-shaped controlled scenario: retained $1,335,600 annual benefit, $684,495 year-one benefit, −$221,225,153 three-year NPV, −$336,837,748 five-year NPV, Contract NPV Unavailable; internal draft PDF retained fixed horizon wording. Six browser controls passed, including GBP saved cards. This is a local fixture, not a fresh production read.
- Tagged v2.7/v2.8 driver trace tests cover positive and zero overlap removal, matching total but mismatched driver allocation, and missing overlap trace. The v2.8 report and actual PDF Contract Economics basis are covered by inherited report checks.
- UI5 first refresh with exact-value Rep Confirmed and without confirmation passed on isolated QA customers. A simulated HTTP 503 retained the draft and created no revision; two browser attempts initially failed due to repeated QA network/rate-limit conditions, and both passed individually on fresh isolated databases.
- Local downstream production generators: Executive Web/PDF/Word/PPT, Proposal Web/PDF/Word, one-pager and publication preparation covered using controlled historical fixtures. Internal Draft readiness and new publication blocking were exercised. Existing publication freeze tests remained inherited and executed by the application/DB gates. Actual output-generator runtime matrix separately covers the active registry. The one-pager retains the existing compact dollar display convention.
- Production Round One, Northstar Baseline v5, Planet_BM v8/v17 and existing frozen publication bytes were not freshly read on Render; database and format fixtures establish local behavior rather than certifying exact production content.

## Initial attempts and retry evidence
Initial principal release gate run was not accepted: PostgreSQL setup omitted the isolated admin bootstrap variable (74 passed, 10 cancelled in raw output; runner's partial-count summary differed), inherited raw-ROI-as-contract static expectations required correction, and one Node test-runner transport failure was observed. The first runner JSON and logs are retained. The second PostgreSQL run used the required QA bootstrap and passed. Full-suite retry corrected the inherited publisher static assertion to require dirty-only narrative persistence; a standalone retry initially used the OS Chrome path instead of configured headless Chromium and failed the browser harness. The repeat with corrected browser path was run without weakening any assertion. See machine results and run logs. Browser runtime is actual headless Chromium 158 via Playwright; branded Chrome/native Windows desktop is not available here. No production credentials or test data were used.

## Live closeout (Product Owner)
Following deployment of the exact reviewed archive, confirm Render commit and /health, then inspect authorized existing Planet_BM v8, v17, Round One v1 and Northstar Baseline v5 read-only. Match selectors, first refresh and downloaded PDF identity to the actual revision IDs, compare the full stored numbers and native currency, verify absence of unsupported historical contract/driver detail, and confirm tagged v2.7/v2.8 wording and BL4 calculation basis. Confirm no writes on inspection. Do not upgrade, duplicate, backfill or recalculate existing records. Verify any desired live R2/Anthropic infrastructure separately. Keep ROI-INTEGRITY-001 and selector correction pending live verification until Product Owner sign-off. BL4 disposition is not reopened.

## Mandatory local results
See `ROI1_GATE_CLOSEOUT.json` and machine-generated gate evidence; do not infer certification from this report where a required run remains incomplete.
