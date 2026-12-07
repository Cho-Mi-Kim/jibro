import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from delivery_metrics import metrics


class DeliveryMetricsTest(unittest.TestCase):
    def test_repeated_reverts_count_the_integrated_pr_once(self):
        commits = [
            ("a" * 40, "Merge pull request #12 from branch", ""),
            ("b" * 40, "Update (#15)", ""),
            ("c" * 40, "", "This reverts commit aaaaaaa."),
            ("d" * 40, "", "This reverts commit " + "a" * 40 + "."),
        ]
        self.assertEqual(metrics(commits)["explicitlyRevertedPRs"], [12])
        self.assertEqual(metrics(commits)["explicitRevertPercent"], 50)
        self.assertIsNone(metrics([])["explicitRevertPercent"])
