"""Shared routes. Team requests must also pass the outer authentication gate."""
import secrets

from fastapi import FastAPI, Request as HttpRequest
from fastapi.exceptions import RequestValidationError
from fastapi.responses import HTMLResponse, JSONResponse
from starlette.middleware.trustedhost import TrustedHostMiddleware

from .contracts import Finish, Request
from .keys import ROOT
from .service import compose_max_krw
from .planning import Analysis
from .composition import Compose


def build_api(service, *, team_host=None, nonce=None):
    nonce = nonce or secrets.token_urlsafe(32)
    hosts = [team_host] if team_host else ["127.0.0.1", "localhost"]
    app = FastAPI(docs_url=None, redoc_url=None, openapi_url=None)
    app.add_middleware(TrustedHostMiddleware, allowed_hosts=hosts, www_redirect=False)

    @app.middleware("http")
    async def restrict(request: HttpRequest, call_next):
        headers = request.headers
        origin = "https://" + team_host if team_host else str(request.base_url).rstrip("/")
        entry = team_host and request.url.path == "/" and request.method == "GET"
        if not entry and (headers.get("origin", origin) != origin or
                          headers.get("sec-fetch-site", "none") not in {"same-origin", "none"}):
            return JSONResponse({"error": "origin"}, 403)
        if request.method != "GET" or request.url.path == "/api/report":
            if not secrets.compare_digest(headers.get("x-ui-pick", "").encode(), nonce.encode()):
                return JSONResponse({"error": "session"}, 403)
        if request.method == "POST":
            if headers.get("content-type", "").split(";")[0] != "application/json":
                return JSONResponse({"error": "content"}, 415)
            size = headers.get("content-length", "")
            limit = 4 * 1024**2 if team_host and request.url.path == "/api/versions" else 64 * 1024
            if not size.isdecimal() or len(size) > 7 or int(size) > limit:
                return JSONResponse({"error": "size"}, 413)
        response = await call_next(request)
        response.headers.update({"Cache-Control": "no-store", "Referrer-Policy": "no-referrer",
                                 "X-Frame-Options": "DENY", "X-Content-Type-Options": "nosniff",
                                 "Cross-Origin-Resource-Policy": "same-origin"})
        return response

    @app.exception_handler(RequestValidationError)
    async def invalid_input(_request, _exc):
        return JSONResponse({"error": "invalid_input", "fallback_reason": "invalid_input"}, 422)

    @app.get("/", response_class=HTMLResponse)
    def home():
        source = ROOT / "dist/index.html"
        if not source.is_file():
            source = ROOT / "demo/UI-PICK.html"
        return source.read_text("utf-8").replace("connect-src 'none'", "connect-src 'self'", 1)

    @app.get("/api/status")
    def status():
        model = service.model()
        ledger = service.budget.status()
        return {"available": bool(model) and ledger["remaining_krw"] > 0,
                "token": nonce, "model": model, "compose": True, "staged": True, "independent": True, "explore": True, "adaptive": True, "homeFirst": True, "freeCanvas": True, "taste": True,
                "compose_max_krw": compose_max_krw(model), "detail_max_krw": compose_max_krw(model, True), **ledger}

    @app.post("/api/recommend")
    def recommend(req: Request):
        return service.run(req, service.model())

    @app.post("/api/analyze")
    def analyze(req: Analysis):
        return service.run(req, service.model())

    @app.post("/api/compose")
    def compose(req: Compose):
        return service.run(req, service.model())

    @app.post("/api/session/finish")
    def finish(req: Finish):
        service.budget.finish(req.project_id, req.completed)
        return {"ok": True}

    if not team_host:
        @app.get("/api/report")
        def report():
            return service.budget.report()

    return app
