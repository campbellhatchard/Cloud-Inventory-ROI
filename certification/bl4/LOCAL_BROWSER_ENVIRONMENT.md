# Local browser and database environment

The installed OS Chromium wrapper had no executable at /usr/lib/chromium/chromium. The Chrome for Testing download was denied by the environment. Actual Chromium headless-shell was installed from the @sparticuz/chromium registry package outside the application tree. A local Playwright adapter launched that browser in the existing UI5/UI4 browser scripts (replacing only the channel selection at runtime). A local executable adapter supplied the existing Solution Fit CLI test with actual Chromium DOM output after its 12-second budget. Application code, test bodies and test assertions were unchanged. This is Chromium-based evidence; native desktop Google Chrome/Edge was not available in this local environment.

Initial combined UI5 browser run: 1 PASS, 2 FAIL (save-only refresh timeout; failed-save login timeout), 0 skipped. Fresh isolated database reruns: save-only PASS; failed-save PASS. With Rep Confirmed PASS on the first combined run. Historical financial authority browser suite: 6 PASS, 0 FAIL, 0 skipped. All results and relevant screenshots are retained alongside this file.

All PostgreSQL data used locally was disposable. The migration-created bootstrap account's test password was explicitly aligned with the disposable test credentials before the final gate run; no production credentials or test-data writes on Render were involved.
