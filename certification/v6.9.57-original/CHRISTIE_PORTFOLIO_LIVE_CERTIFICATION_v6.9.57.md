# Live certification

| Environment | Status | Evidence |
|---|---|---|
| Local source and disposable PostgreSQL | See release gate results | PostgreSQL 16.15 isolated loopback database and synthetic accounts. No production connection. |
| Installed Chrome automation | PASS | Production pages on localhost, no provider configured. Screenshots under certification/portfolio-coach. |
| Native Windows Chrome input | PARTIAL | Clicked Build my weekly plan through desktop control and observed the new plan. The wider workflow used installed Chrome automation. |
| Approved external Anthropic provider | BLOCKED | No approved test credentials present. Zero real provider requests. |
| Isolated R2 | BLOCKED | No approved test object-storage credentials present. |
| Live Render | BLOCKED | No authorized staging/test deployment target was supplied. Exact candidate not deployed. |

The SHA-256 is distributed next to the frozen archive so it can cover the reports inside the package. Product Owner approval is pending.
