# My Deals UI and usability review

My Deals sits under Portfolio and uses the Cloud Inventory application logo, typography, tokens, buttons and navigation. Six actionable KPIs precede the priority queue. Each priority shows the reason and a direct action. The collapsible details expose stage, evidence, source status and coaching for the exact opportunity. The opportunity matrix uses a sticky header and an independently scrollable, labelled region.

Status labels remain readable without relying on color. The installed Chrome run exercised Tab and Enter on a KPI, its visible focus treatment and filter result. The dashboard was visually reviewed using installed Chrome captures and a Windows desktop-control click on the local site. This was a focused accessibility check. It did not include a full WCAG 2.2 AA or screen-reader audit.

Loading shows a progress message while KPI values are withheld. A successful empty result, empty filter result, unavailable source and retryable request error have distinct presentations. Mixed-currency totals use a separate line for each currency without conversion. On narrower screens the KPI grid wraps and table scrolling stays within its region.

## Screenshot evidence

All captures are local installed Chrome with synthetic `QA-6956-MY-DEALS` data. Filenames below are relative to the package root. The screenshots show the UI; the regression matrix records the matching behavioral assertions.

| Tests | Evidence | Expected and observed |
|---|---|---|
| MD-T002 | [Empty portfolio](certification/my-deals/MD-T002-empty-portfolio.png) | Empty guidance after signing in as the second QA Rep. |
| MD-T008 | [Missing JPP](certification/my-deals/MD-T008-missing-plan.png) | Filter isolates the deal that requires a saved plan. |
| MD-T011 | [Stakeholder risk](certification/my-deals/MD-T011-stakeholder-filter.png) | Stakeholder filter and coverage status in the matrix. |
| MD-T015, MD-T016 | [Stale and Hybrid evidence](certification/my-deals/MD-T015-stale-MD-T016-hybrid.png) | Stale evidence and the exact Solution Fit prerequisite surfaced in detail. |
| MD-T029 | [Closing outlook](certification/my-deals/MD-T029-closing-outlook.png) | Closing windows and commitment panels accessible together. |
| MD-T048 | [Sales Manager comparison](certification/my-deals/MD-T048-sales-manager.png) | Management dashboard still shows the authorized team opportunities. |
| MD-T054 | [Recoverable error](certification/my-deals/MD-T054-recoverable-error.png) | Failed request offered Retry and a retry retrieved saved opportunities. |
| MD-T056 | [Desktop, 1440×900](certification/my-deals/MD-T056-desktop-1440.png) | Summary and three actionable priorities visible in the initial viewport. |
| MD-T057 | [Laptop, 1280×800](certification/my-deals/MD-T057-laptop-1280.png) | Priority list and actions remain accessible. |
| MD-T058 | [Tablet, 768 px](certification/my-deals/MD-T058-tablet-768.png), [Mobile, 390 px](certification/my-deals/MD-T058-narrow-390.png) | Layout reflows without page-wide horizontal overflow. |
| MD-T060 | [Healthy portfolio](certification/my-deals/MD-T060-healthy-portfolio.png), [At-risk portfolio](certification/my-deals/MD-T060-at-risk-portfolio.png) | Saved Stage 2 fixture showed Healthy with all criteria complete, then At Risk when desired future-state evidence was absent. |

Screenshots of the stalled portfolio also show the priority queue and health matrix.
