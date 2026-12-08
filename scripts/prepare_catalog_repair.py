"""Load reviewed JSON and history Markdown in an ephemeral CI checkout, using the base branch's tools."""
import argparse
import re
import subprocess

CATALOG = "frontend/src/features/housing/reviewedConditions"
SOURCE = "data/notices/condition-review-20261121"
HISTORY = "docs/history"
INPUTS = (CATALOG, SOURCE, HISTORY)
DATA_FILE = re.compile(
    rf"(?:{CATALOG}/(?:batch-[abc]|index|specialized-contracts|notice-[0-9a-f-]{{36}})\.json|"
    rf"{SOURCE}/(?:batch-[abc]|full-review/[0-9a-f-]{{36}})\.json|"
    rf"{HISTORY}/(?:[^/]+|entries/[^/]+)\.md)"
)


def prepare(source):
    if not re.fullmatch(r"[a-f0-9]{40}", source):
        raise ValueError("Expected a full commit SHA")
    if subprocess.check_output(["git", "branch", "--show-current"]).strip() or subprocess.check_output(["git", "status", "--porcelain"]).strip():
        raise ValueError("Use a clean detached checkout for repair generation")
    fixed = ["frontend/scripts/build-reviewed-conditions.mjs", "frontend/package.json",
             "frontend/package-lock.json", "frontend/.prettierrc.json", "scripts/project-history.mjs",
             ":(glob)**/.gitattributes", ".gitattributes"]
    subprocess.run(["git", "diff", "--exit-code", "--quiet", "HEAD", source, "--", *fixed], check=True)
    tree = subprocess.check_output(["git", "ls-tree", "-rz", source, "--", *INPUTS])
    for row in filter(None, tree.split(b"\0")):
        meta, path = row.split(b"\t", 1)
        if meta.split()[:2] != [b"100644", b"blob"] or not DATA_FILE.fullmatch(path.decode()):
            raise ValueError("Unexpected input type or path in the proposed repair")
    # Keep base tools on disk and compare generated outputs with the proposed commit's index.
    subprocess.run(["git", "restore", "--source=" + source, "--staged", "--worktree", "--", *INPUTS], check=True)
    subprocess.run(["git", "reset", "--mixed", "--quiet", source], check=True)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source")
    prepare(parser.parse_args().source)
