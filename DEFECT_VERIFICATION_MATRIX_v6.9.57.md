# v6.9.57 RC4 defect verification

| Finding | Evidence and disposition |
| --- | --- |
| RC3-QA-01, saving a scenario with one qualifying Calculator input | RC4 contains the shared eligibility rule for the toolbar and unsaved-changes banner. The final browser matrix uses six fresh synthetic customers and covers each control with revenue, inventory value, and inventory users independently. See the detached calculator browser record and QA results for case dispositions. |
| Save response missing persisted Value History provenance | Reproduced in Chrome and PostgreSQL during certification. Value History capture updated the stored JSON after the initial version insert, but the version endpoint returned the earlier projection. The route now returns the JSON from the final update within the same transaction. The passing HTTP regression compared the response, a new GET and the database. |
| Read-only opportunity share and save controls disagreed | RC4's write handler included a legacy share allowance. After the server write check was corrected, Chrome still showed an enabled Save button on direct scenario open. The load endpoint and transactional version write now use the same capability. Chrome verified both save controls disabled for a shared viewer, HTTP returned 403 on a direct save, and PostgreSQL confirmed zero version writes. |
| RC3-QA-02, genuine Sales Leader-only account | Deferred by the Product Owner. The current account schema and role merge cannot represent this account. Rep + Sales Leader remains explicitly mixed and is certified only as such. No roles or migrations changed. |
| PS Turnover Package live failure | Inherited production observation. The local HTTP suite and output registry exercise the actual package builder. The complete object-store-backed flow still needs R2 and Render validation. |
| Solution Fit blank-gap autosave | The historical failure did not reproduce locally. Chrome clicked Capture gap on a saved synthetic Solution Fit and received HTTP 200. A fresh read, browser reload and PostgreSQL inspection each showed the same blank gap draft and stable gap ID. Recheck the originally reported sequence on Render. |
| Historical presentation findings | Current browser and artifact checks cover listed output owners and fixtures. Exact historical customer presentation remains subject to the live Render checklist. |

The protected baseline is identified in `release-lineage.json`. Test output, screenshots and the final archive checksum are delivered alongside the ZIP.
