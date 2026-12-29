# PART 0 — PERMANENT BUILD GOVERNANCE CONTRACT

These rules apply to this build and MUST be carried forward unchanged into every future Cloud Inventory ROI application build prompt unless the Product Owner explicitly replaces them.

## 0.1 AUTHORITATIVE BASELINE — ABSOLUTE RULE

The authoritative source package is the exact archive and SHA explicitly specified by the current Product Owner build instruction and recorded in the current `release-lineage.json` manifest.

Do not:

- start from an archive or branch not named by the current Product Owner instruction
- merge from an older archive
- reconstruct files from memory
- substitute a “cleaner” historical build
- use another package because its tests pass
- selectively copy old implementations over newer implementations

All work must be applied FORWARD from the exact authoritative baseline.

If the authoritative package cannot be located or opened:

**STOP THE BUILD.**

Do not substitute another version.

---

# 0.17 CRITICAL PATH TESTS MUST EXECUTE BEHAVIOR

Critical-path release tests must invoke production behavior with controlled data or equivalent governed fixtures. Static source inspection alone is insufficient for customerAccess, scenarioAccess, solutionFitAccess, publication, value story, output readiness, customer-safe projection, battlecard approval, and ROI output governance. Source assertions may supplement but must not replace behavioral proof. Permanent behavioral regressions must remain in both the complete test suite and production-regression-lock suite.

# 0.18 FAIL-CLOSED CUSTOMER OUTPUT INVARIANT

If an authoritative customer-output service, adapter, or data source fails, the application must show an unavailable/error state. It may never fall back to a legacy or independently calculated customer output.

# 0.19 NO GENERIC CUSTOMER NARRATIVE FALLBACK INVARIANT

Missing customer narrative remains missing / To validate. Industry templates, AI drafts, marketing copy, and seller hypotheses may never silently become governed customer facts.

# 0.20 CUSTOMER NARRATIVE PROVENANCE INVARIANT

Every Three Why used by the Executive Value Story must preserve its actual source and validation state. Customer-supported, rep-authored, AI-drafted, historical-unknown, reviewed vendor positioning, and empty states must remain distinguishable.

---

# 0.2 VERSION INHERITANCE CONTRACT

A higher application version MUST contain all approved functionality and all unresolved corrective requirements from the authoritative prior version.

A version number increase does NOT prove that prior corrective work was incorporated.

Before changing code, create an internal inheritance checklist containing:

1. Current authoritative application version.
2. Current ROI Model version.
3. Current Brand System version.
4. Current Application Knowledge version.
5. Current Christie Persona version.
6. Features that must be preserved.
7. Previously identified release blockers.
8. Previously corrected defects that must not regress.
9. Outstanding production smoke-test requirements.
10. Explicitly retired functionality that must not reappear.

Every item must be traced into the new build.

---

# 0.3 PRODUCT OWNER FINDINGS ARE CUMULATIVE

Unresolved Product Owner audit findings remain binding until a later Product Owner audit explicitly marks them resolved.

Codex may not consider a finding resolved merely because:

- a newer version exists
- a related test passes
- similar code was changed
- the issue is not mentioned in the new feature request
- the issue came from an earlier version
- the current build has a different development focus

If a previous audit classified something as a release blocker, the new build must either:

A. Correct it and prove the correction, or  
B. Explicitly report it as still unresolved.

Never silently drop an unresolved finding.

---

# 0.4 NO SILENT REGRESSION / NO SILENT REINTRODUCTION

Before release packaging, search the full active codebase for:

- retired logic
- superseded customer-output calculations
- retired UI controls
- obsolete API paths
- deprecated output builders
- old financial formulas
- old branding implementations
- old authorization bypasses
- legacy customer-safe/public endpoints

A corrected defect is considered regressed if an older implementation remains reachable through any active route, control, export, URL, compatibility path or public API.

Dead historical documentation may remain.

Reachable legacy behavior may not.

---

# 0.5 ACTIVE PATH OVER FILE PRESENCE

Do not certify a feature because a correct implementation exists somewhere in the repository.

Certification must identify what the production application ACTUALLY executes.

For every critical workflow determine:

UI control  
→ browser function  
→ API endpoint  
→ service  
→ authoritative data source  
→ output generator  
→ delivered artifact

If an older implementation is still the active path, the feature fails regardless of whether a newer implementation also exists.

---

# 0.6 ONE AUTHORITATIVE ECONOMIC MODEL

ROI Model authority remains:

**ROI Model v2.8 / modelVersion 28**

No customer-facing output may independently recreate, scale, approximate, stress-test or reinterpret ROI economics.

Customer outputs may FORMAT governed economics.

They may not CALCULATE new economics.

Prohibited examples include:

- multiplying ROI by 70%, 100% or 130%
- multiplying annual benefit by arbitrary scenario factors
- approximate driver weighting
- browser-side benefit recalculation
- annual benefit ÷ 12 presented as Cost of Delay
- annual benefit ÷ 2 presented as delayed action
- independent customer-output payback
- independent output ROI
- creating investment assumptions to manufacture ROI
- reinterpreting inventory accuracy percentage as inventory dollars

If sensitivity economics are ever required, they must be generated by an explicitly governed ROI service and approved as part of the ROI methodology.

Do not create that feature in this release.

---

# 0.7 EXECUTIVE VALUE STORY AUTHORITY

The governing rule is:

**The Executive Value Story owns the facts. The output owns the presentation.**

All customer-facing executive outputs must consume an authoritative server-generated Executive Value Story or an explicitly frozen published derivative of it.

A browser, Word generator, PDF generator, PowerPoint generator or share page must not rebuild the value story from raw scenario data.

