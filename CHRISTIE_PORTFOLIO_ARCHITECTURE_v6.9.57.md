# Christie Portfolio Coach architecture

Verified baseline `cloud-inventory-roi-v6.9.56-render-ready.zip` with SHA-256 `E4A1D2A4361FDF462BDEE6A999CE5D7C3C1F8E0979F02788EDF562457C4750F1`. Archive had 902 entries. The local import is `4cf327c8fa68e3968813a6fe12c7d4c8c9d719ec`. The preceding release commit recorded in this chat is `3c92f71d16c92ee834089a579650627971a14773`.

`My Deals → authenticated coach route → personal Deal Health projection → options and facts → existing Anthropic transport → strict action selection → facts and suggestions`

The personal portfolio uses the current saved scenario per stable base opportunity ID. Existing owner/team conditions apply before projections. Existing dashboard GETs and Sales Manager keep their response shape. Coaching-only details are opted into the same projection. For the small set of returned cases, the response explains actual blockers using the canonical source, proof types, exact dates and amounts when appropriate. ROI benefits come from Executive Value Story and are displayed only for customer-validated value cases or stronger. Unknowns remain explicit. The date-only calendar uses the requested valid timezone or the application's local timezone. The UI shows today separately from the next 30 days.

Chat routes recognized intents within the saved portfolio, resolves explicit stable IDs, reports ambiguous matches, and supports a signed set of prior IDs for follow-ups. The provider chooses within those deterministic options. It cannot change rank or write facts. The UI keeps four turns in memory. Reload, explicit reset, workspace exit and the next detected access/revision change clear advisory context. There is no durable chat store.

Source actions use an authenticated POST resolver that performs fresh scope and revision checks. It returns an allowlisted workflow and current scenario identity. Browser navigation retains existing unsaved and read-only checks. Competitive opens the approved, currently linked revision through a read-only branch of the existing workspace. The legacy selection path retains its independent competitive-link behavior.

No database migration, dependency, provider, scoring engine, calendar integration or CRM write path was added. See the security report for details.

### RC2 question and source constraints

The typed closing-window result is derived from saved date-only Deal Health entries, before options and aliases are offered. The full match count covers the authorized active portfolio or an explicitly selected subset. Only the first five canonical matches appear in detail. A match can have a read-only source action and no offered recommendation. Overall outlook uses aggregate counts in a targeted response.

Explicit name phrases use normalized whole names from the authorized portfolio. Unresolved, ambiguous and conflicting references produce scoped clarification. Server-issued source proof binds each displayed action ID to the actor, session and projection revision. The browser passes that proof to the same source endpoint before using the existing workflow navigation.
