# UI1 certification hold

2026-12-16T19:18:03-06:00 — UI1 is not certified or deployed. No certified application ZIP has been issued.

GitHub main and the existing Render service remain at `a7ac3f6aa3c59e6432b5abf53fe7632b8fcb13e0` (live deployment `dep-dchak197lnhs73dblt6g`). Auto-deploy is off as requested. This work has not changed the production database, environment variables, API keys, R2 credentials, build/start commands or migrations.

## Executed evidence

[Exact-commit browser run](https://github.com/campbellhatchard/Cloud-Inventory-ROI/actions/runs/49937717665), commit `0350b2e0a19e0467945a261b3f6dbf9e36075589`, tree `546f8f84ab617d380c7c84a60dea5495779de591`. Node 22.22.0, npm 10.9.4, installed Chrome and disposable PostgreSQL 16.16 were used. The artifact SHA-256 was independently verified as `877a9951f65e4e5acb00c58d3a0361c6aa6a048933771598e3004bf9c18b8c46`, and ZIP CRC/path checks passed.

| Check | Passed | Failed | Skipped |
| --- | ---: | ---: | ---: |
| Calculator browser matrix | 19 | 3 | 0 |
| Christie browser fixture matrix | 25 | 0 | 0 |
| PostgreSQL integration | 83 | 0 | 0 |
| Complete Node suite | 857 | 0 | 0 |
| Production regression locks | 503 | 0 | 0 |
| Active output paths, artifacts validated | 29 | 0 | 0 |

The release runner reports 40 passing gates and isolated R2 NOT TESTED. Counts overlap. All 46 existing migrations executed in disposable test databases. Christie used the inherited provider fixture; live Anthropic quality and live R2 acceptance were not established.

All four UI1 tour cases passed: pointer saves at 1440×1000, 1280×800 and 390×844, plus keyboard failure/retry. The independent USD and AUD currency cases passed. The parent controls reproduced the narrow-screen Save now obstruction and GBP dollar affixes; desktop parent cases exposed Next focus loss rather than obstruction.

## Remaining blocker and focused retests

1. **GBP / Rep Confirmed: real inherited backend defect.** The required provenance request returns HTTP 500. PostgreSQL reports `could not determine data type of parameter $2` (SQLSTATE `42P18`). The update passes `$2` to `jsonb_build_object` without declaring its SQL type. The route blob is identical in deployed parent A7 and UI1: `e3d31a788b15233f3830ea1595b3c4e231948bf4`. No application correction has been applied.
2. **EUR / Value History: focused retest PASS.** The full matrix returned HTTP 429. With fixture pacing based on actual response headers, the focused EUR case passed with revenue 1250000, inventory 250000 and one saved version. No production rate limiter was changed.
3. **NZD / reload: focused retest PASS.** The full matrix captured Failed to load scenario and the customer gate. After observing explicit canonical loader failure and waiting for reload network completion, the focused NZD case passed with the same numeric values and one saved version. The application loader was unchanged.

The [focused diagnostic run](https://github.com/campbellhatchard/Cloud-Inventory-ROI/actions/runs/49946739542) completed successfully at commit `60a292849c9804415480e4fff9312a70973dd5f8`, tree `207d6ea44373a4d63728d11db0ae6775cb2c31dd`. It ran EUR and NZD independently: 2 passed, 0 failed, 0 skipped. The [standard CI run on that commit](https://github.com/campbellhatchard/Cloud-Inventory-ROI/actions/runs/49946739243) also completed successfully, including the full release certification gates. These focused results do not change the historical full-matrix result of 19/22 or establish a new combined 21/22 result; the full matrix must be rerun after any approved backend correction.

The fixture-only diagnostics branch adds header-based pacing before user actions and direct reads, records response bodies, and retains every existing assertion. It does not retry writes, force clicks, suppress UI or relax authorization. Each currency case uses a fresh authenticated context while retaining saved database fixtures. The focused EUR/NZD checks do not replace the complete 22-case release matrix.

## Concrete SQL proposal — not applied

In the existing Rep Confirmed UPDATE, change both JSON key arguments from `jsonb_build_object($2,` to `jsonb_build_object($2::text,`. See `rep-confirm-typing-proposal.patch`.

The unchanged statement reproduced `42P18` on a temporary PostgreSQL 16.16 table. The proposed two casts updated the confirmed state and provenance successfully while preserving revenue 1250000, currency GBP and model 28. The transaction was rolled back and the disposable cluster removed. The application source file remained byte-identical. The same unchanged statement and proposed casts also passed the temporary-table diagnostic in GitHub Actions on Node 22.22.0 and PostgreSQL 16. This validates the SQL proposal only; the corrected application endpoint has not been implemented or certified.

Your certification instructions limit production fixes to the two UI areas. Adding this backend correction requires a scope decision. Until then, the route stays unchanged and deployment remains on hold. If included, the actual endpoint and complete certification must pass before source packaging or deployment.

## Other open findings and lineage

The supplied eight UI production files remain unchanged by this continuation. Server code, migrations, dependency lock, ROI model, authorization, Christie, storage and Render runtime settings remain inherited. The exact final parent ZIP SHA-256 is `9D07933389FD04E96E58F493A4E48979F07FF88AB8C7889AFC687E8DEB98841F`. Of its 998 files, 985 match the deployed tree and 13 historical logs omitted by the ignore rule were restored in the certification branch; no unexpected application-source difference was found.

An inherited notification issue remains separate: a successful load message containing a name with the word failed is classified as a persistent error. In earlier runs those alerts covered the upper customer switch and Create New Customer. The responsible AppAlerts source is unchanged. Fresh currency contexts isolate this state; they do not fix or certify that notification behavior.

No production readiness classification is assigned. Designated live QA account/customer names and approved isolated R2 credentials have not been supplied. Those live checks remain pending.

## Resume conditions

Decide whether to include the two SQL casts or retain UI-only scope and hold the release. After any approved correction: verify the actual provenance endpoint, run all mandatory browser/PG/output gates, review screenshots, produce a reviewed committed source ZIP with a new checksum, validate a fresh extraction/install/health replay, then publish and manually deploy the exact reviewed commit. Existing deployment authorization remains in place; no repeat deployment confirmation is needed.