---

# 0.8 CUSTOMER-SAFE DATA BOUNDARY

Public/customer endpoints must use explicit allow-listed customer-safe projections.

Never expose a full internal object and rely on the browser to hide fields.

Prohibited public payloads include raw:

- `scenario.data`
- internal notes
- seller coaching
- BuyCycle evidence
- manager plans
- Competitive Intelligence research
- non-approved Customer Proof
- internal Solution Fit findings
- internal assumptions
- audit metadata not intended for customers
- internal Proposal state

Server controls what customers are allowed to receive.

---

# 0.9 OUTPUT REGISTRY MUST MATCH PRODUCTION

The Output Registry is a release control, not documentation.

For every registered output verify:

- owner file/module exists
- UI control exists if output is active
- production route matches the registry
- audience classification matches reality
- authoritative source matches reality
- readiness requirement matches reality
- output is customer/internal as declared
- export is not a no-op
- generator is reachable
- deprecated outputs are marked inactive

A registry entry pointing at a nonexistent or inactive implementation is a RELEASE FAILURE.

---

# 0.10 CUSTOMER VS INTERNAL CLASSIFICATION

Every output must explicitly be one of:

**CUSTOMER SAFE**

or

**CONFIDENTIAL — INTERNAL USE ONLY**

No ambiguous output classification.

Internal-only information may never appear in customer-safe outputs because a template accidentally reused the wrong source.

---

# 0.11 IMMUTABLE EVIDENCE / VERSION PROVENANCE

Historical customer evidence must remain immutable.

Published customer outputs must not silently change because a later scenario was created.

A link or published revision must identify the exact content that was published.

New evidence may inform a future revision.

It may not rewrite history.

---

# 0.12 RELEASE VERSION NUMBER IS NOT APPROVAL

Codex must never label a package release-ready merely because:

- build completes
- tests pass
- version increments
- ZIP is generated

Only the Product Owner assigns:

**GREEN — Ready for controlled production pilot**

**YELLOW — Pilot-ready with known non-blocking issues**

**RED — Release blockers remain**

Codex may provide test evidence but may not self-assign final Product Owner approval.

---

# 0.13 REQUIRED PRE-BUILD BASELINE AUDIT

Before modifying source, run and document:

1. exact package filename
2. application version
3. git/package version indicators
4. ROI model version
5. migration level
6. output registry
7. existing tests
8. active Customer Business Case route
9. active Executive output routes
10. active Champion Pack implementation
11. active Battlecard export
12. active Solution Fit workflow

Produce `BASELINE_INHERITANCE_AUDIT.md`. The report must prove the build started from the exact archive and SHA recorded by the current release-lineage manifest.

---

# 0.14 REQUIRED POST-BUILD DIFFERENTIAL AUDIT

Before packaging, compare the new build against the authoritative baseline.

Produce:

`BUILD_DIFFERENTIAL_AUDIT.md`

Separate changes into:

- intentionally changed
- intentionally preserved
- removed as obsolete
- migrations added
- tests added
- unresolved issues

Unexpected large-scale file replacement is a failure condition requiring investigation.

---

# 0.15 REGRESSION FIREWALL

Every release must preserve permanent tests for previously corrected critical defects.

Once a release-blocking defect receives a regression test, that test becomes part of the permanent suite.

Do not delete, skip, weaken or rewrite the test merely to make a new build pass.

If architecture legitimately changes, replace the test only with equivalent or stronger protection.

---

# 0.16 SE CROSS-ACCOUNT SOLUTION FIT INVARIANT

An active Sales Engineer discovers every active customer and can create, view, and edit its Solution Fit without ownership, team, scenario, or prior-assignment dependency. This authority is limited to the Solution Fit workflow. The same Sales Engineer does not gain broader customer, scenario, opportunity, Discovery, Buyer Evidence, Proposal, Executive output, stakeholder, Joint Project Plan, financial, or manager access unless another assigned role independently grants it.

Every future baseline audit, differential audit, release manifest, QA report, deployment validation, and readiness report must state:

> SE Solution Fit Scope:
> Sales Engineers have cross-account access to all active customers for
> Solution Fit discovery/create/view/edit only. This does not confer general
> cross-account customer, scenario or opportunity access.

---

## 0.21 REP CONFIRMED VALUE INVARIANT

Rep Confirmed applies to one exact value and one immutable internal confirmation event. It increases Model Confidence but never customer-supported value. If the value changes, the active Rep Confirmed state is removed until the new value is deliberately reconfirmed.

Rep Confirmed is seller-supported evidence. It is never Prospect Verified, Customer Revalidated, Buyer Evidence, customer narrative validation, or customer evidence for Executive Output Readiness.

---

## 0.22 RELEASE-LINEAGE AND TEST MONOTONICITY

Every release must include a machine-readable `release-lineage.json` that agrees with the package and release manifest. The parent archive and SHA must be those named by the current Product Owner instruction. The permanent-test manifest is cumulative: registered tests and governance invariants may not silently disappear or be weakened.

---

## 0.23 CUSTOMER-SURFACE REGISTRY INVARIANT

Any active function intentionally producing customer/prospect-facing economic, value, implementation or commitment claims must be registered as a customer-facing surface.

No customer-facing surface may independently call or reproduce ROI calculations outside its declared authoritative service.

---

## 0.24 AUTHORITATIVE OUTPUT GENERATOR INVARIANT

A governed customer-facing output may have one authoritative production generation path. Browser compatibility helpers may not reproduce an Executive document generator, economic projection, or customer-claim composition path. If the authoritative adapter or service is unavailable, the control must fail closed and must not fall back to a second generator.

