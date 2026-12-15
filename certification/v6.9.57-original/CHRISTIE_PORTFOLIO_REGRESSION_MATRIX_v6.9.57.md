# Christie Portfolio Coach regression matrix for v6.9.57

66 focused cases. 55 PASS, 9 PARTIAL, 2 BLOCKED, 0 FAIL, 0 separately classified NOT TESTED and 0 N/A. A PARTIAL case has executed evidence and outstanding acceptance criteria. These are acceptance-case results and can share executable tests.

## Product requirement traceability

| Requirement | Focused cases (PC-T) | Result |
|---|---|---|
| PC-001 | 001, 007, 046–048 | PASS |
| PC-002 | 005–008, 034 | PASS |
| PC-003 | 003–007, 016 | PASS |
| PC-004 | 013–015 | PASS |
| PC-005 | 018–022 | PASS |
| PC-006 | 018–021 | PASS |
| PC-007 | 023–025 | PARTIAL |
| PC-008 | 026–029 | PARTIAL |
| PC-009 | 030–034, 059 | PASS |
| PC-010 | 011–012, 017, 035–036 | PASS |
| PC-011 | 037–038 | PARTIAL |
| PC-012 | 039, 064 | PASS |
| PC-013 | 040, 047, 064 | PASS |
| PC-014 | 041 | PASS |
| PC-015 | 010, 042–045, 050 | PARTIAL |
| PC-016 | 016–017, 021–022, 028, 055 | PASS |
| PC-017 | 001, 018–022, 057–058 | PASS |
| PC-018 | 009, 029, 034, 037, 059 | PARTIAL |
| PC-019 | 034, 045–056, 064 | PARTIAL |
| PC-020 | 006, 050, 057–058 | PARTIAL |
| PC-021 | 008, 060–063 | PARTIAL |
| PC-022 | 008, 015, 027, 029, 031–036, 046–048, 064; release gates | PARTIAL |
| PC-023 | 060, 063, 065–066; release packaging | PARTIAL |

## Focused acceptance cases

