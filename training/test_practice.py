import unittest
from tempfile import TemporaryDirectory
from pathlib import Path

from training import practice as p


class PracticeTest(unittest.TestCase):
    def test_scores_and_groups(self):
        rows = p.requests()
        labels = p.labels(rows)
        self.assertEqual(len(labels), 225)
        report = p.load(p.OUT / "results.json")
        self.assertEqual(set(r["project_id"] for r in rows), set(r["project"] for r in report["projects"]))
        self.assertEqual(len(report["projects"]), 45)
        self.assertEqual(len(set(r["fold"] for r in report["projects"])), 5)
        for item in report["projects"]:
            ids = {k for project, k in labels if project == item["project"]}
            for name in report["summary"]:
                self.assertEqual(set(item[name]["ranking"]), ids)

    def test_inference_has_no_grades_or_position_features(self):
        row = p.requests()[0]
        result = p.predict(row)
        self.assertEqual(len(result), 5)
        self.assertTrue(all(0 <= prob <= 1 for _, prob in result))
        reverse = dict(row, candidate_ids=row["candidate_ids"][::-1],
                       project_id="unseen", reason="ignored", grades=[2]*5)
        self.assertEqual([a for a, _ in result], [a for a, _ in p.predict(reverse)])
        with self.assertRaises(ValueError):
            p.predict(dict(row, candidate_ids=row["candidate_ids"][:1]*5))

    def test_incomplete_ratings_are_not_zero(self):
        with TemporaryDirectory() as d:
            file = Path(d) / "empty.csv"
            file.write_text("", encoding="utf8")
            with self.assertRaises(ValueError):
                p.labels(p.requests(), file)

    def test_ndcg(self):
        self.assertEqual(list(p.metrics(p.np.array([2, 1, 0, 0, 0]), range(5))), [1, 1, 1])
        self.assertEqual(list(p.metrics(p.np.array([0, 0, 0, 2, 1]), range(5))), [0, 0, 0])
