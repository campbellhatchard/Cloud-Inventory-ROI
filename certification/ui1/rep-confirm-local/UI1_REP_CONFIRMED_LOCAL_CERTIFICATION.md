# Cloud Inventory ROI v6.9.57-UI1 Rep Confirmed certification

## Source and approved change

The authoritative input was `cloud-inventory-roi-v6.9.57-UI1-certification-candidate.zip`, SHA-256 `87063409A89657DA7C2C2DFB2EF1D632585EB1F0FB6E32F79A3FAF4DEBB8E31D`. The parent and the two existing UI1 Calculator corrections retain their original lineage. This run uses Node 22.22.0, npm 10.9.4, installed Chrome and disposable local PostgreSQL 16.15.

The approved production source commit is `e6f2e33cd345298bb05f7a63c9de0a9a1dfd814f`. Its one-line change casts the JSON key to `text` in both `jsonb_build_object` calls in `src/routes/scenarios.js`. The file comparison against the supplied ZIP confirms that this is the only production change. The application remains at 6.9.57 with ROI model 28, the original dependency lock, 46 migrations and the original Render configuration. [Source differential](source-differential.json)

## What the endpoint proved

In the earlier unmodified UI1 run, PostgreSQL returned `42P18` for the untyped JSON key. On the corrected application, a signed-in rep confirmed an exact saved value through the authenticated endpoint for both GBP and USD. Each call returned 201 and created exactly one immutable event with the scenario's saved currency. The Value History read returned 200 and resolved the new event as the working provenance. The numeric inputs and version count were preserved. A mismatched value returned 409 and wrote zero events for both currencies. [HTTP and database results](rep-confirm-http-results.json)

## Test environment and live follow-up

One initial runner lacked the disposable admin password. A retry reused a Windows dependency tree while another process held a native library open. The clean release and browser runs each use a dedicated dependency tree and database. The release environment matches the existing test admin data seeded by migration 003 and explicitly selects the installed Chrome executable for the inherited Solution Fit browser test. The full Chrome matrix runs all 22 inherited case functions and assertions. Its test-only fixture gives each case a new browser context, waits for startup and restored scenarios, and paces requests against the unchanged API limits. The supplied `test/rc4-calculator-browser.cjs` remains byte-identical to the archive.

Christie passed all 25 installed-Chrome checks with the inherited provider fixture, including Portfolio Analysis, Weekly Plan, role boundaries, no eligible actions and fallback. Both real R2 tests were skipped because approved isolated credentials were unavailable. Live Anthropic acceptance for both Christie modes and the R2 upload, download and PS Turnover round trip remain pending for the Product Owner's Render retest. [Christie browser results](christie-browser-results.json)

## Full Chrome Calculator matrix

The clean complete run passed all 22 cases, with zero failures and zero skips. The matrix covered all six save-and-reload paths, name and input validation, failure and retry, existing-version cancellation and confirmation, the read-only 403 boundary, all three help-tour viewports, keyboard save, all five currency labels and saved GBP provenance. The original run recorded 13 passes and nine failures. A fixture-only run affected by the dependency reinstall recorded 12 passes and ten failures. The final result is from one complete clean run. [Clean Chrome results](calculator-browser-results.json)

The parent Chrome captures show the help tour intercepting Save now and GBP inputs showing dollars. The corrected build left the button clickable at 390×844 and preserved the amounts with pound labels on reload. [Parent tour](browser/parent-tour-390x844.png) · [Corrected tour](browser/UI1-tour-pointer-390x844-tour-banner.png) · [Parent GBP](browser/parent-gbp.png) · [Matched GBP capture, UI1 before the backend correction](browser/UI1-matched-gbp.png) · [Final GBP reload after Rep Confirmed](browser/UI1-currency-GBP-reloaded.png)

## Release gate results

All 40 mandatory release gates passed. The optional R2 integration gate reported NOT TESTED. Counts overlap where commands exercise the same tests.

| Local check | Passed | Failed | Skipped | Not tested |
| --- | ---: | ---: | ---: | ---: |
| Release runner | 40 | 0 | 0 | 1 |
| Full application suite | 857 | 0 | 0 | 0 |
| PostgreSQL integration after all 46 migrations | 83 | 0 | 0 | 0 |
| Production locks | 503 | 0 | 0 | 0 |
| Routes | 12 | 0 | 0 | 0 |
| Brand | 19 | 0 | 0 | 0 |
| Output runtime, covering all 29 active outputs plus one registry control | 30 | 0 | 0 | 0 |
| PS Turnover with local fixtures | 181 | 0 | 0 | 0 |
| Explicit R2 integration command | 0 | 0 | 2 | 0 |

[Release gate results](../../../RELEASE_GATE_RESULTS_v6.9.57.json) · [PostgreSQL evidence](../../../POSTGRES_INTEGRATION_RESULTS_v6.9.57.json) · [Output evidence](../../../OUTPUT_RUNTIME_RESULTS_v6.9.57.json) · [R2 status](../../../R2_INTEGRATION_RESULTS_v6.9.57.json)
