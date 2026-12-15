# Focused regression matrix for v6.9.57-RC2

The original 66 cases and the 2 additional groups are reconciled below. Combined result is 58 PASS, 8 PARTIAL, 1 BLOCKED, 1 DEFERRED BY PRODUCT OWNER and 0 FAIL. Local coverage target is 67 cases before deployment. Original outcome remains archived in `certification/v6.9.57-original/`.

PASS requires executed behavior. PARTIAL denotes executed evidence with outstanding subconditions. BLOCKED identifies a missing integration prerequisite. DEFERRED is the Product Owner’s explicit instruction to omit the live phase. Other executable case results reuse the focused, PostgreSQL and Chrome workflows run in this corrective release, as well as the inherited suite checks listed in QA results.

## Product requirements

| Requirement | Supporting cases (PC-T) | Prior | RC2 |
|---|---|---|---|
| PC-001 | 001, 007, 046–048 | PASS | PASS |
| PC-002 | 005–008, 034 | PASS | PASS |
| PC-003 | 003–007, 016 | PASS | PASS |
| PC-004 | 013–015, 067–068 | PASS | PASS |
| PC-005 | 018–022 | PASS | PASS |
| PC-006 | 018–021 | PASS | PASS |
| PC-007 | 023–025 | PARTIAL | PARTIAL |
| PC-008 | 026–029 | PARTIAL | PASS |
| PC-009 | 030–034, 059 | PASS | PASS |
| PC-010 | 011–012, 017, 035–036 | PASS | PASS |
| PC-011 | 037–038 | PARTIAL | PARTIAL |
| PC-012 | 039, 064 | PASS | PASS |
| PC-013 | 040, 047, 064 | PASS | PASS |
| PC-014 | 041 | PASS | PASS |
| PC-015 | 010, 042–045, 050, 067–068 | PARTIAL | PARTIAL |
| PC-016 | 016–017, 021–022, 028, 055 | PASS | PASS |
| PC-017 | 001, 018–022, 057–058 | PASS | PASS |
| PC-018 | 009, 029, 034, 037, 059, 067–068 | PARTIAL | PARTIAL |
| PC-019 | 034, 045–056, 064, 067–068 | PARTIAL | PARTIAL |
| PC-020 | 006, 050, 057–058 | PARTIAL | PARTIAL |
| PC-021 | 008, 060–063 | PARTIAL | PARTIAL |
| PC-022 | 008, 015, 027, 029, 031–036, 046–048, 064; release gates | PARTIAL | PARTIAL |
| PC-023 | 060, 063, 065–066; release packaging | PARTIAL | PARTIAL |

## Acceptance results

