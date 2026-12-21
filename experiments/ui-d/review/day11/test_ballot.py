"""Synthetic inputs only. No team data, Node build or browser is needed."""
import json
import tempfile
import unittest
from collections import Counter
from pathlib import Path
from unittest.mock import patch

if __package__:
    from . import ballot
else:
    import ballot


TEMPLATE = '<script type="application/json">__TRAIN_BALLOT_PAYLOAD__</script>'


class BallotTests(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.folder = Path(temp.name)
        self.catalog = self.folder / "mock-catalog.json"
        self.out = self.folder / "ballots"
        self.items = [
            dict(id=f"widget-{n}", structure=f"layout-{n}",
                 actions=list(ballot.study.APP_ACTIONS), audience=["일반"],
                 devices=["iOS", "Android"], styles=["단정"])
            for n in range(5)]
        self.split, self.rows = [], []
        for i, action in enumerate(ballot.study.APP_ACTIONS):
            for j, split in enumerate(("train", "train", "final")):
                meta = dict(project_id=f"request-{i}-{j}", group_id=f"group-{i}-{j}",
                            split=split, action=action)
                self.split.append(meta)
                if split == "train":
                    self.rows.append(dict(
                        project_id=meta["project_id"], group_id=meta["group_id"],
                        role="일반", goal=action, device="both", density=2, fast=True,
                        styles=["단정"], extra="PRIVATE_FIELD",
                        candidates=[dict(candidate_id=item["id"], eligible=True,
                                         density=1, steps=2, extra="PRIVATE_CANDIDATE")
                                    for item in self.items]))
        self.rows[0]["prompt"] = "  원문 <b>한글</b> & </script>\u2028\u2029  "
        self.save()

    def save(self):
        for path, value in ((self.folder / "split.json", self.split),
                            (self.folder / "train.json", self.rows),
                            (self.catalog, {"items": self.items})):
            path.write_text(json.dumps(value, ensure_ascii=False), encoding="utf-8")

    def issue(self, template=TEMPLATE):
        return ballot.issue(self.folder, self.catalog, template=template)

    def version(self, template=TEMPLATE):
        return ballot.ballot_version(self.folder, self.catalog, template=template)

    def test_public_fields_escape_and_position_balance(self):
        paths = self.issue()
        version = self.version()
        self.assertRegex(version, r"^[a-f0-9]{8}$")
        self.assertEqual(len(paths), 3)
        requests = {}
        for i, path in enumerate(paths, 1):
            self.assertEqual(path, self.out / f"train-{version}-r{i}.html")
            html = path.read_text(encoding="utf-8")
            self.assertEqual(html.count("</script>"), 1)
            data = html.split(">", 1)[1].rsplit("<", 1)[0]
            for word in ("<", ">", "&", "\u2028", "\u2029", "PRIVATE", "group-", "group_id"):
                self.assertNotIn(word, data)
            payload = json.loads(data)
            self.assertEqual(set(payload), {"version", "rater", "requests"})
            self.assertEqual(payload["version"], version)
            self.assertEqual(payload["rater"], "r" + str(i))
            rows = payload["requests"]
            self.assertEqual(len(rows), 16)
            self.assertEqual({r["project_id"] for r in rows},
                             {r["project_id"] for r in self.rows})
            for position, row in enumerate(rows):
                original = next(r for r in self.rows if r["project_id"] == row["project_id"])
                visible = {k: original[k] for k in ballot.FIELDS}
                if "prompt" in original:
                    visible["prompt"] = original["prompt"]
                self.assertEqual(row, {**visible, "action": original["goal"],
                                       "candidates": row["candidates"]})
                self.assertCountEqual(row["candidates"], [item["id"] for item in self.items])
                requests.setdefault(row["project_id"], []).append((position, row["candidates"]))
            for pos in range(5):
                counts = Counter(row["candidates"][pos] for row in rows)
                self.assertEqual(sorted(counts.values()), [3, 3, 3, 3, 4])
        for copies in requests.values():
            self.assertEqual(len({pos for pos, _ in copies}), 3)
            for pos in range(5):
                self.assertEqual(len({ids[pos] for _, ids in copies}), 3)

    def test_unchanged_files_preserved_new_versions_separate(self):
        old = self.issue()
        snapshot = [(p.read_bytes(), p.stat().st_mtime_ns) for p in old]
        self.rows.reverse()
        self.rows[0]["candidates"].reverse()
        self.rows[0]["extra"] = "ALSO_PRIVATE"
        self.save()
        self.assertEqual(old, self.issue())
        self.assertEqual(snapshot, [(p.read_bytes(), p.stat().st_mtime_ns) for p in old])
        self.rows[0]["prompt"] = "새로운 조건"
        self.save()
        changed = self.issue()
        rebuilt = self.issue("<!doctype html>" + TEMPLATE)
        self.assertEqual(len(set(old + changed + rebuilt)), 9)
        self.assertEqual(snapshot, [(p.read_bytes(), p.stat().st_mtime_ns) for p in old])

    def test_conflict_preflight_never_overwrites(self):
        self.out.mkdir()
        conflict = self.out / f"train-{self.version()}-r3.html"
        conflict.write_text("preserve", encoding="utf-8")
        with self.assertRaises(FileExistsError):
            self.issue()
        self.assertEqual(list(self.out.iterdir()), [conflict])
        self.assertEqual(conflict.read_text(encoding="utf-8"), "preserve")

    def test_template_contract(self):
        for invalid in ("missing", TEMPLATE * 2):
            with self.assertRaises(ValueError):
                self.issue(invalid)
        self.assertFalse(self.out.exists())
        with patch.object(ballot.subprocess, "run") as run:
            run.return_value.stdout = TEMPLATE.encode("utf-8")
            self.assertEqual(self.version(None), self.version())
            self.assertEqual(run.call_args.args[0],
                             ["node", str(Path(ballot.__file__).with_name("ballot-build.mjs"))])

    def test_reject_incomplete_or_invalid_inputs_before_build(self):
        with patch.object(ballot, "build_template", side_effect=AssertionError):
            row = self.rows.pop()
            self.save()
            with self.assertRaises(ValueError):
                self.issue(None)
            self.rows.append(row)
            candidate = row["candidates"].pop()
            self.save()
            with self.assertRaises(ValueError):
                self.issue(None)
            row["candidates"].append(candidate)
            candidate["eligible"] = False
            self.save()
            with self.assertRaises(ValueError):
                self.issue(None)
            candidate["eligible"] = True
            row["split"] = "final"
            self.save()
            with self.assertRaises(ValueError):
                self.issue(None)
        self.assertFalse(self.out.exists())

    def test_unsafe_csv_ids_rejected(self):
        for unsafe in ("=2+3", "+1", "-2", "@example", "a\tb", "a\nb", "＝1", "\ufeff@A1"):
            with self.subTest(unsafe=unsafe):
                self.split[0]["project_id"] = self.rows[0]["project_id"] = unsafe
                self.save()
                with self.assertRaisesRegex(ValueError, "CSV"):
                    self.issue()
        self.split[0]["project_id"] = self.rows[0]["project_id"] = "safe"
        self.items[0]["id"] = "=1"
        for row in self.rows:
            row["candidates"][0]["candidate_id"] = "=1"
        self.save()
        with self.assertRaisesRegex(ValueError, "CSV"):
            self.issue()
        self.assertFalse(self.out.exists())


if __name__ == "__main__":
    unittest.main()
