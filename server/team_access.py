"""Single-worker GitHub Actions pairing. A public number alone cannot grant a session."""
import re
import secrets
import time
from dataclasses import dataclass

from cryptography.fernet import Fernet
from fastapi.responses import JSONResponse, Response
from starlette.concurrency import run_in_threadpool

from .github_identity import verify
from .team_budget import _transaction


PAIR_COOKIE = "__Host-uipick-pair"
LIFETIME = 300
# Stable GitHub account IDs, in the order of the three existing encrypted
# membership slots. A rotated credential invalidates its stored binding.
MEMBERS = ("221828961", "244237103", "250484973")


class Bindings:
    """Enrollment requires the original private code. No API key is in this table."""
    def __init__(self, dsn):
        self.dsn = dsn

    def save(self, slot, encrypted):
        with _transaction(self.dsn) as db:
            db.execute("""CREATE TABLE IF NOT EXISTS public.uipick_login (
                          slot smallint PRIMARY KEY CHECK (slot BETWEEN 0 AND 2), sealed bytea NOT NULL)""")
            db.execute("REVOKE ALL ON public.uipick_login FROM PUBLIC")
            db.execute("""INSERT INTO public.uipick_login (slot,sealed) VALUES (%s,%s)
                          ON CONFLICT (slot) DO UPDATE SET sealed = EXCLUDED.sealed""", (slot, encrypted))

    def get(self, slot):
        with _transaction(self.dsn) as db:
            row = db.execute("SELECT sealed FROM public.uipick_login WHERE slot = %s", (slot,)).fetchone()
            return bytes(row[0]) if row else None


@dataclass
class Pending:
    browser: str
    deadline: float
    approved: bytes | None = None


class Pairing:
    def __init__(self, origin, bindings, derive, valid):
        self.origin, self.bindings, self.valid = origin, bindings, valid
        # Keys are distinct for every account and purpose, including the session cookie.
        self.boxes = [Fernet(derive(b"ui-pick/github/" + member.encode() + b"/")) for member in MEMBERS]
        self.requests: dict[str, Pending] = {}

    def enroll(self, code):
        try:
            for slot, box in enumerate(self.boxes):
                if self.valid(slot, code):
                    self.bindings.save(slot, box.encrypt(code))
                    return True
        except Exception:
            pass
        return False

    def start(self, request):
        now = time.monotonic()
        self.requests = {c: p for c, p in self.requests.items() if p.deadline > now}
        old = request.cookies.get(PAIR_COOKIE, "")
        self._take(old, remove=True)
        if len(self.requests) >= 512:
            return Response(status_code=429)
        while (challenge := secrets.token_hex(6).upper()) in self.requests:
            continue
        browser = secrets.token_urlsafe(32)
        self.requests[challenge] = Pending(browser, now + LIFETIME)
        response = JSONResponse({"challenge": challenge, "expires": LIFETIME})
        response.set_cookie(PAIR_COOKIE, challenge + "." + browser, max_age=LIFETIME, secure=True,
                            httponly=True, samesite="strict", path="/")
        return response

    def _take(self, cookie, *, remove=False):
        challenge, _, browser = cookie.partition(".")
        pending = self.requests.get(challenge)
        if not pending or not secrets.compare_digest(pending.browser.encode(), browser.encode()):
            return None
        if remove or pending.approved or time.monotonic() >= pending.deadline:
            self.requests.pop(challenge, None)
        return pending if time.monotonic() < pending.deadline else None

    def _authenticate(self, proof, challenge):
        actor = verify(proof, self.origin + "/team/github/" + challenge)
        if actor not in MEMBERS:
            return None
        slot = MEMBERS.index(actor)
        try:
            encrypted = self.bindings.get(slot)
            if encrypted:
                code = self.boxes[slot].decrypt(encrypted)
                if self.valid(slot, code):
                    return encrypted, slot
        except Exception:
            pass
        return None

    async def approve(self, request):
        headers = request.headers
        challenge = headers.get("x-ui-pick-pair", "")
        bearer = headers.get("authorization", "")
        if ("origin" in headers or "cookie" in headers or len(headers.getlist("authorization")) != 1
                or not re.fullmatch("[0-9A-F]{12}", challenge) or not bearer.startswith("Bearer ")
                or len(bearer) > 12000):
            return Response(status_code=403)
        record = self.requests.get(challenge)
        if not record or record.approved or time.monotonic() >= record.deadline:
            return Response(status_code=403)
        # Only the event loop writes request state. Recheck after network I/O.
        verified = await run_in_threadpool(self._authenticate, bearer[7:], challenge)
        if (not verified or self.requests.get(challenge) is not record or record.approved
                or time.monotonic() >= record.deadline):
            return Response(status_code=403)
        sealed, slot = verified
        record.approved = bytes([slot]) + sealed
        return Response(status_code=204)

    def status(self, request, issue):
        if request.headers.get("sec-fetch-site", "same-origin") != "same-origin":
            return Response(status_code=403)
        pending = self._take(request.cookies.get(PAIR_COOKIE, ""))
        if not pending:
            return JSONResponse({"status":"expired"})
        if not pending.approved:
            return JSONResponse({"status":"pending"})
        slot, sealed = pending.approved[0], pending.approved[1:]
        code = self.boxes[slot].decrypt(sealed)
        response = JSONResponse({"status":"approved"})
        response.delete_cookie(PAIR_COOKIE, path="/", secure=True, httponly=True, samesite="strict")
        issue(response, code)
        return response

    def cancel(self, request, response):
        self._take(request.cookies.get(PAIR_COOKIE, ""), remove=True)
        response.delete_cookie(PAIR_COOKIE, path="/", secure=True, httponly=True, samesite="strict")
