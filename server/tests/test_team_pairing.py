import unittest
from unittest.mock import patch

from server.tests.test_team import Fernet, HOST, ORIGIN, TestClient, TeamBudget


class Memory:
    def __init__(self):
        self.bindings = {}

    def save(self, slot, encrypted):
        self.bindings[slot] = encrypted

    def get(self, slot):
        return self.bindings[slot]


@unittest.skipUnless(Fernet, "Team dependencies required")
class PairTests(unittest.TestCase):
    def setUp(self):
        from server.team import team_app
        self.codes = [Fernet.generate_key() for _ in range(3)]
        self.envelopes = [Fernet(k).encrypt(b"sk-dummy").decode() for k in self.codes]
        self.db = Memory()
        self.app = team_app(HOST, self.envelopes, "test-only_"*5, TeamBudget("", 0), bindings=self.db)
        self.runner = TestClient(self.app, base_url=ORIGIN)
        self.client = lambda: TestClient(self.app, base_url=ORIGIN, follow_redirects=False,
                                         headers={"origin": ORIGIN})
        self.browser = self.client()
        self.enroll()

    def enroll(self):
        for idx, code in enumerate(self.codes):
            response = self.client().post("/team/login", data={"code":code.decode()},
                                          headers={"x-ui-pick-enroll":"github"})
            self.assertEqual(response.status_code, 303)
            self.assertNotIn(code, self.db.get(idx))
            self.assertNotIn(b"sk-dummy", self.db.get(idx))

    def start(self):
        result = self.browser.post("/team/github/start")
        self.assertEqual(result.status_code, 200)
        self.assertIn("HttpOnly", result.headers["set-cookie"])
        self.assertIn("SameSite=strict", result.headers["set-cookie"])
        self.assertEqual(result.json()["expires"], 300)
        challenge = result.json()["challenge"]
        self.assertRegex(challenge, "^[A-F0-9]{12}$")
        return challenge

    def approve(self, challenge, actor):
        with patch("server.team_access.verify", return_value=actor) as verifier:
            res = self.runner.post("/team/github/approve",
                                   headers={"authorization":"Bearer fixture", "x-ui-pick-pair":challenge})
            if verifier.called:
                verifier.assert_called_once_with("fixture", ORIGIN + "/team/github/" + challenge)
        self.assertNotIn("set-cookie", res.headers)
        self.assertFalse(res.content)
        return res.status_code

    def test_only_requesting_browser_can_redeem_once(self):
        for actor in ["221828961", "244237103", "250484973"]:
            self.browser = self.client()
            key = self.start()
            path = "/team/github/status"
            self.assertEqual(self.browser.get(path).json()["status"], "pending")
            self.assertEqual(self.approve(key, actor), 204)
            self.assertEqual(self.approve(key, actor), 403)
            self.assertEqual(self.client().get(path).json()["status"], "expired")
            self.assertEqual(self.browser.get("/api/status").status_code, 401)
            self.assertEqual(self.browser.get(path).json(), {"status":"approved"})
            self.assertEqual(self.browser.get(path).json(), {"status":"expired"})
            self.assertEqual(self.browser.get("/api/status").status_code, 200)
            self.assertEqual(self.approve(key, actor), 403)

    def test_bad_actor_origin_expiry_and_cancellation(self):
        path = "/team/github/start"
        self.assertEqual(self.browser.post(path, headers={"origin":"null"}).status_code, 403)
        self.assertEqual(self.runner.post(path).status_code, 403)
        key = self.start()
        self.assertEqual(self.approve(key, None), 403)
        self.assertEqual(self.approve(key, "999999"), 403)
        with patch("server.team_access.time.monotonic", return_value=10**12):
            self.assertEqual(self.approve(key, "221828961"), 403)
        new_key = self.start()
        self.assertEqual(self.approve(key, "221828961"), 403)
        self.assertEqual(self.browser.post("/team/logout", data={"x":"1"}).status_code,303)
        self.assertEqual(self.approve(new_key, "221828961"), 403)
        self.assertEqual(self.browser.get("/api/status").status_code,401)

    def test_rotated_missing_and_invalid_binding(self):
        key = self.start()
        self.db.bindings[0] = self.db.bindings[1]
        self.assertEqual(self.approve(key, "221828961"),403)
        del self.db.bindings[0]
        self.assertEqual(self.approve(key, "221828961"),403)
        self.enroll()
        self.envelopes[0] = self.envelopes[1]
        self.assertEqual(self.approve(key, "221828961"),403)

    def test_page_csp_and_no_remote_assets(self):
        response = self.browser.get("/")
        self.assertIn('data-github="1"',response.text)
        self.assertNotIn("__TEAM_",response.text)
        self.assertNotIn("<!--OPEN_CODE-->",response.text)
        self.assertNotIn("<script src=",response.text)
        self.assertIn("script-src 'nonce-",response.headers["content-security-policy"])
        self.assertIn("connect-src 'self'",response.headers["content-security-policy"])
