# v6.9.57-RC2 deployment preparation

- Requested archive: `cloud-inventory-roi-v6.9.57-corrective-render-ready.zip`.
- Verified SHA-256: `FDCB51229E52125B15BC800A1DA85D87644CB83FC395FD044186E4D90C28EFD7`.
- Verified size: 6,767,056 bytes; extracted application files: 956.
- Candidate metadata: `v6.9.57-RC2`; application version remains `6.9.57` and is shared with the original candidate. The deployed Git commit must identify RC2.
- Previous live commit: `54fc2e000be53b80e6220f8bfdfe7ea1004c327e` (v6.9.56); Render deploy `dep-dcg74cdbedkc73f3f0u0` is the rollback baseline, subject to retained artifact availability.
- Existing service: `cloud-inventory-roi`, auto-deploying `main`.
- All 956 supplied application files match the verified ZIP byte for byte. Additional tracked deployment history is retained. No application source was edited during deployment preparation.
- No migrations added, removed or changed; all 46 are inherited. Render configuration, `.node-version`, dependency definitions, and the checked ROI engine files are unchanged.
- Local production dependency installation completed on Node 22.22.0.
- Focused Portfolio Coach suite: 13 passed, 0 failed, 0 skipped, including PC-T067a and PC-T068a corrective reproductions.
- Non-browser main-suite TAP phases: 797 passed, 0 failed, 3 database-dependent skips. Separate engine, lineage and generated brand/knowledge checks passed.
- Non-browser production-lock TAP phases: 459 passed, 0 failed, 0 skipped. Counts overlap other suites.
- The headless Solution Fit regression was excluded only from local invocations because this shell lacks a supported browser. Its complete CI coverage remains enabled. CI uses disposable PostgreSQL; automated tests never use production.
- Supplied source reports retain their original evidence. Actual AI-provider quality and isolated R2 certification remain unverified by this deployment preparation. The inherited PS Turnover finding remains open.
- Full exact-commit CI and live Render health/commit verification follow publication.

## Archive tree metadata boundary

The supplied clean-archive evidence lists Git tree `9d0ebc56abe2efce4dadf03c9dfb9848d88c7175`. An independent complete all-file tree with regular-file mode 100644 is `d51690b6a4ce23612ed86c921e35da47ee943ee9`, using both Git and a separate raw object calculation. The ZIP carries no Unix file-mode metadata, and the cause of the listed tree difference is not established. The exact detached archive SHA-256, file count and every delivered file's bytes are verified. Deployment identity uses that archive checksum and the independently matched local and published repository tree, rather than treating the unmatched report field as proven.

SE Solution Fit Scope: Sales Engineers have cross-account access to active customers for Solution Fit discovery/create/view/edit only. This does not confer general cross-account customer, scenario or opportunity access.