---

## 0.25 NULL IS NOT ZERO INVARIANT

A missing, undefined, blank, or mathematically unavailable economic value may never be converted to zero solely through numeric coercion in a customer-facing surface. Every customer-facing financial formatter must distinguish missing, zero, numeric value, and not-achieved status.

## 0.26 GOVERNED MESSAGE FACT-LOCK INVARIANT

A customer-facing communication may expose seller-editable presentation language, but governed facts must remain locked to their authoritative application source through the final Copy, Send, or Export action. Rendering governed facts into an editable free-text field does not satisfy this rule.

## 0.27 AI CUSTOMER CLAIM INVARIANT

AI may assist presentation, but it may not originate new customer facts, customer commitments, dates, economic values, buyer validation, implementation commitments, or evidence claims. Prompt-only restrictions are insufficient.

## 0.28 SAVED-STATE CUSTOMER OUTPUT INVARIANT

If the Output Registry declares the authoritative source as a saved record, customer output must be generated from that saved record. Mutable browser state, pending autosave state, or unsaved drafts may not silently substitute for saved authority. Local changes must successfully save and reload the authoritative record or output must block.

## 0.29 OUTPUT CONTROL AVAILABILITY INVARIANT

An output action may not appear enabled when its prerequisites are not satisfied. Unsaved records, failed saves, and unavailable authoritative adapters must leave customer-output controls disabled and unable to invoke a compatibility generator.

## 0.30 NO COMPATIBILITY FALLBACK CUSTOMER GENERATOR INVARIANT

A customer output may not retain an older compatibility generator that becomes active when its authoritative path is missing or its saved-record prerequisite is absent. Customer output fails closed.

## 0.31 CROSS-FORMAT EXECUTIVE STORY INVARIANT

Every output representing the Executive Value Story or Proposal must load the same canonical Executive source and produce the same provenance and readiness interpretation for the same scenario revision. A PDF, Word, PowerPoint, email, or browser format may not implement its own evidence loader.

## 0.32 INTERNAL-DRAFT CLASSIFICATION INVARIANT

Any output offered through an Internal Draft action must use the Internal Use Only Brand System audience across the entire artifact. A draft banner on a customer-classified document is not sufficient.

## 0.33 EXECUTABLE RUNTIME-COVERAGE INVARIANT

Every active Output Registry entry must have an executable smoke test whose successful execution is recorded in the current release gate results. A file path, source regex, or nonexistent test anchor is not runtime coverage.

## 0.34 TRUE RUNTIME OUTPUT CERTIFICATION INVARIANT

A runtime smoke test must execute the same production builder, generator, route service, or document renderer used by the active Output Registry owner. An unrelated generator, generic HTML fixture, generic OOXML file, or source-pattern assertion cannot certify another output. Every active output must emit its own machine-readable execution result, and the recorded owner and authoritative source must match the Output Registry.

## 0.35 WEB DRAFT AUDIENCE INVARIANT

Any registered customer-facing Web or Preview output in Draft Only state must visually become an Internal Draft inside the rendered document. A readiness banner outside the document does not replace Internal Use Only classification within content that can be printed, copied, or captured.

## 0.36 LIVE POSTGRESQL RELEASE INVARIANT

A controlled production pilot cannot be classified GREEN when a registered PostgreSQL integration suite is skipped or NOT TESTED. Release certification requires a clean non-production PostgreSQL database, all migrations, all database integration suites, zero database test failures, and zero database skips. Automated tests must never use the production customer database.

## 0.37 PRIVATE SOLUTION FIT EVIDENCE INVARIANT

Solution Fit evidence is a server-authoritative record associated with the saved customer, saved Solution Fit, and a governed stable context identity. Evidence may never be stored only in browser state, embedded as base64 in Solution Fit JSON, associated by display name or array index, or exposed through a permanent public object URL. Private object access must be short-lived and authorized through the current Solution Fit capability. An attachment becomes active only after the server verifies the uploaded object. Individual removal must preserve uploader/remover audit history and must not remove another attachment with the same filename.

## 0.38 PS TURNOVER EVIDENCE PACKAGE INVARIANT

Solution Fit remains the sole owner of Professional Services turnover evidence. Every PS Turnover document, manifest, and evidence ZIP must be generated server-side from one canonical saved Solution Fit model and the exact ACTIVE attachment snapshot for that Solution Fit and customer. Stable process, gap, integration, and attachment identities—not display names—govern grouping and isolation. Removed, pending, failed, abandoned, cross-customer, and cross-fit evidence must never enter an output. The ZIP must contain the authoritative private object bytes, use sanitized collision-safe paths, and fail closed if any active object cannot be retrieved; a partial archive may never be presented as complete. The Word document and CSV manifest must describe the same attachment set. Authorization must use the current Solution Fit capability, generated artifacts must remain Internal Use Only, and storage credentials, private keys, and presigned URLs may not appear in any output or client log.

The download filename must be safe for the HTTP response header even when the saved customer name contains Unicode. Archive entry names, attachment bytes and the customer name inside the document retain their existing rules.

---
## SE SOLUTION FIT DISCOVERABILITY INVARIANT

An SE-only user with no general ROI customer workspaces must receive a clear path to the dedicated Solution Fit customer selector. That path may use the independently authorized cross-account Solution Fit capability, but it must never imply or confer general customer, scenario, calculator, or opportunity access. Solution Fit create/open actions must remain visible without horizontal clipping at supported workspace widths.
## SE INTERACTIVE WORKFLOW INTEGRITY INVARIANT

