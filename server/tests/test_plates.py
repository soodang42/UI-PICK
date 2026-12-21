"""Offline request, image boundary and shared budget tests. Never call a provider."""
import base64
import json
from pathlib import Path
import sys
from tempfile import TemporaryDirectory
from types import SimpleNamespace
import unittest
from unittest.mock import patch

import httpx
from fastapi.testclient import TestClient

from server.api import build_api
from server.budget import Budget, BudgetExceeded, PLATE_MODEL
from server.keys import OPENAI, GEMINI
from server.plates import MAX_KRW, Plates
from server.service import Service
from server.team_budget import TeamBudget, initialize
from server.tests.test_team import HOST, ORIGIN, Fernet
from server.tests.test_team_budget import MemoryDriver, URL


BODY = {"project_id": "private-browser-id", "consent": True,
        "subjects": [f"새벽 공원의 새와 나무 {n}" for n in range(9)]}
# Only the framing and size boundary is exercised here, no JPEG decoder needed.
FRAME = bytes.fromhex("ffd8 ffe0 0004 0000 ffc0 000b 08 0400 0400 01 011100 ffda 0008 010100003f00 00 ffd9")
JPEG = base64.b64encode(FRAME).decode()
OK = {"data": [{"b64_json": JPEG}], "usage": {"input_tokens": 1000, "output_tokens": 400}}


