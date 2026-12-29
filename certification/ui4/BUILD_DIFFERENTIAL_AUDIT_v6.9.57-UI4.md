# UI4 corrective scope

The only source baseline was the verified `cloud-inventory-roi-v6.9.57-UI3-render-ready.zip`, SHA-256 `9B5476E047407B89046FAD6A39170D942E3E05F009628AC518A8E166946D0F8E`. Its extracted source tree was `6006bd32ba9526d7fa95a9a0d1aa82ebcf212d31`. The related UI3 Render deployment ran commit `84279924bed9062c4b60cef6bfc9269cde15dca5`.

| Authority | UI4 behavior |
| --- | --- |
| Saved scenario with an explicit pre-v2.8 model marker | The saved financial summary supplies original amounts, separates NPV horizons, and keeps missing values unavailable. A recorded zero remains zero. |
| Calculator, Saved Scenarios, Version History, Compare, and CRM note | The legacy summary supplies saved results in scenario currency. Sensitivity points to the explicit v2.8 preview for legacy records. |
| Executive and ROI reports and exports | The canonical Executive story supplies the stored amounts to the applicable Web, PDF, Word, and PowerPoint outputs. Unreconciled historical drivers and missing contract schedules stay unavailable. Existing readiness gates keep those cases internal. |
| Current cases | The existing v2.8 model calculates Executive and report economics. Standard Calculator save and upgrade flows continue to use the existing engine. |

Round One v1 had $1,335,600 annual benefit, $684,495 first-year benefit, three-year NPV of −$221,225,153.3057851 and five-year NPV of −$336,837,748.073902. Its saved record had no contract NPV or explicit contract term. UI4 displays the stored horizons under their own labels and requires a recorded contract metric to show a contract result.

The ROI engine, database migrations, package lock, deployment configuration, Christie provider, and R2 storage implementation are inherited. The separate narrative autosave observation from the UI3 investigation is outside this financial correction. UI4 applies its authority rule to explicitly versioned legacy records. Unversioned records would require separate evidence of the model used.