SE-facing workspaces must retain the selected product and saved customer context across adjacent workflows. Discovery progress must reflect entered answers immediately. Sensitivity must use the selected contract-term NPV rather than a fixed horizon. AI Help must send canonical Application Knowledge workspace identifiers. Output actions that save before opening a browser document must preserve the initiating user gesture so the document is not silently blocked.

## SAVED WORKING-STATE INTEGRITY INVARIANT

A successful scenario save must persist every active ROI input, seller-authored Three Why narrative and its evidence metadata, and the authoritative customer-level field-inventory state. Navigation must not silently discard an explicitly applied Prospect value. Customer-level configuration persistence must complete successfully before the scenario save can report success.

## GOVERNED FILE EXPORT LIFECYCLE INVARIANT

Proposal PDF and Word must resolve from the same server-owned saved Proposal, canonical Executive Value Story, readiness, and audience decision. Customer PDF generation must produce an actual PDF response and may not depend on a browser print window. Every client export operation must have a bounded execution time, restore its controls on failure, and provide an explicit retry path. ROI Methodology PDF must report the canonical saved ROI result and may not implement independent economic calculations.

## SCENARIO / CUSTOMER IDENTITY INVARIANT

Every new scenario version must retain the canonical customer identifier of its source opportunity. An administrator saving on behalf of another user must not silently bind that scenario to an administrator-owned customer with the same display name. Historical repair may reconcile identity from scenario owner plus normalized company name, but may not alter ROI values, evidence, or authorization scope.

## GOVERNED OPERATIONAL PDF INVARIANT

Joint Project Plan, Stakeholder Map, Solution Fit, Competitive Battlecard, and Impact Map PDF controls must download an actual server-generated PDF from the registered authoritative source. They may not depend on popup timing, browser print dialogs, or an unrelated compatibility generator. Missing saved authority must fail closed with an actionable message.

## CUSTOMER WORKSPACE STATE ISOLATION INVARIANT

Changing customer or scenario must enter a loading state, clear the prior scenario identity, picker selection, transient notices, Prospect evidence cache, and AI customer context, and render only after the selected customer's authoritative record is loaded. A customer with no saved scenario must never inherit values, version labels, warnings, or KPI totals from the prior customer.

## ROI PRODUCT-NEUTRALITY INVARIANT

Cloud Inventory product selection controls solution guidance and scope; it does not independently change ROI. With identical economic inputs, CIP, MEP, and EPP must produce identical ROI Model v2.8 results. Field Inventory contributes only when its customer-level flag is explicitly enabled and may change only the governed Field Inventory value drivers and their resulting economic rollups.

## SERVER-AUTHORITATIVE ROI PERSISTENCE INVARIANT

Scenario persistence must accept only governed raw inputs and approved presentation/provenance state. Every derived ROI value must be recomputed by the canonical server engine in the save transaction. Client-supplied totals may be compared for diagnostics but may never be stored as authority or used as a fallback when authoritative calculation fails.

## DESTRUCTIVE CONFIRMATION METHOD INVARIANT

An HTTP GET may display and validate a destructive-operation confirmation, but it may not perform the destructive mutation. Execution requires a separate POST, a freshly validated single-use token, row locking, and one transaction containing the mutation, token consumption, and audit record.

## JPP SCENARIO ATTACHMENT INVARIANT

A Joint Project Plan attached to a scenario must derive its customer/company and owner scope from that authorized scenario. The relationship must be database constrained, and blank milestones may not be saved or counted in governed outputs.

## OPPORTUNITY-SCOPED PROSPECT VALUE INVARIANT

Applying a submitted Prospect value must authorize the target scenario, validate the immutable value event and submission against the same opportunity `base_id`, and require the requested canonical input. Review or apply may never synthesize missing evidence, reinterpret a draft as a submission, or silently apply a customer value.

## CROSS-FORMAT OUTPUT PRECONDITION INVARIANT

Formats representing the same governed artifact must use one saved-state and authoritative-record precondition. A PDF, Word, or PowerPoint adapter may not introduce a broader or narrower dirty-state rule than its sibling formats.

## COMPETITIVE RESEARCH READINESS INVARIANT

Competitive research preflight and execution must use the same governed product-knowledge authority. Curated browser presentation text is not an approved canonical source and may not independently enable an AI research request.

## TRANSIENT OVERLAY OWNERSHIP INVARIANT

A modal that suspends tours, coaches, or context-help overlays must restore only the overlays it suspended and must preserve their prior visibility state. Opening a governed review dialog may not leave competing overlays active or permanently dismiss them.

## CURRENT OPPORTUNITY UNIQUENESS INVARIANT

At most one non-deleted scenario per opportunity `base_id` may be current. Database constraints are authoritative; server-side de-duplication may defend a read projection but may not replace the persistence invariant.

## PROSPECT VALUE SCHEMA-INTEGRITY INVARIANT

Prospect value application must use one server authority that validates the immutable value event, submission, submitted answer, canonical input, and opportunity `base_id` against the deployed schema. The authority may not infer submission ownership through mutable draft/session columns or query columns that are not created by migrations. Safe client errors must retain a stable machine code and failure phase without exposing database detail.

## FIELD SEMANTIC IDENTITY INVARIANT

AI Help must resolve field meaning from the exact canonical field identifier. Formula membership may add calculation context but may not replace a field's definition, unit, inclusion rules, or requested entry. Fields that participate in one formula must remain semantically distinct.

## COMPETITIVE ASYNC-CONTEXT INVARIANT

Competitive Intelligence must default to the product saved on the selected scenario. An explicit product override applies only to that same scenario. Every asynchronous competitive request must be bound to its initiating scenario/product generation; a stale or aborted response may not update the current workspace.

