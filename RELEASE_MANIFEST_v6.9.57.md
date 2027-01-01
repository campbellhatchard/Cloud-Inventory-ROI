# v6.9.57-BL4 corrective candidate

Parent archive: `cloud-inventory-roi-v6.9.57-UI5-render-ready.zip`

Parent SHA-256: `933B2E94F4F6719FD1BD21A778A2B15E7BCC268C14E8FCACDF18CF48FEFBD62F`

Product Owner-reported UI5 Render commit: `47e8bee3392b609064cb7b78a700eb61120baf40`. BL4-001 only; BL4-002 verification only unless reproduced. Application version 6.9.57, ROI Model 28, 46 migrations, existing brand, knowledge, Christie and Render configuration retained. Product Owner controls deployment and classification.

---

# v6.9.57-UI5 corrective package

- Parent archive `cloud-inventory-roi-v6.9.57-UI4-render-ready.zip`
- Parent SHA-256 `933A90E1463326EECC650D16D14E8F40CA476004E10E6E123B935A1E4F80979A`
- Parent Render commit `a9dd2ea3788a1a2031d059596f264d3ee8baf6e7`

UI5 corrects workspace restoration following a successful Calculator save. Application version 6.9.57 and ROI Model v2.8 continue.

---

# v6.9.57-UI4 corrective package

- Parent archive `cloud-inventory-roi-v6.9.57-UI3-render-ready.zip`
- Parent SHA-256 `9B5476E047407B89046FAD6A39170D942E3E05F009628AC518A8E166946D0F8E`
- Parent Render commit `84279924bed9062c4b60cef6bfc9269cde15dca5`

UI4 preserves saved legacy financial results and distinguishes fixed-horizon NPV from contract NPV. Application version 6.9.57 and ROI model 28 continue.

---

# v6.9.57-UI3 corrective package

- Parent archive `cloud-inventory-roi-v6.9.57-UI2-render-ready.zip`
- Parent SHA-256 `D60366B6C5EF248BDE9C737921A7E66FE7845B44987EB39B3D1A3C1DA69A77D4`
- Parent commit `34b4cb009c3d689ed6a8889d2657bfc1a02053a4`

UI3 corrects the download filename for Professional Services Turnover ZIPs and currency presentation in Saved Scenarios. Application version 6.9.57 and ROI Model v2.8 (28) continue.

---

# v6.9.57-UI2 corrective package

- Parent archive `cloud-inventory-roi-v6.9.57-UI1-render-ready.zip`
- Parent SHA-256 `260BF7921437D88672E827AA1282A6143C84B7D532900BE7122BDBC51770CF93`
- Parent commit `fcc6c4cefca841788a3d4a4258102610aaf52140`

The UI2 packaging identifier distinguishes the saved ROI model explanation correction. Application version 6.9.57 and ROI model version 28 continue. Earlier release records follow.

---

# v6.9.57-UI1 local certification

The supplied UI1 candidate and the approved Rep Confirmed key casts passed mandatory local checks. See [local certification](certification/ui1/rep-confirm-local/UI1_REP_CONFIRMED_LOCAL_CERTIFICATION.md) and the current machine evidence in the archive root. The earlier candidate status below is historical. Deployment and live Render validation remain with the Product Owner.

---
# v6.9.57-UI1 corrective candidate (not certified)
Parent archive: `cloud-inventory-roi-v6.9.57-render-ready(1).zip` (provided final ZIP).
Parent SHA-256: `9D07933389FD04E96E58F493A4E48979F07FF88AB8C7889AFC687E8DEB98841F`.
Archive revision d44a5a68034be8bd8dd91470708c31efdb474cc7 (ZIP comment); Render commit reported a7ac3f6aa3c59e6432b5abf53fe7632b8fcb13e0; tree equivalence NOT TESTED. App version remains 6.9.57, UI1 asset cache marker; 46 migrations, model 28 and lockfile unchanged. Only calculator help-tour/save reminder layout and currency presentation are changed in production. SE-only users retain separate cross-account Solution Fit authority without general ROI/customer access. No production deployment performed. Original final manifest preserved below.

