"""Render-only entry point. All provider calls stay behind the team login."""
import base64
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


# The public demo uses the same standalone bundle as the downloadable editor.
# Keep its original connect-src 'none' and opt into the local preview UI.
_DEMO_HEAD = """<meta name="uipick-local-preview" content="1">
<script>
(() => {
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
    return HTMLResponse(html.replace("</head>", _DEMO_HEAD + "</head>", 1),
                        headers={"Content-Security-Policy": "connect-src 'none'; frame-ancestors 'none'; "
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

    async def dispatch(request, call_next):
        headers, path = request.headers, request.url.path
        method = request.method
        if method in ("GET", "HEAD") and path in ("/demo", "/demo/"):
            return await run_in_threadpool(public_demo)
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
