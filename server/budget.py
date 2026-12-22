"""Team-wide API reservations and measurements for one shared SQLite file.

Only the server chooses model, price tier, and upper bounds. No request text,
images, model responses, API keys, or raw project identifiers are needed.
"""
import hashlib
import math
import re
import sqlite3
import uuid
from contextlib import contextmanager
from pathlib import Path
from statistics import median


# At 1,500 KRW/USD, USD per million tokens converts to micro-KRW per token.
# All comparisons and additions use integers, even for sub-won requests.
UNIT = 1_000_000
PLATE_MODEL = "gpt-image-2.6-flare"
TERRA = "gpt-6.1-terra"
# Text-to-image only, no image inputs, edits or streaming previews.
# https://developers.openai.com/api/docs/models/gpt-image-2.6-flare
RATES = {"gpt-6-luna": (150, 750), TERRA: (1_500, 7_500), "gemini-3.1-flash-lite": (375, 2250),
         PLATE_MODEL: (7_500, 45_000)}
WARNING = 16_000 * UNIT
LIMIT = 20_000 * UNIT


class BudgetExceeded(Exception):
    """Do not issue the upstream request."""


def _price(model, inputs, outputs):
    if model not in RATES:
        raise ValueError("Unsupported pricing model")
    if any(type(n) is not int or not 0 <= n <= 2**31 for n in (inputs, outputs)):
        raise ValueError("Expected nonnegative token counts")
    inp, out = RATES[model]
    return inp * inputs + out * outputs


def _code(value):
    # Only stable task and error codes belong in the ledger, never exceptions.
    if isinstance(value, str) and re.fullmatch(r"[a-z][a-z0-9_-]{0,47}", value):
        if not value.startswith(("sk-", "sk_", "bearer", "aiza", "ghp_")):
            return value
    return "other"


def _digest(project_id):
    return hashlib.sha256(project_id.encode("utf-8")).hexdigest()


def _status(db):
    spent, pending, uncertain = db.execute("""
        SELECT coalesce(sum(cost),0),
               coalesce(sum(CASE WHEN cost IS NULL THEN held ELSE 0 END),0),
               coalesce(sum(CASE WHEN uncertain=1 THEN cost ELSE 0 END),0)
        FROM budget_calls
    """).fetchone()
    return {
        "warning": spent + pending >= WARNING,
        "remaining_krw": max(0, LIMIT - spent - pending) / UNIT,
        "spent_krw": spent / UNIT, "reserved_krw": pending / UNIT,
        "uncertain_krw": uncertain / UNIT, "limit_krw": LIMIT / UNIT,
        "warning_krw": WARNING / UNIT,
    }


def _receipt(row):
    return {"cost_krw": row["cost"] / UNIT, "estimated_krw": row["nominal"] / UNIT,
            "uncertain": bool(row["uncertain"])}


