"""Synthetic inputs only. No project requests or team ratings are needed."""
import csv
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

import ballot
import study

import ballot_check as checker
TEMPLATE = '<script id="data" type="application/json">__TRAIN_BALLOT_PAYLOAD__</script>'
HEADER = ("rater_id", "project_id", "candidate_id", "score", "version")


class BallotCheck(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        root = self.folder = Path(tmp.name)
        self.ratings = root / "ratings"
        self.ratings.mkdir()
        self.catalog = root / "catalog.json"
        items = [dict(id=f"test-{n}", structure=f"shape-{n}", actions=list(study.APP_ACTIONS),
                      devices=["iOS", "Android"], audience=["사용자"], styles=["간결"])
                 for n in range(5)]
        study.write_new(self.catalog, {"items": items})
        split = [dict(project_id=f"q{i}", group_id=f"g{i}", action=study.APP_ACTIONS[i % 8],
                      split="train" if i < 16 else "final") for i in range(24)]
        study.write_new(root / "split.json", split)
        train = [dict(row, role="사용자", goal=row["action"], styles=["간결"], device="both",
                      density=2, fast=True, candidates=[
                          dict(candidate_id=item["id"], eligible=True, density=2, steps=1)
                          for item in items]) for row in split[:16]]
        study.write_new(root / "train.json", train)
        self.version = ballot.ballot_version(root, self.catalog, template=TEMPLATE)
        self.rows = [[row["project_id"], item["id"], "1", self.version]
                     for row in train for item in items]
        for name in ("r1", "r2", "r3"):
            self.write(name)

    def write(self, name, *, person=None, header=HEADER, rows=None):
        with (self.ratings / f"{name}.csv").open("w", encoding="utf-8-sig", newline="") as out:
            writer = csv.writer(out, quoting=csv.QUOTE_ALL)
            writer.writerow(header)
            for row in self.rows if rows is None else rows:
                writer.writerow([person or name, *row])

    def check(self, template=TEMPLATE):
        return checker.check(self.folder, self.catalog, template=template)

    def test_only_training_inputs_opened_read_only(self):
        allowed = {self.catalog, self.folder / "split.json", self.folder / "train.json",
                   *self.ratings.glob("*.csv")}
        opened = set()
        original = Path.open

        def guard(path, mode="r", *args, **kwargs):
            self.assertIn(path, allowed)
            self.assertIn(mode, ("r", "rb"))
            opened.add(path)
            return original(path, mode, *args, **kwargs)

        with patch.object(Path, "open", guard):
            report = self.check()
        self.assertEqual(opened, allowed)
        self.assertTrue(report["complete"])
        self.assertEqual(report["version"], self.version)
        self.assertEqual(report["raters"], 3)
        self.assertEqual(sum(report["rows"].values()), 240)

    def test_different_order_and_independent_scores_are_valid(self):
        self.rows[0][2] = "0"
        self.write("r1", rows=reversed(self.rows))
        report = self.check()
        self.assertTrue(report["complete"])
        self.assertEqual(report["disagreements"], [("q0", "test-0")])

    def test_direct_training_rejects_outdated_version(self):
        with patch.object(ballot, "build_template", return_value=TEMPLATE):
            self.assertTrue(study.run(self.folder, "audit", self.catalog)["complete"])
        with patch.object(ballot, "build_template", return_value=TEMPLATE+"<hr>"):
            self.assertFalse(study.run(self.folder, "audit", self.catalog)["complete"])
            with self.assertRaisesRegex(ValueError, "독립 평가"):
                study.run(self.folder, "train", self.catalog)
        self.assertFalse((self.folder/"frozen.json").exists())

    def test_issued_form_requires_version_even_if_headers_removed(self):
        (self.folder / "ballots").mkdir()
        for name in ballot.RATERS:
            self.write(name, header=HEADER[:-1], rows=[row[:-1] for row in self.rows])
        with patch.object(ballot, "build_template", return_value=TEMPLATE):
            report = study.run(self.folder, "audit", self.catalog)
            self.assertEqual(report["issues"].get("invalid_columns"), 3)

    def test_missing_and_extra_files_block_check(self):
        (self.ratings / "r1.csv").unlink()
        self.assertFalse(self.check()["complete"])
        self.write("r1")
        self.write("extra")
        with patch.object(study, "audit", side_effect=AssertionError):
            self.assertFalse(self.check()["complete"])

    def test_only_allowed_rater_ids_once_each(self):
        for person, issue in [("r1", "duplicate_rater"), ("r4", "unexpected_rater_id"),
                              ("R2", "unexpected_rater_id")]:
            with self.subTest(person=person):
                self.write("r2", person=person)
                report = self.check()
                self.assertFalse(report["complete"])
                self.assertIn(issue, report["issues"])

    def test_each_version_checked_against_issuer(self):
        self.assertFalse(self.check(template=TEMPLATE + "<hr>")["complete"])
        self.rows[-1][-1] = "wrong"
        self.write("r2")
        report = self.check()
        self.assertFalse(report["complete"])
        self.assertIn({"file": "r2.csv", "issue": "version_mismatch", "line": 81},
                      report["locations"])

    def test_extra_missing_or_duplicate_columns(self):
        for fields, rows in [(HEADER + ("extra",), [row + [""] for row in self.rows]),
                             (HEADER[:-1], [row[:-1] for row in self.rows]),
                             (HEADER[:-1] + ("score",), self.rows)]:
            with self.subTest(fields=fields):
                self.write("r2", header=fields, rows=rows)
                report = self.check()
                self.assertFalse(report["complete"])
                self.assertIn("invalid_columns", report["issues"])

    def test_incomplete_duplicate_and_invalid_scores(self):
        for rows, issue in [(self.rows[:-1], "row_count"),
                            (self.rows[:-1] + [self.rows[0]], "duplicate_row"),
                            (self.rows[:-1] + [["q15", "test-4", "3", self.version]], "invalid_score"),
                            (self.rows[:-1] + [["q15", "test-4", "", self.version]], "blank"),
                            (self.rows[:-1] + [self.rows[-1] + ["x"]], "column_count")]:
            with self.subTest(issue=issue):
                self.write("r3", rows=rows)
                report = self.check()
                self.assertFalse(report["complete"])
                self.assertIn(issue, report["issues"])

    def test_bad_bytes_are_reported(self):
        (self.ratings / "r3.csv").write_bytes(b"\xff")
        report = self.check()
        self.assertFalse(report["complete"])
        self.assertIn("invalid_utf8", report["issues"])


if __name__ == "__main__":
    unittest.main()