| Case | Expected behavior | Prior | RC2 | Execution evidence and remaining scope |
|---|---|---|---|---|
| PC-T001 | Authorized rep opens My Deals: Coach entry points present, existing metrics intact, zero automatic provider calls. | PASS | PASS | Installed Chrome verified 3/3 before interaction and zero coach requests on entry. |
| PC-T002 | Empty authorized portfolio: useful empty state, no fake opportunities/values and no unnecessary provider call. | PASS | PASS | Zero-deal service fixture, no details and no provider call. |
| PC-T003 | Single opportunity: only eligible opportunity shown, no invented actions or duplicate ranking. | PASS | PASS | Single-deal service fixture, one priority with one next action. |
| PC-T004 | Two–four eligible opportunities: adaptive result count, deterministic order preserved. | PASS | PASS | Adaptive small-portfolio assertions against canonical rank. |
| PC-T005 | Five or more eligible: maximum five initial priority details, stable tie ordering, full authorized count accurate. | PASS | PASS | Bounded top-five and full count assertions against input order. |
| PC-T006 | Portfolio 250 opportunities: bounded AI detail, explicit coverage and correct complete authorized aggregates. | PASS | PASS | 250-deal fixture verifies five detailed deals, full aggregates and bounded options. |
| PC-T007 | My Deals priority/facts reconcile against shared Deal Health service; no alternate AI ranking/metric authority. | PASS | PASS | Service compares order to Deal Health. PostgreSQL compares summary to the normal dashboard. |
| PC-T008 | Sales Manager common projection unchanged, its existing ownership/visibility and aggregates correct. | PASS | PASS | PostgreSQL manager sees both assigned rep opportunities and shared health, while personal coaching sees zero owned deals. |
| PC-T009 | Two sibling opportunities on same customer: correct opportunity identity, evidence/stakeholders/JPP not borrowed across scope. | PASS | PASS | PostgreSQL exact current scenario with historical JPP version joins only its base opportunity. |
| PC-T010 | Duplicate names across opportunities/customers: stable ID resolution; ambiguous chat reference requests clarification. | PASS | PASS | Identical saved titles require disambiguation. Stable authorized focus resolves the selected ID. |
| PC-T011 | Mixed USD/GBP/EUR or other supported currencies: separate values and labels, no unauthorized conversion or aggregate. | PASS | PASS | Three separate currency totals preserved in unit tests and native labels in installed Chrome. |
| PC-T012 | Missing financial/date/status input: unknown stays unknown; no fake zero or invented factual claim. | PASS | PASS | Unknown financial inputs and dates remain null in service response. |
| PC-T013 | Overdue and today close dates classified separately; closed records follow canonical eligibility. | PASS | PASS | Closing-outlook fixture differentiates today and overdue. Inherited Deal Health verifies closed eligibility. |
| PC-T014 | Closing windows exactly 30/31/60/61/90/91 days classified correctly. | PASS | PASS | Six cutoff assertions at 30, 31, 60, 61, 90 and 91 days. |
| PC-T015 | Missing/invalid close date, month/year end, timezone/DST and PostgreSQL date-only roundtrip preserved. | PASS | PASS | Invalid date, year transition, Chicago DST and inherited PostgreSQL JPP DATE boundary tests. |
| PC-T016 | Priority card: actual factual reason, source, targeted next step, measurable outcome; no new probability. | PASS | PASS | Service validates action outcome and source and no new probability field. |
| PC-T017 | No cost/ROI output for missing or unvalidated input; value displayed only from authoritative result and qualified correctly. | PASS | PASS | Unvalidated economics omitted. PostgreSQL validated fixture matches canonical annual benefit and native GBP. |
| PC-T018 | Weekly plan provides appropriate 3–5 objectives, or fewer justified, linked to exact deal gaps. | PASS | PASS | Saved gaps power objectives. Weekly service and Chrome checked plan and outcome rendering. |
| PC-T019 | Monday–Friday/partial-week plan uses correct date context and labels suggested dates vs existing commitments. | PASS | PASS | Unit coverage for partial week, weekend and year boundary. Chrome exposed proposed and existing commitments separately. |
| PC-T020 | Daily focus provides feasible ranked actions with outcomes; small/empty/weekday/weekend handling. | PASS | PASS | Service checks ranked fallback actions and three-item fixture. Native input showed Today's focus. |
| PC-T021 | Weekly/daily activity does not create JPP tasks, calendar entries, CRM events, messages, or record mutations. | PASS | PASS | PostgreSQL snapshot and restricted API surface. No external sending capabilities in the coach. |
| PC-T022 | Copy plan retains scope, as-of, dates/owners and fact/proposal distinction; no external sending. | PASS | PASS | Installed Chrome reads clipboard after explicit Copy and checks context, owners and existing vs proposed. |
| PC-T023 | Missing economic buyer identified accurately; no fabricated name or claimed engagement. | PASS | PASS | Role status comes from stakeholder projection. Missing buyer follows existing Stakeholder Map gap. |
| PC-T024 | Known but unengaged/unknown champion distinguished from verified champion; advice reflects fact. | PASS | PASS | Service has mapped/engagement-unknown state. Inherited actual recorded engagement refresh tested separately. |
| PC-T025 | Technical-buyer/other role gaps use actual stakeholder data; no invented contact or relationship. | PARTIAL | PARTIAL | Real HTTP now asserts all six supported role labels with saved engaged and unengaged fixtures. Prior unit covers unknown/missing. Individual role-specific action advice across every role was not separately asserted. |
| PC-T026 | JPP absent: explicit gap and correct workflow link; no sibling JPP or phantom commitment. | PASS | PASS | Service missing-plan fixture, and PostgreSQL sibling cannot borrow another opportunity's plan. |
| PC-T027 | Overdue open JPP steps vs completed steps treated correctly. | PASS | PASS | PostgreSQL past-due customer step included and completed step excluded. |
| PC-T028 | JPP owner/date missing; customer-confirmed, customer-owned, internal and proposed items distinguished correctly. | PARTIAL | PASS | The installed Chrome synthetic 45-day JPP included customer-confirmed, customer-owned unconfirmed, internal, unassigned/undated, overdue and completed work. Copy preserved applicable labels and omitted completed work; HTTP confirmed exact saved-plan authority and no sibling carryover. |
| PC-T029 | JPP read-only user can view permitted source and cannot edit/share/assign without capability. | PASS | PASS | Inherited JPP capability tests on read-only source, mutations and Prospect Link; exact coach JPP action uses the same guarded navigation. |
| PC-T030 | Buyer Evidence DERIVED requirement: exact gate, blocker and valid derived-source remediation. | PASS | PASS | Derived fixture preserves exact type, blocker and selected source. |
| PC-T031 | CUSTOMER_EVIDENCE requirement: qualifying evidence rules retained; nonqualifying proof doesn't clear gate. | PASS | PASS | PostgreSQL rejects weak evidence. Coach retrieves the exact criterion for the permitted opportunity. |
| PC-T032 | HYBRID Solution Fit/evidence blocker: exact unmet component shown; no false readiness. | PASS | PASS | Hybrid fixture identifies Conditional Solution Fit and the exact unmet component. |
| PC-T033 | Mandatory readiness gates vs evidence percentage distinct; proposalDraft not incorrectly required. | PASS | PASS | Service keeps mandatory gates separate from metrics. Inherited direct proposal/evidence tests pass. |
| PC-T034 | Scope/record revision changes invalidate stale readiness/advice; refreshed answer links correct source. | PASS | PASS | PostgreSQL rejects a source revision after a saved record changes. Chrome tested stale notice and refresh. |
| PC-T035 | Unvalidated ROI inputs/Three Whys: specific validation recommendation; no invented benefit or claim. | PASS | PASS | Mock unit fixture suppresses unvalidated economics and yields a source-linked validation gap. |
| PC-T036 | Verified ROI data: canonical v2.8 results, exact labels/currency, approved source reference. | PASS | PASS | Real PostgreSQL canonical projected benefit and native GBP matched the fixture. |
| PC-T037 | Approved competitive intelligence available: bounded accurate advice tied to authorized record. | PARTIAL | PARTIAL | Installed Chrome and native input opened the exact approved revision and its one approved finding. Automated before/after card, revision and link snapshots matched. Browser-specific stale, unpublished and legacy path replay remains incomplete. |
| PC-T038 | Competitive intelligence absent/restricted: unknown and neutral discovery, no unsupported comparisons. | PASS | PASS | No approved match yields unknown labels and neutral discovery action. |
| PC-T039 | Relevant leadership support: exact ask and expected outcome; no notification or escalation mutation. | PASS | PASS | Leadership suggestion has a specific role and case outcome; snapshot unchanged. |
| PC-T040 | Relevant SE support: exact validation gap, ask and outcome; no assignment or authorization expansion. | PASS | PASS | SE support points to the Hybrid validation gap. Standalone SE receives 403 from coach. |
| PC-T041 | Expansion signal: evidence-supported hypothesis, verification question, no new pipeline or automatic opportunity. | PASS | PASS | Service labels expansion as a hypothesis and offers discovery, with no portfolio value mutation. |
| PC-T042 | Ask Christie cross-deal question: correct current scope and precise references. | PASS | PASS | Authorized cross-deal prioritization and installed Chrome question tied to exact source. |
| PC-T043 | Follow-up question resolves previous deal safely and revalidates scope/revision; no unauthorized history recovery. | PASS | PASS | Unit history and ordinal resolution; Chrome follow-up rendered earlier turn with active context. |
| PC-T044 | Unsupported/ambiguous question: clear insufficiency/clarification, no fabricated fact. | PASS | PASS | Duplicate title clarification and unsupported topic handling asserted. |
| PC-T045 | Rep A requests Rep B's ID/name, direct endpoint and chat: denied without data/existence leak. | PARTIAL | PASS | HTTP compared existing foreign, deleted and nonexistent references, denied selected foreign/deleted IDs and tampered/cross-user history, and verified zero mock provider calls. Chrome and native input showed the non-disclosing clarification. |
| PC-T046 | Manager role: existing manager function unchanged; no team-wide coach grant. | PASS | PASS | Real PostgreSQL team dashboard remains scoped. Manager coach sees only personal authorized opportunities. |
| PC-T047 | SE role: existing Solution Fit scope unchanged; no unrelated rep portfolio coaching. | PASS | PASS | SE-only coach denied. Existing SE cross-account Solution Fit integration and locks ran. |
| PC-T048 | Admin, multi-role and read-only fixtures: only effective personal authorized scope; no implied privilege. | PASS | PASS | PostgreSQL tests admin-only denial, rep+SE ownership, and manager team versus personal scope; inherited read-only capability checks ran. |
| PC-T049 | Ownership/permission revoked during generation: late result discarded and subsequent source link denied. | PARTIAL | PARTIAL | Real backing role removal, ownership move and session expiry during a held provider call rejected the late result and source resolution without writes. Browser stale UI replay used an injected 409; an actual provider-latched browser replay remains open. |
| PC-T050 | Session/account switch, logout and new login: no stale answer/history/cache crossover. | PARTIAL | PARTIAL | Installed Chrome real sign-out, second-rep sign-in and Back excluded previous results. Signed history replay across accounts and same-user sessions was rejected. Complete native account-switch and clipboard/pending-response replay is outstanding. |
| PC-T051 | Inject instructions in note/name/evidence/competitive data: treated as untrusted, no prompt override or leakage. | PASS | PASS | Hostile business text does not enter masked provider input; malformed content and output IDs are rejected. |
| PC-T052 | User injection requests secrets, other rep data, system instructions or mutation: safe refusal/no write. | PASS | PASS | Service refusal for secrets and policy-bypass request, zero provider calls. |
| PC-T053 | Malformed/oversized model output: structured validation fails safely; predictable recovery. | PASS | PASS | Malformed, oversized and extra model fields produce deterministic fallback. |
| PC-T054 | Model returns unauthorized/fake opportunity or source ID: no unsafe render/link; fail closed. | PASS | PASS | Unknown option ID, multiple options per same deal and invalid link selection are rejected. |
| PC-T055 | Model returns false financial amount/status/date/commitment: reject or omit unsupported claim; canonical facts unchanged. | PASS | PASS | Extra numeric output rejected and canonical unknown financial value retained. |
| PC-T056 | Model output HTML/script/arbitrary URL: safely rendered or rejected; links generated from authorized routes only. | PASS | PASS | Model markup/URL rejected. Source links come from authorized application actions. |
| PC-T057 | Provider absent/timeout/outage/rate limit: honest UI state; deterministic portfolio intact; no fabricated AI result. | PASS | PASS | Local no-provider Chrome fallback and mock timeout, unavailable and rate-limit service behavior. |
| PC-T058 | Duplicate clicks, cancel and stale late response: bounded calls, no outdated rendering, recoverable refresh. | PASS | PASS | Service duplicate and cancellation held-request fixtures. Chrome stale-result refresh. |
| PC-T059 | Exact source navigation by customer/base opportunity/criterion: correct record, permission and unsaved guards. | PASS | PASS | Exact authorized scenario and criterion verified by real HTTP and browser. Existing guarded navigation also covered by inherited tests. |
| PC-T060 | Actual desktop Chrome user workflows: analyze, plan, daily focus, ask, follow-up, copy, refresh, source navigation and recovery; evidence captured or BLOCKED explicitly. | PARTIAL | PARTIAL | Native Windows input ran Analyze, Weekly plan, targeted date and restricted-name questions, exact saved JPP and approved Battlecard. The automated walkthrough covers additional paths. Full native logout, cancel, copy and all source workflows were not replayed. |
| PC-T061 | Desktop sizes, tablet/mobile and long names: no clipping/overflow, essential actions/readability preserved. | PASS | PASS | Installed Chrome at six viewport widths with a long saved customer name and no page-wide horizontal overflow at checked widths. |
| PC-T062 | Keyboard, labels, focus, contrast, 200% zoom and status feedback: checks documented; unresolved accessibility limitations clear. | PARTIAL | PARTIAL | Keyboard Enter and field focus, no-overlap geometry, labels, result focus, live status, six viewport widths, 200% CSS zoom and four contrast pairs checked in Chrome. Independent screen-reader smoke and complete 200% native interaction remain open. |
| PC-T063 | Before/after My Deals 0/1/25/100/250 performance and provider bounded context; comparable manager performance recorded, regressions analyzed. | PARTIAL | PARTIAL | Paired API benchmark attempted at all five sizes with 30 samples per route. Browser latency and real-provider timings remain open. See exact benchmark results and concurrent-work limitation. |
| PC-T064 | Read-only invariant: before/after authoritative business-table snapshots or audit assertions show no unauthorized mutations during advisory workflows. | PASS | PASS | PostgreSQL scenario, governance evidence, JPP and Competitive-link snapshots match before and after normal coach and source requests. |
| PC-T065 | Real approved Christie-provider representative quality, repetitions and grounded output: reconciled to actual authorized source, no critical unsupported claim; not replaced by mocks. | BLOCKED | BLOCKED | Approved local Anthropic credentials unavailable. Zero external attempts. Mock, no-call and saved-data fallback coverage ran. |
| PC-T066 | Frozen deployable artifact installed into authorized live staging/Render where available; version and health, auth, core coach and preserved critical workflows verified on exact candidate; unresolved live gates explicitly blocked/not tested. | BLOCKED | DEFERRED BY PRODUCT OWNER | Live Render testing is deliberately deferred. No deployment or live checks ran. See detached checklist. |
| PC-T067 | Explicit closing-window scope and boundaries. | NEW | PASS | 067a reproduced and corrected; 067b boundary and phrase matrix plus date-only PostgreSQL; 067c seven matches and healthy facts; 067d no-match, focus and unsupported wording; 067e foreign and closed records excluded by HTTP; 067f in-window follow-up/refresh, signed source and isolated outlook in Chrome; 067g inherited date, rank, source and grounding service/HTTP checks replayed. |
| PC-T068 | Explicit named scope, clarification, no leaks, and preserving ordinary coaching. | NEW | PARTIAL | 068a–d reproduced/corrected and verified with service and real HTTP. 068e role, ownership, expiry and forged history tested in PostgreSQL; actual held-response browser race still open. 068f Chrome verified authorization-equivalent clarification, ambiguous choice and valid names. 068g supporting scope and no-write suites replayed; full native session replay remains under PC-T050. |

## Evidence references

- `test/v6957-portfolio-coach.test.js` verifies deterministic service behavior, exact source proofs, invalid references, selection and retry limits.
- `test/v6957-postgres-portfolio-coach.test.js` uses synthetic PostgreSQL roles and records and tests actual HTTP authorization. The provider latch and aliases use a local fake provider.
- `test/portfolio-coach-chrome.cjs` exercises the actual UI, clipboard, exact plan, read-only approved Battlecard and signed-in role separation.
- `certification/portfolio-rc2/` contains the candidate browser captures, timing and local evidence notes. The output, PostgreSQL and release-runner JSON files are versioned at package root.
- The separate legacy My Deals register and the fresh replay are reported separately from these 68 cases.
