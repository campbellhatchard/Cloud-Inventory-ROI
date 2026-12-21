# v6.9.57-UI2 build differential

The input is the locally certified UI1 ZIP identified by `release-lineage.json`. Backlog 4 findings BL4-001 and BL4-002 reproduced on UI1. A saved v2.7 report identified v2.7 as its governing model while its Contract Economics basis and carrying overlap fallback displayed v2.8.

The only production code change is in `src/shared/roi-assumptions-report.js`. Contract Economics and both carrying overlap explanations now use the existing saved-model label. The earlier branch for legacy additive labor and throughput and the separate service margin rule retain their behavior. The ROI calculator and engine, save paths, value provenance, Christie, access policy, outputs, dependencies and Render configuration are inherited. The migration count is 46.

An existing permanent report test now covers both saved versions and both carrying branches. It verifies all eight Contract Economics inputs, the actual Web markup and PDF text, report reconciliation and saved fixture immutability. Proof from the exact archive comparison, authenticated report Web and PDF browser runs, and local release gates is in the detached certification package. There are no removed application files or new migrations.

Live Anthropic and R2 testing applies to the deployed build. No failure was observed locally that calls for a change to either service. True Sales Leader-only account support is a separate deferred authorization design, with schema and legacy compatibility implications.