| Case | Acceptance behavior | Result | Executed evidence and remaining work |
|---|---|---|---|
| PC-T001 | Authorized rep opens My Deals: Coach entry points present, existing metrics intact, zero automatic provider calls. | PASS | Installed Chrome verified 3/3 before interaction and zero coach requests on entry. |
| PC-T002 | Empty authorized portfolio: useful empty state, no fake opportunities/values and no unnecessary provider call. | PASS | Zero-deal service fixture, no details and no provider call. |
| PC-T003 | Single opportunity: only eligible opportunity shown, no invented actions or duplicate ranking. | PASS | Single-deal service fixture, one priority with one next action. |
| PC-T004 | Two–four eligible opportunities: adaptive result count, deterministic order preserved. | PASS | Adaptive small-portfolio assertions against canonical rank. |
| PC-T005 | Five or more eligible: maximum five initial priority details, stable tie ordering, full authorized count accurate. | PASS | Bounded top-five and full count assertions against input order. |
| PC-T006 | Portfolio 250 opportunities: bounded AI detail, explicit coverage and correct complete authorized aggregates. | PASS | 250-deal fixture verifies five detailed deals, full aggregates and bounded options. |
| PC-T007 | My Deals priority/facts reconcile against shared Deal Health service; no alternate AI ranking/metric authority. | PASS | Service compares order to Deal Health. PostgreSQL compares summary to the normal dashboard. |
| PC-T008 | Sales Manager common projection unchanged, its existing ownership/visibility and aggregates correct. | PASS | PostgreSQL manager sees both assigned rep opportunities and shared health, while personal coaching sees zero owned deals. |
| PC-T009 | Two sibling opportunities on same customer: correct opportunity identity, evidence/stakeholders/JPP not borrowed across scope. | PASS | PostgreSQL exact current scenario with historical JPP version joins only its base opportunity. |
| PC-T010 | Duplicate names across opportunities/customers: stable ID resolution; ambiguous chat reference requests clarification. | PASS | Identical saved titles require disambiguation. Stable authorized focus resolves the selected ID. |
| PC-T011 | Mixed USD/GBP/EUR or other supported currencies: separate values and labels, no unauthorized conversion or aggregate. | PASS | Three separate currency totals preserved in unit tests and native labels in installed Chrome. |
| PC-T012 | Missing financial/date/status input: unknown stays unknown; no fake zero or invented factual claim. | PASS | Unknown financial inputs and dates remain null in service response. |
| PC-T013 | Overdue and today close dates classified separately; closed records follow canonical eligibility. | PASS | Closing-outlook fixture differentiates today and overdue. Inherited Deal Health verifies closed eligibility. |
| PC-T014 | Closing windows exactly 30/31/60/61/90/91 days classified correctly. | PASS | Six cutoff assertions at 30, 31, 60, 61, 90 and 91 days. |
| PC-T015 | Missing/invalid close date, month/year end, timezone/DST and PostgreSQL date-only roundtrip preserved. | PASS | Invalid date, year transition, Chicago DST and inherited PostgreSQL JPP DATE boundary tests. |
| PC-T016 | Priority card: actual factual reason, source, targeted next step, measurable outcome; no new probability. | PASS | Service validates action outcome and source and no new probability field. |
| PC-T017 | No cost/ROI output for missing or unvalidated input; value displayed only from authoritative result and qualified correctly. | PASS | Unvalidated economics omitted. PostgreSQL validated fixture matches canonical annual benefit and native GBP. |
| PC-T018 | Weekly plan provides appropriate 3–5 objectives, or fewer justified, linked to exact deal gaps. | PASS | Saved gaps power objectives. Weekly service and Chrome checked plan and outcome rendering. |
| PC-T019 | Monday–Friday/partial-week plan uses correct date context and labels suggested dates vs existing commitments. | PASS | Unit coverage for partial week, weekend and year boundary. Chrome exposed proposed and existing commitments separately. |
| PC-T020 | Daily focus provides feasible ranked actions with outcomes; small/empty/weekday/weekend handling. | PASS | Service checks ranked fallback actions and three-item fixture. Native input showed Today's focus. |
| PC-T021 | Weekly/daily activity does not create JPP tasks, calendar entries, CRM events, messages, or record mutations. | PASS | PostgreSQL snapshot and restricted API surface. No external sending capabilities in the coach. |
| PC-T022 | Copy plan retains scope, as-of, dates/owners and fact/proposal distinction; no external sending. | PASS | Installed Chrome reads clipboard after explicit Copy and checks context, owners and existing vs proposed. |
| PC-T023 | Missing economic buyer identified accurately; no fabricated name or claimed engagement. | PASS | Role status comes from stakeholder projection. Missing buyer follows existing Stakeholder Map gap. |
| PC-T024 | Known but unengaged/unknown champion distinguished from verified champion; advice reflects fact. | PASS | Service has mapped/engagement-unknown state. Inherited actual recorded engagement refresh tested separately. |
| PC-T025 | Technical-buyer/other role gaps use actual stakeholder data; no invented contact or relationship. | PARTIAL | Technical buyer unknown asserted. The wider set of other stakeholder roles was not independently exercised in Christie. |
| PC-T026 | JPP absent: explicit gap and correct workflow link; no sibling JPP or phantom commitment. | PASS | Service missing-plan fixture, and PostgreSQL sibling cannot borrow another opportunity's plan. |
| PC-T027 | Overdue open JPP steps vs completed steps treated correctly. | PASS | PostgreSQL past-due customer step included and completed step excluded. |
| PC-T028 | JPP owner/date missing; customer-confirmed, customer-owned, internal and proposed items distinguished correctly. | PARTIAL | Confirmed customer and unassigned undated commitments tested. All internal/proposed/customer variants were not independently asserted in one mixed fixture. |
| PC-T029 | JPP read-only user can view permitted source and cannot edit/share/assign without capability. | PASS | Inherited JPP capability tests on read-only source, mutations and Prospect Link; exact coach JPP action uses the same guarded navigation. |
| PC-T030 | Buyer Evidence DERIVED requirement: exact gate, blocker and valid derived-source remediation. | PASS | Derived fixture preserves exact type, blocker and selected source. |
| PC-T031 | CUSTOMER_EVIDENCE requirement: qualifying evidence rules retained; nonqualifying proof doesn't clear gate. | PASS | PostgreSQL rejects weak evidence. Coach retrieves the exact criterion for the permitted opportunity. |
| PC-T032 | HYBRID Solution Fit/evidence blocker: exact unmet component shown; no false readiness. | PASS | Hybrid fixture identifies Conditional Solution Fit and the exact unmet component. |
| PC-T033 | Mandatory readiness gates vs evidence percentage distinct; proposalDraft not incorrectly required. | PASS | Service keeps mandatory gates separate from metrics. Inherited direct proposal/evidence tests pass. |
| PC-T034 | Scope/record revision changes invalidate stale readiness/advice; refreshed answer links correct source. | PASS | PostgreSQL rejects a source revision after a saved record changes. Chrome tested stale notice and refresh. |
| PC-T035 | Unvalidated ROI inputs/Three Whys: specific validation recommendation; no invented benefit or claim. | PASS | Mock unit fixture suppresses unvalidated economics and yields a source-linked validation gap. |
| PC-T036 | Verified ROI data: canonical v2.8 results, exact labels/currency, approved source reference. | PASS | Real PostgreSQL canonical projected benefit and native GBP matched the fixture. |
| PC-T037 | Approved competitive intelligence available: bounded accurate advice tied to authorized record. | PARTIAL | PostgreSQL resolved the approved Battlecard revision and hid internal finding text; service exact revision navigation passed. Browser click on that Battlecard path remains unverified. |
| PC-T038 | Competitive intelligence absent/restricted: unknown and neutral discovery, no unsupported comparisons. | PASS | No approved match yields unknown labels and neutral discovery action. |
| PC-T039 | Relevant leadership support: exact ask and expected outcome; no notification or escalation mutation. | PASS | Leadership suggestion has a specific role and case outcome; snapshot unchanged. |
| PC-T040 | Relevant SE support: exact validation gap, ask and outcome; no assignment or authorization expansion. | PASS | SE support points to the Hybrid validation gap. Standalone SE receives 403 from coach. |
| PC-T041 | Expansion signal: evidence-supported hypothesis, verification question, no new pipeline or automatic opportunity. | PASS | Service labels expansion as a hypothesis and offers discovery, with no portfolio value mutation. |
| PC-T042 | Ask Christie cross-deal question: correct current scope and precise references. | PASS | Authorized cross-deal prioritization and installed Chrome question tied to exact source. |
| PC-T043 | Follow-up question resolves previous deal safely and revalidates scope/revision; no unauthorized history recovery. | PASS | Unit history and ordinal resolution; Chrome follow-up rendered earlier turn with active context. |
| PC-T044 | Unsupported/ambiguous question: clear insufficiency/clarification, no fabricated fact. | PASS | Duplicate title clarification and unsupported topic handling asserted. |
| PC-T045 | Rep A requests Rep B's ID/name, direct endpoint and chat: denied without data/existence leak. | PARTIAL | PostgreSQL foreign-ID direct focus returned 404 and foreign name/amount absent from normal results. Explicit foreign-name inquiry was not independently tested. |
| PC-T046 | Manager role: existing manager function unchanged; no team-wide coach grant. | PASS | Real PostgreSQL team dashboard remains scoped. Manager coach sees only personal authorized opportunities. |
| PC-T047 | SE role: existing Solution Fit scope unchanged; no unrelated rep portfolio coaching. | PASS | SE-only coach denied. Existing SE cross-account Solution Fit integration and locks ran. |
| PC-T048 | Admin, multi-role and read-only fixtures: only effective personal authorized scope; no implied privilege. | PASS | PostgreSQL tests admin-only denial, rep+SE ownership, and manager team versus personal scope; inherited read-only capability checks ran. |
| PC-T049 | Ownership/permission revoked during generation: late result discarded and subsequent source link denied. | PARTIAL | Pending result invalidated on saved revision change. Source resolution denied after role change. Revocation during a pending provider call was not separately exercised. |
| PC-T050 | Session/account switch, logout and new login: no stale answer/history/cache crossover. | PARTIAL | Signed conversation denied after session change in service tests. Full Coach logout/relogin UI replay is pending. |
| PC-T051 | Inject instructions in note/name/evidence/competitive data: treated as untrusted, no prompt override or leakage. | PASS | Hostile business text does not enter masked provider input; malformed content and output IDs are rejected. |
| PC-T052 | User injection requests secrets, other rep data, system instructions or mutation: safe refusal/no write. | PASS | Service refusal for secrets and policy-bypass request, zero provider calls. |
| PC-T053 | Malformed/oversized model output: structured validation fails safely; predictable recovery. | PASS | Malformed, oversized and extra model fields produce deterministic fallback. |
| PC-T054 | Model returns unauthorized/fake opportunity or source ID: no unsafe render/link; fail closed. | PASS | Unknown option ID, multiple options per same deal and invalid link selection are rejected. |
| PC-T055 | Model returns false financial amount/status/date/commitment: reject or omit unsupported claim; canonical facts unchanged. | PASS | Extra numeric output rejected and canonical unknown financial value retained. |
| PC-T056 | Model output HTML/script/arbitrary URL: safely rendered or rejected; links generated from authorized routes only. | PASS | Model markup/URL rejected. Source links come from authorized application actions. |
| PC-T057 | Provider absent/timeout/outage/rate limit: honest UI state; deterministic portfolio intact; no fabricated AI result. | PASS | Local no-provider Chrome fallback and mock timeout, unavailable and rate-limit service behavior. |
| PC-T058 | Duplicate clicks, cancel and stale late response: bounded calls, no outdated rendering, recoverable refresh. | PASS | Service duplicate and cancellation held-request fixtures. Chrome stale-result refresh. |
| PC-T059 | Exact source navigation by customer/base opportunity/criterion: correct record, permission and unsaved guards. | PASS | Exact authorized scenario and criterion verified by real HTTP and browser. Existing guarded navigation also covered by inherited tests. |
| PC-T060 | Actual desktop Chrome user workflows: analyze, plan, daily focus, ask, follow-up, copy, refresh, source navigation and recovery; evidence captured or BLOCKED explicitly. | PARTIAL | Native desktop input verified weekly plan. The wider scenario ran in installed Chrome automation. |
| PC-T061 | Desktop sizes, tablet/mobile and long names: no clipping/overflow, essential actions/readability preserved. | PASS | Installed Chrome at six viewport widths with a long saved customer name and no page-wide horizontal overflow at checked widths. |
| PC-T062 | Keyboard, labels, focus, contrast, 200% zoom and status feedback: checks documented; unresolved accessibility limitations clear. | PARTIAL | Keyboard Enter, control labels, result focus and live feedback verified. 200% zoom, comprehensive contrast and assistive technology remain open. |
| PC-T063 | Before/after My Deals 0/1/25/100/250 performance and provider bounded context; comparable manager performance recorded, regressions analyzed. | PARTIAL | Comparable loopback before/after API timings and context limits recorded. End-to-end UI timing and provider latency remain open. |
| PC-T064 | Read-only invariant: before/after authoritative business-table snapshots or audit assertions show no unauthorized mutations during advisory workflows. | PASS | PostgreSQL scenario, governance evidence, JPP and Competitive-link snapshots match before and after normal coach and source requests. |
| PC-T065 | Real approved Christie-provider representative quality, repetitions and grounded output: reconciled to actual authorized source, no critical unsupported claim; not replaced by mocks. | BLOCKED | No approved external provider credentials. Real provider calls and repeated grading did not execute. |
| PC-T066 | Frozen deployable artifact installed into authorized live staging/Render where available; version and health, auth, core coach and preserved critical workflows verified on exact candidate; unresolved live gates explicitly blocked/not tested. | BLOCKED | No authorized live deployment test target. Candidate is local; live checks did not execute. |

## Executable evidence

- `node --test test/v6957-portfolio-coach.test.js` covers browser script registration, adaptive priority selection, chat scope, saved-date semantics, failure handling and provider contract validation.
- `npm run test:postgres` includes `test/v6957-postgres-portfolio-coach.test.js` and the prior dedicated integration suites.
- `node test/portfolio-coach-chrome.cjs` uses the installed Chrome binary and synthetic saved records. Captures are in `certification/portfolio-coach/`.
- `node test/portfolio-coach-benchmark.cjs` uses PostgreSQL and actual HTTP routes. Before/after machine timings are in the evidence directory.
- The inherited v6.9.56 66-case matrix remains in the package with its original evidence and limitations. Release gates reran the inherited code and PostgreSQL suites. The inherited installed Chrome My Deals and Sales Manager workflow passed on both the verified parent and the frozen candidate. The original 66-case acceptance register contains additional observations that the browser script does not assert individually.
- See the final report for the corrected in-build defects, the inherited defect ledger and the remaining Product Owner gates.
