"""Verify one release ZIP and exercise its web bundle and bootJar together."""

import argparse
import hashlib
import json
import os
import re
from pathlib import Path, PureWindowsPath
import shutil
import subprocess
import tempfile
import zipfile

ROOT = Path(__file__).resolve().parents[2]


def unpack(archive, target, expected_head):
    manifest = json.loads(archive.read("manifest.json"))
    hashes = manifest["sha256"]
    if expected_head and manifest["sourceHead"] != expected_head:
        raise ValueError("Release manifest does not match the requested commit")
    names = archive.namelist()
    if len(names) != len(set(names)) or set(names) != set(hashes) | {"manifest.json"}:
        raise ValueError("Archive contents do not match the manifest")
    if not {"frontend/index.html", "backend/app.jar"}.issubset(hashes):
        raise ValueError("Missing frontend or backend entry point")
    for name, digest in hashes.items():
        if PureWindowsPath(name).anchor or "\\" in name or any(part in ("", ".", "..") for part in name.split("/")):
            raise ValueError("Invalid package path")
        dest = target / name
        dest.parent.mkdir(parents=True, exist_ok=True)
        with archive.open(name) as source, dest.open("xb") as out:
            shutil.copyfileobj(source, out)
        with dest.open("rb") as source:
            if hashlib.file_digest(source, "sha256").hexdigest() != digest:
                raise ValueError(f"Package checksum mismatch: {name}")
    if "webVersion" in manifest:
        version = manifest["webVersion"]
        if not isinstance(version, str) or not re.fullmatch(r"w[0-9a-f]{32}", version):
            raise ValueError("Invalid web version in manifest")
        tag = f'<meta name="jibro-web-version" content="{version}">'.encode()
        if (target / "frontend/index.html").read_bytes().count(tag) != 1:
            raise ValueError("Web entry point does not match the manifest web version")
    return manifest


def verify(candidate, expected_head=None):
    evidence_root = ROOT / ".tools" / "verification"
    evidence_root.mkdir(parents=True, exist_ok=True)
    evidence = Path(tempfile.mkdtemp(prefix="release-candidate-", dir=evidence_root))
    replay = ["python", "scripts/ops/verify_release_candidate.py", candidate.name]
    if expected_head:
        replay.extend(["--expect-head", expected_head])
    report = {"status": "failed", "archive": candidate.name, "stage": "manifest", "replay": replay}
    print(f"Release evidence: {evidence}", flush=True)
    try:
        with tempfile.TemporaryDirectory(prefix="jibro-release-") as temporary:
            bundle = Path(temporary)
            with candidate.open("rb") as file:
                report["archiveSHA256"] = hashlib.file_digest(file, "sha256").hexdigest()
                file.seek(0)
                with zipfile.ZipFile(file) as archive:
                    manifest = unpack(archive, bundle, expected_head)
            report.update(sourceHead=manifest["sourceHead"], workingTreeDirty=manifest["workingTreeDirty"],
                          verifiedFileCount=len(manifest["sha256"]), stage="browser")
            subprocess.run(
                ["node", "scripts/verify-preparation.mjs", str(bundle / "backend/app.jar"), str(bundle / "frontend")],
                cwd=ROOT / "frontend", env={**os.environ, "JIBRO_VERIFY_EVIDENCE": str(evidence)}, check=True,
            )
            browser = json.loads((evidence / "result.json").read_text(encoding="utf-8"))
            hashes = manifest["sha256"]
            if (browser["status"] != "passed" or browser["jarSHA256"] != hashes["backend/app.jar"]
                    or browser["servedIndexSHA256"] != hashes["frontend/index.html"]):
                raise ValueError("Browser evidence does not match the packaged app")
            report.update(stage="completed", status="passed")
    except Exception as failure:
        report["error"] = str(failure)
        raise
    finally:
        (evidence / "release-candidate.json").write_text(json.dumps(report, indent=2), encoding="utf-8")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("candidate", type=Path)
    parser.add_argument("--expect-head", help="Require the manifest to identify this Git commit")
    args = parser.parse_args()
    verify(args.candidate, args.expect_head)