## CUSTOMER COUNT SEMANTICS INVARIANT

Customer opportunity counts must count distinct opportunity `base_id` values. Saved scenario/version counts must count scenario rows. APIs and UI labels must expose these as separate measures and may not call version rows opportunities.

## PAGINATED TOTALS CONTRACT INVARIANT

An administrative list and its totals, category badges, and page range must be returned from one server query/snapshot and use declared scopes. A client may not combine database totals with counts derived from only the currently downloaded page.

## SERVER-AUTHORITATIVE PROSPECT VALUE APPLICATION INVARIANT

Applying an immutable Prospect value must be one idempotent database transaction that locks the current scenario, revalidates opportunity and evidence scope, translates canonical display units to scenario storage units, recomputes ROI through the canonical server engine, persists provenance and an immutable application record, and writes the audit event. Browser state may display the committed result but may not be the persistence authority. A same-value application must still persist Prospect provenance, and an application may never silently convert a missing value to zero.

## DURABLE PROSPECT SUBMISSION NOTIFICATION INVARIANT

Immutable Prospect submission evidence, its audit record, and a unique notification outbox entry must commit together. Email-provider availability may not determine submission success. Delivery must be retryable and idempotent, and diagnostic records must not store raw customer answers, credentials, or tokens.

## SALES MANAGER CANONICAL OPPORTUNITY INVARIANT

Every Sales Manager list, filter, priority view, count, and monetary roll-up must consume one canonical projection keyed by opportunity `base_id`. Repeated rows caused by version, child-record, authorization, refresh, or transport multiplicity may contribute only once. Different `base_id` values must remain separate even when every visible label and value matches; display text is never an identity key.

## COMPETITIVE SEARCH TRANSIENCE INVARIANT

Competitive Product Search must be rendered as an accessible search control with non-credential identity and no credential-field semantics. The query is transient UI state used only to retrieve matching governed products. It may not automatically create, update, link, approve, or persist Company, Product, Research, Finding, Knowledge, or Battlecard data, and autofill protection may not clear legitimate user input.

## PROSPECT EVIDENCE REVIEW COUNT INVARIANT

Every surface that reports unapplied Prospect evidence must consume the same server-authoritative review-row status. Discovery, Calculator, and review-dialog counts may not independently infer application state from browser provenance, mutable working values, or a second Value History projection. A submitted value whose number already matches the working value remains unapplied until the immutable Prospect value event is explicitly applied and its provenance is saved.

## PROPOSAL EXPORT PREFLIGHT AND DEADLINE INVARIANT

Proposal save, governed readiness evaluation, and any required user acknowledgement or Internal Draft decision must complete before the bounded file-generation request begins. Human decision time may never consume the network/file-generation deadline. A Proposal export action may have only one in-flight preflight/request pipeline; repeat activation must reuse or reject that operation rather than issue duplicate requests or downloads. The authenticated route and shared Proposal production builders remain the authority for artifact bytes, audience, readiness, filename, headers, and customer-safe content.

## SERVER-AUTHORITATIVE CUSTOMER CREATION INVARIANT

A Customer Workspace may become active only after an authenticated, authorized server endpoint validates the shared Customer Setup contract and PostgreSQL returns the customer ID. Browser-only customer objects are not customer records. Duplicate handling must follow the database identity rule and may disclose or open an existing record only when the requesting user is authorized for it.

## CUSTOMER CONTEXT ACTION INVARIANT

Save, Executive, Share, and Email availability must be derived from explicit customer/scenario state. No-customer state may not display calculated zero economics as though a business case exists. Customer changes must protect unsaved work with Save & Continue, Discard & Continue, and Cancel, and a failed save may not change customer context.

## ACCESSIBLE ALERT INVARIANT

Material application information, success, warning, and error messages must have a visible accessible alert with severity-appropriate ARIA semantics. Warnings and errors remain until dismissed unless the workflow explicitly classifies them as routine. Optional audio is browser-local, disabled by default, supplemental to the visual message, and may not write governed customer or scenario data.

## CUSTOMER OWNERSHIP REASSIGNMENT INVARIANT

An Admin customer ownership reassignment must use a server-authoritative eligible Sales Rep list, an impact preview, a required reason, an expected-current-owner concurrency check, and one database transaction. The transaction may update only the canonical current Customer owner and operational owner scope needed for present access and future owner-routed notifications. It must write an immutable transfer record and audit event containing the old owner, new owner, Admin actor, reason, timestamp, and affected-record counts. It may never rewrite historical actors, immutable Prospect submissions, ROI Value History or application actors, Buyer Evidence history, Solution Engineer assignments, scenario/customer/opportunity identities, ROI values, frozen published artifacts, or prior notification history. A failed transfer must roll back every ownership and audit mutation.

## ADMIN CLEANUP SNAPSHOT AND RECOVERY INVARIANT

Admin Cleanup must resolve filters, dates, owners, creators, statuses, dependencies, and exact stable record IDs on the server. Removal requires an unexpired one-use preview, explicit impact review, server validation of every selected ID, deterministic record locking, stale-fingerprint detection, and one atomic soft-removal transaction with immutable batch and record audit events. Remove All Filtered Results may act only on the exact reviewed snapshot and never on a newly evaluated search. Customer removal may include only its discovered active operational workspace records; restore must preserve stable identities and the current reassigned owner and may restore only dependents removed by the same cleanup batch. Immutable Prospect submissions and answers, ROI Value History and Rep Confirmed actors, Buyer Evidence and BuyCycle history, scenario value snapshots, ownership-transfer history, audit history, and frozen publication identity may never be deleted or rewritten by cleanup. Restored Prospect links and external share links remain inactive until explicitly governed through their owning workflow.

