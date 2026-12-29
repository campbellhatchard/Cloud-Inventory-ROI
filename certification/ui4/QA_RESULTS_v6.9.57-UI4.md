# UI4 local certification

Verified parent archive is cloud-inventory-roi-v6.9.57-UI3-render-ready.zip.

Parent SHA-256 is 9B5476E047407B89046FAD6A39170D942E3E05F009628AC518A8E166946D0F8E.

| Check | Passed | Failed | Skipped |
| --- | ---: | ---: | ---: |
| Full application suite | 863 | 0 | 0 |
| PostgreSQL integration | 84 | 0 | 0 |
| App routes | 12 | 0 | 0 |
| Production locks | 509 | 0 | 0 |
| PS Turnover fixture suite | 181 | 0 | 0 |
| Active output runtime matrix | 30 | 0 | 0 |
| Chrome Calculator save and Rep Confirmed matrix | 22 | 0 | 0 |
| Chrome Christie Portfolio Analysis and Weekly Plan | 25 | 0 | 0 |
| Chrome historical ROI authority | 6 | 0 | 0 |

All 40 mandatory gates passed. The output matrix validated 29 registered outputs and checked registry completeness. The database was disposable PostgreSQL 16.15 and the application applied all 46 migrations. Some commands rerun coverage from earlier gates, so totals overlap.

Chromium tests used installed Google Chrome. The Calculator matrix used separate app sessions to preserve the normal rate-limit budget. Christie exercised accepted structured responses, fallback, empty results and role restrictions with a provider fixture. The historical walkthrough validated the original saved figures in Calculator, Version History and Executive Web, and confirmed the generated PDF bytes, both saved currencies after reload and unchanged saved financial values.

Three inherited fixtures initially failed because they depended on recomputation for a v2.7 record with no saved calculations. They now use a current-model case or a complete historical snapshot as relevant, retaining their assertions. The inherited payback test now checks the canonical projection and the distinct contract values. A setup attempt had a Windows dependency-file conflict between browser and release runners. The successful gates used separate copies with independent installs.

Cloudflare R2 was NOT TESTED against a live bucket because isolated credentials were unavailable. PS Turnover and attachment packaging ran against the local S3-compatible fixture. Live Render and live Anthropic are pending after deployment. The Product Owner controls release classification.
