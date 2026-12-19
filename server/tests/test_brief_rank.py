"""The renderer must not receive weights from a failed FDB ranking experiment."""
import json
from pathlib import Path
import unittest


class BriefRankTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.report = json.loads((Path(__file__).resolve().parents[1] / "brief_rank.json")
                                .read_text(encoding="utf8"))

    def test_release_coverage(self):
        c = self.report["counts"]
        self.assertEqual((c["votes"], c["briefs"], c["reviewers"]), (120, 11, 16))
        self.assertEqual(c["votes"], c["sets"] * 6)
        self.assertLess(c["votes"], c["source_votes"])
        self.assertEqual(len(self.report["by_brief"]), 9)

    def test_no_ranker_unless_comparators_beaten(self):
        report = self.report
        margins = report["metrics"]["gain_intervals"]
        self.assertEqual(set(margins), {"equal", "overall", "train_majority"})
        accepted = all(low > 0 for low, _ in margins.values())
        self.assertEqual(report["accepted"], accepted)
        self.assertEqual("weights_per_25pt" in report, accepted)
        self.assertFalse(accepted)

    def test_descriptive_topics_have_both_group_checks(self):
        self.assertEqual(self.report["guidance"], ["hierarchy", "action", "color"])
        for topic in self.report["by_brief"]:
            stable = all(self.report[key][topic]["adjusted_p"] < .05 and
                         self.report[key][topic]["min_excluding_one"] > 0
                         for key in ("by_brief", "by_reviewer"))
            self.assertEqual(topic in self.report["guidance"], stable)
