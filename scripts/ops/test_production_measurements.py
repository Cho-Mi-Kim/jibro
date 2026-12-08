from pathlib import Path
import sqlite3
from tempfile import TemporaryDirectory
import unittest

from package_release import stamp_web
from production_deployments import report, rollout, schema
from web_vitals_report import report as vitals_report


def state(name, healthy=True):
    return {"image": "sha256:" + name * 64, "version": "w" + name * 32, "healthy": healthy}


class Runtime:
    def __init__(self):
        self.live = {"web": state("a"), "backend": state("b")}
        self.target = dict(self.live)
        self.calls = 0
        self.interrupt = False

    def observe(self, service):
        return self.live[service]

    def desired(self, service):
        return self.target[service]["image"]

    def up(self, services):
        self.calls += 1
        for service in services:
            self.live[service] = self.target[service]
        if self.interrupt:
            raise RuntimeError("Lost process after Compose changed the containers")
        return 0


class DeploymentTests(unittest.TestCase):
    def setUp(self):
        self.db = sqlite3.connect(":memory:")
        self.addCleanup(self.db.close)
        schema(self.db)
        self.runtime = Runtime()

    def run_op(self, op, kind, services, reconcile=False):
        return rollout(self.db, self.runtime, op, kind, services, reconcile)

    def test_partial_rollback_counts_a_combined_deployment_once(self):
        self.runtime.target = {"web": state("c"), "backend": state("d")}
        self.run_op("release1", "deploy", ("web", "backend"))
        self.run_op("release1", "deploy", ("web", "backend"))
        self.assertEqual(self.runtime.calls, 1)
        self.runtime.target["web"] = state("a")
        self.run_op("rollback-web", "rollback", ("web",))
        self.runtime.target["backend"] = state("b")
        self.run_op("rollback-api", "rollback", ("backend",))
        self.run_op("restart", "deploy", ("web",))
        self.runtime.target["web"] = state("c")
        self.run_op("redeploy", "deploy", ("web",))
        totals = report(self.db, "")
        self.assertEqual((totals["deployments"], totals["reverted"], totals["rollbackPercent"]), (2, 1, 50))
        web = next(g for g in totals["byVersion"] if g["service"] == "web")
        self.assertEqual((web["version"], web["deployments"], web["reverted"]), ("w" + "c" * 32, 2, 1))
        with self.assertRaises(ValueError):
            self.run_op("release1", "rollback", ("web",))
        self.assertIsNone(report(self.db, "2999")["rollbackPercent"])

    def test_reconciles_observed_unhealthy_image_without_deploying_again(self):
        self.runtime.target["web"] = state("c", healthy=False)
        self.runtime.interrupt = True
        with self.assertRaises(RuntimeError):
            self.run_op("broken", "deploy", ("web",))
        self.assertEqual(report(self.db, "")["pending"], "broken")
        with self.assertRaises(ValueError):
            self.run_op("conflicting", "deploy", ("backend",))
        self.runtime.target["web"] = state("a")
        self.assertEqual(self.run_op("broken", "deploy", ("web",), True), 1)
        self.assertEqual(self.runtime.calls, 1)
        self.runtime.target["web"] = state("d")
        with self.assertRaisesRegex(ValueError, "Unknown rollback"):
            self.run_op("unknown", "rollback", ("web",))
        self.assertEqual(report(self.db, "")["deployments"], 1)

    def test_content_version_covers_static_assets_and_is_reproducible(self):
        with TemporaryDirectory() as temp:
            root = Path(temp)
            entry = root / "index.html"
            versions = []
            for add_asset in (False, False, True):
                entry.write_bytes(b"<html><head></head></html>")
                if add_asset:
                    (root / "theme.css").write_text("body {}")
                version = stamp_web(root)
                versions.append(version)
                self.assertIn(version.encode(), entry.read_bytes())
            self.assertEqual(versions[0], versions[1])
            self.assertNotEqual(versions[1], versions[2])


class VitalReportTests(unittest.TestCase):
    def test_pages_versions_overflow_and_missing_dimensions(self):
        rows = []
        for event, ver, bucket, count in [("inp", "a", "le_200", 3), ("inp", "a", "gt_2000", 1),
                                            ("cls", "b", "le_100", 2), ("lcp", "b", "gt_10000", 4),
                                            ("lcp", "?", "(not set)", 2)]:
            dims = ("jibro_" + event, "w" + ver * 32, bucket)
            rows.append({"dimensionValues": [{"value": d} for d in dims], "metricValues": [{"value": str(count)}]})

        def page(property_id, token, body):
            self.assertEqual((property_id, token), ("123", "fixture"))
            offset = int(body["offset"])
            return {"rowCount": len(rows), "rows": rows[offset:offset + 2],
                    "metadata": {"subjectToThresholding": True, "timeZone": "Asia/Seoul"}}
        result = vitals_report("123", "fixture", 30, page)
        self.assertEqual([(v["metric"], v["samples"], v["p75Bucket"]) for v in result["byVersion"]],
                         [("INP", 4, "<=200"), ("CLS", 2, "<=0.1"), ("LCP", 4, ">10000")])
        self.assertEqual(result["unattributedSamples"], 2)
        self.assertIn("subjectToThresholding", result["ga4Caveats"])
