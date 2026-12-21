"""Optional, local-only mobile studio. Run from the repository root."""
import sys
from pathlib import Path
from typing import Literal

import uvicorn
from fastapi import Request
from fastapi.responses import HTMLResponse, JSONResponse

ROOT = Path(__file__).resolve().parents[3]
sys.path.insert(0, str(ROOT))

from server.api import build_api
from server.planning import Analysis
from server.keys import OPENAI
from server.service import Service


HOST, PORT = "127.0.0.1", 8776
STUDIO = ROOT / ".local" / "mobile-ai" / "studio.html"


class MobileAnalysis(Analysis):
    # Retain the shared strict consent, privacy, task and text validators.
    surface: Literal["app"]


def create_app(service=None):
    service = Service() if service is None else service
    app = build_api(service)
    # Keep the common middleware (including its session nonce) and validation
    # errors. Re-register only these operations, even if the main API grows.
    shared = {r.path: r.endpoint for r in app.routes if r.path in ("/api/status", "/api/analyze")}
    app.router.routes.clear()
    app.router.redirect_slashes = False

    @app.middleware("http")
    async def local_only(request: Request, call_next):
        if request.headers.get("host") != f"{HOST}:{PORT}":
            return JSONResponse({"error": "host"}, status_code=400)
        return await call_next(request)

    @app.get("/", response_class=HTMLResponse)
    def studio():
        try:
            html = STUDIO.read_text("utf-8")
        except (OSError, UnicodeError):
            return HTMLResponse("먼저 모바일 앱 스튜디오를 빌드해 주세요.", status_code=503)
        policy = "default-src 'none';"
        if policy not in html[:2048]:
            return HTMLResponse("스튜디오의 보안 설정을 확인해 주세요.", status_code=503)
        return html.replace(policy, policy + " connect-src 'self';", 1)

    @app.get("/api/status")
    def status():
        # The regular editor advertises image and generation operations that
        # are intentionally unavailable in this mobile experiment.
        data = shared["/api/status"]()
        if data["model"] != OPENAI:
            data.update(available=False, model=None)
        return {k: data[k] for k in ("available", "model", "token", "warning", "remaining_krw")}

    @app.post("/api/analyze")
    def analyze(req: MobileAnalysis):
        # Do not route a consented request to a different provider after a key change.
        if service.model() != OPENAI or service.budget.status()["remaining_krw"] <= 0:
            return JSONResponse({"error": "unavailable"}, status_code=503)
        return service.run(req, OPENAI)

    return app


def main():
    print(f"UI PICK  http://{HOST}:{PORT}/  (Ctrl+C to stop)")
    uvicorn.run(create_app(), host=HOST, port=PORT, proxy_headers=False,
                access_log=False, log_level="warning")


if __name__ == "__main__":
    main()
