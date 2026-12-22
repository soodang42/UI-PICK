"""Offline compatibility and invariants. No network access or PostgreSQL is needed."""
from concurrent.futures import ThreadPoolExecutor
from contextlib import contextmanager
import re
import sqlite3
import sys
import threading
from types import SimpleNamespace
from unittest import TestCase
from unittest.mock import patch

from server.budget import BudgetExceeded, TERRA
from server.keys import OPENAI
from server.team_budget import BOOTSTRAP_SQL, TeamBudget, initialize

URL = "postgresql://test.invalid/team"
OFFLINE = {"offline": True, "warning": True, "remaining_krw": 0}


class MemoryDriver:
    """Exercise the actual DML on a serialized in-memory connection.

    PostgreSQL-specific DDL, row locking and wire protocol are not tested here.
    Each context acts as a committed transaction or a complete rollback.
    """
    def __init__(self):
        self.db = sqlite3.connect(":memory:", check_same_thread=False, isolation_level=None)
        self.mutex = threading.Lock()
        self.sql = []
        self.failed = ""
        self.connections = 0
        self.options = {}

    def fault(self, marker):
        if marker == self.failed:
            raise RuntimeError("private database detail")

    @contextmanager
    def connect(self, url, **options):
        self.connections += 1
        self.options = options
        self.fault("connect")
        with self.mutex:
            self.db.execute("BEGIN")
            try:
                yield self
                self.fault("commit")
                self.db.commit()
            except BaseException:
                self.db.rollback()
                raise

    def execute(self, sql, params=()):
        self.sql.append((sql, params))
        if sql.startswith("SET LOCAL"):
            return
        if sql == BOOTSTRAP_SQL:
            if not self.db.execute("SELECT count(*) FROM sqlite_master WHERE type='table'").fetchone()[0]:
                for statement in re.findall(r"(?:CREATE TABLE|INSERT INTO).*?;", sql, re.S):
                    self.db.execute(statement.replace("public.", ""))
            return
        self.fault(sql.lstrip().split()[0])
        return self.db.execute(sql.replace("public.", "").replace("%s", "?").replace(" FOR UPDATE", ""), params)


