# Christie Portfolio Coach provider correction

RC3 is a corrective candidate based on the verified RC2 archive. The application version remains 6.9.57. RC2 requested JSON through wording alone and mapped transport parsing errors, response shape errors and rejected action IDs to the same warning. The exact replies from the two earlier Render failures were unavailable.

The Portfolio Coach request now sends Anthropic Messages API `output_config.format` with a JSON schema for `schemaVersion` and `selections`. The application still checks the final stop reason, block shape, allowed action IDs, five-selection cap and one selection per opportunity. The contract schema uses a fixed alias pattern so changing deal lists do not change the schema. Existing private context boundaries, action authority and saved-data fallback still apply. A valid empty selection is explicitly labeled as saved-data guidance.

The local HTTP test uses disposable PostgreSQL, the production endpoint and a simulated Anthropic transport response. It verifies the outgoing schema in both modes, one accepted selection per mode, and saved-data fallback for rate limits, refused, truncated, malformed or oversized replies, and invalid action IDs. It also checks the recorded failure codes and absence of reply text or test credentials from diagnostics. Installed Chrome pressed both controls and showed the accepted structured selection message using the same simulated provider. The provider acceptance test with Render credentials remains pending.

## Render verification after deployment

1. Record the Git commit shown on the new live deploy. Confirm production `/health` and the `portfolio-coach.js?v=6.9.57-rc3` asset marker. The health version alone is shared with RC2.
2. In My Deals, use a QA Sales Rep with a saved opportunity that has an actionable risk. Run **Analyze my portfolio** and **Build my weekly plan**. Both should show **Christie reviewed the available actions**.
3. In the service logs, find the `christie_portfolio.request` entries for `analysis` and `weekly`. Check `status: 'complete'`, `httpStatus: 200`, `selectionCount` greater than zero and `failureCode: null`. Record the provider request IDs. A displayed plan can also come from saved data.

Each event records mode, configured model, provider request ID when returned, HTTP status, elapsed time, context and response byte counts, stop reason, recognized content-block types, failure code, selection count and available token counts. It excludes credentials, raw prompts, customer records, model reply text, and the selected IDs.

| Log outcome | Meaning |
|---|---|
| `no_selection` | The structured reply had an empty array. The screen uses saved data. |
| `HTTP_STATUS` | Check HTTP status and provider request ID. This includes 429 and schema/API errors such as 400. |
| `RESPONSE_ENVELOPE_JSON` / `RESPONSE_TOO_LARGE` | The outer provider reply could not be decoded or exceeded its byte limit. |
| `OUTPUT_TRUNCATED` / `PROVIDER_REFUSAL` | Claude signaled an incomplete answer or refusal. |
| `CONTENT_BLOCKS` / `UNEXPECTED_STOP_REASON` | The reply did not complete as a single text result. |
| `OUTPUT_JSON` / `OUTPUT_SCHEMA` / `OUTPUT_TOO_LARGE` | The rendered JSON payload was invalid or exceeded its byte limit. |
| `UNKNOWN_ACTION_ID` / `DUPLICATE_DEAL_SELECTION` | The response exceeded Christie’s permitted action scope. |
| `PROVIDER_TIMEOUT` / `PROVIDER_TRANSPORT` / `KEY_NOT_CONFIGURED` | The provider request timed out, failed in transport, or lacked a configured key. |

See [Anthropic structured outputs](https://platform.claude.com/docs/en/build-with-claude/structured-outputs) and [Anthropic API request IDs](https://platform.claude.com/docs/en/api/errors).
