import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from source_quality import regressions, scan


class SourceQualityTest(unittest.TestCase):
    def test_counts_growth_in_existing_copies_with_locations(self):
        block = "\n".join(f"update({n});" for n in range(12)).encode()
        baseline = [("a.ts", block), ("b.ts", block)]
        _, before = scan(baseline)
        _, after = scan(baseline + [("c.ts", block)])
        self.assertTrue(list(regressions(before, after)))
        self.assertFalse(list(regressions(after, before)))

    def test_disabled_statement_and_directive(self):
        _, results = scan([("a.ts", b"// eslint-disable-next-line\n// return cached;\n")])
        self.assertEqual(list(regressions({}, results)), [("commented-code", 1, [("a.ts", 2)])])

    def test_repeated_prose_and_license(self):
        text = b"// Update the value from the form.\n// Copyright 2026 shared under the MIT License\n"
        _, results = scan([("a.js", text), ("b.js", text)])
        self.assertEqual([item[0] for item in regressions({}, results)], ["repeated-comment"])
