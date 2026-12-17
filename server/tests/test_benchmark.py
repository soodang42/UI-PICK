"""All runs use temporary files, a fake credential reader and an offline runner."""
import csv
import io
import json
import sys
import tempfile
import unittest
from contextlib import redirect_stdout
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import patch

from server import benchmark as bench


class Request:
    @staticmethod
    def model_validate(row):
        assert row["consent"] is True
        return SimpleNamespace(**row)


class OfflineService:
    def __init__(self):
        self.budget = SimpleNamespace(status=lambda: {"remaining_krw": 20000})
        self.calls = []
        self.next_error = None

    def run(self, req, model, retry=False):
        self.calls.append((vars(req), model, retry))
        error, self.next_error = self.next_error, None
        if error == "crash":
            raise KeyboardInterrupt()
        ids = req.candidate_ids[:3] if error != "bad-id" else ["outside"]
        return {
            "source": "ai" if error != "auth" else "rules",
            "error": None if error == "bad-id" else error,
            "ranking": [{"id": k, "reason": "Gemini GPT-6-Luna sk-never-export"} for k in ids],
            "questions": ["=2+2"] if req.task == "clarify" else [],
            "edits": [{"target_id": "focus", "property": "size", "value": 18}] if req.task == "edit" else [],
            "cost_krw": 0.2, "estimated_krw": 1.5, "latency_ms": 80 if model == bench.GEMINI else 90,
            "input_tokens": 1000, "output_tokens": 10, "raw": "do-not-copy",
        }


class ComparisonTests(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        private = Path(temp.name)
        self.directory = private / "benchmark"
        self.directory.mkdir()
        self.selection = private / "selected.json"
        self.catalog = {k["id"]: k for k in json.loads(
            (bench.ROOT / "data" / "ui-catalog.json").read_text(encoding="utf-8"))["items"]}
        self.rows = bench._read_inputs(bench.DATA, Request, self.catalog)
        self.service = OfflineService()

    def new(self):
        return bench.Comparison(self.directory, self.rows, Request, self.catalog)

    def test_default_command_makes_no_calls(self):
        mocks = {
            "server.service": SimpleNamespace(Service=lambda: self.service),
            "server.contracts": SimpleNamespace(Request=Request, CATALOG=self.catalog),
        }
        out = io.StringIO()
        with patch.dict(sys.modules, mocks), redirect_stdout(out), \
             patch.object(bench, "PRIVATE", self.directory.parent), \
             patch.object(bench, "read_key", return_value="never-display"):
            self.assertEqual(bench.main([]), 0)
            self.assertEqual(bench.main(["--report"]), 0)
            self.assertEqual(bench.main(["--select"]), 2)
        self.assertNotIn("never-display", out.getvalue())
        self.assertFalse(self.selection.exists())
        self.assertEqual(self.service.calls, [])
        report = self.new().report()
        for name in ("median_ms", "required", "working", "preserved", "cost_krw", "valid_rate"):
            self.assertIsNone(report["models"]["A"][name])

    def test_paired_blind_and_manual_selection(self):
        c = self.new()
        c.run(self.service, interval=0)
        self.assertEqual(len(self.service.calls), 30)
        for i in range(15):
            first, second = self.service.calls[2*i:2*i+2]
            self.assertEqual(first[0], second[0])
            self.assertEqual(first[1], bench.MODELS[i % 2])
            self.assertNotEqual(first[1], second[1])
        report = c.report()
        self.assertTrue(report["complete"])
        self.assertEqual(c.record["models"][report["provisional_alias"]], bench.GEMINI)
        self.assertIsNone(c.select(report))
        self.assertFalse(self.selection.exists())
        sheet = c.sheet.read_text(encoding="utf-8-sig")
        for marker in ("sk-never-export", "Gemini", "GPT-6", "do-not-copy"):
            self.assertNotIn(marker, sheet)
        self.assertNotIn("sk-never-export", c.log.read_text(encoding="utf-8"))
        self.assertIn("'=2+2", sheet)
        rows = list(csv.reader(io.StringIO(sheet)))
        self.assertEqual(len(rows), 31)
        for row in rows[1:]:
            row[-3:] = ["1", "1", "1"]
        with c.sheet.open("w", encoding="utf-8-sig", newline="") as stream:
            csv.writer(stream).writerows(rows)
        resumed = self.new()
        resumed.run(self.service, retry=True, interval=0)
        self.assertEqual(len(self.service.calls), 30)
        result = resumed.report()
        self.assertEqual(result["models"]["A"]["working"], 15)
        self.assertIsNone(result["models"]["B"]["task_ms"]["image"])
        self.assertEqual(resumed.select(result), bench.GEMINI)
        self.assertEqual(json.loads(self.selection.read_text(encoding="utf-8"))["model"], bench.GEMINI)

    def test_auth_stops_and_user_must_opt_in_to_retry(self):
        self.service.next_error = "auth"
        c = self.new()
        c.run(self.service, interval=0)
        self.assertEqual(len(self.service.calls), 1)
        self.assertFalse(c.report()["complete"])
        self.assertIsNone(c.select(c.report()))
        self.new().run(self.service, interval=0)
        self.assertEqual(len(self.service.calls), 1)
        resumed = self.new()
        resumed.run(self.service, retry=True, interval=0)
        self.assertEqual(len(self.service.calls), 31)
        self.assertTrue(self.service.calls[1][2])
        self.assertTrue(resumed.report()["complete"])

    def test_unusable_results_excluded_even_with_success_status(self):
        row = next(r for r in self.rows if r["task"] == "edit")
        reply = self.service.run(SimpleNamespace(**row), bench.GEMINI)
        reply["edits"][0]["target_id"] = "fixed"
        self.assertEqual(bench._result(reply, row, self.catalog)["error"], "locked")
        reply["edits"][0]["target_id"] = "elsewhere"
        self.assertEqual(bench._result(reply, row, self.catalog)["error"], "target")
        reply["ranking"].pop()
        self.assertEqual(bench._result(reply, row, self.catalog)["error"], "schema")
        row = next(r for r in self.rows if r["task"] == "clarify")
        reply = self.service.run(SimpleNamespace(**row), bench.OPENAI)
        reply["questions"] = row["answered"]
        self.assertEqual(bench._result(reply, row, self.catalog)["error"], "repeat")

    def test_crash_and_invalid_recommendation_do_not_pass_as_ai(self):
        self.service.next_error = "crash"
        with self.assertRaises(KeyboardInterrupt):
            self.new().run(self.service, interval=0)
        c = self.new()
        c.run(self.service, interval=0)
        self.assertEqual(len(self.service.calls), 1)
        self.assertEqual(c.report()["last_error"], "interrupted")
        self.service.next_error = "bad-id"
        c.run(self.service, retry=True, interval=0)
        result = c.report()
        model = result["models"][c.calls[0]["alias"]]
        self.assertEqual(model["valid"], 14)
        self.assertEqual(model["errors"]["unknown_id"], 1)
        self.assertNotIn("outside", c.sheet.read_text(encoding="utf-8-sig"))
        self.rows[0]["text"] = "modified comparison"
        with self.assertRaises(ValueError):
            self.new()


if __name__ == "__main__":
    unittest.main()
