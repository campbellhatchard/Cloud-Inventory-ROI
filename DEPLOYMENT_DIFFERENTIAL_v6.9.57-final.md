# v6.9.57 final deployment preparation

- Requested final release ZIP SHA-256 matched exactly: `9D07933389FD04E96E58F493A4E48979F07FF88AB8C7889AFC687E8DEB98841F`.
- Uploaded filename: `cloud-inventory-roi-v6.9.57-render-ready 1.zip`; canonical release filename: `cloud-inventory-roi-v6.9.57-render-ready.zip`. Archive size: 7,582,023 bytes. All 998 supplied files match byte for byte. Existing tracked deployment history is retained. The ZIP and local secrets are excluded from Git.
- Candidate is `v6.9.57-final`; package version remains `6.9.57`. The final browser markers are `app.js?v=6.9.57-final`, `app-context.js?v=6.9.57-final`, and `versioning.js?v=6.9.57-final`.
- Existing Render service is `cloud-inventory-roi` (`srv-d938nc7avr4c73bkn6bg`), linked to `campbellhatchard/Cloud-Inventory-ROI`, branch `main`, blank Root Directory (repository root), auto-deploy enabled on commits.
- Rollback baseline: RC3 commit `104a1e42124b415dc245875104b1517c986e2dfb`, Render deployment `dep-dcgoc07b9u1s73faff4g`, subject to retained artifact availability.
- Pre-deploy database protection verified in the production database Recovery page: seven-day point-in-time recovery window; fresh logical export `2026-12-16T15:07Z.dir.tar.gz` created on December 16, 2026 at 9:07 AM America/Chicago and confirmed available for download before publication. The backup remains in Render. No restore, database replacement, or credential changes were made.
- Build command remains `npm ci --omit=dev --no-audit --no-fund`; start `node server.js`; health path `/health`; Node 22.22.0. Existing database, environment and Anthropic settings are preserved. All 46 migrations, dependency lock, Render YAML, Node pin, ROI engine, and governance contract match RC3. Package script changes add the supplied calculator regression tests.
- Reviewed changes correct formatted calculator input recognition, route Save now through the actual save handler, preserve drafts on failed saves, return persisted value provenance, and project/enforce existing owner/admin save permissions. Application source was not edited during deployment preparation.
- Production dependencies installed on Node 22.22.0.
- Focused calculator and portfolio tests: 47 passed, 0 failed, 0 skipped.
- Local non-browser main TAP phases: 831 passed, 0 failed, 3 database-dependent skips. Engine, lineage, generated brand/knowledge and output audit checks passed.
- Local non-browser production-lock TAP phases: 493 passed, 0 failed, 0 skipped. Counts overlap other suites.
- Only the headless Solution Fit test was omitted from local command invocations because this shell lacks a supported browser. Repository scripts and CI remain complete; exact-commit CI uses disposable PostgreSQL and runs that browser regression. Automated tests do not use production data.
- Supplied evidence reports retain their original contents. Locally generated partial runtime results were restored from the verified ZIP.
- Live Anthropic acceptance, isolated R2-backed attachment and Turnover verification, exact historical presentation sequences, and genuine Sales Leader-only authorization retain the dispositions stated in the supplied final readiness reports. A successful deployment does not establish those acceptance results or assign production readiness.
- Exact GitHub commit, full CI, Render Live SHA, public health and final asset-marker verification follow publication.
