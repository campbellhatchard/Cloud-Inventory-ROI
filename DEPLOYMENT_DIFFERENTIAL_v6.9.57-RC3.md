# v6.9.57-RC3 deployment preparation

- Requested archive: `cloud-inventory-roi-v6.9.57-RC3-render-ready.zip`.
- Computed SHA-256: `92D5589E5DD0CB391F57391177A26F0F9E4C890A95BFDD2CE0D1BD9DEA20A003`. No separate expected RC3 checksum was supplied for comparison.
- Archive size: 7,500,052 bytes; 972 extracted application files. Every supplied file matches the archive byte for byte. Additional tracked deployment history is retained.
- Candidate metadata: `v6.9.57-RC3`; application/package version remains `6.9.57`. Git commit and `portfolio-coach.js?v=6.9.57-rc3` identify this candidate.
- Previous successful deployment: RC2 commit `c9a65c918c64bdcd475685d5632cd0792e1c62cd`, Render deployment `dep-dcglmlff3r2c73dcrnsg`; rollback baseline, subject to retained artifact availability.
- Existing service `cloud-inventory-roi` remains linked to `campbellhatchard/Cloud-Inventory-ROI`, branch `main`, auto-deploy enabled on commits. No service, database, environment, credential, or Anthropic configuration changes were requested or made.
- Existing build `npm ci --omit=dev --no-audit --no-fund`, start `node server.js`, health `/health`, Node 22.22.0 remain unchanged. Package definitions, lockfile, Render YAML, all 46 migrations, and the governance contract match RC2.
- RC3 changes provider requests to a JSON schema and records sanitized validation diagnostics. Saved-data authority, authorization and source navigation remain governed by the existing server checks. No deployment-time application edits were made.
- Production dependency installation completed on Node 22.22.0.
- Focused Portfolio Coach tests: 13 passed, 0 failed, 0 skipped.
- Local non-browser main TAP phases: 797 passed, 0 failed, 3 database-dependent skips. Engine, lineage, generated brand/knowledge and output audit checks passed.
- Local non-browser production-lock TAP phases: 459 passed, 0 failed, 0 skipped. Counts overlap the other suites.
- Only the headless Solution Fit test was removed from local command invocations because this shell lacks a supported browser; repository tests and CI coverage were not modified. Exact-commit CI will run the browser regression and PostgreSQL suites against a disposable database.
- Packaged reports retain their supplied evidence; generated local results were restored from the ZIP rather than presented as full certification.
- Actual Anthropic acceptance for Portfolio Analysis and Weekly Plan, and isolated R2 certification, remain unverified. Deterministic provider fixtures do not establish live-provider acceptance. Final production classification remains with the Product Owner.
- GitHub publication, exact-commit CI, Render Live SHA, health, and public RC3 asset-marker verification follow this preparation.
