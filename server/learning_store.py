"""Render keeps validated numbers, never source code or training examples."""
from hashlib import sha256
import json
import re
import threading

from fastapi.responses import JSONResponse, Response
from starlette.concurrency import run_in_threadpool

from .design_learning import bundled, changes, digest, encode, valid
from .github_identity import training_run
from .team_budget import _transaction


MAX_BYTES = 49152
STATE = "/team/learning/state"
PUBLISH = "/team/learning/publish"


class PostgresHistory:
    def __init__(self, dsn):
        self.dsn = dsn

    def newest(self, db):
        row = db.execute("""SELECT run, snapshot FROM public.uipick_design_history
                            ORDER BY run DESC LIMIT 1""").fetchone()
        if not row:
            return 0, bundled()
        data = json.loads(row[1])
        # Only stored snapshots can belong to a retired model. Keep the
        # independent palette and layout, never reinterpret old row IDs.
        if isinstance(data, dict) and isinstance(data.get("atelier"), dict):
            from .atelier_online import BASE
            version = data["atelier"].get("base")
            if isinstance(version, str) and re.fullmatch("[0-9a-f]{64}", version) and version != BASE:
                del data["atelier"]
        if not valid(data):
            raise ValueError("Invalid stored data")
        return row[0], data

    def read(self):
        with _transaction(self.dsn) as db:
            if not db.execute("SELECT to_regclass('public.uipick_design_history')").fetchone()[0]:
                return 0, bundled()
            return self.newest(db)

    def promote(self, run, previous, models):
        with _transaction(self.dsn) as db:
            db.execute("SELECT pg_advisory_xact_lock(18421106, 302)")
            db.execute("""CREATE TABLE IF NOT EXISTS public.uipick_design_history(
                run bigint PRIMARY KEY CHECK(run > 0), snapshot text NOT NULL,
                created timestamptz NOT NULL DEFAULT current_timestamp)""")
            db.execute("REVOKE ALL ON public.uipick_design_history FROM PUBLIC")
            latest, prior = self.newest(db)
            if run <= latest or digest(prior) != previous:
                raise ValueError("Stale or repeated run")
            changed = changes(prior, models)
            if "atelier" in changed and models["atelier"]["run"] != str(run):
                raise ValueError("Unbound training run")
            # Snapshot the first verified run as the rollback baseline.
            if changed or not latest:
                db.execute("INSERT INTO public.uipick_design_history(run,snapshot) VALUES(%s,%s)",
                           (run, encode(models).decode("ascii")))
        return changed


class HostedLearning:
    def __init__(self, history):
        self.history = history
        self.lock = threading.Lock()
        self.current = bundled()
        self.ready = False
        try:
            self.current = history.read()[1]
            self.ready = True
        except Exception:
            # The UI must be usable with the checked-in model during a DB outage.
            pass

    def exchange(self, origin, path, token, raw):
        # Bind proof to these exact bytes, this host, and this single endpoint.
        run = training_run(token, origin + path + "/" + sha256(raw).hexdigest())
        if not run:
            return Response(status_code=403)
        try:
            packet = json.loads(raw)
            if path == STATE and packet == {}:
                with self.lock:
                    _, models = self.history.read()
                    self.current, self.ready = models, True
                return JSONResponse({"models": models, "revision": digest(models)})
            if (path != PUBLISH or type(packet) is not dict or set(packet) != {"previous", "models"}
                    or not valid(packet["models"])):
                return Response(status_code=422)
            with self.lock:
                models = packet["models"]
                changed = self.history.promote(run, packet["previous"], models)
                self.current, self.ready = models, True
            return JSONResponse({"updated":changed,"revision":digest(models)})
        except (ValueError, TypeError, RecursionError, OverflowError, KeyError):
            return Response(status_code=409)
        except Exception:
            return Response(status_code=503)

    async def handle(self, request, origin):
        headers = request.headers
        bearer = headers.get("authorization", "")
        if ("origin" in headers or "cookie" in headers or len(headers.getlist("authorization")) != 1
                or not bearer.startswith("Bearer ") or len(bearer)>12000
                or headers.get("content-type") != "application/json"):
            return Response(status_code=403)
        raw = bytearray()
        async for block in request.stream():
            if len(raw)+len(block)>MAX_BYTES:
                return Response(status_code=413)
            raw.extend(block)
        return await run_in_threadpool(self.exchange, origin, request.url.path, bearer[7:], bytes(raw))
