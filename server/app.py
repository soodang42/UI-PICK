"""Run only on loopback. Never serve the repository, secret files or endpoints for arbitrary upstreams."""
import secrets

from fastapi import FastAPI, Request as HttpRequest
from fastapi.exceptions import RequestValidationError
from fastapi.responses import HTMLResponse, JSONResponse
from starlette.middleware.trustedhost import TrustedHostMiddleware

from .contracts import Finish, Request
from .keys import ROOT
from .service import Service, compose_max_krw
from .planning import Analysis
from .composition import Compose


def create_app(service=None):
    service = service or Service()
    nonce = secrets.token_urlsafe(32)
    app = FastAPI(docs_url=None, redoc_url=None, openapi_url=None)
    app.add_middleware(TrustedHostMiddleware, allowed_hosts=["127.0.0.1", "localhost"], www_redirect=False)

    @app.middleware("http")
    async def restrict(request: HttpRequest, call_next):
        headers = request.headers
        if headers.get("origin", str(request.base_url).rstrip("/")) != str(request.base_url).rstrip("/") or (
                headers.get("sec-fetch-site", "none") not in {"same-origin", "none"}):
            return JSONResponse({"error": "origin"}, 403)
        if request.method != "GET" or request.url.path == "/api/report":
            if not secrets.compare_digest(headers.get("x-ui-pick", "").encode(), nonce.encode()):
                return JSONResponse({"error": "session"}, 403)
        if request.method == "POST":
            if headers.get("content-type", "").split(";")[0] != "application/json":
                return JSONResponse({"error": "content"}, 415)
            size = headers.get("content-length", "")
            if not size.isdecimal() or len(size) > 7 or int(size) > 64 * 1024:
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
                "token": nonce, "model": model, "compose": True, "staged": True, "independent": True, "explore": True, "adaptive": True, "homeFirst": True, "taste": True,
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

    @app.get("/api/report")
    def report():
        return service.budget.report()

    return app


app = create_app()
