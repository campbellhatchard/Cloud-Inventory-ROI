# v6.9.57 post-deployment Render checklist

The Product Owner deploys the reviewed Git commit from the final archive. Match the detached SHA-256 and the commit shown in the Render deployment activity.

1. Confirm `/health` reports version 6.9.57 and a connected database. Confirm all migrations through 046 and the `6.9.57-final` revision on `app.js`, `app-context.js` and `versioning.js`. Record the deployed commit.
2. Sign in with the designated QA roles. Execute the six calculator scenario saves with revenue only, inventory only, and users only through the toolbar and through **Save now**. Reload each and verify the numeric values, currency, provenance, and version. Confirm the dirty-state and permission behavior with QA records.
3. Run Portfolio Analysis and Weekly Plan with two eligible personal QA deals as Rep, Rep + Sales Leader, and Rep + SE. Match each success to a Render `christie_portfolio.request` event with a live request ID, HTTP 200, `complete`, no failure code, and accepted selections. Verify ownership isolation and no provider request for an empty QA portfolio.
4. Check SE-only and Admin-only personal coach access. A genuine Sales Leader-only account remains deferred under RC3-QA-02. Keep explicit mixed-role behavior.
5. With an authorized isolated Cloudflare R2 bucket, run both dedicated R2 suites and verify upload ownership, active evidence, PS Turnover Word/manifest/ZIP parity, actual object bytes and fail-closed behavior. Recheck the historical live PS Turnover failure against the designated QA fixture.
6. Check blank Solution Fit gap autosave, browser file downloads, and the inherited presentation findings with the Product Owner's QA checklist. Record failures separately from retested successes.

Retain the existing Anthropic configuration and customer data. The Product Owner assigns the final production classification after deployment evidence is reviewed.
