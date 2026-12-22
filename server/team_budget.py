"""Shared PostgreSQL spending ceiling for the hosted, OpenAI-only service.

The operator supplies one cumulative team allowance in KRW, excluding credit
to leave untouched. This ledger does not inspect or top up provider balances.
Initialization is a separate one-time operation, never a side effect of a call.
"""
from contextlib import contextmanager
from typing import NamedTuple
from urllib.parse import parse_qs, urlsplit
from uuid import uuid4

from .budget import BudgetExceeded, PLATE_MODEL, TERRA, UNIT, _price


# Run as one transaction under the deployment's bootstrap flag. No UPSERT,
# truncation, or "repair" when either an existing table or its state is missing.
BOOTSTRAP_SQL = """
DO $bootstrap$
BEGIN
    PERFORM pg_advisory_xact_lock(18421106, 301);
    IF to_regclass('public.uipick_team_account') IS NULL
       AND to_regclass('public.uipick_team_charges') IS NULL THEN
        CREATE TABLE public.uipick_team_account (
            id smallint PRIMARY KEY CHECK (id = 1),
            used bigint NOT NULL CHECK (used >= 0),
            tickets bigint NOT NULL CHECK (tickets >= 0)
        );
        CREATE TABLE public.uipick_team_charges (
            ticket uuid PRIMARY KEY,
            held bigint NOT NULL CHECK (held > 0),
            cost bigint CHECK (cost >= 0),
            uncertain boolean NOT NULL DEFAULT false
        );
        REVOKE ALL ON public.uipick_team_account, public.uipick_team_charges FROM PUBLIC;
        INSERT INTO public.uipick_team_account (id, used, tickets) VALUES (1, 0, 0);
    END IF;
    IF NOT EXISTS (
        SELECT 1 FROM public.uipick_team_account
        WHERE id = 1
          AND tickets = (SELECT count(*) FROM public.uipick_team_charges)
          AND used = (SELECT coalesce(sum(coalesce(cost, held)), 0)
                      FROM public.uipick_team_charges)
    ) THEN
        RAISE EXCEPTION 'Incomplete budget ledger';
    END IF;
END;
$bootstrap$;
"""

# Cross-check the singleton against the journal in a single consistent snapshot.
# The check detects emptied journals, missing tickets and accidental counter resets.
_BALANCE = """
SELECT used FROM public.uipick_team_account
WHERE id = 1 AND used >= 0
  AND tickets = (SELECT count(*) FROM public.uipick_team_charges)
  AND used = (SELECT coalesce(sum(coalesce(cost, held)), 0)
              FROM public.uipick_team_charges)
"""
_RESERVE = """
UPDATE public.uipick_team_account
SET used = used + %s, tickets = tickets + 1
WHERE id = 1 AND used <= %s
RETURNING used
"""
_INSERT = "INSERT INTO public.uipick_team_charges (ticket, held) VALUES (%s, %s)"
_LOCK = "SELECT held, cost, uncertain FROM public.uipick_team_charges WHERE ticket = %s FOR UPDATE"
_SETTLE = "UPDATE public.uipick_team_charges SET cost = %s, uncertain = %s WHERE ticket = %s AND cost IS NULL"
_ADJUST = "UPDATE public.uipick_team_account SET used = used + %s WHERE id = 1"


class _Ticket(NamedTuple):
    key: str
    held: int
    model: str


@contextmanager
def _transaction(dsn):
    if not isinstance(dsn, str) or not dsn or any(c.isspace() or ord(c) < 32 for c in dsn):
        raise ValueError("Missing database URL")
    parsed = urlsplit(dsn)
    if (parsed.scheme not in ("postgresql", "postgres") or not parsed.hostname or
            not parsed.path.strip("/") or parsed.fragment or parsed.port == 0):
        raise ValueError("Invalid database URL")
    query = parse_qs(parsed.query)
    mode = query.get("sslmode", ["require"])[-1]
    if mode not in ("require", "verify-ca", "verify-full"):
        raise ValueError("TLS required")
    import psycopg  # Keep local/offline installs independent of the hosted driver.

    # A psycopg connection context commits on successful exit, then closes.
    # Never hold a database transaction while waiting for a model response.
    with psycopg.connect(dsn, connect_timeout=4, sslmode=mode, autocommit=False,
                         prepare_threshold=None) as db:
        db.execute("SET LOCAL statement_timeout = '4s'")
        db.execute("SET LOCAL lock_timeout = '1500ms'")
        db.execute("SET LOCAL synchronous_commit = on")
        yield db


