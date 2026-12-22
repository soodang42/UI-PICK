import json
import tempfile
import unittest
from pathlib import Path

import httpx
from fastapi.testclient import TestClient

from server.budget import Budget, TERRA
from server.keys import OPENAI
from server.team_budget import TeamBudget
from server.tests.test_service import request, answer, success

try:
    from cryptography.fernet import Fernet
except ImportError:
    Fernet = None

HOST = "ui-pick-test.local"
ORIGIN = "https://" + HOST


@unittest.skipIf(Fernet is None, "Install server/requirements-team.txt for hosted tests")
class TeamTests(unittest.TestCase):
    def setUp(self):
        from server.team import team_app
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.codes = [Fernet.generate_key().decode() for _ in range(3)]
        self.envelopes = [Fernet(c).encrypt(b"sk-fixture-only").decode() for c in self.codes]
        self.calls = 0

        def provider(r):
            self.assertEqual(r.url.host, "api.openai.com")
            self.assertEqual(r.headers["authorization"], "Bearer sk-fixture-only")
            self.assertEqual(json.loads(r.content)["model"], TERRA)
            self.assertNotIn(b"__Host-uipick", r.content)
            self.calls += 1
            if json.loads(r.content).get("text", {}).get("format", {}).get("name") == "standalone_html_file":
                return success(OPENAI, json.dumps({"html": "<html><body>홈</body></html>"}))
            return success(OPENAI, answer(request()))

        def client(ledger):
            app = team_app(HOST, self.envelopes, "fixture-only-" * 4, ledger,
                           transport=httpx.MockTransport(provider))
            return TestClient(app, base_url=ORIGIN, headers={"origin": ORIGIN}, follow_redirects=False)
        self.client = client
        self.site = client(Budget(Path(temp.name) / "test.sqlite"))

    def login(self, code, site=None):
        site = site or self.site
        res = site.post("/team/login", data={"code": code})
        self.assertEqual(res.status_code, 303)
        self.assertEqual(res.headers["location"], "/")
        cookie = res.headers["set-cookie"]
        for flag in ("HttpOnly", "Secure", "SameSite=lax", "Path=/"):
            self.assertIn(flag, cookie)
        self.assertNotIn(code, cookie)
        self.assertNotIn("sk-fixture", cookie)

    def test_no_leaks_or_public_routes(self):
        site = self.site
        self.assertEqual(site.get("/healthz").text, "ok")
        self.assertEqual(site.get("/", headers={"host":"wrong.local"}).status_code, 400)
        self.assertIn("접속 코드", site.get("/", headers={"sec-fetch-site":"cross-site"}).text)
        self.assertEqual(site.get("/api/status").status_code, 401)
        self.assertEqual(site.post("/api/compose", json={}).status_code, 401)
        self.assertEqual(site.post("/team/login", data={"code": "invalid"}).status_code, 401)
        self.assertEqual(site.post("/team/login", data={"code": self.codes[0]},
                                   headers={"origin":"https://other.local"}).status_code, 403)
        self.login(self.codes[0])
        for path in ("/api/report", "/.env", "/server/team.py", "/openapi.json", "/docs"):
            self.assertEqual(site.get(path).status_code, 404)
        for response in [site.get("/"), site.get("/api/status")]:
            self.assertEqual(response.status_code, 200)
            self.assertIn("no-store", response.headers["cache-control"])
            for hidden in [*self.codes, *self.envelopes, "sk-fixture-only"]:
                self.assertNotIn(hidden, response.text)
        self.assertEqual(self.calls, 0)

    def test_direct_only_through_team_gate(self):
        body = dict(project_id="team", consent=True, text="우리 앱의 홈", model="gpt-6.1-terra")
        path = "/api/direct"
        self.assertEqual(self.site.post(path, json=body).status_code, 401)
        self.login(self.codes[0])
        headers = {"X-UI-Pick": self.site.get("/api/status").json()["token"]}
        self.assertEqual(self.site.post(path, json=body).status_code, 403)
        res = self.site.post(path, headers=headers, json=body)
        self.assertEqual(res.json()["html"], "<html><body>홈</body></html>")
        self.assertNotIn("sk-fixture", res.text)
        self.assertEqual(self.calls, 1)

    def test_login_consent_provider_logout_and_revocation(self):
        site = self.site
        body = request().model_dump(mode="json")
        for code in self.codes:
            self.login(code)
            status = site.get("/api/status").json()
            self.assertTrue(status["available"])
            self.assertEqual(status["model"], TERRA)
            self.assertEqual(status["direct_models"], [TERRA])
            headers = {"X-UI-Pick": status["token"]}
            path = "/api/recommend"
            self.assertEqual(site.post(path, json=body).status_code, 403)
            for bad in ({"origin": "null"}, {"sec-fetch-site":"cross-site"}):
                self.assertEqual(site.post(path, json=body, headers=headers | bad).status_code, 403)
            self.assertEqual(site.post(path, json=body | {"consent":False}, headers=headers).status_code, 422)
            result = site.post(path, json=body, headers=headers).json()
            self.assertEqual(result["source"], "ai")
            self.assertEqual(result["model"], TERRA)
            self.assertEqual(result["cost_krw"], .522)
            self.assertNotIn("sk-fixture", str(result))
            self.assertEqual(site.post("/team/logout", data={"submit": "1"}).status_code, 303)
            self.assertEqual(site.get("/api/status").status_code, 401)
        self.assertEqual(self.calls, 3)
        self.login(self.codes[0])
        self.envelopes.pop(0)
        self.assertEqual(site.get("/api/status").status_code, 401)

    def test_database_outage_denies_even_a_valid_member(self):
        site = self.client(TeamBudget("", 5))
        self.login(self.codes[0], site)
        status = site.get("/api/status").json()
        self.assertFalse(status["available"])
        response = site.post("/api/recommend", json=request().model_dump(mode="json"),
                             headers={"X-UI-Pick": status["token"]})
        self.assertEqual(response.json()["error"], "budget")
        self.assertEqual(self.calls, 0)
