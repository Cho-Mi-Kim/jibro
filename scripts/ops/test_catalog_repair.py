import os
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from prepare_catalog_repair import CATALOG, SOURCE, HISTORY, prepare


class CatalogRepairTest(unittest.TestCase):
    def test_only_review_data_and_history_are_materialized(self):
        with tempfile.TemporaryDirectory() as folder:
            previous = Path.cwd()
            self.addCleanup(os.chdir, previous)
            os.chdir(folder)
            try:
                def git(*args):
                    return subprocess.check_output(["git", *args], text=True).strip()

                git("init", "-q")
                git("config", "user.name", "Test")
                git("config", "user.email", "test@example.invalid")
                for directory in (CATALOG, SOURCE, HISTORY):
                    Path(directory).mkdir(parents=True)
                catalog = Path(CATALOG, "index.json")
                review = Path(SOURCE, "batch-a.json")
                history = Path(HISTORY, "old.md")
                unrelated = Path("other.txt")
                for item in (catalog, review, history, unrelated):
                    item.write_text("base")
                git("add", ".")
                git("commit", "-qm", "base")
                base = git("rev-parse", "HEAD")
                catalog.write_text("proposed")
                unrelated.write_text("proposed")
                history.unlink()
                git("commit", "-qam", "proposed")
                proposed = git("rev-parse", "HEAD")
                git("checkout", "-q", "--detach", base)
                prepare(proposed)
                self.assertEqual(git("rev-parse", "HEAD"), proposed)
                self.assertEqual(catalog.read_text(), "proposed")
                self.assertFalse(history.exists())
                self.assertEqual(unrelated.read_text(), "base")
                self.assertEqual(git("diff", "--cached", "--name-only"), "")
            finally:
                os.chdir(previous)
