"""Offline accounting checks. All prices use artificial token totals."""
import json
import tempfile
import unittest
from concurrent.futures import ProcessPoolExecutor, ThreadPoolExecutor
from pathlib import Path

from server.budget import Budget, BudgetExceeded


LUNA = "gpt-6-luna"
GEMINI = "gemini-3.1-flash-lite"


def _try_reservation(path):
    try:
        Budget(path).reserve("parallel", LUNA, "recommend", 40_000_000, 0, retry=True)
        return 1
    except BudgetExceeded:
        return 0


class BudgetTests(unittest.TestCase):
    def setUp(self):
        directory = tempfile.TemporaryDirectory()
        self.addCleanup(directory.cleanup)
        self.path = Path(directory.name) / "test.sqlite"
        self.budget = Budget(self.path)

    def test_settle_releases_unused_and_ignores_duplicate_receipt(self):
        b = self.budget
        ticket = b.reserve("p", LUNA, "edit", 5000, 2000)
        self.assertEqual(b.status()["reserved_krw"], 2.25)
        first = b.settle(ticket, 5000, 1000, 50, "ok")
        self.assertEqual(first["cost_krw"], 1.5)
        self.assertEqual(first, b.settle(ticket, 0, 0, 1, "duplicate"))
        self.assertEqual(b.status()["reserved_krw"], 0)
        self.assertEqual(b.status()["remaining_krw"], 19998.5)
        for _ in range(3):
            key = b.reserve("p", LUNA, "edit", 1, 0)
            b.settle(key, 1, 0, 2, "ok")
        self.assertEqual(b.status()["spent_krw"], 1.50045)

    def test_warning_and_block_include_pending_and_retries(self):
        b = self.budget
        large = b.reserve("p", LUNA, "edit", 106_666_666, 0)
        self.assertFalse(b.status()["warning"])
        b.settle(large, 106_666_666, 0, 20, "ok")
        retry = b.reserve("p", LUNA, "edit", 1, 0, retry=True)
        self.assertTrue(b.status()["warning"])
        b.reserve("p", LUNA, "edit", 26_666_666, 0)
        self.assertEqual(b.status()["remaining_krw"], 0.00005)
        with self.assertRaises(BudgetExceeded):
            Budget(self.path).reserve("other", LUNA, "edit", 1, 0)
        b.settle(retry, 0, 0, 20, "not_sent")
        b.reserve("p", LUNA, "edit", 1, 0, retry=True)
        self.assertEqual(b.report()["total"]["calls"], 4)

    def test_restart_does_not_open_more_funds_after_timeout(self):
        ticket = self.budget.reserve("p", LUNA, "recommend", 5000, 2000)
        restarted = Budget(self.path)
        self.assertEqual(restarted.status()["reserved_krw"], 2.25)
        receipt = restarted.settle(ticket, None, None, 7500, "timeout")
        self.assertTrue(receipt["uncertain"])
        self.assertEqual(receipt["cost_krw"], 2.25)
        self.assertEqual(restarted.status()["uncertain_krw"], 2.25)
        self.assertEqual(restarted.status()["remaining_krw"], 19997.75)
        self.assertEqual(restarted.status()["reserved_krw"], 0)

    def test_aggregates_distinguish_free_media_and_interrupted_projects(self):
        b = self.budget
        self.assertIsNone(b.report()["completed"]["avg_calls"])
        a = b.reserve("a", GEMINI, "recommend", 5000, 1000, free=True)
        self.assertEqual(b.status()["reserved_krw"], 0)
        self.assertEqual(b.settle(a, 5000, 1000, 90, "ok")["estimated_krw"], 4.125)
        b.finish("a", completed=True)
        for latency, outcome in [(110, "invalid_json"), (130, "ok")]:
            ticket = b.reserve("a", LUNA, "recommend", 5000, 1000, retry=latency == 130)
            b.settle(ticket, 5000, 1000, latency, outcome)
        b.finish("a", completed=True)
        image = b.reserve("b", GEMINI, "image", 5000, 2000, media="image")
        b.finish("b", completed=False)
        b.settle(image, 5000, 2000, 150, "cancelled")
        report = b.report()
        json.dumps(report, allow_nan=False)
        self.assertEqual(report["by_media"]["image"]["cost_krw"], 6.375)
        self.assertEqual(report["by_media"]["text"]["cost_krw"], 3)
        self.assertEqual(report["by_task"]["recommend"]["median_ms"], 110)
        self.assertEqual(report["by_outcome"]["invalid_json"]["calls"], 1)
        self.assertEqual(report["by_model"][LUNA]["retries"], 1)
        self.assertEqual(report["completed"]["sessions"], 2)
        self.assertEqual(report["completed"]["projects"], 1)
        self.assertEqual(report["completed"]["avg_calls_per_save"], 1.5)
        self.assertEqual(report["completed"]["avg_calls"], 3)
        self.assertEqual(report["completed"]["avg_cost_krw"], 3)
        self.assertEqual(report["interrupted"]["cost_krw"], 6.375)
        self.assertEqual(report["spent_krw"], 9.375)

    def test_secrets_and_bad_values_are_not_stored(self):
        b = self.budget
        key = b.reserve("user@example.test", LUNA, "secret text", 400, 55)
        with self.assertRaises(ValueError):
            b.settle(key, -1, 0, 2, "invalid")
        self.assertGreater(b.status()["reserved_krw"], 0)
        with self.assertRaises(ValueError):
            b.reserve("a", LUNA, "edit", 1, 0, free="false")
        b.settle(key, 123, 33, 2, "sk-private")
        data = self.path.read_bytes()
        for secret in (b"user@example.test", b"secret text", b"sk-private"):
            self.assertNotIn(secret, data)

    def test_parallel_threads(self):
        with ThreadPoolExecutor(max_workers=4) as pool:
            self.assertEqual(sum(pool.map(_try_reservation, [self.path] * 8)), 3)
        self.assertEqual(self.budget.status()["reserved_krw"], 18000)

    def test_parallel_processes(self):
        with ProcessPoolExecutor(max_workers=3) as pool:
            self.assertEqual(sum(pool.map(_try_reservation, [self.path] * 6)), 3)
        self.assertEqual(self.budget.status()["reserved_krw"], 18000)


if __name__ == "__main__":
    unittest.main()