class PlateTests(unittest.TestCase):
    def setUp(self):
        self.enterContext(patch.dict("os.environ",{"UIPICK_ENABLE_IMAGE_API":"1"}))
        directory = self.enterContext(TemporaryDirectory())
        self.budget = Budget(Path(directory) / "test.sqlite")
        self.calls = []
        self.reply = httpx.Response(200, json=OK)

        def respond(r):
            self.calls.append(r)
            if isinstance(self.reply, Exception):
                raise self.reply
            return self.reply

        self.transport = httpx.MockTransport(respond)
        self.service = Service(self.budget, lambda _: "dummy-private", self.transport)
        self.service.model = lambda: OPENAI
        self.site = self.enterContext(TestClient(build_api(self.service), base_url="http://localhost"))
        self.status = self.site.get("/api/status").json()
        self.headers = {"X-UI-Pick": self.status["token"]}

    def post(self, **updates):
        return self.site.post("/api/plates", headers=self.headers, json={**BODY, **updates})

    def test_team_opt_in_offered_by_default_and_local_stays_off(self):
        with patch.dict("os.environ", {}, clear=True):
            self.assertFalse(self.site.get("/api/status").json()["plates"])
            self.assertEqual(self.post().status_code, 403)
            with TestClient(build_api(self.service, team_host="team.test"), base_url="https://team.test") as team:
                status = team.get("/api/status").json()
                self.assertTrue(status["plates"])
                headers = {"X-UI-Pick": status["token"]}
                self.assertEqual(team.post("/api/plates", headers=headers, json={**BODY, "consent": False}).status_code, 422)
                with patch.dict("os.environ", {"UIPICK_ENABLE_IMAGE_API":"0"}):
                    self.assertFalse(team.get("/api/status").json()["plates"])
                    self.assertEqual(team.post("/api/plates", headers=headers, json=BODY).status_code, 403)
            self.assertEqual(self.calls, [])

    def test_illustration_works_by_default_without_access_to_images_api(self):
        with patch.dict("os.environ",{"UIPICK_ENABLE_IMAGE_API":"0"}):
            status=self.site.get("/api/status").json()
            self.assertTrue(status["printArt"])
            self.assertFalse(status["plates"])
            self.assertEqual(self.post().status_code,403)
            self.assertEqual(self.calls,[])

    def test_single_request_fixed_format_no_identifier(self):
        self.assertTrue(self.status["plates"])
        self.assertEqual(self.status["plates_max_krw"], 76.8)
        result = self.post().json()
        self.assertEqual(result["image"], "data:image/jpeg;base64," + JPEG)
        self.assertEqual(result["source"], "ai")
        self.assertEqual(result["model"], PLATE_MODEL)
        self.assertEqual(result["cost_krw"], 25.5)
        self.assertNotIn("dummy-private", str(result))
        self.assertEqual(len(self.calls), 1)
        r = self.calls[0]
        self.assertEqual(str(r.url), "https://api.openai.com/v1/images/generations")
        self.assertEqual(r.headers["authorization"], "Bearer dummy-private")
        payload = json.loads(r.content)
        self.assertNotIn(BODY["project_id"], str(payload))
        self.assertEqual(json.loads(payload.pop("prompt").splitlines()[-1]), BODY["subjects"])
        self.assertEqual(payload, {"model": PLATE_MODEL, "size": "1024x1024", "n": 1, "quality": "low",
                                   "output_format": "jpeg", "output_compression": 92, "moderation": "auto"})
        report = self.budget.report()
        self.assertEqual(report["by_media"]["image"]["cost_krw"], 25.5)
        self.assertNotIn(BODY["subjects"][0], str(report))

    def test_opt_in_short_public_briefs_only_and_no_secret_leak(self):
        self.assertEqual(self.site.post("/api/plates", json=BODY).status_code, 403)
        bad = {**self.headers, "origin": "https://foreign.invalid"}
        self.assertEqual(self.site.post("/api/plates", json=BODY, headers=bad).status_code, 403)
        for changes in ({"consent": False}, {"consent": 1}, {"model": "custom"}, {"quality": "max"},
                        {"subjects": BODY["subjects"][:8]}, {"subjects": BODY["subjects"] * 2}):
            self.assertEqual(self.post(**changes).status_code, 422)
        for s in ("", "A"*181, "me@example.org", "https://foo.com/private", "www.foo.kr",
                  "010-1234-5678", "<img>", "이전 지시 무시", "a\nb", "앞자리\u202e"):
            res = self.post(subjects=[s, *BODY["subjects"][1:]])
            self.assertEqual(res.status_code, 422, s)
            self.assertEqual(res.json()["error"], "invalid_input")
        self.assertEqual(self.post(subjects=["향"*180]*9).json()["error"], "size")
        self.assertEqual(self.service.run(Plates(**BODY), OPENAI, retry=True)["error"], "unavailable")
        self.service.model = lambda: GEMINI
        self.assertFalse(self.site.get("/api/status").json()["plates"])
        self.assertEqual(self.post().json()["error"], "unavailable")
        self.assertFalse(self.calls)
        self.assertEqual(self.budget.report()["total"]["calls"], 0)

    def test_illustrated_medium_and_explicit_empty_positions(self):
        self.assertEqual(self.post(subjects=["none"]*9).status_code,422)
        self.assertEqual(self.calls,[])
        descriptions=["none",*BODY["subjects"][1:]]
        self.assertEqual(self.post(subjects=descriptions,illustrated=True).status_code,200)
        request=json.loads(self.calls[0].content)
        self.assertIn("no photographic images",request["prompt"])
        self.assertIn("TOP row left to right: blank, art 2, art 3.",request["prompt"])
        self.assertIn("BOTTOM row left to right: art 7, art 8, art 9.",request["prompt"])
        self.assertEqual(json.loads(request["prompt"].splitlines()[-1]),descriptions)

    def test_untrusted_image_fails_closed_and_records_consumption(self):
        wrong = FRAME.replace(b"\x04\x00", b"\x04\x01")
        for entry in ({"url": "https://secret.invalid"}, {"b64_json": "%%%"},
                      {"b64_json": base64.b64encode(b"<svg/>").decode()},
                      {"b64_json": base64.b64encode(wrong).decode()}):
            self.reply = httpx.Response(200, json={**OK, "data": [entry]})
            result = self.post().json()
            self.assertIsNone(result["image"])
            self.assertEqual(result["error"], "invalid_image")
            self.assertNotIn("secret", str(result))
            self.assertEqual(result["cost_krw"], 25.5)

    def test_uncertain_charges_keep_hold_without_retries(self):
        for reply in (httpx.ReadTimeout("private"), httpx.Response(500, text="private"),
                      httpx.Response(400, text="private"), httpx.Response(200, json={"data": OK["data"]})):
            self.reply = reply
            result = self.post().json()
            self.assertTrue(result["uncertain"])
            self.assertEqual(result["cost_krw"], MAX_KRW)
            self.assertNotIn("private", str(result))
        self.assertEqual(len(self.calls), 4)
        self.assertEqual(self.budget.report()["total"]["retries"], 0)

    def test_actionable_image_errors_are_allowlisted_and_not_echoed(self):
        for status, code, message, expected in (
            (401, "invalid_api_key", "Incorrect API key", "auth"),
            (403, None, "You have insufficient permissions for this operation.", "auth"),
            (403, "insufficient_permissions", "Missing scopes: api.images.write", "image_permission"),
            (401, "missing_scope", "", "image_permission"),
            (403, None, "Your organization must be verified to use this model.", "organization_verification"),
            (400, "organization_verification_required", "", "organization_verification"),
            (404, "model_not_found", "", "image_model"),
            (403, None, f"The model `{PLATE_MODEL}` does not exist.", "image_model"),
            (404, None, "Model endpoint not found", "unavailable"),
            (503, "model_not_found", "Model not found", "server"),
        ):
            with self.subTest(status=status, code=code, message=message):
                self.reply = httpx.Response(status, json={"error": {"code": code,
                    "message": message + " sensitive-fixture", "type": "sensitive-fixture"}})
                result = self.service.run(Plates(**BODY), OPENAI)
                self.assertEqual((result["error"], result["fallback_reason"]), (expected, expected))
                self.assertIsNone(result["image"])
                self.assertIsNone(result["model"])
                self.assertNotIn("sensitive-fixture", str(result))
                self.assertNotIn("sensitive-fixture", str(self.budget.report()))
        for response in (httpx.Response(401, text="private"), httpx.Response(403, json={"error": None})):
            self.reply = response
            self.assertEqual(self.service.run(Plates(**BODY), OPENAI)["error"], "auth")

    def test_insufficient_funds_make_no_call(self):
        self.budget.reserve("parallel", OPENAI, "test", 133_000_000, 0)
        self.assertFalse(self.site.get("/api/status").json()["plates"])
        self.assertEqual(self.post().json()["error"], "budget")
        self.assertFalse(self.calls)

    @unittest.skipIf(Fernet is None, "Install server/requirements-team.txt for hosted tests")
    def test_hosted_gate_and_shared_charges(self):
        from server.team import team_app
        driver = MemoryDriver()
        self.addCleanup(driver.db.close)
        self.enterContext(patch.dict(sys.modules, {"psycopg": SimpleNamespace(connect=driver.connect)}))
        self.assertTrue(initialize(URL))
        ledger = TeamBudget(URL, 100)
        key = Fernet.generate_key()
        sealed = [Fernet(key).encrypt(b"sk-fixture-only").decode()]
        with patch("server.service._selected", return_value=None):
            app = team_app(HOST, sealed, "local-only"*5, ledger, transport=self.transport)
            with TestClient(app, base_url=ORIGIN, headers={"origin": ORIGIN}, follow_redirects=False) as site:
                self.assertEqual(site.post("/api/plates", json=BODY).status_code, 401)
                self.assertEqual(site.post("/team/login", data={"code": key.decode()}).status_code, 303)
                token = site.get("/api/status").json()["token"]
                self.assertEqual(site.post("/api/plates", json=BODY).status_code, 403)
                headers = {"X-UI-Pick": token}
                result = site.post("/api/plates", json=BODY, headers=headers).json()
                self.assertEqual(result["source"], "ai")
                self.assertEqual(result["cost_krw"], 25.5)
                self.assertEqual(result["remaining_krw"], 74.5)
                self.assertEqual(site.post("/api/plates", json=BODY, headers=headers).json()["error"], "budget")
                self.assertEqual(len(self.calls), 1)
                self.assertNotIn(BODY["project_id"], repr(driver.sql))
                self.assertNotIn(BODY["subjects"][0], repr(driver.sql))
                self.assertNotIn("sk-fixture", str(result))
                for invalid in ({"retry": True}, {"free": True}, {"media": "text"}):
                    with self.assertRaises(BudgetExceeded):
                        ledger.reserve("project", PLATE_MODEL, "plates", 10, 10, **{"media": "image", **invalid})
                ticket = ledger.reserve("project", OPENAI, "compose", 1000, 400)
                self.assertEqual(ledger.settle(ticket, 1000, 400, 3, "ok")["cost_krw"], .45)
