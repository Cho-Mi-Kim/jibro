"""Explicit Git reverts of PRs integrated on the first-parent branch in the last 30 days."""
import json
from datetime import datetime, timedelta, timezone
import re
import subprocess
import sys


def metrics(commits):
    merged = {}
    targets = set()
    for sha, title, body in commits:
        pull = re.search(r"^Merge pull request #(\d+)\b|\(#(\d+)\)$", title)
        if pull:
            merged[sha] = int(pull.group(1) or pull.group(2))
        targets.update(re.findall(r"(?im)^This reverts commit ([0-9a-f]{7,40})\b", body))
    reverted = sorted({number for sha, number in merged.items() if any(sha.startswith(t) for t in targets)})
    count = len(set(merged.values()))
    return {"mergedPRs": count, "explicitlyRevertedPRs": reverted,
            "explicitRevertPercent": round(100 * len(reverted) / count, 2) if count else None}


def main():
    ref = sys.argv[1] if len(sys.argv) > 1 else "HEAD"
    since = (datetime.now(timezone.utc) - timedelta(days=30)).isoformat()
    def log(*options):
        output = subprocess.check_output(["git", "log", "--format=%H%x00%s%x00%b%x00", "--since=" + since, *options, ref])
        parts = output.decode("utf8").strip().split("\0")
        return [(sha.strip(), title, body) for sha, title, body in zip(parts[::3], parts[1::3], parts[2::3])]
    integrated = log("--first-parent")
    # A GitHub-generated revert commit also occurs on the merged PR's side branch.
    reverts = [(sha, "", body) for sha, _, body in log() if "This reverts commit " in body]
    head = subprocess.check_output(["git", "rev-parse", ref], text=True).strip()
    print(json.dumps({"head": head, "sinceUTC": since, **metrics(integrated + reverts)}, indent=2))


if __name__ == "__main__":
    main()