## CUSTOMER ROI TRANSPARENCY OUTPUT INVARIANT

Every ROI Assumptions & Results output must be composed server-side from one saved authoritative scenario, governed provenance, ROI Model v2.8 results, approved customer-safe methodology metadata, and the existing Executive Output Readiness authority. An intentionally preserved legacy saved scenario must retain its original authoritative economics, identify its saved model version, and use matching customer-safe legacy trace metadata; generating a report may never silently upgrade or reinterpret that scenario. Web and PDF presentations must consume the same report model and may not calculate economics, inflate customer support, convert null to zero, expose technical identifiers or internal-only information, or attribute a multi-input driver's benefit to an individual input. Active displayed driver results must reconcile exactly to authoritative Annual Customer Benefit or the output must fail closed. Dirty browser state may not be exported, and internal Draft output must remain visibly classified throughout the artifact.

## SOLUTION FIT ADDITIVE STATE AND TURNOVER INVARIANT

Solution Fit interface changes must migrate the saved handoff state additively, preserve unknown and legacy fields, and persist through the authenticated server handoff API. Package or custom-scope selection may change application inclusion but may not delete saved application assessment, evidence, exception, inventory, integration, or turnover data. Browser local storage and session storage are not authoritative persistence. The Professional Services turnover document must be generated from the saved Solution Fit record by the registered server-side production builder and must fail closed when required turnover inputs are incomplete.

## SOLUTION FIT PRODUCT-SCOPE OWNERSHIP INVARIANT

Create Solution Fit and Edit Scope may define only the primary and optional additional Cloud Inventory products. ERP family/version, Standard Package or Custom Scope, application selection, custom applications, assessment, gaps, integrations, readiness, and handoff belong to the main Solution Fit workflow. Product-scope changes must preserve historical assessment and evidence, require acknowledgement before removing a product from active scope, and may not create a second operational source of truth.

## SOLUTION FIT CUSTOMER ISOLATION AND NAVIGATION INVARIANT

Solution Fit customer selection must use its dedicated authorization and discovery contract and must not grant or mutate general ROI customer authority. Switching customers must protect unsaved work, clear the prior customer's complete UI and AI context before authoritative loading, reject stale asynchronous responses, and use reload-safe navigation state. A customer without an ROI scenario remains eligible, and one customer's ERP, application, assessment, progress, evidence, record IDs, or coaching context may never appear in another customer's workspace.

## SOLUTION FIT STABLE IDENTITY INVARIANT

Every governed, custom, and preserved legacy application and every gap must have a stable server-persisted ID. A gap relates to an application only through `processId`; display name, product label, ERP label, group label, array index, and description are presentation metadata and may never be treated as relational identity. A unique legacy name may be backfilled, but an ambiguous legacy name must remain unassigned and visibly require review.

## SOLUTION FIT PRIMARY SE AUTHORITY INVARIANT

`handoffs.primary_se_id` is the sole active Primary Solution Engineer authority. The browser must use the governed assignment service and display the assigned user's server-derived name. JSON display strings, current-user fallback, customer ownership, and authorship may not satisfy readiness or imply assignment. Only active users with an effective Solution Engineer role are eligible, including legitimate multi-role users, and reassignment may not rewrite historical actors.

## SOLUTION FIT ERP EVIDENCE ISOLATION INVARIANT

When MEP is anywhere in active product scope, ERP family and ERP version must be configured together in the Product and application scope workflow. Derived compatibility fields must be synchronized from that authority. An explicit ERP-family change may deactivate the prior ERP scope and reset the active version, but must preserve the prior version, application IDs, assessments, validation, notes, gaps, and history. Matching display names across ERP families may never transfer customer evidence.

## SOLUTION FIT CLEAN INITIALIZATION AND ACTIVE-SCOPE INVARIANT

A new Solution Fit begins with no legacy generic process rows. Active application rows originate only from the governed catalog or a deliberate custom application. Meaningful pre-catalog rows remain explicitly unclassified until an intentional upgrade; no product provenance may be fabricated. Readiness, Christie context, customer outputs, and PS turnover use only the current active products, current ERP, current applications, current gaps, and authoritative Primary SE while preserved inactive history remains available to internal history controls.

## ATOMIC CUSTOMER WORKSPACE INVARIANT

Every asynchronous customer, scenario, Executive, Proposal, AI Help, Christie, Discovery, and output operation must be bound to the customer/scenario workspace generation that initiated it. Changing customer or scenario invalidates all earlier generations. A response from an invalidated generation may not update browser state, rendered content, AI memory, saved context, output bytes, or readiness presentation, even when the response succeeds after the switch.

## CLIENT/SERVER ROI PARITY INVARIANT

The browser and server must use ROI Model v2.8 through the shared ROI engine. A scenario save response must include the exact authoritative projection persisted by the server, and the browser must adopt that projection before presenting save success. A legacy model may not be silently saved through a v2.8 server projection; it requires the governed upgrade review and a deliberate new version.

## SOLUTION FIT COMPLETE READINESS INVARIANT

Solution Fit readiness must be computed from the saved active product/application assessments, General Inventory Configuration when applicable, required Professional Services turnover fields, resolved or accepted gap dispositions, stable application/gap identity, authoritative Primary SE, and clean saved state. A selected-application count or progress indicator must be recomputed from current state after every scope or assessment change. Unsaved or incomplete work may not display Ready to hand off.

## SIDE-EFFECT-FREE READ INVARIANT

