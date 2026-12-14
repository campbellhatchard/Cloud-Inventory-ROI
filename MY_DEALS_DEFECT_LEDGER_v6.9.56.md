# My Deals defect ledger

| ID | Reproduction and root cause | Correction |
|---|---|---|
| MD-D01 | Same-customer opportunities could inherit a sibling JPP because a company label was a fallback key. | Resolve JPPs by linked opportunity and owner. Explicit unresolved state for ambiguous legacy records. Covered by PostgreSQL HTTP and collision tests. |
| MD-D02 | Account-level legacy stakeholder labels could collide for one owner. | Stable linked account takes precedence. A legacy label resolves only to a unique customer. Covered by service tests. |
| MD-D03 | Installed Chrome automation could not address Sort by its exact accessible label. | Add explicit names to dashboard selects and exercise them in Chrome. |
| MD-D04 | A late JPP list response hid the exact-plan editor. | Invalidate the outstanding list generation before a contextual JPP open. Retested in installed Chrome. |
| MD-D05 | Calculator bootstrap and customer restore could replace My Deals after browser reload. | Honor the authorized My Deals fragment before running Calculator initialization. Retested in installed Chrome. |
| MD-D06 | Fixed dates in v6.9.54/v6.9.55 integration fixtures and ROI maturity tests eventually expire. | Use execution-relative dates in HTTP tests and explicitly pin the clock in fixed-date ROI fixtures. The stale-date production rule and assertions remain in place. |
| MD-D07 | Currency totals could break mid-number when more than one currency occupied a summary tile. | Lay out individual currencies and amounts on separate lines. Rechecked desktop and narrow Chrome captures. |
| MD-D08 | The separate Sales Manager recommendation logic could prioritize a different blocker and present 100% criterion coverage as Ready. | Use the shared projected risks and show mandatory advancement gates separately in the existing manager workflow. |
| Inherited | v6.9.55 Solution Fit testing observed a PS Turnover Package generation error, a blank-gap autosave and presentation issues. | Outside My Deals. Render re-verification remains open. |
