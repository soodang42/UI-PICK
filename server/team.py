"""Render-only entry point. Team workspace and limited public contest demo."""
import base64
import hashlib
import time
from .team_budget import _transaction
import hmac
from .versions import attach_versions, check_version_store
import json
import os
import secrets
import re
from contextvars import ContextVar
from pathlib import Path
from urllib.parse import parse_qs

from cryptography.fernet import Fernet, InvalidToken
from cryptography.hazmat.primitives import hashes
from cryptography.hazmat.primitives.kdf.hkdf import HKDF
from fastapi import Request
from fastapi.responses import HTMLResponse, JSONResponse, RedirectResponse, Response
from starlette.middleware.trustedhost import TrustedHostMiddleware

from starlette.concurrency import run_in_threadpool

from .api import build_api
from .team_access import Bindings, Pairing
from .keys import OPENAI
from .design_learning import CURRENT
from .learning_store import HostedLearning, PostgresHistory, STATE, PUBLISH
from .service import Service
from .team_budget import TeamBudget, initialize


COOKIE = "__Host-uipick"
SESSION_SECONDS = 7 * 86400
PROTECTED = {("GET", "/"), ("GET", "/api/status"), ("POST", "/api/compose"),
             ("POST", "/api/analyze"), ("POST", "/api/recommend"), ("POST", "/api/guide"),
             ("POST", "/api/session/finish"), ("POST", "/api/plates"),
             ("POST", "/api/versions"), ("POST", "/api/brief/link"), ("POST", "/api/brief/image")}


def _unlock(code, envelopes):
    # Each login code is a random 256-bit Fernet key, never a human password.
    # The host receives encrypted credentials only. Never send an envelope
    # to the browser. Changing one envelope revokes that member's sessions.
    if not re.fullmatch(rb"[A-Za-z0-9_-]{43}=?", code):
        return None
    try:
        box = Fernet(code.rstrip(b"=") + b"=")
        for envelope in envelopes:
            try:
                value = box.decrypt(envelope).decode("ascii")
                if value.startswith("sk-") and value.isprintable():
                    return value
            except InvalidToken:
                continue
    except (ValueError, TypeError):
        pass
    return None


async def _code(request):
    raw = bytearray()
    async for part in request.stream():
        if len(raw) + len(part) > 256:
            return b""
        raw.extend(part)
    try:
        fields = parse_qs(raw.decode("ascii"), strict_parsing=True, max_num_fields=1)
        return fields["code"][0].strip().encode("ascii")
    except (KeyError, ValueError):
        return b""


# Separate demo traffic even in a browser signed in to the team workspace.
_DEMO_HEAD = """
<script>
(() => {
  const send = window.fetch.bind(window);
  window.fetch = (resource, options) => {
    const url = new URL(resource instanceof Request ? resource.url : resource, location.href);
    if (url.origin !== location.origin || !url.pathname.startsWith('/api/'))
      return Promise.reject(new TypeError('Demo endpoint unavailable'));
    return send('/demo' + url.pathname, {...options, credentials:'omit'}).then(async response => {
      if (!response.ok || url.pathname !== '/api/status') return response;
      const state = await response.json();
      // Boolean compatibility adapter for the standalone editor's numeric checks.
      const flag = allowed => allowed ? 0 : 1;
      return Response.json({...state, remaining_krw:0, guide_max_krw:flag(state.guideReady),
        compose_max_krw:flag(state.composeReady), detail_max_krw:flag(state.detailReady)});
    });
  };
  // Only this document sees the demo namespace. Never clear the origin's storage.
  for (const name of ['localStorage','sessionStorage']) {
    const prefix = 'ui-pick-demo/';
    const storage = window[name];
    const keys = () => Object.keys(storage).filter(k => k.startsWith(prefix));
    Object.defineProperty(window, name, {value: {
      getItem: k => storage.getItem(prefix + k),
      setItem: (k,v) => storage.setItem(prefix + k,v),
      removeItem: k => storage.removeItem(prefix + k),
      clear: () => keys().forEach(k => storage.removeItem(k)),
      key: i => keys()[i]?.slice(prefix.length) ?? null,
      get length() { return keys().length; }
    }});
  }
  // The standalone bundle normally resumes the last project. Navigate once,
  // after React mounts, without deleting saved work or blocking later edits.
  const observer = new MutationObserver(() => {
    const home = document.querySelector('button[aria-label="UI PICK 홈"]');
    if (!home) return;
    observer.disconnect();
    home.click();
  });
  observer.observe(document.documentElement, {childList:true, subtree:true});
})();
</script>"""


