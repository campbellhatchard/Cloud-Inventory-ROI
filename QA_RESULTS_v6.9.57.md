# Current UI1 local results

PostgreSQL: 83 passed, zero failed/skipped. Non-browser main: 853 passed; production locks: 499 passed. All 29 active output paths validated. Mandatory 22-case Calculator and 25-case Christie browser matrices did not execute because Chrome socket creation is denied. The complete release gate remains failed; UI1 is NOT CERTIFIED. See CORRECTIVE_CERTIFICATION_REPORT_v6.9.57-UI1.md and certification/ui1/local/summary.json. All following v6.9.57 final/RC3 results are historical parent evidence.

# v6.9.57 local certification

The final candidate was exercised using Node 22.22.0, npm 10.9.4, installed Chrome, and disposable loopback PostgreSQL 16.15. The release runner exercised the inherited commands and generated `RELEASE_GATE_RESULTS_v6.9.57.json`, `POSTGRES_INTEGRATION_RESULTS_v6.9.57.json`, `OUTPUT_RUNTIME_RESULTS_v6.9.57.json` and `R2_INTEGRATION_RESULTS_v6.9.57.json`. Machine evidence includes the exact commands, durations, and per-test and per-output results. See the detached evidence for case details and the fresh ZIP replay.

The initial full-suite attempt overlapped database initialization. A later attempt encountered a Windows dependency-file lock when npm reinstalled dependencies in a directory already in use. A separate complete pre-final run produced 38 passing gates and one blocked PostgreSQL setup because the test-only seeded admin password had not been supplied. The final gate used a clean directory and disposable database with the seeded test configuration. A local test-only preload raised the PostgreSQL connection-acquisition timeout to account for host contention. The packaged application retains its original connection settings.

Local Chrome testing clicked the two visible Calculator save controls, then reloaded the app and used the canonical browser scenario loader to read the exact saved version. The separate role matrix ran Portfolio Analysis and Weekly Plan using the actual app, server and PostgreSQL with deterministic provider responses. The older RC3 Render recordings are historical evidence. A real provider call for this release must be verified after deployment.

The manually captured blank gap persisted and reopened with the same ID. The local PS Turnover checks exercise the package generator and test storage. Two standalone R2 integration tests were skipped because isolated credentials were unavailable. Live R2 and the prior presentation observations remain open on the Render checklist. Local portfolio benchmarks used five measured requests after three warmups per endpoint and size. Local p95 across test cases ranged from 35 to 2,305 ms with zero request errors. This is a small local timing sample, with no comparable deployed throughput run.

## Executed results

| Check | Pass | Fail | Skip | Not tested |
| --- | ---: | ---: | ---: | ---: |
| Release gate commands | 39 | 0 | 0 | 1 |
| full-test-suite | 851 | 0 | 0 | 0 |
| postgres-integration | 83 | 0 | 0 | 0 |
| production-locks | 497 | 0 | 0 | 0 |
| routes | 12 | 0 | 0 | 0 |
| rc4-calculator-save | 14 | 0 | 0 | 0 |
| christie-portfolio | 33 | 0 | 0 | 0 |
| active-output-runtime-matrix | 30 | 0 | 0 | 0 |
| Chrome calculator with PostgreSQL | 13 | 0 | 0 | 0 |
| Christie browser and HTTP role and fallback matrix | 25 | 0 | 0 | 0 |
| Solution Fit blank-gap save and reload | 1 | 0 | 0 | 0 |
| Standalone R2 invocation | 0 | 0 | 2 | 0 |

The release command counts and test-suite counts are different units. The suites overlap, and the output suite includes 29 active workflows and one retired-state check. Each of the six calculator drafts saved independently at Stage 2 in GBP under model version 28. The shared viewer case verified both controls disabled, direct write HTTP 403, and zero writes. The simulated save-failure case received HTTP 503 and retained its working draft. The version dialog confirmed one new current version only after explicit confirmation.


---

# QA results for v6.9.57-RC3

RC3 ran the standard release runner on Windows with Node 22.22.0, npm 10.9.0, and disposable PostgreSQL 16.15. The source tested was 49c4075d7f606a708c6d6c331001413aadb759ed. All 46 inherited migrations were present. The prior RC2 release results are preserved under certification/portfolio-rc3/rc2-release-results/.

Release gate results were 1 NOT TESTED, 38 PASS. The active output runtime verified 29 registered outputs. Suite counts below overlap.

| Command | Passing tests | Failures | Skipped | Result |
|---|---:|---:|---:|---|
| npm test | 817 | 0 | 0 | PASS |
| npm run test:postgres | 83 | 0 | 0 | PASS |
| npm run test:production-locks | 463 | 0 | 0 | PASS |
| npm run test:routes | 12 | 0 | 0 | PASS |
| npm run test:brand | 19 | 0 | 0 | PASS |
| node --test test/v6957-portfolio-coach.test.js | 13 | 0 | 0 | PASS |
| node --test test/output-runtime-matrix.test.js | 30 | 0 | 0 | PASS |
| npm run test:r2 | 0 | 0 | 0 | NOT TESTED |

The focused HTTP test exercised both actual endpoint modes against the mocked Anthropic transport. Installed Chrome verified both modes with successful structured selections and separately with an unconfigured provider. See CHRISTIE_PORTFOLIO_PROVIDER_REPORT_v6.9.57-RC3.md for diagnostics and acceptance criteria.

Real Anthropic execution and isolated R2 remain unverified. Render deployment and live verification were outside this package build.
