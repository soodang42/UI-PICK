"""Synthetic fixtures only. No team data is read or written."""
import csv
import tempfile
import unittest
from pathlib import Path
import study as s


class Day11(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.folder = root = Path(tmp.name)
        self.catalog = root / "catalog.json"
        self.items = [{"id": str(i), "structure": str(i),
                       "actions": [*s.APP_ACTIONS, "target" if i == 4 else "other"],
                       "audience": ["user"], "devices": ["iOS", "Android"], "styles": ["quiet"]}
                      for i in range(5)]
        s.write_new(self.catalog, {"items": self.items})
        self.split = [{"project_id": str(i), "group_id": "g" + str(i),
                       "action": s.APP_ACTIONS[i % 8], "split": "train" if i < 16 else "final"}
                      for i in range(24)]
        self.rows = [dict(row, goal="target", role="user", styles=[], device="iOS",
                          density=1, fast=False, author="ignored", reason="ignored",
                          candidates=[{"candidate_id": str(j), "eligible": True, "density": 1}
                                      for j in range(5)]) for row in self.split]
        self.answers = [{"project_id": str(i), "candidate_id": str(j), "agreed": True,
                         "score": 2 if j == 4 else 0} for i in range(24) for j in range(5)]
        self.groups = s.candidates(self.rows[:16], s.split_index(self.split), "train",
                                   {item["id"]: item for item in self.items})
        s.write_new(root / "split.json", self.split)
        s.write_new(root / "train.json", self.rows[:16])
        (root / "ratings").mkdir()
        for i in range(3):
            self.csv(i, self.answers[:80])

    def csv(self, person, answers, name=None):
        file = self.folder / "ratings" / (name or f"{person}.csv")
        with file.open("w", newline="", encoding="utf-8-sig") as out:
            writer = csv.DictWriter(out, ["rater_id", "project_id", "candidate_id", "score"],
                                    extrasaction="ignore")
            writer.writeheader()
            writer.writerows(dict(a, rater_id=str(person)) for a in answers)

    def execute(self, mode):
        return s.run(self.folder, mode, self.catalog)

    def test_hold_before_receiving_files(self):
        report = s.run(self.folder / "missing", "audit", self.catalog)
        self.assertEqual(report["train_csv_received"], 0)
        self.assertFalse(report["final_opened"])

    def test_group_leak(self):
        self.split[23]["group_id"] = "g0"
        with self.assertRaises(ValueError):
            s.split_index(self.split)

    def test_actual_catalog_train_groups(self):
        catalog = s.load_catalog(s.CATALOG)
        report = s.run(None, "catalog")
        self.assertTrue(all(r["shortfall"] == 0 for r in report["actions"].values()))
        rows = self.rows[:16]
        for row in rows:
            action = row["action"]
            row["goal"] = action
            ids = {}
            for cid, item in catalog.items():
                if s.supports(item, action) and not cid.startswith("sh-"):
                    ids.setdefault(item["structure"], cid)
            for candidate, cid in zip(row["candidates"], ids.values()):
                candidate["candidate_id"] = cid
        groups = s.candidates(rows, s.split_index(self.split), "train", catalog)
        self.assertEqual(len(s.keys(groups)), 80)
        rows[0]["candidates"][0]["candidate_id"] = "primary-button"
        rows[0]["candidates"][1]["candidate_id"] = "secondary-button"
        with self.assertRaisesRegex(ValueError, "구조 중복"):
            s.candidates(rows, s.split_index(self.split), "train", catalog)

    def test_wrong_action_or_platform(self):
        original = self.items[0]
        for override in ({"devices": ["Android"]}, {"actions": ["날짜 선택"]}):
            self.items[0] = dict(original, **override)
            with self.assertRaisesRegex(ValueError, "지원 기기"):
                s.candidates(self.rows[:16], s.split_index(self.split), "train",
                             {item["id"]: item for item in self.items})

    def test_repeated_voter(self):
        self.csv(0, self.answers[:80], "again.csv")
        report = self.execute("audit")
        self.assertEqual(report["issues"]["duplicate_rater"], 1)
        self.assertFalse(report["complete"])

    def test_bad_rows(self):
        a = self.answers
        self.csv(1, [dict(a[0], score=""), a[0], dict(a[1], score=4), *a[2:79], a[80]])
        self.assertEqual(self.execute("audit")["issues"],
                         dict(blank=1, invalid_score=1, duplicate_row=1, missing_row=1, unknown_candidate=1))

    def test_ambiguous_scores_never_enter_training(self):
        path = self.folder / "ratings/0.csv"
        header, *rows = path.read_text(encoding="utf-8-sig").splitlines()
        s.write_new(self.folder / "consensus.json", self.answers[:80])
        for suffix in (",score", ", score "):
            content = "\n".join([header + suffix, *(r + ",2" for r in rows)])
            path.write_text(content, encoding="utf-8")
            report = self.execute("audit")
            self.assertFalse(report["complete"])
            self.assertEqual(report["locations"],
                             [{"file": "0.csv", "issue": "ambiguous_header", "line": 1}])
            self.assertFalse(report["disagreements"])
            with self.assertRaises(ValueError):
                self.execute("train")
            self.assertFalse((self.folder / "frozen.json").exists())
            self.assertEqual(path.read_text(encoding="utf-8"), content)

    def test_malformed_csv_locations(self):
        path = self.folder / "ratings/0.csv"
        header, *rows = path.read_text(encoding="utf-8-sig").splitlines()
        for wrong, code in ((rows[1] + ",2", "column_count"),
                            (rows[1].rsplit(",", 1)[0], "column_count"),
                            ('"unfinished', "invalid_csv")):
            path.write_text("\n".join([header, rows[0], wrong]), encoding="utf-8")
            report = self.execute("audit")
            self.assertEqual(report["locations"], [{"file": "0.csv", "line": 3, "issue": code}])
            self.assertFalse(report["complete"])
        path.write_bytes(bytes([255]))
        self.assertEqual(self.execute("audit")["issues"], {"invalid_utf8": 1})

    def test_multiline_reason_and_missing_row(self):
        path = self.folder / "ratings/0.csv"
        header, *rows = path.read_text(encoding="utf-8-sig").splitlines()
        records = [header + ",reason", rows[0] + ',"first,\nsecond"', *(r + ",ok" for r in rows[1:])]
        path.write_text("\n".join(records), encoding="utf-8-sig")
        self.assertTrue(self.execute("audit")["complete"])
        records[2] = "0,0,1,,missing"
        path.write_text("\n".join(records[:-1]), encoding="utf-8-sig")
        report = self.execute("audit")
        self.assertEqual(report["locations"][0]["line"], 4)
        self.assertEqual(report["locations"][1], {"file": "0.csv", "line": None,
                         "issue": "missing_row", "project_id": "15", "candidate_id": "4"})

    def test_disagreement_never_creates_consensus(self):
        self.csv(1, [dict(self.answers[0], score=1), *self.answers[1:80]])
        self.assertEqual(self.execute("audit")["disagreements"], [("0", "0")])
        with self.assertRaises(FileNotFoundError):
            self.execute("train")
        self.assertFalse((self.folder / "consensus.json").exists())
        with self.assertRaises(ValueError):
            s.consensus([dict(self.answers[0], agreed=False), *self.answers[1:80]], self.groups)

    def test_no_label_variation(self):
        with self.assertRaises(ValueError):
            s.train(self.groups, dict.fromkeys(s.keys(self.groups), 0))

    def test_eligibility_and_features(self):
        row = self.rows[0]
        candidate = row["candidates"][0]
        f = s.features(dict(row, styles=["quiet", "big"], fast=True),
                       dict(candidate, density=3, steps=2), self.items[0])
        self.assertEqual(f, (0, 1, 1, 0.5, 0, 2, 2))
        candidate["eligible"] = False
        with self.assertRaises(ValueError):
            s.candidates(self.rows[:16], s.split_index(self.split), "train",
                         {item["id"]: item for item in self.items})

    def test_train_without_final_then_open_once(self):
        s.write_new(self.folder / "consensus.json", self.answers[:80])
        frozen = self.execute("train")
        self.assertEqual(set(frozen["model"]["weights"]), {"goal"})
        self.assertEqual(frozen["model"]["folds_with_pairs"], 16)
        self.assertFalse((self.folder / "final-opened.json").exists())
        with self.assertRaises(FileExistsError):
            self.execute("train")
        s.write_new(self.folder / "final.json", self.rows[16:])
        self.answers[-1]["score"] = 1
        s.write_new(self.folder / "final-consensus.json", self.answers[80:])
        result = self.execute("final")
        self.assertEqual(result["new"], [7, 7])
        self.assertEqual(result["baseline"], [0, 0])
        self.assertEqual(result["no_suitable"], 1)
        self.assertEqual(result["eligible_denominator"], 7)
        with self.assertRaises(ValueError):
            self.execute("final")

    def test_changed_inputs_block_final(self):
        s.write_new(self.folder / "consensus.json", self.answers[:80])
        self.execute("train")
        with (self.folder / "train.json").open("a") as out:
            out.write(" ")
        with self.assertRaisesRegex(ValueError, "고정 이후"):
            self.execute("final")
        self.assertFalse((self.folder / "final-opened.json").exists())

    def test_ratings_or_consensus_change_before_final(self):
        agreed = self.folder / "consensus.json"
        s.write_new(agreed, self.answers[:80])
        self.execute("train")
        for path, reason in [(self.folder / "ratings/0.csv", "평가표"), (agreed, "합의값")]:
            original = path.read_bytes()
            path.write_bytes(original + b" ")
            with self.assertRaisesRegex(ValueError, reason):
                self.execute("final")
            self.assertFalse((self.folder / "final-opened.json").exists())
            path.write_bytes(original)


if __name__ == "__main__":
    unittest.main()
