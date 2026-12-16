"""Run UI1 certification on an isolated GitHub runner; never deploy."""
import hashlib
import json
import os
from pathlib import Path
import shutil
import subprocess
from urllib.parse import urlparse, urlunparse

ROOT = Path(__file__).resolve().parents[1]
EVIDENCE = ROOT / "certification/ui1/ci-results"
EVIDENCE.mkdir(parents=True, exist_ok=True)
TEMP = Path(os.environ["RUNNER_TEMP"])
BASE = "a7ac3f6aa3c59e6432b5abf53fe7632b8fcb13e0"
CONTROL = urlparse(os.environ["DATABASE_URL"])
assert CONTROL.hostname in {"127.0.0.1", "localhost"}
assert CONTROL.path.endswith("_test") and os.environ["NODE_ENV"] == "test"
CHROME = shutil.which("google-chrome") or shutil.which("google-chrome-stable")
assert CHROME, "Installed Google Chrome is required"
ENV = os.environ.copy()
ENV.update(CHROME_PATH=CHROME,
           MY_DEALS_PLAYWRIGHT=str(TEMP / "ui1-browser-tools/node_modules/playwright"))
for key in list(ENV):
    if key.startswith("R2_") or key == "ANTHROPIC_API_KEY":
        ENV.pop(key)
RUNS = []


def database(name):
    assert name.startswith("ui1_") and name.endswith("_test")
    assert all(c.isalnum() or c == "_" for c in name)
    subprocess.run(["psql", urlunparse(CONTROL), "-v", "ON_ERROR_STOP=1",
                    "-c", 'CREATE DATABASE "' + name + '"'], check=True,
                   stdout=subprocess.DEVNULL)
    return urlunparse(CONTROL._replace(path="/" + name))


def run(label, source, command, db=None, extra=None, expected_failure=False):
    print("Starting " + label, flush=True)
    env = ENV.copy()
    if db:
        env["DATABASE_URL"] = database(db)
    out = EVIDENCE / label
    out.mkdir(exist_ok=True)
    env.update(RC4_BROWSER_OUTPUT=str(out), RC4_CHRISTIE_OUTPUT=str(out))
    env.update(extra or {})
    with (EVIDENCE / (label + ".log")).open("w") as log:
        result = subprocess.run(command, cwd=source, env=env,
                                stdout=log, stderr=subprocess.STDOUT)
    RUNS.append({"name": label, "command": command, "exitCode": result.returncode})
    print(label + ": exit " + str(result.returncode), flush=True)
    if not expected_failure:
        assert result.returncode == 0, label + " failed; inspect its captured log"
    return out


