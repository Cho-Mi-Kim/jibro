"""Verify the release JAR's Hikari recovery on a disposable loopback PostgreSQL cluster.

Requires Java 17, PostgreSQL 17 server/client tools and Python cryptography.
Reads the production socketTimeout from the example URL. Never uses an existing DB.
"""
import argparse
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta, timezone
import hashlib
import ipaddress
import json
import os
from pathlib import Path
import secrets
import socket
import subprocess
import tempfile
import time
from urllib.error import HTTPError, URLError
from urllib.parse import parse_qs, urlencode, urlsplit
from urllib.request import ProxyHandler, build_opener

from cryptography import x509
from cryptography.hazmat.primitives import hashes, serialization
from cryptography.hazmat.primitives.asymmetric import rsa
from cryptography.x509.oid import NameOID

POOL = 5
LOOPBACK = "127.0.0.1"
HEALTH = "/api/v1/health"
LIST = "/api/v1/notices?size=1"


def require(condition, message):
    if not condition:
        raise RuntimeError(message)


def wait_for(probe, seconds, description):
    end = time.monotonic() + seconds
    while time.monotonic() < end:
        result = probe()
        if result:
            return result
        time.sleep(0.25)
    raise RuntimeError("Timed out waiting for " + description)


def port():
    with socket.socket() as sock:
        sock.bind((LOOPBACK, 0))
        return sock.getsockname()[1]


def certificate(folder):
    key = rsa.generate_private_key(public_exponent=65537, key_size=2048)
    name = x509.Name([x509.NameAttribute(NameOID.COMMON_NAME, LOOPBACK)])
    now = datetime.now(timezone.utc)
    cert = (x509.CertificateBuilder().subject_name(name).issuer_name(name)
            .public_key(key.public_key()).serial_number(x509.random_serial_number())
            .not_valid_before(now - timedelta(minutes=5)).not_valid_after(now + timedelta(days=1))
            .add_extension(x509.BasicConstraints(ca=True, path_length=None), critical=True)
            .add_extension(x509.SubjectAlternativeName([x509.IPAddress(ipaddress.ip_address(LOOPBACK))]), critical=False)
            .sign(key, hashes.SHA256()))
    (folder / "server.crt").write_bytes(cert.public_bytes(serialization.Encoding.PEM))
    key_file = folder / "server.key"
    with key_file.open("xb") as out:
        key_file.chmod(0o600)
        out.write(key.private_bytes(serialization.Encoding.PEM, serialization.PrivateFormat.PKCS8,
                                    serialization.NoEncryption()))


