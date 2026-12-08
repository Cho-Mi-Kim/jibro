"""Apply or reconcile a Compose image transition and report observed production rollbacks."""
import argparse
from contextlib import closing
from datetime import datetime, timedelta, timezone
import io
import json
from pathlib import Path
import re
import sqlite3
import subprocess
import tarfile

SERVICES = ("backend", "web")
DB = "/var/lib/jibro/deployments.sqlite3"


def digest(ref):
    value = ref.rsplit("@", 1)[-1]
    if not re.fullmatch(r"sha256:[0-9a-f]{64}", value):
        raise ValueError("Expected an immutable image digest")
    return value


class Compose:
    def __init__(self, directory):
        self.command = ["docker", "compose", "--env-file", str(directory / ".env"),
                        "-f", str(directory / "compose.production.yaml")]

    def desired(self, service):
        config = subprocess.check_output(self.command + ["config", "--no-env-resolution", "--format", "json", service])
        return digest(json.loads(config)["services"][service]["image"])

    def observe(self, service):
        container = subprocess.check_output(self.command + ["ps", "--all", "-q", service], text=True).strip()
        if not container:
            return None
        fields = subprocess.check_output(["docker", "inspect", "--format",
            "{{.Config.Image}} {{.State.StartedAt}} {{if .State.Health}}{{.State.Health.Status}}{{end}}", container], text=True).split()
        if fields[1].startswith("0001-"):
            return None
        image = digest(fields[0])
        version = None
        if service == "web":
            # Old packages have no web-version stamp. Use their image digest in the ledger.
            cp = subprocess.run(["docker", "cp", container + ":/usr/share/nginx/html/index.html", "-"],
                                capture_output=True, check=True)
            with tarfile.open(fileobj=io.BytesIO(cp.stdout)) as archive:
                index = archive.extractfile("index.html").read()
            match = re.search(rb'<meta name="jibro-web-version" content="(w[0-9a-f]{32})"', index)
            if match:
                version = match[1].decode()
        return {"image": image, "version": version, "healthy": fields[2:] == ["healthy"]}

    def up(self, services):
        return subprocess.run(self.command + ["up", "-d", "--no-deps", "--wait", "--wait-timeout", "180", *services]).returncode


def schema(db):
    db.executescript("""
        CREATE TABLE IF NOT EXISTS operation(
            id TEXT PRIMARY KEY, kind TEXT NOT NULL, target TEXT NOT NULL, started TEXT NOT NULL,
            finished TEXT, before_state TEXT NOT NULL, after_state TEXT, exit_code INTEGER);
        CREATE UNIQUE INDEX IF NOT EXISTS one_pending ON operation((1)) WHERE finished IS NULL;
        CREATE TABLE IF NOT EXISTS lineage(service TEXT, step INTEGER, image TEXT, creator TEXT,
                                           PRIMARY KEY(service, step));
        CREATE TABLE IF NOT EXISTS change_record(operation_id TEXT, service TEXT, image TEXT,
            version TEXT, reverted_id TEXT, PRIMARY KEY(operation_id, service));
    """)


def image(state):
    return state["image"] if state else None


def now():
    return datetime.now(timezone.utc).isoformat(timespec="seconds")


