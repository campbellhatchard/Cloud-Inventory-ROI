# UI1 local certification report

December 16, 2026 — **HOLD: not certified; do not deploy**

UI1 has not been pushed or deployed. GitHub main and the existing Render service remain at `a7ac3f6aa3c59e6432b5abf53fe7632b8fcb13e0`. No production settings, database, environment variables, credentials or automatic-deploy settings were changed. A certified source ZIP has not been issued.

## Baseline comparison

The final parent archive SHA-256 matches `9D07933389FD04E96E58F493A4E48979F07FF88AB8C7889AFC687E8DEB98841F`. The submitted UI1 candidate SHA-256 is `87063409A89657DA7C2C2DFB2EF1D632585EB1F0FB6E32F79A3FAF4DEBB8E31D` (computed; no detached expected UI1 checksum was supplied).

All application files match the deployed final parent. Of the parent's 998 archived files, 985 are byte-identical in the deployed Git tree. Thirteen historical certification logs are absent from Git because `.gitignore` excludes `*.log`. Those omissions are listed individually in `baseline-comparison.json`. This corrects the earlier all-files statement, which compared the local copy rather than verifying every published Git blob. Retained deployment-history documents are additional repository metadata. No unexpected application source differences were found.

The candidate's production changes remain exactly the eight supplied UI files. Server source, migrations, dependency lock, ROI engine, Christie, role policy, R2/Turnover backend and Render configuration remain inherited. The test harnesses additionally accept `CHROME_PATH`; their assertions and default Chrome selection remain unchanged.

## Measured local results

Node 22.22.0, PostgreSQL 16.16 and Playwright 1.66.0 were available. Google Chrome for Testing 159.0.8154.107 was installed and its version command succeeded, but the browser cannot launch in this workspace: Chrome's required process-singleton socket is rejected with `Operation not permitted`. Browser assertions never ran; no browser pass or before/after screenshot is claimed.

| Execution | Passed | Failed | Skipped / not executed |
| --- | ---: | ---: | ---: |
| Dedicated PostgreSQL integration | 83 | 0 | 0 |
| Focused UI1/save/portfolio/My Deals Node tests | 62 | 0 | 0 |
| Non-browser main suite | 853 | 0 | 0 |
| Non-browser production locks | 499 | 0 | 0 |
| Active output paths, artifacts validated | 29 | 0 | 0 |
| Parent presentation negative control | 1 | 5 expected | 0 |
| Calculator browser matrix | 0 | 0 assertions | 22 not executed |
| Christie browser matrix | 0 | 0 assertions | 25 not executed |
| Parent browser negative controls | 0 | 0 assertions | 4 not executed |
| Isolated cleanup-gate rerun | 108 | 0 | 0 |

Counts overlap and must not be added as unique tests. The non-browser commands omitted the complete `test/v6949-solution-fit-header-sync.test.js` file only from those separate local invocations. Repository test scripts and permanent coverage were not weakened. The complete unmodified release-gate run remains failed: 34 gate commands passed, six failed, and one was not tested. Five failures contain the blocked Chrome case; the sixth was a Node test-worker transport error (`Unable to deserialize cloned data due to invalid or unsupported version`). Repeating that complete cleanup gate in isolation passed all 108 tests. The original failed gate JSON remains preserved.

Earlier attempts also captured a disposable-database connection failure and a local seeded-admin password mismatch. The final PostgreSQL rerun used the repository's disposable test seed and passed all 83 tests, with zero failures, cancellations or skips. No production authentication code was changed. All 46 migrations executed locally. The output matrix executed and validated all 29 active paths.

No approved isolated R2 credentials were supplied, so R2 remains NOT TESTED. Live provider quality, live Render UI acceptance and the original reported viewport remain unverified. Static presentation negative controls do not establish that the tour obstruction was reproduced in a real browser.

## Prepared continuation

A workflow is prepared locally at `.github/workflows/ui1-certification.yml`, with `scripts/certify-ui1-browser-ci.py` and an exact parent-file hash manifest. YAML and Python syntax have been checked; the workflow has not run in GitHub.

The proposed branch is `certification/v6.9.57-ui1`. The workflow has read-only repository permissions, uses disposable PostgreSQL 16 and installed Chrome, and contains no deployment step. It verifies every parent file, restores only the 13 explicitly recorded historical log omissions, copies only the updated browser harness into the verified parent, requires actual pointer-obstruction and GBP negative-control evidence, then runs all release gates and the 22/25-case browser matrices. It captures exact-commit logs, JSON and screenshots for review. An unreproduced obstruction or any unexpected source difference fails certification.

Running this path requires pushing an uncertified candidate to an isolated branch. That is an exception to the requested certification-before-push sequence, so it has not been done. After authorization, disable Render auto-deploy before the branch push as requested. Main and Render must remain on the final release until certification and screenshot review pass. Then produce the distinct certified ZIP/checksum, publish the reviewed release commit, manually deploy that specific commit, and perform the requested health and live retest checks. Existing production-deployment authorization need not be requested again.

The local evidence archive contains the exact measured reports and raw attempt logs. It is an evidence bundle, not a certified application release.
