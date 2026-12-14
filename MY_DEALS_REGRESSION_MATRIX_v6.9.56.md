# My Deals acceptance matrix

The 66 rows below describe local candidate results. Live deployment, external service certification and visual coverage beyond the listed checks are documented separately.

| Test ID | Requirement | Expected result | Actual and evidence | Method | Result |
|---|---|---|---|---|---|
| MD-T001 | Sales Rep opens My Deals | Authorized personal portfolio loads | Personal dashboard loaded for a synthetic Rep + SE. | Installed Chrome | PASS |
| MD-T002 | Zero-opportunity portfolio | Meaningful empty state | Second Rep saw the no-active-opportunities guidance. | Installed Chrome / screenshot MD-T002 | PASS |
| MD-T003 | Active opportunity count | Matches distinct authorized records | Owned current A, B and C reconciled to exactly three. | PostgreSQL HTTP | PASS |
| MD-T004 | Commercial aggregation | Correct governed values | Sales profile totals were USD 1,000 and GBP 2,000. | PostgreSQL HTTP | PASS |
| MD-T005 | Multiple scenario versions | No duplicate opportunities | Historical A was excluded from totals and direct current lookup. | PostgreSQL HTTP | PASS |
| MD-T006 | Multiple opportunities at one customer | Separate opportunity records | Three distinct base IDs at the same customer stayed separate. | PostgreSQL HTTP | PASS |
| MD-T007 | JPP association | Correct applicable plan | A found the plan linked to its older version and opened precisely that editor. | PostgreSQL HTTP and Chrome | PASS |
| MD-T008 | Missing applicable JPP | Explicit missing-plan risk | Missing plan filter isolated the affected opportunity. | Installed Chrome / screenshot MD-T008 | PASS |
| MD-T009 | Overdue JPP milestone | Correct overdue status | One overdue Customer milestone was returned on the linked plan. | PostgreSQL HTTP | PASS |
| MD-T010 | Missing milestone owner | Correct actionable blocker | Open milestone without an owner contributed to an actionable plan risk. | Shared service test | PASS |
| MD-T011 | Stakeholder map missing | Correct applicable risk | Missing stakeholder map rendered as distinct coverage risk. | Shared service and Chrome / screenshot MD-T011 | PASS |
| MD-T012 | Economic Buyer missing | Correct stakeholder blocker | The risk appeared when the buyer was absent. Adding an engaged Economic Buyer in the Stakeholder Map removed the matching filter results. | Shared service and installed Chrome | PASS |
| MD-T013 | Economic Buyer unengaged | Distinct engagement risk | An identified unengaged buyer did not establish engagement. | PostgreSQL HTTP | PASS |
| MD-T014 | Champion unvalidated | Correct coverage status | An engaged Champion below the support threshold remained unvalidated. | Shared service | PASS |
| MD-T015 | Stale Buyer Evidence | Revalidation required | Stale Commercial evidence matched the filter. Revalidating from the exact Buyer Evidence drawer completed the criterion and cleared the filter result. | Installed Chrome / screenshot MD-T015 | PASS |
| MD-T016 | Hybrid prerequisite blocked | Exact system blocker | An exact Solution Fit prerequisite appeared alongside stored evidence. | PostgreSQL HTTP and Chrome / screenshot MD-T016 | PASS |
| MD-T017 | Hybrid prerequisite resolved | Dashboard reevaluates | Saved Ready MEP handoff completed the criterion and removed its blocker. | PostgreSQL HTTP | PASS |
| MD-T018 | 100% evidence, mandatory gate open | Separate gate remains visible | A saved, qualifying criterion produced 100% completion while the mandatory ROI maturity gate remained open and advancement stayed blocked. | Shared service test | PASS |
| MD-T019 | Proposal Alignment without artifact | Existing behavior preserved | Valid qualifying evidence completed Proposal Alignment independently of a Proposal artifact. | Inherited PostgreSQL and unit tests | PASS |
| MD-T020 | Commercial Scope without artifact | Existing behavior preserved | Valid qualifying Commercial Scope remained independent of a Proposal artifact. | Inherited PostgreSQL and unit tests | PASS |
| MD-T021 | Rep stage ahead of evidence | Correct stage alignment risk | Current stage ahead of evidence produced a distinct alignment reason. | Shared service and Chrome | PASS |
| MD-T022 | Early-stage opportunity | Later-stage requirements correctly classified | Early-stage plan and fit were shown as not yet applicable. | PostgreSQL HTTP and shared service | PASS |
| MD-T023 | Solution Fit Conditional | Correct readiness status | The saved Conditional MEP handoff appeared as Conditional and left the Hybrid prerequisite blocked. | PostgreSQL HTTP | PASS |
| MD-T024 | Solution Fit Ready | Correct readiness status | The canonical Ready handoff rendered Ready to hand off without trusting persisted readiness fields. | PostgreSQL HTTP | PASS |
| MD-T025 | ROI incomplete | Correct business case blocker | Missing ROI maturity generated an actionable ROI risk. | Shared service / installed Chrome | PASS |
| MD-T026 | Executive Value Story incomplete | Correct actionable status | Canonical missing Three Whys appeared in Executive blockers. | Shared service | PASS |
| MD-T027 | Missing commercial value | Unknown, not fabricated zero | Missing value remained null and an explicit zero stayed zero. | PostgreSQL HTTP and shared service | PASS |
| MD-T028 | Mixed currencies | No invalid aggregation | GBP and USD appeared as independent totals. | PostgreSQL HTTP and Chrome | PASS |
| MD-T029 | Close in 30 days | Correct window | An opportunity twelve days out was returned by the 30-day KPI. | Installed Chrome and service / screenshot MD-T029 | PASS |
| MD-T030 | Close in 31–60 days | Correct window | Day 31 and day 60 resolved to the same exclusive window. | Shared service date matrix | PASS |
| MD-T031 | Close in 61–90 days | Correct window | Day 61 and day 90 resolved to the same exclusive window. | Shared service date matrix | PASS |
| MD-T032 | Past-due close | Correct status | Calendar dates before today resolved to Past due. | Shared service date matrix | PASS |
| MD-T033 | Missing close date | Explicit missing date | Null target date rendered No date. | Shared service and Chrome | PASS |
| MD-T034 | KPI selected | Correct opportunity filter | Closing KPI filtered from three rows to one. | Installed Chrome | PASS |
| MD-T035 | Search | Correct matching opportunities | Opportunity search found Returns automation. | Installed Chrome | PASS |
| MD-T036 | Sorting | Correct deterministic order | Stable sort order tested in service; sort selection used in Chrome. | Shared service and Chrome | PASS |
| MD-T037 | Clear filters | Portfolio restored | Clear filters restored all three rows. | Installed Chrome | PASS |
| MD-T038 | Priority queue | Correct blocker and ordering | Server order stable as inputs changed; the queue displayed saved blockers and actions. | Shared service and Chrome | PASS |
| MD-T039 | Source navigation | Correct customer and opportunity | JPP editor in the correct opportunity opened and displayed QA Distribution Plan. | Installed Chrome | PASS |
| MD-T040 | Unsaved changes | Existing protections maintained | A real unsaved Calculator edit triggered the guard. Dismiss kept the edit and dashboard, and confirm opened the linked JPP. Existing JPP-specific guard remains in place. | Installed Chrome | PASS |
| MD-T041 | Hard refresh | Authoritative state retained | Hard refresh of My Deals restored the dashboard. | Installed Chrome | PASS |
| MD-T042 | Logout and login | Correct portfolio restored | Sign out returned to Login; sign-in loaded the second Rep's portfolio. | Installed Chrome | PASS |
| MD-T043 | Switch authorized account | No previous user's data | Prior portfolio data was absent after login as the second Rep. | Installed Chrome and PostgreSQL HTTP | PASS |
| MD-T044 | Unauthorized direct API request | Rejected | Anonymous 401, SE 403, foreign and historical opportunity IDs 404. | PostgreSQL HTTP | PASS |
| MD-T045 | Unauthorized aggregate data | No leakage | Other-owner value and names omitted before aggregation; inaccessible Solution Fit was reported unavailable. | PostgreSQL HTTP | PASS |
| MD-T046 | Rep + SE | Existing permissions preserved | Mixed role received only its own deals, with existing cross-account SE coverage inherited. | PostgreSQL HTTP / installed Chrome | PASS |
| MD-T047 | SE-only user | No unauthorized portfolio access | SE-only API denied personal portfolio and nav was hidden. | PostgreSQL HTTP / installed Chrome | PASS |
| MD-T048 | Sales Leader | Existing dashboard preserved | Authorized Sales Leader dashboard and original team inspection scope loaded. | Installed Chrome and PostgreSQL HTTP / screenshot MD-T048 | PASS |
| MD-T049 | Same deal, Rep vs Leader | Consistent underlying health facts | Matched health, priority, evidence, commercial data, close, stakeholders, Solution Fit and Executive facts for common authorized deals. | PostgreSQL HTTP | PASS |
| MD-T050 | Administrator | Existing capabilities preserved | Admin did not receive a personal Rep portfolio; existing Admin authorization exercises executed. | PostgreSQL HTTP and inherited Admin tests | PASS |
| MD-T051 | Christie blocker context | Consistent authoritative information | Selected context opened Deal Coach and prefixed the criterion-specific blocker. Live AI generation was not exercised. | Installed Chrome | PASS |
| MD-T052 | Source record updated | Dashboard reflects new state | A persisted criterion and then a changed saved Handoff reevaluated on subsequent GETs. | PostgreSQL HTTP | PASS |
| MD-T053 | Source data unavailable | Honest partial/unknown state | Out-of-scope saved Solution Fit surfaced as Unavailable and health as Unknown. | PostgreSQL HTTP | PASS |
| MD-T054 | API error | Recoverable error presentation | Injected 503 displayed Retry and the next live request succeeded. | Installed Chrome / screenshot MD-T054 | PASS |
| MD-T055 | Loading state | No misleading zero values | Held HTTP response showed loading with no KPI estimates. | Installed Chrome | PASS |
| MD-T056 | Desktop layout | Clear above-the-fold priorities | KPIs and primary actions fit in the desktop viewport. | Installed Chrome / screenshot MD-T056 | PASS |
| MD-T057 | Laptop layout | Readable and usable | Laptop screenshot retained a readable queue. | Visual inspection / screenshot MD-T057 | PASS |
| MD-T058 | Tablet/mobile layout | Responsive behavior | 390 and 768 px widths had no page-wide horizontal overflow. | Installed Chrome and visual inspection / screenshots MD-T058 | PASS |
| MD-T059 | Keyboard navigation | Accessible interactions | Keyboard focus reached the Closing KPI, had a visible outline and Enter applied its filter. | Installed Chrome | PASS |
| MD-T060 | Status without color | Meaning remains understandable | Named risk, status and date text remained available alongside color styles. | Visual inspection | PASS |
| MD-T061 | 100-opportunity portfolio | Performance measured | Three requests measured. Local median 371 ms. | PostgreSQL HTTP timing | PASS |
| MD-T062 | 250-opportunity portfolio | Scaling behavior measured | Three requests measured. Local median 1,015 ms. | PostgreSQL HTTP timing | PASS |
| MD-T063 | Date-only boundaries | No timezone regression | Date-only calendar boundaries and timezone expectations remained intact. | Shared service and inherited PostgreSQL tests | PASS |
| MD-T064 | Customer name collision | No incorrect associations | Same spelling for two accounts yielded explicit unresolved legacy association. | Shared association test | PASS |
| MD-T065 | Existing Sales Manager filters | No regression | Sales Manager search excluded unrelated opportunities and clearing it restored the overview. Other manager filters were covered by existing tests. | Installed Chrome | PASS |
| MD-T066 | Help documentation | Matches implemented behavior | Daily workflow, source navigation, value definition, and evidence boundaries match implementation. | Static review / help entry and guide | PASS |

## Additional certification gaps

- Full Windows desktop-input end-to-end replay: NOT TESTED. Desktop input verified a real navigation click. The installed Chrome automation exercised the portfolio, corrective Stakeholder Map save and stale Buyer Evidence revalidation.
- Complete accessibility review and Sales Manager performance comparison: NOT TESTED.
- Render candidate certification and live object storage: BLOCKED. The candidate was not deployed. Results for production cloud services were not inferred from local data.
