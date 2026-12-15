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