Opening, switching to, or inspecting an existing record must not schedule an autosave, change governed fields, create a new version, write an audit event, or alter authorship. Suggested defaults and governed-data synchronization may be displayed during a read, but mutation requires an explicit authorized edit path followed by the normal authenticated save.

## BOUNDED AI CONTEXT INVARIANT

AI Help and Christie requests must use the active scenario/opportunity identity, have a bounded client deadline, and discard stale responses after a workspace change. AI state must be scoped to the exact opportunity rather than the browser session. A timeout or unavailable provider must produce a safe retry path and may never write governed application data.

## CANONICAL EXECUTIVE NARRATIVE INVARIANT

Why Change, Why Now, and Why Cloud Inventory must be persisted and resolved as one canonical Executive Narrative projection. Legacy field names remain compatibility mirrors only. Executive Web, PDF, Word, PowerPoint, Proposal Preview, Proposal PDF, and Proposal Word must consume the same Executive Value Story semantics; a presenter may format but may not select a competing narrative source or replace a present sibling with `To validate`.

## APPLICABLE QUESTIONNAIRE IDENTITY INVARIANT

Prospect questionnaire, internal Discovery, Prospect evidence review, and Impact Map must use the same governed applicability selector and stable question IDs whenever they represent the same customer discovery scope. Field Inventory visibility is determined once from the active scenario. A count may not hide an ID mismatch, and immutable historical answers remain readable without rewriting their submission.

## SERVER-CONFIRMED EVIDENCE STATE INVARIANT

Solution Fit upload completion means the server returned an ACTIVE attachment. That server response updates the authoritative visible evidence collection, the completed local item leaves the upload queue, and no upload action remains available without a READY or failed-retry item. In-flight upload is single-flight, completion is idempotent by attachment ID, and evidence counts derive only from server-confirmed ACTIVE attachments.

## CANONICAL SCENARIO FINANCIAL SUMMARY INVARIANT

Saved Scenarios and Compare must consume one null-preserving read-time financial summary over each saved scenario version. Compatibility aliases may interpret an existing authoritative legacy value but may not recompute ROI, upgrade the saved model, or turn an absent value into zero. The Calculator and saved outputs preserve explicit legacy model snapshots. Fixed-horizon NPV retains its own horizon and never fills a missing contract NPV. Incomplete historical detail remains internal and any reported driver trace must reconcile to the saved authority. ROI Model v2.8 remains the only calculation authority for current scenarios.

Saved Scenarios cards and their version history display monetary values in each saved record's currency, independently of the open Calculator. The summary endpoint supplies the currency on first load and after refresh.

## SOLUTION FIT CATALOG CLASSIFICATION AND LABEL INVARIANT

A governed package application and its persisted assessment share one catalog identity derived from product, ERP, group, and application name. A genuine customer-specific application retains its independent stable ID and classification. Presentation labels are composed from structured context with duplicate semantic tokens removed; labels and names are never relational identity.

## EXPLICIT CANONICAL NARRATIVE CLEAR INVARIANT

For Why Change, Why Now, and Why Cloud Inventory, an omitted PATCH property means preserve the saved canonical value; a present nonblank property means replace it; and a present blank or `null` property means persist an explicit canonical unestablished state. Once a canonical field exists, its intentional clear outranks every legacy mirror and mutable Discovery fallback. Presentation may resolve that unestablished state to `To validate`, but may not persist the presentation phrase or resurrect stale text. Save success may be shown only after the client adopts the server-returned canonical state.

## APPLICATION-NATIVE CUSTOMER-SPECIFIC APPLICATION INVARIANT

Customer-specific Solution Fit application creation must use an accessible application-owned dialog, not browser `prompt()`, `alert()`, or `confirm()`. Cancel and invalid input create nothing; accepted names are trimmed; repeat activation is single-flight; and the dialog closes only after authenticated server persistence succeeds. Every created row keeps an independent stable ID, a non-standard classification, and all assessment, gap, and evidence relationships across reload without changing governed Standard Package rows.

## PRIMARY SE DISPLAY COMPLETENESS INVARIANT

Every authorized Solution Fit surface must display the identity represented by authoritative `handoffs.primary_se_id`, even when that user is inactive or excluded from the current viewer's assignable option list. A disabled control may not translate a valid saved assignment into `Not Assigned`. Display completeness does not grant reassignment authority, broaden ROI access, or substitute the viewer's identity for the saved Primary SE.

## SERVER-OWNED EXECUTIVE OUTPUT MODEL INVARIANT

Every Executive Web, PDF, Word, PowerPoint, Proposal Preview, Proposal PDF, and Proposal Word representation must consume the same server-owned Executive output model semantics for the same saved scenario revision. The model owns canonical narrative precedence, Executive Value Story facts, readiness, scenario identity, narrative revision, story revision, and model revision. A browser presenter may format an accepted model, but it may not resolve legacy fields, Discovery evidence, editor contents, DOM text, storage state, or a second readiness request as a competing fact source.

## EXECUTIVE STALE-RESPONSE REJECTION INVARIANT

Each Executive model request must be bound to an exact customer/scenario workspace and monotonically increasing request generation. Starting a newer request invalidates and, where supported, cancels the older request. A response may render only when its generation, scenario identity, story identity, readiness identity, and revision metadata still match the active workspace. Network failure, malformed identity, superseded response, scenario switch, BFCache restore, visibility restoration, or cross-tab narrative revision must clear or revalidate prior presentation state and may never display an old Executive document as current.

## EXECUTIVE SAVE/RECONCILE INVARIANT

