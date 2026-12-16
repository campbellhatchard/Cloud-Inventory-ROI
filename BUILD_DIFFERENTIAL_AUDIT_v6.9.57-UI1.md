# Focused differential audit
Only eight production UI files intentionally changed:
- public/index.html — responsive save reminder, static currency labels/hints and new asset query keys.
- public/help-v6.css — separation of reminder and tour at responsive widths.
- public/help-v6.js — preserve Next keyboard focus through tour steps.
- public/currency.js — refresh existing calculator prefix components on saved scenario currency set and initialization; derive inputs' existing A$/NZ$ distinction from canonical active currency.
- public/ui-v4.js — existing affix creation/refresh uses active scenario symbol; existing percentage wrapping retained.
- public/app.js — three Calculator display-only money hints use the governed formatter.
- public/input-format.js — currency-neutral format guidance; no numeric parsing/validation changes.
- public/features.js — currency-neutral Annual write-off confidence label.

Non-production changes: release lineage/manifest, permanent regression registration, test harness, gate evidence and certification files. Lockfile unchanged. No backend, database migrations, ROI engine, Christie, role, attachment, export, Render, brand or persona changes. SE cross-account Solution Fit remains limited to that capability. The parent ZIP is frozen and its exact SHA recorded. See the production-ui.patch for the complete eight-file diff.

## Codex certification continuation
Production UI files retain the submitted candidate bytes. Test-only changes add CHROME_PATH support to both browser harnesses, a prepared isolated-branch certification workflow and runner, an exact parent-file manifest, and current certification evidence. The workflow has not been pushed or executed. No assertions, source authorities, production settings or credentials were relaxed.
