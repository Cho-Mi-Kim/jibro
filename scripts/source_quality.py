"""Report source comments and exact repeated blocks; reject regressions against a Git tree."""
import argparse
import io
import json
from collections import Counter, defaultdict
from pathlib import Path
import re
import subprocess

ROOT = Path(__file__).resolve().parents[1]
EXTENSIONS = set(".java .kt .gradle .ts .tsx .js .jsx .mjs .cjs .css .sql .py .ps1 .sh .yaml .yml .lean .tla .html".split())
WINDOW = 10
DISABLED_CODE = re.compile(r"^(?:const |let |import .+ from |return |throw new |System\.out\.|console\.log\().*[;]$")
PREFIXES = {"py": ("#",), "ps1": ("#",), "sh": ("#",), "yaml": ("#",), "yml": ("#",),
            "sql": ("--", "/*", "*/"), "lean": ("--", "/-", "-/"), "tla": ("\\*", "(*")}


def git(*args, data=None):
    return subprocess.check_output(["git", *args], cwd=ROOT, input=data)


def source(path):
    return (Path(path).suffix in EXTENSIONS
            and not (path.startswith("backend/src/test/resources/housing-supply/") and path.endswith(".html")))


def files_at(ref):
    if not ref:
        paths = git("ls-files", "-co", "--exclude-standard", "-z").decode().split("\0")
        for path in sorted(set(filter(source, paths))):
            item = ROOT / path
            if item.is_file() and not item.is_symlink():
                yield path, item.read_bytes()
        return
    blobs = []
    for entry in git("ls-tree", "-rz", ref).split(b"\0"):
        if not entry:
            continue
        meta, raw_path = entry.split(b"\t", 1)
        mode, kind, oid = meta.split()
        path = raw_path.decode()
        if kind == b"blob" and mode.startswith(b"100") and source(path):
            blobs.append((path, oid))
    batch = io.BytesIO(git("cat-file", "--batch", data=b"".join(oid + b"\n" for _, oid in blobs)))
    for path, _ in blobs:
        size = int(batch.readline().split()[2])
        yield path, batch.read(size)
        batch.read(1)


def scan(files):
    totals = Counter()
    findings = defaultdict(list)
    for path, data in files:
        suffix = Path(path).suffix[1:]
        totals["files"] += 1
        code = []
        prefixes = PREFIXES.get(suffix, ("//", "/*", "*/", "* "))
        for number, raw in enumerate(data.decode("utf-8-sig").splitlines(), 1):
            line = raw.strip()
            marker = next((prefix for prefix in prefixes if line.startswith(prefix)), None)
            if marker:
                totals["commentPrefixLines"] += 1
                content = line[len(marker):].strip()
                if (marker in ("//", "#") and len(content.split()) >= 5
                        and not re.search(r"copyright|licen[cs]e|spdx|eslint|prettier|@ts-|noqa|type:\s*ignore|shellcheck|generated", content, re.I)):
                    findings[("repeated-comment", suffix, content)].append((path, number))
                if DISABLED_CODE.fullmatch(content):
                    findings[("commented-code", suffix, content)].append((path, number))
                continue
            if len(line) >= 4 and not line.startswith(("import ", "package ", "from ")):
                code.append((number, line))
        for start in range(len(code) - WINDOW + 1):
            block = tuple(line for _, line in code[start:start + WINDOW])
            if len(set(block)) >= 7:
                findings[("copy", suffix, block)].append((path, code[start][0]))
    return totals, findings


def excess(key, locs):
    return max(0, len(locs) - (key[0] in ("copy", "repeated-comment")))


def regressions(before, after):
    for key, locations in after.items():
        increase = excess(key, locations) - excess(key, before.get(key, []))
        if increase > 0:
            yield (key[0], increase, locations)


def summary(totals, findings):
    return dict(totals) | {kind: sum(excess(key, locs) for key, locs in findings.items()
                                    if key[0] == kind) for kind in ("copy", "commented-code", "repeated-comment")}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--base", help="base commit or tree to compare against")
    args = parser.parse_args()
    totals, current = scan(files_at(None))
    print("current", json.dumps(summary(totals, current)))
    if args.base:
        base_totals, previous = scan(files_at(args.base))
        print("base", json.dumps(summary(base_totals, previous)))
        new = list(regressions(previous, current))
        for kind, count, locations in new[:25]:
            print(f"{kind} +{count}", ", ".join(f"{p}:{n}" for p, n in locations))
        if new:
            raise SystemExit(f"{len(new)} increased source findings")


if __name__ == "__main__":
    main()