def main():
    assert subprocess.check_output(["node", "--version"], text=True).strip() == "v22.22.0"
    parent = TEMP / "ui1-exact-parent"
    subprocess.run(["git", "worktree", "add", "--detach", str(parent), BASE],
                   cwd=ROOT, check=True)
    manifest = json.loads((ROOT / "certification/ui1/parent-file-hashes.json").read_text())
    assert manifest["deployedCommit"] == BASE
    allowed = {
        "rc4-baseline.log", "rc4-coach-expanded.log", "rc4-coach.log",
        "rc4-core-isolated.log", "rc4-core.log", "rc4-governance.log",
        "rc4-npm-test.log", "rc4-output-paths.log", "rc4-parent-core.log",
        "rc4-parent-npm-test.log", "rc4-parent-roi.log", "rc4-roi-engine.log",
        "rc4-unit.log",
    }
    restored = []
    for entry in manifest["files"]:
        relative = Path(entry["path"])
        assert not relative.is_absolute() and ".." not in relative.parts
        target = parent / relative
        if not target.exists():
            assert relative.parent.as_posix() == "certification/portfolio-rc4"
            assert relative.name in allowed, "Unexpected parent omission: " + str(relative)
            assert hashlib.sha256((ROOT / relative).read_bytes()).hexdigest() == entry["sha256"]
            target.parent.mkdir(parents=True, exist_ok=True)
            shutil.copyfile(ROOT / relative, target)
            restored.append(str(relative))
        assert hashlib.sha256(target.read_bytes()).hexdigest() == entry["sha256"], str(relative)
    (EVIDENCE / "parent-comparison.json").write_text(json.dumps({
        "deployedCommit": BASE, "archiveSha256": manifest["archiveSha256"],
        "matchingArchiveFiles": len(manifest["files"]),
        "restoredHistoricalLogs": restored, "unexpectedDifferences": []}, indent=2))
    # This is the only parent test source replacement, after verifying its files.
    shutil.copyfile(ROOT / "test/rc4-calculator-browser.cjs",
                    parent / "test/rc4-calculator-browser.cjs")
    run("parent-dependencies", parent, ["npm", "ci", "--omit=dev", "--no-audit", "--no-fund"])
    tour_failures = []
    parent_dispositions = []
    cases = ["UI1-tour-pointer-1440x1000", "UI1-tour-pointer-1280x800",
             "UI1-tour-pointer-390x844", "UI1-currency-GBP"]
    for index, case in enumerate(cases):
        out = run("parent-" + case, parent, ["node", "test/rc4-calculator-browser.cjs"],
                  "ui1_parent_" + str(index) + "_test",
                  {"RC4_CALCULATOR_CASE": case}, expected_failure=True)
        result = json.loads((out / "calculator-browser-results.json").read_text())
        assert result["skipped"] == 0 and len(result["results"]) == 1, "Parent browser did not execute"
        error = result["results"][0].get("error", "")
        if case.startswith("UI1-tour-pointer") and result["failed"]:
            if '"reachable":false' in error:
                tour_failures.append(case)
                parent_dispositions.append({"case": case, "obstructionReproduced": True})
            elif "next.evaluate" in error and "document.activeElement===el" in error:
                parent_dispositions.append({"case": case, "obstructionReproduced": False,
                                            "laterFailure": "Known Next keyboard-focus loss"})
            else:
                # The tour case also checks GBP labels after reload. A known
                # currency failure there must not be counted as an obstruction.
                assert error.lstrip().startswith('["$"'), "Unexpected parent failure: " + error
                parent_dispositions.append({"case": case, "obstructionReproduced": False,
                                            "laterFailure": "Known GBP affix defect"})
        elif case.startswith("UI1-tour-pointer"):
            parent_dispositions.append({"case": case, "obstructionReproduced": False})
        if case == "UI1-currency-GBP":
            assert result["failed"] == 1 and "$" in error, "GBP defect was not reproduced"
    (EVIDENCE / "parent-negative-controls.json").write_text(json.dumps(parent_dispositions, indent=2))
    assert tour_failures, "Tour overlap was not reproduced; obtain the reported viewport"
    run("full-release-gates", ROOT, ["npm", "run", "release:gates"], "ui1_gates_test")
    gates = json.loads((ROOT / "RELEASE_GATE_RESULTS_v6.9.57.json").read_text())
    assert gates["summary"]["passed"] and not gates["summary"]["failedGates"]
    pg = json.loads((ROOT / "POSTGRES_INTEGRATION_RESULTS_v6.9.57.json").read_text())
    assert pg["result"] == "PASS" and pg["passed"] == 83
    assert not any(pg[k] for k in ["failed", "cancelled", "skipped", "notTested"])
    outputs = json.loads((ROOT / "OUTPUT_RUNTIME_RESULTS_v6.9.57.json").read_text())["results"]
    assert len(outputs) == 29 and all(r["executed"] and r["passed"] and r["artifactValidated"] for r in outputs)
    failures = []
    for label, script, db, filename, expected in [
        ("calculator", "test/rc4-calculator-browser.cjs", "ui1_calculator_test", "calculator-browser-results.json", 22),
        ("christie", "test/rc4-christie-browser.cjs", "ui1_christie_test", "christie-role-fallback-results.json", 25),
    ]:
        # Collect both independent matrices even when the first one fails.
        # The final assertion remains strict: all 47 cases must pass.
        out = run(label, ROOT, ["node", script], db, expected_failure=True)
        result = json.loads((out / filename).read_text())
        if RUNS[-1]["exitCode"] or result["passed"] != expected or result["failed"] or result["skipped"]:
            failures.append({"matrix": label, "passed": result["passed"],
                             "failed": result["failed"], "skipped": result["skipped"]})
    assert not failures, json.dumps(failures)


try:
    main()
finally:
    (EVIDENCE / "commands.json").write_text(json.dumps({
        "commit": subprocess.check_output(["git", "rev-parse", "HEAD"], cwd=ROOT, text=True).strip(),
        "chrome": subprocess.check_output([CHROME, "--version"], text=True).strip(),
        "commands": RUNS,
        "liveProviderAndIsolatedR2": "NOT TESTED; credentials were not supplied",
        "reportedProductionViewport": "Not supplied; built-in viewports only"}, indent=2))
