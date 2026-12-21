"""In-process HTTP tests. No keys, sockets, account data or budget files."""
import unittest
from unittest.mock import Mock, patch

from fastapi.testclient import TestClient

if __package__:
    from . import serve
else:
    import serve
from server.planning import Analysis


ORIGIN = "http://127.0.0.1:8776"
REQUEST = {"project_id": "mobile-1", "surface": "app", "text": "친구와 같이 공부하는 앱", "consent": True}


class MobileServerTests(unittest.TestCase):
    def setUp(self):
        self.fake = Mock()
        self.fake.model.return_value = "gpt-6-luna"
        self.fake.budget.status.return_value = {"warning": False, "remaining_krw": 120}
        self.client = TestClient(serve.create_app(self.fake), base_url=ORIGIN)
        self.addCleanup(self.client.close)
        self.status = self.client.get("/api/status").json()
        self.headers = {"Origin": ORIGIN, "Sec-Fetch-Site": "same-origin", "X-UI-Pick": self.status["token"]}

    def post(self, data, **headers):
        return self.client.post("/api/analyze", json=data, headers={**self.headers, **headers})

    def test_local_entry_point(self):
        with patch.object(serve, "Service", return_value=self.fake), patch.object(serve.uvicorn, "run") as run:
            serve.main()
        self.assertEqual(run.call_args.kwargs["host"], "127.0.0.1")
        self.assertEqual(run.call_args.kwargs["port"], 8776)
        self.assertFalse(run.call_args.kwargs["proxy_headers"])
        self.assertEqual(serve.STUDIO, serve.ROOT / ".local" / "mobile-ai" / "studio.html")

    def test_home_only_enables_same_origin_connections(self):
        page = """<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:"><p>앱</p>"""
        with patch.object(serve, "STUDIO") as source:
            source.read_text.return_value = page
            response = self.client.get("/")
            self.assertEqual(response.status_code, 200)
            self.assertIn("default-src 'none'; connect-src 'self'; img-src data:", response.text)
            self.assertEqual(response.headers["cache-control"], "no-store")
            self.assertEqual(response.headers["x-frame-options"], "DENY")
            source.read_text.return_value = "<p>Missing policy</p>"
            self.assertEqual(self.client.get("/").status_code, 503)
            source.read_text.side_effect = FileNotFoundError
            self.assertEqual(self.client.get("/").status_code, 503)
        self.fake.run.assert_not_called()

    def test_status_respects_key_and_budget(self):
        self.assertTrue(self.status["available"])
        self.assertTrue(self.status["token"])
        self.assertEqual(set(self.status), {"available", "token", "model", "remaining_krw", "warning"})
        self.fake.model.return_value = None
        self.assertFalse(self.client.get("/api/status").json()["available"])
        self.fake.model.return_value = "gpt-6-luna"
        self.fake.budget.status.return_value = {"warning": True, "remaining_krw": 0}
        self.assertFalse(self.client.get("/api/status").json()["available"])
        self.fake.run.assert_not_called()

    def test_no_provider_swap_or_spending_after_status(self):
        self.fake.model.return_value = "different-provider"
        self.assertFalse(self.client.get("/api/status").json()["available"])
        self.assertEqual(self.post(REQUEST).status_code, 503)
        self.fake.model.return_value = "gpt-6-luna"
        self.fake.budget.status.return_value = {"warning": True, "remaining_krw": 0}
        self.assertEqual(self.post(REQUEST).status_code, 503)
        self.fake.run.assert_not_called()

    def test_shared_routes_are_not_exposed(self):
        for path in ("/docs", "/openapi.json", "/api/report", "/api/status/", "/studio.html",
                     "/api/recommend", "/api/compose", "/api/plates", "/api/session/finish"):
            with self.subTest(path=path):
                self.assertEqual(self.client.get(path, headers=self.headers).status_code, 404)
                self.assertEqual(self.client.post(path, json=REQUEST, headers=self.headers).status_code, 404)
        self.assertEqual(self.client.get("/api/analyze").status_code, 405)
        self.assertEqual(self.client.post("/api/status", json=REQUEST, headers=self.headers).status_code, 405)
        self.fake.run.assert_not_called()

    def test_origin_host_and_session(self):
        for host in ("localhost:8776", "127.0.0.1:8765", "example.invalid"):
            self.assertEqual(self.client.get("/api/status", headers={"Host": host}).status_code, 400)
        for headers in ({"Origin": "http://127.0.0.1:8765"}, {"Sec-Fetch-Site": "cross-site"}):
            self.assertEqual(self.client.get("/api/status", headers=headers).status_code, 403)
            self.assertEqual(self.post(REQUEST, **headers).status_code, 403)
        with TestClient(serve.create_app(self.fake), base_url=ORIGIN) as other:
            stale = other.get("/api/status").json()["token"]
        self.assertEqual(self.post(REQUEST, **{"X-UI-Pick": stale}).status_code, 403)
        self.assertEqual(self.client.post("/api/analyze", json=REQUEST).status_code, 403)
        self.fake.run.assert_not_called()

    def test_invalid_consent_surface_and_private_or_invalid_input(self):
        for changes in ({"consent": False}, {"consent": 1}, {"consent": "true"},
                        {"surface": "web"}, {"surface": "both"}, {"text": " "},
                        {"text": "연락처 abc@example.invalid"}, {"text": "<p>테스트</p>"},
                        {"model": "other"}, {"task": "compose"}, {"project_id": "invalid id"}):
            with self.subTest(changes=changes):
                response = self.post({**REQUEST, **changes})
                self.assertEqual(response.status_code, 422)
                self.assertEqual(response.json()["error"], "invalid_input")
                self.assertNotIn("abc@", response.text)
        self.assertEqual(self.post({k: v for k, v in REQUEST.items() if k != "consent"}).status_code, 422)
        self.assertEqual(self.post(REQUEST, **{"Content-Type": "text/plain"}).status_code, 415)
        self.assertEqual(self.post({**REQUEST, "text": "가" * 22000}).status_code, 413)
        self.fake.run.assert_not_called()

    def test_calls_analysis_once_and_preserves_failures(self):
        for error in (None, "budget", "missing_key", "timeout", "quota"):
            with self.subTest(error=error):
                self.fake.run.reset_mock()
                result = {"source": "rules" if error else "ai", "error": error, "fallback_reason": error}
                self.fake.run.return_value = result
                response = self.post(REQUEST)
                self.assertEqual(response.status_code, 200)
                self.assertEqual(response.json(), result)
                self.fake.run.assert_called_once()
                req, model = self.fake.run.call_args.args
                self.assertIsInstance(req, Analysis)
                self.assertEqual(req.model_dump(), {**REQUEST, "task": "intake"})
                self.assertEqual(model, "gpt-6-luna")


if __name__ == "__main__":
    unittest.main()