def rollout(db, system, op, kind, services, reconcile=False):
    if not re.fullmatch(r"[A-Za-z0-9][A-Za-z0-9._-]{0,95}", op):
        raise ValueError("Invalid deployment ID")
    services = sorted(set(services))
    target = {} if reconcile else {s: system.desired(s) for s in services}
    with db:
        db.execute("BEGIN IMMEDIATE")
        row = db.execute("SELECT kind,target,before_state,finished,exit_code FROM operation WHERE id=?", (op,)).fetchone()
        if row:
            planned = json.loads(row[1])
            if kind != row[0] or sorted(planned) != services or (not reconcile and target != planned):
                raise ValueError("This deployment ID already has a different intent")
            target = planned
            if row[3]:
                return row[4]
            before = json.loads(row[2])
        else:
            if reconcile:
                raise ValueError("No pending operation with that ID")
            if db.execute("SELECT 1 FROM operation WHERE finished IS NULL").fetchone():
                raise ValueError("Reconcile the pending deployment before starting another")
            before = {s: system.observe(s) for s in services}
            for s in services:
                last = db.execute("SELECT image FROM lineage WHERE service=? ORDER BY step DESC LIMIT 1", (s,)).fetchone()
                observed = image(before[s])
                if last and last[0] != observed:
                    raise ValueError(f"Untracked {s} image change; inspect the production history")
                if not last and observed:
                    db.execute("INSERT INTO lineage VALUES(?,0,?,NULL)", (s, observed))
                if kind == "rollback" and target[s] != observed and not db.execute(
                        "SELECT 1 FROM lineage WHERE service=? AND image=?", (s, target[s])).fetchone():
                    raise ValueError(f"Unknown rollback target for {s}")
            db.execute("INSERT INTO operation(id,kind,target,started,before_state) VALUES(?,?,?,?,?)",
                       (op, kind, json.dumps(target, sort_keys=True), now(), json.dumps(before)))
    with db:
        db.execute("BEGIN IMMEDIATE")
        finished, result = db.execute("SELECT finished,exit_code FROM operation WHERE id=?", (op,)).fetchone()
        if finished:
            return result
        current = {s: system.observe(s) for s in services}
        for s in services:
            if image(current[s]) not in (image(before[s]), target[s]):
                raise ValueError(f"Unexpected {s} image during activation")
        code = 0 if reconcile else system.up(services)
        after = {s: system.observe(s) for s in services}
        for s in services:
            actual = image(after[s])
            if actual not in (target[s], image(before[s])):
                raise ValueError(f"Inspect {s} and reconcile the pending deployment")
            if actual != target[s] or not (after[s] and after[s]["healthy"]):
                code = code or 1
            if actual == image(before[s]):
                continue
            reverted = None
            if kind == "rollback":
                reverted = db.execute("SELECT creator FROM lineage WHERE service=? ORDER BY step DESC LIMIT 1", (s,)).fetchone()[0]
                step, = db.execute("SELECT MAX(step) FROM lineage WHERE service=? AND image=?", (s, actual)).fetchone()
                db.execute("DELETE FROM lineage WHERE service=? AND step>?", (s, step))
            else:
                db.execute("INSERT INTO lineage SELECT ?,COALESCE(MAX(step),0)+1,?,? FROM lineage WHERE service=?",
                           (s, actual, op, s))
            db.execute("INSERT INTO change_record VALUES(?,?,?,?,?)", (op, s, actual, after[s]["version"], reverted))
        db.execute("UPDATE operation SET finished=?,after_state=?,exit_code=? WHERE id=?",
                   (now(), json.dumps(after), code, op))
        return code


def report(db, since):
    rows = db.execute("""SELECT o.id,o.finished,c.service,c.image,c.version,
        EXISTS(SELECT 1 FROM change_record r WHERE r.reverted_id=o.id AND r.service=c.service)
        FROM operation o JOIN change_record c ON c.operation_id=o.id
        WHERE o.kind='deploy' AND o.finished>=? ORDER BY o.finished,o.rowid,c.service""", (since,))
    deployments = {}
    versions = {}
    for op, at, service, image_id, version, reverted in rows:
        deployment = deployments.setdefault(op, {"id": op, "finishedUTC": at, "reverted": False, "services": {}})
        deployment["reverted"] |= bool(reverted)
        deployment["services"][service] = {"image": image_id, "webVersion": version, "reverted": bool(reverted)}
        key = (service, version or image_id)
        group = versions.setdefault(key, {"service": service, "version": key[1], "deployments": 0, "reverted": 0})
        group["deployments"] += 1
        group["reverted"] += reverted
    def rate(n, d):
        return round(n * 100 / d, 2) if d else None
    count = len(deployments)
    reversed_count = sum(d["reverted"] for d in deployments.values())
    pending = db.execute("SELECT id FROM operation WHERE finished IS NULL").fetchone()
    return {"sinceUTC": since, "deployments": count, "reverted": reversed_count, "rollbackPercent": rate(reversed_count, count),
            "byVersion": [g | {"rollbackPercent": rate(g["reverted"], g["deployments"])} for g in versions.values()],
            "history": list(deployments.values()), "pending": pending[0] if pending else None}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--database", type=Path, default=Path(DB))
    subs = parser.add_subparsers(dest="action", required=True)
    for name in ("deploy", "rollback"):
        command = subs.add_parser(name)
        command.add_argument("--id", required=True)
        command.add_argument("--deploy-dir", type=Path, default=Path("deploy"))
        command.add_argument("--reconcile", action="store_true", help="Record observed state without running Compose up")
        command.add_argument("services", nargs="+", choices=SERVICES)
    subs.add_parser("report").add_argument("--days", type=int, default=30)
    args = parser.parse_args()
    if args.action == "report" and (args.days < 1 or not args.database.is_file()):
        parser.error("Report requires an existing deployment ledger and a positive day count")
    with closing(sqlite3.connect(args.database, timeout=240)) as db:
        schema(db)
        if args.action == "report":
            since = (datetime.now(timezone.utc) - timedelta(days=args.days)).isoformat(timespec="seconds")
            print(json.dumps(report(db, since), indent=2))
        else:
            raise SystemExit(rollout(db, Compose(args.deploy_dir), args.id, args.action, args.services, args.reconcile))


if __name__ == "__main__":
    main()
