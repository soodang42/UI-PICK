"""Shared routes. Team requests must also pass the outer authentication gate."""
import os
import secrets
from threading import BoundedSemaphore

from fastapi import FastAPI, Request as HttpRequest
from fastapi.exceptions import RequestValidationError
from fastapi.responses import HTMLResponse, JSONResponse
from pydantic import BaseModel, Field
from starlette.middleware.trustedhost import TrustedHostMiddleware

from .contracts import Finish, Request
from .feedback import Feedback
from .app_intent import requests_web
from .budget import TERRA
from .keys import ROOT
from .plates import MAX_KRW, Plates
from .service import compose_max_krw, guide_max_krw
from .planning import Analysis
from .guide import Guide, Window
from .image_brief import ImageBrief, MAX_KRW as IMAGE_BRIEF_MAX_KRW
from .link_brief import LinkError, read_link
from .composition import Compose


class BriefLink(BaseModel):
    url: str = Field(min_length=8, max_length=2048)


def build_api(service, *, team_host=None, nonce=None):
    nonce = nonce or secrets.token_urlsafe(32)
    def image_requests_enabled():
        # Team members still explicitly opt in on each project. A local key
        # remains text-only unless its owner enables image requests.
        return os.getenv("UIPICK_ENABLE_IMAGE_API", "1" if team_host else "0") == "1"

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
            limits = {"/api/brief/image": 280_000}
            if team_host:
                limits["/api/versions"] = 4 * 1024**2
            limit = limits.get(request.url.path, 64 * 1024)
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
                "printArt": True, "vision": model == TERRA,
                "plates": image_requests_enabled() and model == TERRA and ledger["remaining_krw"] >= MAX_KRW,
                "plates_max_krw": MAX_KRW,
                "token": nonce, "model": model, "compose": True, "staged": True, "independent": True, "explore": True, "adaptive": True, "homeFirst": True, "freeCanvas": True, "taste": True,
                "guide_max_krw": guide_max_krw(model),
                "image_brief_max_krw": IMAGE_BRIEF_MAX_KRW if image_requests_enabled() and model == TERRA else None,
                "compose_max_krw": compose_max_krw(model), "detail_max_krw": compose_max_krw(model, True), **ledger}

    @app.post("/api/recommend")
    def recommend(req: Request | Feedback):
        return service.run(req, service.model())

    def create(req: Analysis | Compose):
        # Keep legacy surfaces available to saved work and offline renderers.
        # Reject new web requests before looking up a provider or reserving funds.
        if req.surface != "app" or requests_web(req.text):
            return JSONResponse({"error": "app_only", "fallback_reason": "app_only"}, 422)
        return service.run(req, service.model())

    guide_window = Window()
    link_window = Window()
    image_window = Window()
    link_slots = BoundedSemaphore(2)

    @app.post("/api/brief/link")
    def brief_link(req: BriefLink):
        if not link_window.allow() or not link_slots.acquire(blocking=False):
            return JSONResponse({"error": "rate_limit"}, 429)
        try:
            return read_link(req.url)
        except LinkError as error:
            return JSONResponse({"error": error.code}, 422)
        finally:
            link_slots.release()

    @app.post("/api/brief/image")
    def brief_image(req: ImageBrief):
        if not image_requests_enabled() or service.model() != TERRA:
            return JSONResponse({"error": "unavailable"}, 403)
        if not image_window.allow():
            return JSONResponse({"error": "rate_limit"}, 429)
        return service.run(req, TERRA)

    @app.post("/api/guide")
    def guide(req: Guide):
        if req.surface != "app" or requests_web(req.text):
            return JSONResponse({"error": "app_only"}, 422)
        if not guide_window.allow():
            return JSONResponse({"error": "rate_limit"}, 429)
        return service.run(req, service.model())

    @app.post("/api/analyze")
    def analyze(req: Analysis):
        return create(req)

    @app.post("/api/compose")
    def compose(req: Compose):
        return create(req)

    @app.post("/api/plates")
    def plates(req: Plates):
        if not image_requests_enabled():
            return JSONResponse({"error":"unavailable"},403)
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