def public_demo():
    source = Path(__file__).resolve().parents[1] / "demo" / "UI-PICK.html"
    html = source.read_text("utf-8")
    if "connect-src 'none'" not in html or "</head>" not in html:
        return Response(status_code=503)
    for phrase in (" 전송한 요청에는 비용이 발생할 수 있어요.", " 전송한 요청에 비용이 발생할 수 있어요.",
                   "비용이 발생할 수 있어요.", "비용이 발생할 수 있습니다."):
        escaped = json.dumps(phrase, ensure_ascii=True)[1:-1]
        html = html.replace(phrase, "").replace(escaped, "").replace(escaped.upper().replace("\\U", "\\u"), "")
    return HTMLResponse(html.replace("connect-src 'none'", "connect-src 'self'", 1).replace("</head>", _DEMO_HEAD + "</head>", 1),
                        headers={"Content-Security-Policy": "connect-src 'self'; frame-ancestors 'none'; "
                                 "base-uri 'none'; form-action 'none'; object-src 'none'"})


def team_app(host, envelopes, session_secret, ledger, *, transport=None, bindings=None, learning=None):
    if (not re.fullmatch(r"[a-z0-9-]+(?:\.[a-z0-9-]+)+", host)
            or len(session_secret) < 32 or not isinstance(envelopes, list)
            or not 1 <= len(envelopes) <= 3 or not all(
                isinstance(item, str) and re.fullmatch(r"g[A-Za-z0-9_-]{84,1028}={0,2}", item)
                for item in envelopes)):
        raise RuntimeError("Invalid team settings")
    origin = "https://" + host
    def derive(purpose):
        return base64.urlsafe_b64encode(HKDF(algorithm=hashes.SHA256(), length=32,
            salt=None, info=purpose + origin.encode()).derive(session_secret.encode()))
    sessions = Fernet(derive(b"ui-pick/session/"))
    def valid(slot, code):
        return slot < len(envelopes) and bool(_unlock(code, [envelopes[slot]]))

    pair = Pairing(origin, bindings, derive, valid) if bindings is not None else None

    def issue(response, code):
        response.set_cookie(COOKIE, sessions.encrypt(code).decode(), max_age=SESSION_SECONDS,
                            httponly=True, secure=True, samesite="lax", path="/")

    current = ContextVar("provider", default=None)
    service = Service(budget=ledger, transport=transport,
                      key_reader=lambda model: current.get() if model == OPENAI else None)
    app = build_api(service, team_host=host, nonce=derive(b"ui-pick/nonce/").decode())
    attach_versions(app)
    login = Path(__file__).with_name("team_login.html").read_text("utf-8")

    def form(error=False):
        message = "접속 코드를 다시 확인해 주세요." if error else ""
        nonce = secrets.token_urlsafe(24)
        page = (login.replace("<!--LOGIN_ERROR-->", message)
                .replace("__TEAM_GITHUB__", "1" if pair else "0")
                .replace("__TEAM_NONCE__", nonce)
                .replace("<!--OPEN_CODE-->", "open" if error or not pair else ""))
        return HTMLResponse(page, 401 if error else 200,
                            headers={"Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; "
                                     f"script-src 'nonce-{nonce}'; connect-src 'self'; "
                                     "img-src data:; form-action 'self'; frame-ancestors 'none'; base-uri 'none'"})

    # A team member can delegate text generation for the contest without
    # exporting their login code. Rotate envelopes to invalidate the grant.
    demo_box = Fernet(derive(b"ui-pick/demo/" + hashlib.sha256(json.dumps(envelopes).encode()).digest()))
    demo_nonce = derive(b"ui-pick/demo-token/").decode()
    demo_until = 1800025200  # 2027-01-16 00:00 Asia/Seoul
    demo_actions = {"/api/compose", "/api/analyze", "/api/guide", "/api/recommend"}

    def set_demo(key):
        with _transaction(ledger._dsn) as db:
            db.execute("""CREATE TABLE IF NOT EXISTS public.uipick_demo_grant (
                id integer PRIMARY KEY CHECK (id=1), sealed bytea NOT NULL,
                since timestamptz NOT NULL DEFAULT now(), calls integer NOT NULL DEFAULT 0)""")
            db.execute("REVOKE ALL ON public.uipick_demo_grant FROM PUBLIC")
            db.execute("ALTER TABLE public.uipick_demo_grant ENABLE ROW LEVEL SECURITY")
            db.execute("DELETE FROM public.uipick_demo_grant")
            if key:
                db.execute("INSERT INTO public.uipick_demo_grant(id,sealed) VALUES(1,%s)",
                           (demo_box.encrypt(key.encode()),))

    def demo_key(charge):
        if time.time() >= demo_until:
            return None
        try:
            with _transaction(ledger._dsn) as db:
                if charge:
                    row = db.execute("""UPDATE public.uipick_demo_grant SET
                        calls=CASE WHEN since < now()-interval '1 minute' THEN 1 ELSE calls+1 END,
                        since=CASE WHEN since < now()-interval '1 minute' THEN now() ELSE since END
                        WHERE id=1 AND (calls<12 OR since < now()-interval '1 minute')
                        RETURNING sealed""").fetchone()
                else:
                    row = db.execute("SELECT sealed FROM public.uipick_demo_grant WHERE id=1").fetchone()
            return demo_box.decrypt(bytes(row[0])).decode() if row else None
        except Exception:
            return None

    async def manage_demo(request, provider):
        if not provider:
            return HTMLResponse('먼저 <a href="/">팀 작업실</a>에 로그인해 주세요.', 403)
        if request.method == "POST":
            if (request.headers.getlist("origin") != [origin] or
                    request.headers.get("sec-fetch-site") != "same-origin" or
                    request.headers.get("content-type") != "application/x-www-form-urlencoded"):
                return Response(status_code=403)
            action = await request.body()
            if action not in (b"demo=enable", b"demo=disable"):
                return Response(status_code=400)
            try:
                await run_in_threadpool(set_demo, provider if action == b"demo=enable" else None)
            except Exception:
                return HTMLResponse("예산 서버에 연결하지 못했어요.", 503)
            return RedirectResponse("/team/demo", status_code=303)
        budget = await run_in_threadpool(ledger.status)
        state = "사용 중" if await run_in_threadpool(demo_key, False) else "꺼짐"
        return HTMLResponse(f"""<!doctype html><html lang="ko"><meta charset="utf-8">
        <title>UI PICK · 공개 체험 관리</title>
        <main style="font:17px/1.7 system-ui;margin:12vh auto;max-width:600px">
        <h1>공개 체험 AI · {state}</h1><p>팀 예산 잔여액 {budget['remaining_krw']:,.2f}원</p>
        <p>2027년 1월 15일까지 누구나 팀 잔여 예산 안에서 텍스트 AI를 사용할 수 있어요.
        전체 분당 12회까지 허용하며 서버에 암호화된 API 키를 보관해요.
        끄면 체험용 키 사본을 삭제해요.</p>
        <form method="post"><button name="demo" value="enable">공개 체험 AI 켜기</button>
        <button name="demo" value="disable">공개 체험 AI 끄기</button></form>
        <p><a href="/demo">체험판 열기</a></p></main></html>""")

    async def demo_api(request, call_next):
        endpoint = request.url.path[len("/demo"):]
        status = request.method == "GET" and endpoint == "/api/status"
        if not status:
            if request.method != "POST" or endpoint not in demo_actions:
                return Response(status_code=404)
            if (request.headers.getlist("origin") != [origin] or
                    request.headers.get("sec-fetch-site") != "same-origin" or
                    request.headers.getlist("x-ui-pick") != [demo_nonce]):
                return Response(status_code=403)
        key = await run_in_threadpool(demo_key, not status)
        if not key:
            if status:
                return JSONResponse({"available": False, "offline": True})
            return JSONResponse({"error": "rate_limit"}, 429)
        # Forward only the allowlisted routes through existing schema, input
        # size and atomic budget checks. Never pass a team cookie or project ID to storage.
        request.scope["path"] = endpoint
        request.scope["raw_path"] = endpoint.encode()
        request.scope["headers"] = [(k,v) for k,v in request.scope["headers"]
                                    if k.lower() not in (b"cookie", b"x-ui-pick")] + [
                                        (b"x-ui-pick", derive(b"ui-pick/nonce/"))]
        token = current.set(key)
        try:
            result = await call_next(request)
            if result.status_code != 200:
                return JSONResponse({"error":"unavailable"}, result.status_code)
            data = json.loads(b"".join([chunk async for chunk in result.body_iterator]))
            if status:
                data.update(token=demo_nonce, plates=False, vision=False, image_brief_max_krw=None)
                for task in ("guide", "compose", "detail"):
                    maximum = data.get(task + "_max_krw")
                    data[task + "Ready"] = bool(data["available"] and maximum is not None
                                                and data["remaining_krw"] >= maximum)
            for field in list(data):
                if field.endswith("_krw") or field in ("warning", "input_tokens", "output_tokens"):
                    del data[field]
            for field in ("error", "fallback_reason"):
                if data.get(field) in ("budget", "quota", "insufficient_quota"):
                    data[field] = "unavailable"
            return JSONResponse(data)
        finally:
            current.reset(token)

    async def dispatch(request, call_next):
        headers, path = request.headers, request.url.path
        method = request.method
        if method in ("GET", "HEAD") and path in ("/demo", "/demo/"):
            return await run_in_threadpool(public_demo)
        if path.startswith("/demo/api/"):
            return await demo_api(request, call_next)
        if path == "/team/demo" and method in ("GET", "POST"):
            try:
                member = sessions.decrypt(request.cookies.get(COOKIE, "").encode(), ttl=SESSION_SECONDS)
                authorized = _unlock(member, envelopes)
            except (InvalidToken, ValueError):
                authorized = None
            return await manage_demo(request, authorized)
        if method == "GET" and path == "/healthz":
            return Response("ok", media_type="text/plain")
        if learning and method == "POST" and path in (STATE, PUBLISH):
            return await learning.handle(request, origin)
        if pair and method == "GET" and path == "/team/github/status":
            return pair.status(request, issue)
        if pair and method == "POST" and path == "/team/github/approve":
            return await pair.approve(request)
        if method == "POST":
            if (headers.getlist("origin") != [origin]
                    or headers.get("sec-fetch-site", "same-origin") != "same-origin"):
                return JSONResponse({"error": "origin"}, 403)
            if pair and path == "/team/github/start":
                return pair.start(request)
            if path in ("/team/login", "/team/logout"):
                if headers.get("content-type", "").split(";")[0] != "application/x-www-form-urlencoded":
                    return Response(status_code=415)
                result = RedirectResponse("/", status_code=303)
                if path == "/team/logout":
                    result.delete_cookie(COOKIE, path="/", secure=True, httponly=True, samesite="lax")
                else:
                    code = await _code(request)
                    if not _unlock(code, envelopes):
                        return form(error=True)
                    # A server operator can enroll an existing code into its own
                    # pinned slot. The browser does not submit this header.
                    if pair and headers.get("x-ui-pick-enroll") == "github":
                        if not await run_in_threadpool(pair.enroll, code):
                            return Response(status_code=503)
                    issue(result, code)
                if pair:
                    pair.cancel(request, result)
                return result
        if (method, path) not in PROTECTED:
            return Response(status_code=404)
        try:
            code = sessions.decrypt(request.cookies.get(COOKIE, "").encode(), ttl=SESSION_SECONDS)
            provider = _unlock(code, envelopes)
        except (InvalidToken, ValueError):
            provider = None
        if not provider:
            return form() if path == "/" else JSONResponse({"error": "login"}, 401)
        if path == "/api/versions":
            request.state.version_owner = hmac.digest(derive(b"ui-pick/versions/"), code.rstrip(b"="), "sha256").hex()
        token = current.set(provider)
        version = CURRENT.set(learning.current if learning else None)
        try:
            return await call_next(request)
        finally:
            CURRENT.reset(version)
            current.reset(token)

    @app.middleware("http")
    async def gate(request: Request, call_next):
        response = await dispatch(request, call_next)
        response.headers.update({"Cache-Control": "private, no-store", "Referrer-Policy": "same-origin",
                                 "X-Frame-Options": "DENY", "X-Content-Type-Options": "nosniff",
                                 "Cross-Origin-Resource-Policy": "same-origin",
                                 "Strict-Transport-Security": "max-age=31536000"})
        response.headers.setdefault("Content-Security-Policy", "frame-ancestors 'none'; base-uri 'none'; form-action 'self'")
        return response

    app.add_middleware(TrustedHostMiddleware, allowed_hosts=[host], www_redirect=False)
    return app


def create_team():
    config = os.environ
    dsn = config.get("DATABASE_URL", "")
    allowance = config.get("UIPICK_ALLOWANCE_KRW", "")
    ledger = TeamBudget(dsn, int(allowance) if re.fullmatch("[0-9]{1,7}", allowance) else 0)
    if config.get("UIPICK_BOOTSTRAP") == "once" and not initialize(dsn):
        raise RuntimeError("Team ledger initialization failed")
    try:
        sealed = json.loads(config.get("UIPICK_SEALED_KEYS", "[]"))
    except ValueError:
        raise RuntimeError("Invalid team settings") from None
    if config.get("UIPICK_PROJECT_DATABASE_URL"):
        print("UI PICK version store check:", check_version_store(config["UIPICK_PROJECT_DATABASE_URL"]), flush=True)
    return team_app(config["RENDER_EXTERNAL_HOSTNAME"], sealed,
                    config["UIPICK_SESSION_SECRET"], ledger,
                    bindings=Bindings(dsn) if dsn and len(sealed) == 3 else None,
                    learning=HostedLearning(PostgresHistory(dsn)) if dsn else None)