class Budget:
    def __init__(self, path):
        self.path = Path(path).resolve()
        self.path.parent.mkdir(parents=True, exist_ok=True)
        with self._connection(write=True) as db:
            db.execute("""CREATE TABLE IF NOT EXISTS budget_sessions(
                id INTEGER PRIMARY KEY, project TEXT NOT NULL, state TEXT NOT NULL
            )""")
            db.execute("""CREATE UNIQUE INDEX IF NOT EXISTS active_project
                ON budget_sessions(project) WHERE state='active'""")
            db.execute("""CREATE TABLE IF NOT EXISTS budget_calls(
                ticket TEXT PRIMARY KEY, session INTEGER NOT NULL REFERENCES budget_sessions(id),
                created TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
                model TEXT NOT NULL, task TEXT NOT NULL, media TEXT NOT NULL,
                free INTEGER NOT NULL, retry INTEGER NOT NULL, held INTEGER NOT NULL,
                nominal INTEGER NOT NULL, cost INTEGER, uncertain INTEGER,
                input_tokens INTEGER, output_tokens INTEGER, latency_ms REAL, outcome TEXT
            )""")

    @contextmanager
    def _connection(self, write=False):
        db = sqlite3.connect(self.path, isolation_level=None, timeout=15)
        db.row_factory = sqlite3.Row
        try:
            db.execute("PRAGMA foreign_keys=ON")
            # Lock before checking available funds, including across workers.
            db.execute("BEGIN IMMEDIATE" if write else "BEGIN")
            yield db
            db.commit()
        finally:
            db.close()  # rolls back on errors

    def reserve(self, project_id, model, task, max_input, max_output, *,
                free=False, media="text", retry=False):
        nominal = _price(model, max_input, max_output)
        if not nominal or type(free) is not bool or media not in ("text", "image"):
            raise ValueError("Invalid reservation")
        held = 0 if free else nominal
        ticket = uuid.uuid4().hex
        project = _digest(project_id)
        with self._connection(write=True) as db:
            used = db.execute("SELECT coalesce(sum(coalesce(cost,held)),0) FROM budget_calls").fetchone()[0]
            if used + held > LIMIT:
                raise BudgetExceeded("팀 API 사용 한도 20,000원을 넘는 요청입니다.")
            db.execute("INSERT OR IGNORE INTO budget_sessions(project,state) VALUES(?,'active')", (project,))
            db.execute("""
                INSERT INTO budget_calls(ticket,session,model,task,media,free,retry,held,nominal)
                SELECT ?,id,?,?,?,?,?,?,? FROM budget_sessions WHERE project=? AND state='active'
            """, (ticket, model, _code(task), media, free, bool(retry), held, nominal, project))
        return ticket

    def settle(self, ticket, input_tokens, output_tokens, latency_ms, outcome):
        """Use (0, 0) for confirmed no charge and (None, None) if unknown.

        Unsettled reservations survive a crash. A timeout is never assumed free.
        Repeated delivery of a receipt cannot alter or double-charge the total.
        """
        with self._connection(write=True) as db:
            row = db.execute("SELECT * FROM budget_calls WHERE ticket=?", (ticket,)).fetchone()
            if row is None:
                raise ValueError("Unknown reservation")
            if row["cost"] is not None:
                return _receipt(row)
            uncertain = input_tokens is None or output_tokens is None
            if uncertain:
                input_tokens = output_tokens = None
                nominal = row["nominal"]
            else:
                nominal = _price(row["model"], input_tokens, output_tokens)
            if not math.isfinite(latency_ms) or latency_ms < 0:
                raise ValueError("Invalid latency")
            # Keep the actual charge even if a provider exceeded the estimate.
            cost = 0 if row["free"] else nominal
            db.execute("""
                UPDATE budget_calls SET nominal=?,cost=?,uncertain=?,input_tokens=?,
                  output_tokens=?,latency_ms=?,outcome=? WHERE ticket=?
            """, (nominal, cost, uncertain, input_tokens, output_tokens,
                  latency_ms, _code(outcome), ticket))
            return _receipt({"cost": cost, "nominal": nominal, "uncertain": uncertain})

    def status(self):
        with self._connection() as db:
            return _status(db)

    def finish(self, project_id, completed: bool):
        with self._connection(write=True) as db:
            db.execute("""UPDATE budget_sessions SET state=?
                          WHERE project=? AND state='active'""",
                       ("completed" if completed else "interrupted", _digest(project_id)))

    def report(self):
        with self._connection() as db:
            result = _status(db)
            rows = db.execute("""
                SELECT c.*,s.state,s.project FROM budget_calls c JOIN budget_sessions s ON c.session=s.id
            """).fetchall()
        for field in ("task", "media", "model", "outcome"):
            groups = {}
            for row in rows:
                groups.setdefault(row[field] or "pending", []).append(row)
            result["by_" + field] = {name: _summary(group) for name, group in groups.items()}
        for state in ("active", "completed", "interrupted"):
            subset = [r for r in rows if r["state"] == state]
            sessions = len({r["session"] for r in subset})
            count = len({r["project"] for r in subset})
            stats = _summary(subset)
            stats.update(projects=count, sessions=sessions, avg_calls=len(subset) / count if count else None,
                         avg_calls_per_save=len(subset) / sessions if sessions and state=="completed" else None,
                         avg_cost_krw=stats["cost_krw"] / count if count else None)
            result[state] = stats
        result["total"] = _summary(rows)
        return result


def _summary(rows):
    settled = [r for r in rows if r["cost"] is not None]
    return {
        "calls": len(rows), "pending": len(rows) - len(settled),
        "retries": sum(r["retry"] for r in rows),
        "uncertain": sum(r["uncertain"] for r in settled),
        "cost_krw": sum(r["cost"] for r in settled) / UNIT,
        "estimated_krw": sum(r["nominal"] for r in settled) / UNIT,
        "input_tokens": sum(r["input_tokens"] or 0 for r in settled),
        "output_tokens": sum(r["output_tokens"] or 0 for r in settled),
        "median_ms": median(r["latency_ms"] for r in settled) if settled else None,
    }
