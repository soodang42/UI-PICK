"""Append-only project snapshots. Only called through the authenticated team gate."""
import os
from uuid import UUID, uuid4

from fastapi import Request
from fastapi.responses import JSONResponse

LIST = """select version_id, label, saved_at, design->>'name', design->>'id'
          from uipick_private.versions where owner_key=%s order by saved_at desc"""
READ = "select design from uipick_private.versions where owner_key=%s and version_id=%s"
SAVE = """insert into uipick_private.versions(owner_key,version_id,label,design)
          values (%s,%s,%s,%s) on conflict do nothing"""


def check_version_store(dsn):
    """Check the hosted connection without committing a fixture or logging secrets."""
    try:
        import psycopg
        from psycopg.types.json import Jsonb
        key = uuid4()
        owner = "probe-" + key.hex
        design = {"id": str(key), "name": "연결 확인", "revision": 2,
                  "screens": [{"locks": {"font": True}, "target": "home"}],
                  "web": {"pages": [{"width": 390}]}}
        with psycopg.connect(dsn, connect_timeout=5, autocommit=True) as db:
            with db.transaction(force_rollback=True):
                db.execute("SET LOCAL statement_timeout = '3s'")
                db.execute(SAVE, (owner, key, "probe", Jsonb(design)))
                listed = db.execute(LIST, (owner,)).fetchone()
                restored = db.execute(READ, (owner, key)).fetchone()
                ok = bool(listed and listed[0] == key and restored and restored[0] == design)
            return "ok" if ok else "mismatch"
    except Exception as exc:
        return type(exc).__name__


def attach_versions(app):
    @app.post("/api/versions")
    def versions(request: Request, body: dict):
        owner = request.state.version_owner
        dsn = os.getenv("UIPICK_PROJECT_DATABASE_URL")
        if not dsn:
            return JSONResponse({"error": "unconfigured"}, 503)
        try:
            import psycopg
            from psycopg.types.json import Jsonb
            with psycopg.connect(dsn, connect_timeout=5) as db:
                if body == {}:
                    return [dict(key=k, label=l, at=t, name=n, projectId=i)
                            for k,l,t,n,i in db.execute(LIST, (owner,))]
                key = UUID(str(body.get("key")))
                if "design" not in body:
                    row = db.execute(READ, (owner, key)).fetchone()
                    return row[0] if row else JSONResponse({}, 404)
                design, label = body["design"], body.get("label")
                if not (isinstance(design, dict) and isinstance(design.get("id"), str)
                        and isinstance(design.get("name"), str) and isinstance(design.get("screens"), list)
                        and isinstance(label, str) and 0 < len(label.strip()) <= 80):
                    return JSONResponse({}, 422)
                db.execute(SAVE, (owner, key, label, Jsonb(design)))
                return {"saved": True}
        except ValueError:
            return JSONResponse({}, 422)
        except Exception:
            return JSONResponse({"error": "storage"}, 503)