def _used(db):
    row = db.execute(_BALANCE).fetchone()
    if not row or type(row[0]) is not int or row[0] < 0:
        raise ValueError("Budget unavailable")
    return row[0]


def initialize(dsn: str) -> bool:
    """Explicit first installation only. A missing or corrupt ledger fails closed."""
    try:
        with _transaction(dsn) as db:
            db.execute(BOOTSTRAP_SQL)
            _used(db)
        return True
    except Exception:
        # A driver exception may contain connection or role information.
        return False


def _receipt(amount, uncertain):
    return {"cost_krw": amount / UNIT, "estimated_krw": amount / UNIT,
            "uncertain": bool(uncertain)}


class TeamBudget:
    def __init__(self, dsn: str, limit_krw: int):
        self._dsn = dsn
        self._limit = (limit_krw * UNIT if type(limit_krw) is int
                       and 0 < limit_krw <= (2**63 - 1) // UNIT else 0)

    def status(self):
        if self._limit:
            try:
                with _transaction(self._dsn) as db:
                    used = _used(db)
                return {"offline": False, "warning": used * 5 >= self._limit * 4,
                        "remaining_krw": max(0, self._limit - used) / UNIT}
            except Exception:
                pass
        return {"offline": True, "warning": True, "remaining_krw": 0}

    def reserve(self, project_id, model, task, max_input, max_output, *,
                free=False, media="text", retry=False):
        # All attempts, including retries, have to reserve independently. Never
        # persist the task, client, prompt, project, or other request attributes.
        text = media == "text" and model == TERRA and not (task == "direct" and retry)
        image = model == PLATE_MODEL and media == "image" and task == "plates" and not retry
        if self._limit and free is False and (text or image):
            try:
                amount = _price(model, max_input, max_output)
                if 0 < amount <= self._limit:
                    ticket = _Ticket(uuid4().hex, amount, model)
                    with _transaction(self._dsn) as db:
                        # PostgreSQL serializes competing updates to one row and
                        # rechecks the predicate after waiting for a prior writer.
                        row = db.execute(_RESERVE, (amount, self._limit - amount)).fetchone()
                        if not row:
                            raise BudgetExceeded()
                        db.execute(_INSERT, (ticket.key, ticket.held))
                        if _used(db) != row[0]:
                            raise BudgetExceeded()
                    return ticket  # Only after a confirmed commit.
            except Exception:
                pass
        raise BudgetExceeded("팀 예산을 확인할 수 없거나 한도에 도달했어요.")

    def settle(self, ticket, input_tokens, output_tokens, latency_ms, outcome):
        """Uncertain receipts and interrupted transactions keep their full hold."""
        if not isinstance(ticket, _Ticket):
            raise ValueError("Invalid budget ticket")
        try:
            actual = _price(ticket.model, input_tokens, output_tokens)
        except ValueError:
            actual = None
        try:
            with _transaction(self._dsn) as db:
                row = db.execute(_LOCK, (ticket.key,)).fetchone()
                if not row or row[0] != ticket.held:
                    raise ValueError("Missing budget ticket")
                held, cost, uncertain = row
                if cost is None:
                    uncertain = actual is None
                    cost = held if uncertain else actual
                    db.execute(_SETTLE, (cost, uncertain, ticket.key))
                    # If usage ever exceeds the estimate, record the whole charge.
                    db.execute(_ADJUST, (cost - held,))
                    _used(db)
            return _receipt(cost, uncertain)
        except Exception:
            # A failure must not trigger a second model request or a refund.
            return _receipt(ticket.held, True)

    def finish(self, project_id, completed):
        # Project activity is local to the browser.
        return None

    def report(self):
        raise PermissionError("Hosted usage reports are disabled.")
