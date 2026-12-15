# v6.9.57 certification evidence

The screenshots and timing data are from disposable local PostgreSQL databases and synthetic QA records. The Chrome exercise uses the production My Deals page, script, routes and advisory service. Provider-selection contract checks use mocked replies. Browser screenshots depict saved-data fallback with no external provider configured.

The exact commands and exit codes for automated suites are in the versioned release-gate JSON. `PERFORMANCE_v6.9.57.json` contains all measured loopback samples from both builds. `test/portfolio-coach-chrome.cjs` and `test/portfolio-coach-benchmark.cjs` contain the reproducible fixture and assertions. The screenshots were captured with Google Chrome 159.0.8154.59. Native desktop input and automated browser scope are documented in the UI/UX report.

No customer records, connection strings, provider keys, session cookies, passwords or raw provider payloads are included.
