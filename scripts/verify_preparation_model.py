"""Check the preparation model and render its operator view with pstack."""

import argparse
import hashlib
import os
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile
import urllib.request

ROOT = Path(__file__).resolve().parents[1]
MODEL = ROOT / "verification/preparation"
JAR_URL = "https://github.com/tlaplus/tlaplus/releases/download/v1.7.4/tla2tools.jar"
JAR_SHA256 = "936a262061c914694dfd669a543be24573c45d5aa0ff20a8b96b23d01e050e88"


def tlc_jar():
    jar = ROOT / ".tools/tla/tla2tools.jar"
    if jar.exists() and hashlib.sha256(jar.read_bytes()).hexdigest() == JAR_SHA256:
        return jar
    with urllib.request.urlopen(JAR_URL, timeout=60) as response:
        data = response.read()
    if hashlib.sha256(data).hexdigest() != JAR_SHA256:
        raise ValueError("Unexpected SHA-256 for TLA+ tools 1.7.4")
    jar.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.NamedTemporaryFile(dir=jar.parent, delete=False) as tmp:
        tmp.write(data)
    Path(tmp.name).replace(jar)
    return jar


def check(jar, spec, out, name, violation=None):
    with tempfile.TemporaryDirectory() as tmp:
        directory = Path(tmp)
        (directory / "Preparation.tla").write_text(spec, encoding="utf-8")
        shutil.copyfile(MODEL / "Full.cfg", directory / "Full.cfg")
        run = subprocess.run(
            ["java", "-XX:+UseParallelGC", "-cp", str(jar), "tlc2.TLC",
             "-workers", "1", "-config", "Full.cfg", "Preparation"],
            cwd=directory, stdout=subprocess.PIPE, stderr=subprocess.STDOUT,
        )
    (out / (name + ".txt")).write_bytes(run.stdout)
    log = run.stdout.decode("utf-8", errors="replace")
    if violation:
        passed = run.returncode != 0 and any(
            f"Error: {kind} {violation} is violated" in log for kind in ("Invariant", "Action property")
        )
    else:
        passed = run.returncode == 0 and "No error has been found" in log
    if not passed:
        sys.exit(f"{name}: unexpected TLC result\n{log}")
    print(name, violation or next(line for line in log.splitlines() if "states left on queue" in line))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--statechart", type=Path, default=ROOT / ".agents/skills/statechart")
    cli = (parser.parse_args().statechart / "scripts/statechart.ts").resolve()
    if not cli.is_file():
        sys.exit("Install the pinned pstack skill as described in verification/preparation/README.md.")
    jar = tlc_jar()
    evidence = ROOT / ".tools/verification/preparation-model"
    evidence.mkdir(parents=True, exist_ok=True)
    out = Path(tempfile.mkdtemp(prefix="run-", dir=evidence))
    print(out, flush=True)
    spec = (MODEL / "Preparation.tla").read_text(encoding="utf-8")
    check(jar, spec, out, "full")

    # Each control changes one transition in a throwaway copy of the specification.
    controls = [
        ("one-time-write", "OnlyExplicitSave",
         r"UNCHANGED <<owner, saved, confirmed, hint, reading, late>>" + "\nFinish",
         r"saved' = [saved EXCEPT ![owner] = Visible] /\ UNCHANGED <<owner, confirmed, hint, reading, late>>" + "\nFinish"),
        ("save-on-exit", "OnlyExplicitSave", "UNCHANGED <<saved, confirmed>>\nLeave",
         r"""UNCHANGED confirmed
            /\ saved' = IF page = "preparation" /\ draft # 0
                        THEN [saved EXCEPT ![owner] = draft] ELSE saved
Leave"""),
        ("stale-result", "StaleIsInert", r"/\ UNCHANGED ui",
         r"""/\ IF late.kind = "evaluate" /\ late.source = owner /\ page = "waiting"
                     THEN page' = "result" ELSE page' = page
               /\ UNCHANGED <<owner, draft, hint, reading>>"""),
    ]
    for name, rule, old, new in controls:
        if spec.count(old) != 1:
            sys.exit(f"Update the control for {name} to match the specification.")
        check(jar, spec.replace(old, new), out, name, rule)

    subprocess.run(
        ["node", str(cli), str(MODEL / "Preparation.tla"), "--config", str(MODEL / "Chart.cfg"),
         "--view", str(MODEL / "view.mjs"), "--out", str(out / "chart")],
        env={**os.environ, "TLA2TOOLS": str(jar)}, check=True,
    )
    if not (out / "chart/chart.mmd").is_file():
        sys.exit("pstack did not produce a chart. Review chart/report.md.")


if __name__ == "__main__":
    main()
