"""Offline checks for the single-brief, single-request design path."""
import json
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch

from fastapi.testclient import TestClient
import httpx

from server.api import build_api
from server.budget import Budget, TERRA
from server.direct import Direct, MAX_HTML_BYTES
from server.keys import GEMINI, OPENAI
from server.service import Service


HTML = '<!doctype html>\n<html lang="ko"><head></head><body><h1>오늘의 목표</h1></body></html>\n'
REQUEST = dict(project_id="private-project", consent=True,
               text="  친구랑 캠 켜고 공부하는 앱 홈화면\r\n만들어 줘! 🪴\n")


def reply(raw):
    return httpx.Response(200, json={
        "status": "completed", "usage": {"input_tokens": 123, "output_tokens": 45},
        "output": [{"type": "message", "content": [{"type": "output_text", "text": raw}]}],
    })


class DirectTests(unittest.TestCase):
    def setUp(self):
        folder = self.enterContext(tempfile.TemporaryDirectory())
        self.budget = Budget(Path(folder) / "test.sqlite")
        self.calls = []
        self.result = reply(json.dumps({"html": HTML}))

        def provider(request):
            self.calls.append(request)
            if isinstance(self.result, Exception):
                raise self.result
            return self.result

        self.service = Service(self.budget, lambda m: "fixture-only" if m == OPENAI else None,
                               httpx.MockTransport(provider))
        self.site = self.enterContext(TestClient(build_api(self.service), base_url="http://localhost"))
        self.status = self.site.get("/api/status").json()
        self.headers = {"X-UI-Pick": self.status["token"]}

    def post(self, **changes):
        return self.site.post("/api/direct", headers=self.headers, json=REQUEST | changes)

    def test_team_server_disables_free_design(self):
        app = build_api(self.service, team_host="team.test")
        with TestClient(app, base_url="https://team.test") as team:
            status = team.get("/api/status").json()
            self.assertFalse(status["direct"])
            self.assertEqual(status["direct_models"], [])
            response = team.post("/api/direct", headers={"X-UI-Pick": status["token"]}, json=REQUEST)
            self.assertEqual(response.status_code, 403)
            self.assertEqual(response.json(), {"error": "unavailable"})
        self.assertFalse(self.calls)

    def test_exact_wire_and_terra_billing(self):
        self.assertTrue(self.status["direct"])
        self.assertEqual(self.status["direct_models"], [TERRA])
        self.assertEqual(self.status["model"], TERRA)
        for options in [{}, {"model": TERRA, "effort": "medium"}]:
            res = self.post(**options)
            self.assertTrue(res.headers["content-type"].startswith("application/json"))
            self.assertEqual(res.headers["cache-control"], "no-store")
            data = res.json()
            self.assertEqual((data["source"], data["model"], data["html"]), ("ai", TERRA, HTML))
            self.assertEqual(data["cost_krw"], .522)
            self.assertNotIn("fixture-only", res.text)
            r = self.calls[-1]
            self.assertEqual(str(r.url), "https://api.openai.com/v1/responses")
            self.assertEqual(r.headers["authorization"], "Bearer fixture-only")
            self.assertEqual(json.loads(r.content), {
                "model": TERRA, "input": REQUEST["text"], "store": False,
                "max_output_tokens": 7600, "reasoning": {"effort": options.get("effort", "low")},
                "text": {"format": {
                    "type": "json_schema", "name": "standalone_html_file", "strict": True,
                    "schema": {"type": "object", "required": ["html"], "additionalProperties": False,
                               "properties": {"html": {"type": "string",
                                  "description": "스마트폰 앱 화면을 담은 독립 실행형 HTML 문서 한 개. 외부 파일이나 네트워크 없이 열리는 파일 형식."}}},
                }},
            })
        self.assertEqual(len(self.calls), 2)

    def test_privacy_origin_and_closed_options(self):
        for payload in [
            {"text": "   "}, {"text": "person@example.test"}, {"text": "010-2345-6789"},
            {"text": "이거 참고 https://example.test"}, {"text": "<p>source</p>"},
            {"consent": False}, {"consent": 1}, {"model": "other"}, {"model": GEMINI}, {"model": OPENAI},
            {"effort": "high"}, {"task": "direct"}, {"instructions": "style"}, {"images": []},
        ]:
            with self.subTest(payload=payload):
                res = self.post(**payload)
                self.assertEqual(res.status_code, 422)
                self.assertEqual(res.json()["error"], "invalid_input")
                self.assertNotIn(str(payload.get("text", REQUEST["text"])).strip() or "blank", res.text)
        self.assertEqual(self.post(text="a" * 65536).status_code, 413)
        for headers in ({}, self.headers | {"origin": "null"}, self.headers | {"sec-fetch-site": "cross-site"}):
            self.assertEqual(self.site.post("/api/direct", headers=headers, json=REQUEST).status_code, 403)
        self.assertFalse(self.calls)

    def test_no_provider_switch_retries_or_spend_on_denial(self):
        req = Direct(**REQUEST)
        self.assertEqual(self.service.run(req, TERRA, retry=True)["error"], "unavailable")
        self.assertEqual(self.service.run(req, OPENAI)["error"], "unavailable")
        with patch("server.budget.LIMIT", 56_000_000):
            self.assertEqual(self.post(model=TERRA).json()["error"], "budget")
        self.service.key_reader = lambda m: "other-service" if m == GEMINI else None
        self.assertFalse(self.site.get("/api/status").json()["direct"])
        self.assertEqual(self.post(model=TERRA).json()["error"], "missing_key")
        self.assertFalse(self.site.get("/api/status").json()["available"])
        self.assertFalse(self.calls)

    def test_concurrent_requests_keep_prompts_and_charges_separate(self):
        def echo(request):
            body = json.loads(request.content)
            response = reply(json.dumps({"html": HTML.replace("오늘의 목표", body["input"])}))
            return httpx.Response(200, json={**response.json(), "model": body["model"] + "-2026-01-01"})

        self.service.transport = httpx.MockTransport(echo)

        def generate(index):
            text = f"내 프로젝트 {index} " + ("✨" * 512)
            data = self.post(text=text).json()
            self.assertEqual((data["model"], data["cost_krw"]), (TERRA, .522))
            self.assertEqual(data["html"], HTML.replace("오늘의 목표", text))

        with ThreadPoolExecutor(max_workers=4) as pool:
            list(pool.map(generate, range(8)))
        self.assertEqual(self.budget.status()["spent_krw"], 4.176)
        self.assertEqual(self.budget.status()["reserved_krw"], 0)

    def test_failure_never_returns_partial_html_or_rules(self):
        cases = [
            (reply('{"html":"a","html":"b"}'), "invalid_json"),
            (reply('{"html":"not a document"}'), "invalid_html"),
            (reply('{"html":"<html><body>   </body></html>"}'), "invalid_html"),
            (reply(json.dumps({"html": HTML, "extra": 1})), "invalid_html"),
            (reply(json.dumps({"html": "a" * (MAX_HTML_BYTES + 1)})), "size"),
            (httpx.Response(200, json={**self.result.json(), "model": "unexpected"}), "provider"),
            (httpx.Response(200, json={"status": "incomplete",
                                      "incomplete_details": {"reason": "max_output_tokens"}}), "output_limit"),
            (httpx.Response(429, text="api_key_spend_limit_exceeded"), "quota"),
            (httpx.ReadTimeout("timeout"), "timeout"),
        ]
        for count, (self.result, error) in enumerate(cases, 1):
            data = self.post(model=TERRA).json()
            self.assertEqual((data["source"], data["html"], data["error"]), (None, None, error))
            self.assertEqual(len(self.calls), count)
        self.assertGreater(data["cost_krw"], 57)
        self.assertTrue(data["uncertain"])
