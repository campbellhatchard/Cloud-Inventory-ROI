# v6.9.57-UI3 differential audit

| Finding | Reproduction on UI2 | Correction and coverage |
| --- | --- | --- |
| UI2-LIVE-01 | The actual ZIP route returned HTTP 500 for a saved customer whose name contained an em dash. Node rejected the character in `Content-Disposition` after the package was built. | The package builder uses the existing `safeFile` helper for the outer ZIP filename. The HTTP regression uses a saved Solution Fit, the normal upload and download routes, PostgreSQL and an isolated S3-compatible fixture. It checks the header, internal Word document, CSV manifest and original attachment bytes. |
| UI2-LIVE-02 | The scenario list omitted the saved currency and its renderers formatted amounts using the currency of the open Calculator. A fresh page could display a GBP scenario in USD. | The scenario presenter projects currency from its existing financial summary. Both list renderers and version history use the row's currency with the existing monetary formatter. Regression coverage checks the HTTP list and version responses, mixed currencies, negative NPV, zero, missing amounts and a Chrome reload. |

Only six production files change. The three browser scripts with relevant changes receive the UI3 asset marker in `public/index.html`. The ROI engine, saved-model report, Christie code, authorization, PS Turnover document contents, R2 adapter, migration files, Render configuration and dependency lock carry forward from UI2.