class TeamBudgetTests(TestCase):
    def setUp(self):
        self.driver = MemoryDriver()
        self.addCleanup(self.driver.db.close)
        self.enterContext(patch.dict(sys.modules, {"psycopg": SimpleNamespace(connect=self.driver.connect)}))
        self.team = TeamBudget(URL, 3)

    def reserve(self, team=None):
        return (team or self.team).reserve("never-store-id", TERRA, "never-store-task", 100, 80)

    def test_disabled_or_invalid_config_never_connects(self):
        limits = [0, -1, False, True, None, "0", 1.5, 2**63]
        urls = ["", None, "sqlite://test.invalid/team", "postgresql:///team",
                "postgres://test.invalid:bad/team", URL + "?sslmode=disable"]
        for team in [*(TeamBudget(URL, x) for x in limits), *(TeamBudget(x, 3) for x in urls)]:
            self.assertEqual(team.status(), OFFLINE)
            with self.assertRaises(BudgetExceeded):
                self.reserve(team)
        self.assertEqual(self.driver.connections, 0)

    def test_terra_only_for_editor_and_single_direct_call(self):
        self.assertTrue(initialize(URL))
        ledger = TeamBudget(URL, 60)
        for task, options in [("direct", {"retry": True}), ("direct", {"media": "image"})]:
            with self.assertRaises(BudgetExceeded):
                ledger.reserve("p", TERRA, task, 1000, 7600, **options)
        for task in ("compose", "direct", "intake", "recommend"):
            with self.assertRaises(BudgetExceeded):
                ledger.reserve("p", OPENAI, task, 1000, 7600)
        ticket = ledger.reserve("p", TERRA, "direct", 1000, 7600)
        self.assertEqual(ledger.status()["remaining_krw"], 1.5)
        with self.assertRaises(BudgetExceeded):
            ledger.reserve("p", OPENAI, "direct", 1000, 7600)
        self.assertEqual(ledger.settle(ticket, 500, 100, 45, "ok")["cost_krw"], 1.5)
        self.assertEqual(ledger.status()["remaining_krw"], 58.5)

    def test_requires_explicit_initialization_and_preserves_balance(self):
        self.assertEqual(self.team.status(), OFFLINE)
        with self.assertRaises(BudgetExceeded):
            self.reserve()
        self.assertTrue(initialize(URL))
        ticket = self.reserve()
        self.assertTrue(initialize(URL))
        reopened = TeamBudget(URL, 3)
        self.assertEqual(reopened.status()["remaining_krw"], 2.25)
        self.assertEqual(reopened.settle(ticket, 50, 10, 45, "ok")["cost_krw"], .15)
        self.assertEqual(self.team.status()["remaining_krw"], 2.85)
        self.assertEqual(self.team.settle(ticket, 0, 0, 1, "other")["cost_krw"], .15)
        self.assertEqual(reopened.status()["remaining_krw"], 2.85)
        self.assertNotIn("never-store", repr(self.driver.sql))
        self.assertNotIn(URL, repr(reopened))
        self.assertIsNone(reopened.finish("never-store-id", True))
        with self.assertRaises(PermissionError):
            reopened.report()

    def test_status_read_only_and_no_automatic_repairs(self):
        self.assertTrue(initialize(URL))
        self.driver.sql.clear()
        self.assertEqual(self.team.status(), {"offline": False, "warning": False, "remaining_krw": 3})
        self.assertTrue(all(sql.lstrip().startswith(("SELECT", "SET LOCAL")) for sql, _ in self.driver.sql))
        self.assertEqual(self.driver.options["sslmode"], "require")
        TeamBudget(URL + "?sslmode=verify-full", 1).status()
        self.assertEqual(self.driver.options["sslmode"], "verify-full")
        self.reserve()
        self.driver.db.execute("DELETE FROM uipick_team_charges")
        self.assertEqual(self.team.status(), OFFLINE)
        with self.assertRaises(BudgetExceeded):
            self.reserve()
        self.assertFalse(initialize(URL))
        self.driver.db.execute("DROP TABLE uipick_team_charges")
        self.assertFalse(initialize(URL))
        self.assertEqual(self.team.status(), OFFLINE)

    def test_lost_singleton_stays_offline(self):
        self.assertTrue(initialize(URL))
        self.driver.db.execute("DELETE FROM uipick_team_account")
        self.assertFalse(initialize(URL))
        self.assertEqual(self.team.status(), OFFLINE)
        with self.assertRaises(BudgetExceeded):
            self.reserve()

    def test_no_bypass_or_accidental_provider_switch(self):
        self.assertTrue(initialize(URL))
        for model, free, media in [(TERRA, True, "text"), ("unknown", False, "text"), (TERRA, False, "image")]:
            with self.assertRaises(BudgetExceeded):
                self.team.reserve("id", model, "task", 1, 1, free=free, media=media)
        for n in (False, -1, 2**31, 1.5):
            with self.assertRaises(BudgetExceeded):
                self.team.reserve("id", TERRA, "task", n, 2)
        self.assertEqual(self.team.status()["remaining_krw"], 3)

    def test_concurrent_workers_cannot_exceed_ceiling(self):
        self.assertTrue(initialize(URL))

        def reserve(_):
            try:
                return self.reserve(TeamBudget(URL, 3))
            except BudgetExceeded:
                return None

        with ThreadPoolExecutor(max_workers=8) as pool:
            allowed = [r for r in pool.map(reserve, range(20)) if r]
            self.assertEqual(len(allowed), 4)
            self.assertEqual(self.team.status(), {"offline": False, "warning": True, "remaining_krw": 0})
            list(pool.map(lambda _: self.team.settle(allowed[0], 0, 0, 12, "auth"), range(12)))
        self.assertEqual(self.team.status()["remaining_krw"], .75)

    def test_hold_survives_unknown_receipt_and_disconnect(self):
        self.assertTrue(initialize(URL))
        ticket = self.reserve()
        self.assertTrue(self.team.settle(ticket, None, None, 2000, "timeout")["uncertain"])
        self.assertTrue(self.team.settle(ticket, 0, 0, 1, "ok")["uncertain"])
        other = self.reserve()
        self.driver.failed = "commit"
        receipt = self.team.settle(other, 10, 50, 50, "ok")
        self.assertTrue(receipt["uncertain"])
        self.assertEqual(receipt["cost_krw"], .75)
        self.driver.failed = ""
        self.assertEqual(TeamBudget(URL, 3).status()["remaining_krw"], 1.5)
        self.team.settle(self.reserve(), 1, 5000, 2, "ok")
        self.assertEqual(self.team.status()["remaining_krw"], 0)

    def test_no_permission_on_connection_or_commit_failure(self):
        self.assertTrue(initialize(URL))
        for marker in ("connect", "SELECT", "UPDATE", "INSERT", "commit"):
            self.driver.failed = marker
            with self.assertRaises(BudgetExceeded) as caught:
                self.reserve()
            self.assertNotIn("private database", str(caught.exception))
            self.assertIsNone(caught.exception.__context__)
            if marker in ("connect", "SELECT", "commit"):
                self.assertEqual(self.team.status(), OFFLINE)
        self.driver.failed = ""
        self.assertEqual(self.team.status()["remaining_krw"], 3)