Opening an Executive or Proposal output is a side-effect-free read and may not persist editor state. A narrative save must return the canonical narrative projection and revision metadata produced by that write. The initiating client may report completed Executive View save only after it invalidates any prior output model, adopts the save response without overwriting a newer edit, refetches the current server model, and renders the accepted revision. Other tabs receive revision invalidation only; no browser message or cache becomes narrative authority.

## SOLUTION FIT PRESENTATION SYNCHRONIZATION INVARIANT

The saved Solution Fit is the sole authority for product, ERP, package, and application scope. After each successful scope save, the browser must adopt the server-returned normalized Solution Fit before deriving the header summary, application-scope body, and progress panel. Those presentations must use the same active-application selector and stable application identities. Scope saves are serialized so an older response cannot overwrite a newer edit; a failed save restores every presentation to the last server-confirmed state. No header-only business state, handler-specific text patch, arbitrary delay, or forced page reload may substitute for reconciliation.

## SERVER-OWNED JPP PROSPECT-LINK CAPABILITY INVARIANT

Joint Project Plan edit and prospect-link mutation authority is a server-owned capability represented by `canEditPlan`; `_mapReadOnly` is a rendering projection only. Share, rotate, revoke, replace, and equivalent prospect-link controls may be available only when `canEditPlan` is true and the existing saved-plan/share-readiness requirements are satisfied. Re-rendering, menu refresh, dirty/clean transitions, or output-readiness changes may never grant that capability. Every mutation route independently enforces the same owner-only authority and denied requests cause zero state change. Permitted read-only PDF/PPTX review access is a separate capability and must not be removed by prospect-link governance.

## POSTGRESQL DATE-ONLY BOUNDARY INVARIANT

Every PostgreSQL `DATE` column represents a calendar fact and must cross the database adapter as an exact `YYYY-MM-DD` string or `null`, never as a JavaScript `Date`, timestamp, localized date, or timezone-adjusted instant. API and domain code preserve that wire value. Browser and server outputs use the canonical strict date-only normalizer and formatter; output-specific string splitting, truncation, offset compensation, and direct `Date` stringification are prohibited. A permanent real-PostgreSQL integration test must prove the database-to-API contract and at least one production browser and file-output path.

## BUYER EVIDENCE PROPOSAL-ALIGNMENT INVARIANT

“Proposal aligns to value and criteria” is satisfied by qualifying criterion-specific Buyer Evidence under the stable `proposal_alignment` key. All governed strength, source, stakeholder, date, freshness, and customer-validation rules remain mandatory. A saved Cloud Inventory Proposal artifact may support the evidence trail, but it is neither required nor sufficient by itself to prove buyer alignment.

## BUYER EVIDENCE REQUIREMENT TRANSPARENCY INVARIANT

Every active Buyer Evidence criterion has exactly one server-owned proof type: `DERIVED`, `CUSTOMER_EVIDENCE`, or `HYBRID`. The authoritative server projection must expose the proof type, governed source, exact required fields, prerequisites, current source status, evidence status, exact blocking reasons, next action, and navigation target. The browser, Help, Christie, dashboards, and manager views consume that projection and may not recreate completion rules or hide a prerequisite. Derived requirements do not present redundant evidence forms. Hybrid requirements keep qualifying customer evidence and system prerequisites visibly separate. A seller-authored artifact may support context but may not be silently required or treated as customer proof unless the criterion contract expressly says so.

## BUYER EVIDENCE EXPLICIT SAVE AND REUSE INVARIANT

Buyer Evidence is saved one criterion at a time through the authorized server route. “Use recent evidence” is restricted to the current opportunity, provides prefill only, and never completes, applies, or reclassifies another criterion automatically. The user must review and explicitly save the target requirement. Customer confirmation remains an independent evidence attribute and may not be implied by the Save action. Completed requirements open as compact evidence summaries with an explicit Edit action. “Next incomplete requirement” remains within the current BuyCycle stage and never advances the opportunity.

## COMMERCIAL BUYER EVIDENCE INVARIANT

“Commercial scope agreed” is satisfied by current, strong, customer-confirmed, criterion-specific evidence containing the governed commercial term. A Proposal artifact is neither required nor sufficient. The Proposal remains the contextual source surface, but completion belongs to the `commercial` evidence record and its normal strength, stakeholder, source, date, freshness, and customer-confirmation rules.

## DEAL PORTFOLIO AUTHORITY INVARIANT

Sales Manager and My Deals use the same server-owned Deal Health projection. Authorization precedes deduplication and aggregation. The current saved scenario represents each stable opportunity base ID. Joint Project Plans follow their stable opportunity across versions. A legacy association that cannot be resolved uniquely must be shown as unresolved. Customer-owned sources retain their account scope.

## PORTFOLIO COACH AUTHORITY INVARIANT

Christie Portfolio Coach operates on the authenticated actor's authorized personal Deal Health projection. Saved facts and application-derived risk, readiness, ranking, dates and amounts remain authoritative. The provider may select only supported advisory actions. Provider and browser content cannot supply factual assertions, eligible source identifiers, permissions, or business mutations.

Coaching and source lookup recheck the actor, session and current saved revision. Source navigation honors the original workflow's access and read-only boundaries. Requests run only after an explicit user action. Planner output is advisory and never creates a task, notification, customer commitment or data change. Real provider evidence is required for provider-quality certification.

Explicit closing windows constrain the full authorized active portfolio before recommendation selection, and their scoped results remain separate from overall portfolio totals. A named reference resolves only inside the authorized personal portfolio. Absent, inaccessible and deleted names produce the same clarification. Source navigation requires a revision- and session-bound proof for the action actually supplied in the response.
