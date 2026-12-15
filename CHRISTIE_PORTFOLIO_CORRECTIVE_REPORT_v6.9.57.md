# Christie Portfolio Coach corrective report for v6.9.57-RC2

## Reproduction and correction

| Finding | Verified before | Verified after |
|---|---|---|
| PC-D04 | The frozen predecessor selected the 9-day opportunity when asked for 31–60 days. Its separate aggregate correctly counted the 45-day opportunity. | The service selected only the 45-day opportunity with an exact count and a source reference. HTTP/PG excluded an independently owned in-window record and a closed in-window record. Chrome and native desktop opened the saved 45-day plan. |
| PC-D05 | Asking for a synthetic unknown customer returned the rep’s own unrelated deal. No foreign record disclosure was demonstrated. | The service returned the same clarification for restricted, missing and soft-deleted names. It returned no associated fact, recommendation, count, plan, source, or history. HTTP confirmed no provider call. |
| RC2 layout finding | The opportunity selector overhung its grid column when option names were long. Native inspection showed the Send question control overlapping it. | Coach form controls are constrained to their columns and have a stronger field boundary. Installed Chrome checked distinct rectangles, keyboard focus and reflow. |

Both before-fix service assertions failed against the exact predecessor. The same assertions pass with the corrective production module. The original package and its signed-off reports are preserved. The local Git import records the archival boundary.

## Root cause and production authority

`selectedContext()` in `src/shared/portfolio-coach.js` previously used generic close-category action availability to choose records. Exact windows now match the canonical active Deal Health entries independently of action eligibility. Results retain canonical order, cap at five detailed matches, separate global counts, and can show a saved-source link for a healthy deal without a corrective recommendation.

Explicit name phrases previously descended into generic intent when a substring lookup returned no match. The revised lookup uses exact normalized names from the authorized personal portfolio, validates optional stable-ID focus, and treats actionable ambiguity separately. It performs no foreign-name query. The response signs source actions with the current revision and session, so a different record cannot be substituted at source resolution. Short-lived response details and signed history remain scoped.

`test/v6957-portfolio-coach.test.js` contains failing-before/pass-after assertions, supported wording and boundary matrices, full match counts, no-action matches, source substitution, ambiguous targets and follow-up. The PostgreSQL test runs the real HTTP router with a deterministic local provider latch for role, ownership and session races. Installed Chrome exercises the production application. PC-D01 registration, PC-D02 idle Cancel state, and PC-D03 exact approved Battlecard behavior remained covered. The new browser replay checked an actual approved revision and matching before/after Competitive table snapshots.

## Inherited issues

The predecessor ledger records live PS Turnover output failure, a blank-gap autosave observation and presentation issues. The local PostgreSQL and artifact suites exercise the saved-record and simulated-storage pathways. Actual R2 and the deployed failure are still outstanding. The archive does not establish a precise equivalent local reproduction of the original blank-gap autosave and all presentation observations. Retain these as open for the deferred audit.