# Cloud Inventory ROI v6.9.57 final local certification

Parent archive: `cloud-inventory-roi-v6.9.57-RC4-render-ready.zip`

Parent SHA-256: `4D2645B7656505ABA89096399D90B54DBF7315CD76B915C7D151910B5F477F0E`

Final archive: `cloud-inventory-roi-v6.9.57-render-ready.zip`. Application version 6.9.57, Node 22.22.0, 46 migrations, ROI Model v2.8 (28), Brand System 1.0, Application Knowledge 1.0 and Christie Persona 1.0. The final report records each result and any outstanding provider or permissions checks. The Product Owner controls deployment and production classification.

## RC4 manifest (historical)

Parent archive: `cloud-inventory-roi-v6.9.57-RC3-render-ready.zip`

Parent SHA-256: `92D5589E5DD0CB391F57391177A26F0F9E4C890A95BFDD2CE0D1BD9DEA20A003`

Corrective source candidate: `cloud-inventory-roi-v6.9.57-RC4-render-ready.zip`. RC3 archive source revision and reported deployment commit differ; see release-lineage.json and corrective certification report. Application version 6.9.57 remains; 46 migrations, Node 22.22.0 target, lockfile, ROI Model 28, all protected authorities and Render configuration preserved. Corrected formatted-input save and Save now; Sales Leader-only design is separate. Candidate must complete local browser/DB certification before Render deployment. See RC4_CORRECTIVE_CERTIFICATION_REPORT_v6.9.57.md.

## Previous RC3 manifest (historical)
# Cloud Inventory ROI v6.9.57-RC3

Parent archive: `cloud-inventory-roi-v6.9.56-render-ready.zip`

Parent SHA-256: `E4A1D2A4361FDF462BDEE6A999CE5D7C3C1F8E0979F02788EDF562457C4750F1`

Corrective predecessor: `cloud-inventory-roi-v6.9.57-corrective-render-ready.zip` (RC2), SHA-256 `FDCB51229E52125B15BC800A1DA85D87644CB83FC395FD044186E4D90C28EFD7`. The original v6.9.57 reports and the RC2 evidence remain available under `certification/`.

Node 22.22.0, existing package lock, PostgreSQL migrations through 046. ROI Model v2.8 (28), Brand System 1.0, Application Knowledge 1.0 and Christie Persona 1.0.

RC3 retains application version 6.9.57 and the RC2 closing-window and named-opportunity corrections. It requests Anthropic structured output for Christie Portfolio Coach and logs sanitized validation outcomes. Changes leave the existing ROI engine, access controls, migrations, dependency lock and Render configuration intact.

The asset marker is `portfolio-coach.js?v=6.9.57-rc3`. Use the archive checksum and the deployed Git commit to confirm the candidate. See the RC3 provider report for acceptance and Render verification.

## ROI1 candidate parent (certification pending)

Parent archive: `cloud-inventory-roi-v6.9.57-BL4-render-ready.zip`

SHA-256: `917EF811B50CB518175D63F520A8A7076411501BDFDDFA3C8DAB717903D7E9CC`

Reported deployed BL4 commit: `71d75ccb83b818ef1f450cf56dc24c34ef9e7094`. ZIP import is the source authority.

### ROI1 local gate closeout
The candidate preserves application 6.9.57, ROI Model v2.8, the lockfile and all 46 migrations. See ROI-INTEGRITY-001_REGRESSION_REPORT_v6.9.57-ROI1.md and ROI1_GATE_CLOSEOUT.json. All 40 mandatory local gates passed across documented attempts (872 application tests, 84 PostgreSQL integration tests, 30 active/inactive output runtime checks; zero final failures, skips or unexecuted required checks). The release runner's original failed full-suite result is retained; the complete independently executed full-suite rerun superseded it. Optional R2 infrastructure and live Render/Anthropic retests are not tested on ROI1. Product Owner deployment and exact-revision live acceptance are required.
