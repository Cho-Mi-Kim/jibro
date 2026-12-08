"""Exercise the production ledger and Compose entrypoint with two disposable web images."""
import json
from pathlib import Path
import subprocess
import sys
import tempfile
from uuid import uuid4
from package_release import stamp_web


def run(*args, cwd, capture=False):
    return subprocess.run(list(args), cwd=cwd, check=True, text=True,
                          stdout=subprocess.PIPE if capture else None).stdout


def verify():
    script = Path(__file__).with_name("production_deployments.py").resolve()
    with tempfile.TemporaryDirectory() as directory:
        root = Path(directory)
        name = "jibro-measure-" + uuid4().hex[:12]
        (root / "compose.production.yaml").write_text(
            f"name: {name}\n"
            'services:\n  web:\n    image: ${WEB_IMAGE}\n'
            '    healthcheck:\n      test: ["CMD", "true"]\n      interval: 1s\n      timeout: 1s\n      retries: 5\n')
        (root / ".dockerignore").write_text("*\n!index.html\n")
        (root / "Dockerfile").write_text("FROM busybox:1.37\nCOPY index.html /usr/share/nginx/html/index.html\nCMD [\"sleep\",\"600\"]\n")
        cli = [sys.executable, str(script), "--database", str(root / "ledger.sqlite3")]
        images = []
        versions = []
        compose = ["docker", "compose", "--env-file", ".env", "-f", "compose.production.yaml"]
        try:
            for label in ("one", "two"):
                # Build only the immutable artifact being exercised into each image.
                web = root / "web"
                web.mkdir(exist_ok=True)
                (web / "index.html").write_text(f"<head></head><body>{label}</body>")
                versions.append(stamp_web(web))
                (root / "index.html").write_bytes((web / "index.html").read_bytes())
                tag = f"{name}:{label}"
                run("docker", "build", "-t", tag, ".", cwd=root)
                images.append(run("docker", "image", "inspect", "-f", "{{.Id}}", tag, cwd=root, capture=True).strip())
                (root / ".env").write_text("WEB_IMAGE=" + images[-1] + "\n")
                run(*cli, "deploy", "--id", label, "--deploy-dir", ".", "web", cwd=root)
            (root / ".env").write_text("WEB_IMAGE=" + images[0] + "\n")
            for _ in range(2):
                run(*cli, "rollback", "--id", "restore-one", "--deploy-dir", ".", "web", cwd=root)
            report = json.loads(run(*cli, "report", cwd=root, capture=True))
            assert (report["deployments"], report["reverted"], report["rollbackPercent"]) == (2, 1, 50)
            restored = {r["version"]: r["reverted"] for r in report["byVersion"]}
            assert restored == {versions[0]: 0, versions[1]: 1}
            print(json.dumps(report))
        finally:
            if (root / ".env").exists():
                run(*compose, "down", cwd=root)
            for tag in ("one", "two"):
                subprocess.run(["docker", "image", "rm", f"{name}:{tag}"], cwd=root, capture_output=True)


if __name__ == "__main__":
    verify()