def verify(args, folder):
    jar = args.jar.resolve(strict=True)
    cfg = Path(__file__).resolve().parents[2] / "deploy/runtime.env.example"
    example = next(x for x in cfg.read_text().splitlines() if x.startswith("DB_URL="))
    timeout = int(parse_qs(urlsplit(example.split("jdbc:", 1)[1]).query)["socketTimeout"][0])
    require(timeout > 0, "A finite read timeout is required")
    password = secrets.token_hex(20)
    data = folder / "data"
    db_port = port()
    variables = ("PATH", "SYSTEMROOT", "WINDIR", "COMSPEC", "TEMP", "TMP", "HOME", "USERPROFILE",
                 "LOCALAPPDATA", "APPDATA", "LANG", "LD_LIBRARY_PATH", "SystemDrive")
    clean = {k: os.environ[k] for k in variables if k in os.environ}
    pg = dict(clean, PGHOST=LOOPBACK, PGPORT=str(db_port), PGDATABASE="postgres",
              PGUSER="fixture", PGPASSWORD=password, PGCONNECT_TIMEOUT="4")
    suffix = ".exe" if os.name == "nt" else ""

    def db_tool(name):
        return str(args.pg_bin.resolve() / (name + suffix))

    def run(command, **options):
        return subprocess.check_output(command, env=pg, stderr=subprocess.STDOUT, timeout=60, **options)

    def control(action, *extra):
        with (folder / "control.log").open("ab") as log:
            subprocess.run([db_tool("pg_ctl"), "-D", str(data), "-w", "-t", "45", action, *extra],
                           env=pg, stdin=subprocess.DEVNULL, stdout=log, stderr=log, check=True, timeout=55)

    psql = [db_tool("psql"), "-XAtq", "-v", "ON_ERROR_STOP=1"]
    def sql(query):
        return run([*psql, "-c", query], text=True).strip()

    def ids(condition="true"):
        rows = sql("SELECT pid FROM pg_stat_activity WHERE application_name='jibro-recovery' AND " + condition)
        return {int(x) for x in rows.splitlines()}

    pw = folder / "init.pw"
    pw.write_text(password, encoding="ascii")
    try:
        run([db_tool("initdb"), "-D", str(data), "-U", "fixture", "-A", "scram-sha-256",
             "--pwfile", str(pw), "--encoding=UTF8", "--no-locale"])
    finally:
        pw.unlink()
    certificate(data)
    with (data / "postgresql.conf").open("a", encoding="utf8") as cfg_file:
        cfg_file.write(f"\nlisten_addresses='{LOOPBACK}'\nport={db_port}\nssl=on\n")
        if os.name != "nt":
            cfg_file.write("unix_socket_directories=''\n")
    startup = ["-l", str(folder / "postgres.log")]
    control("start", *startup)
    app = None
    try:
        http_port = port()
        jdbc = f"jdbc:postgresql://{LOOPBACK}:{db_port}/postgres?" + urlencode({
            "sslmode": "verify-full", "sslrootcert": str(data / "server.crt"),
            "socketTimeout": timeout, "ApplicationName": "jibro-recovery"})
        env = dict(clean, DB_URL=jdbc, DB_USERNAME="fixture", DB_PASSWORD=password,
                   JWT_SECRET=secrets.token_hex(32), FRONTEND_URL="https://fixture.invalid",
                   SPRING_PROFILES_ACTIVE="production", SERVER_ADDRESS=LOOPBACK, SERVER_PORT=str(http_port),
                   SPRING_DATASOURCE_HIKARI_MAXIMUM_POOL_SIZE=str(POOL), DB_CONNECTION_TIMEOUT_MS="5000",
                   AUTOMATIC_CORRECTION_ENABLED="false", AUTOMATIC_FOLLOWUP_ENABLED="false",
                   GUIDE_REFRESH_ENABLED="false", HOUSING_SUPPLY_ENABLED="false",
                   APP_COLLECTION_INITIAL_DELAY_MS="1800000")
        http = build_opener(ProxyHandler({}))
        def request(path):
            try:
                with http.open(f"http://{LOOPBACK}:{http_port}{path}", timeout=timeout + 30) as resp:
                    return resp.status, json.load(resp)
            except HTTPError as err:
                return err.code, err.read().decode("utf8", errors="replace")
            except (URLError, TimeoutError):
                return 0, None

        def healthy():
            require(app.poll() is None, "Backend exited during rehearsal")
            return request(HEALTH) == (200, {"status": "UP", "database": "UP"})

        log = folder / "backend.log"
        with log.open("wb") as out:
            app = subprocess.Popen([str(args.java.resolve()), "-XX:ActiveProcessorCount=2",
                                    "-Xmx512m", "-jar", str(jar)], cwd=folder, env=env,
                                   stdin=subprocess.DEVNULL, stdout=out, stderr=subprocess.STDOUT)
        wait_for(healthy, 110, "release backend startup")
        require(request(LIST)[0] == 200, "Initial DB-backed list failed")
        wait_for(lambda: len(ids()) == POOL, 15, "five application DB sessions")
        print("TLS release backend ready; starting five blocked reads", flush=True)
        lock = subprocess.Popen(psql, stdin=subprocess.PIPE, stdout=subprocess.DEVNULL,
                                stderr=subprocess.DEVNULL, text=True, env=pg)
        try:
            lock.stdin.write("BEGIN;\nLOCK TABLE public.notice IN ACCESS EXCLUSIVE MODE;\n")
            lock.stdin.flush()
            wait_for(lambda: sql("SELECT count(*) FROM pg_locks WHERE relation='public.notice'::regclass "
                                 "AND mode='AccessExclusiveLock' AND granted") == "1", 8, "fixture lock")
            with ThreadPoolExecutor(max_workers=POOL) as executor:
                start = time.monotonic()
                blocked = [executor.submit(request, LIST) for _ in range(POOL)]
                def five_blocked():
                    active = ids("wait_event_type='Lock'")
                    return active if len(active) == POOL else None
                previous = wait_for(five_blocked, 15, "five concurrent SQL reads")
                require(request(HEALTH)[0] == 503, "Exhausted pool must fail readiness")
                statuses = [f.result(timeout=timeout + 20)[0] for f in blocked]
                elapsed = time.monotonic() - start
                require(all(s >= 500 for s in statuses), "A blocked request did not report failure")
                require(timeout - 2 <= elapsed <= timeout + 20, "Read deadline not observed")
                require("SocketTimeoutException: Read timed out" in log.read_text(encoding="utf8", errors="replace"),
                        "Driver read timeout missing")
        finally:
            lock.stdin.close()
            lock.wait(timeout=10)
        wait_for(healthy, 25, "pool recovery from silent reads")
        def all_replaced():
            current = ids()
            return len(current) == POOL and current.isdisjoint(previous)

        wait_for(all_replaced, 25, "five replacement sessions")
        require(request(LIST)[0] == 200, "List failed after read timeouts")
        print("All five expired connections replaced; stopping only the disposable DB", flush=True)
        before_stop = sql("SELECT pg_postmaster_start_time()")
        control("stop", "-m", "fast")
        require(request(HEALTH)[0] == 503, "Readiness should fail with the DB stopped")
        control("start", *startup)
        restored = time.monotonic()
        wait_for(healthy, 35, "reconnection after PostgreSQL restart")
        recovery = time.monotonic() - restored
        require(request(LIST)[0] == 200, "List failed after PostgreSQL restart")
        wait_for(lambda: len(ids()) == POOL, 25, "refilled connection pool")
        require(sql("SELECT pg_postmaster_start_time()") != before_stop, "DB did not restart")
        require(app.poll() is None, "Backend process exited")
        with jar.open("rb") as source:
            digest = hashlib.file_digest(source, "sha256").hexdigest()
        return {"jarSHA256": digest, "socketTimeoutSeconds": timeout, "tlsMode": "verify-full",
                "blockedReads": len(previous), "blockedRequestStatuses": statuses,
                "lastBlockedRequestSeconds": round(elapsed, 2), "allFiveSessionsReplaced": True,
                "dbStoppedReadiness": 503, "dbRestartedReadiness": 200, "restoredNoticeListStatus": 200,
                "secondsFromDbReadyToHealthUp": round(recovery, 2), "finalPoolSessions": POOL,
                "backendPidThroughout": app.pid, "backendRestarts": 0}
    finally:
        if app and app.poll() is None:
            app.terminate()
            try:
                app.wait(timeout=12)
            except subprocess.TimeoutExpired:
                app.kill()
                app.wait()
        if (data / "postmaster.pid").exists():
            control("stop", "-m", "fast")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    for flag in ("--jar", "--pg-bin", "--java"):
        parser.add_argument(flag, type=Path, required=True)
    parser.add_argument("--output", type=Path)
    args = parser.parse_args()
    with tempfile.TemporaryDirectory(prefix="jibro-recovery-") as folder:
        report = verify(args, Path(folder))
    result = json.dumps(report, indent=2)
    print(result)
    if args.output:
        args.output.write_text(result + "\n", encoding="utf8")
