import json
import tempfile
import unittest
from pathlib import Path

import httpx
from fastapi.testclient import TestClient
from pydantic import ValidationError

from server.app import create_app
from server.benchmark import DATA
from server.budget import Budget, TERRA
from server.contracts import CATALOG, NOTES, Request, Invalid, validate_answer
from server.keys import OPENAI, GEMINI
from server.service import Service, payload


def request(task="recommend", **changes):
    rows = json.loads(DATA.read_text(encoding="utf-8"))
    source = next(r for r in rows if r["task"] == (task if task not in NOTES else "recommend"))
    return Request.model_validate({**source, "consent": True, "task": task, **changes})


def answer(req, **changes):
    reply = dict(ranking=[dict(id=k, reason="한눈에 내용을 확인해요.") for k in req.candidate_ids[:3]],
                 questions=[], edits=[], notes=[])
    return json.dumps({**reply, **changes}, ensure_ascii=False)


def success(model, text):
    if model in (OPENAI, TERRA):
        return httpx.Response(200, json={"usage": {"input_tokens": 123, "output_tokens": 45},
            "output": [{"type": "message", "content": [{"type": "output_text", "text": text}]}],
            "status": "completed"})
    return httpx.Response(200, json={"usageMetadata": {"promptTokenCount": 123, "totalTokenCount": 168},
        "candidates": [{"finishReason": "STOP", "content": {"parts": [{"text": text}]}}]})


class ContractTests(unittest.TestCase):
    def test_candidates_and_consent(self):
        ids = request().candidate_ids
        for changes in [{"candidate_ids": [*ids[:2], "bogus"]}, {"candidate_ids": [ids[0]]*3},
                        {"consent": 1}, {"consent": False}, {"text": "person@example.com"},
                        {"text": "<script>do()</script>"}, {"model": "outside"}, {"allowed_targets": ["focus"]}]:
            with self.subTest(changes=changes), self.assertRaises(ValidationError):
                request(**changes)
        self.assertGreaterEqual(len(CATALOG), 140)

    def test_forbidden_and_repeated(self):
        q = request("clarify", answered=["어떤 기기를 사용하세요?"])
        for data, code in [(answer(q, questions=q.answered), "repeat"),
                           (answer(q, questions=["잘못된 <script>?"]), "unsafe"),
                           (answer(q, action="run"), "schema"), ("{", "invalid_json"),
                           ('{"x":1,"x":2}', "invalid_json"),
                           (answer(q).replace(q.candidate_ids[0], "other"), "unknown_id")]:
            with self.subTest(code=code), self.assertRaisesRegex(Invalid, code):
                validate_answer(q, data)

    def test_exact_scope(self):
        req = request("edit")
        before = req.model_dump()
        good = dict(target_id="focus", property="size", value="18")
        self.assertEqual(validate_answer(req, answer(req, edits=[good]))["edits"], [good])
        for change, code in [({"value": "8"}, "wrong_edit"), ({"target_id": "fixed"}, "locked"),
                             ({"target_id": "else"}, "target"), ({"property": "action"}, "wrong_edit"),
                             ({"property": "bg", "value": "#FF0000"}, "wrong_edit")]:
            with self.subTest(change=change), self.assertRaisesRegex(Invalid, code):
                validate_answer(req, answer(req, edits=[{**good, **change}]))
        self.assertEqual(req.model_dump(), before)
        req = request("edit", text="글자색만 #123A7C로 바꿔 줘.")
        validate_answer(req, answer(req, edits=[dict(target_id="focus", property="color", value="#123a7c")]))

    def test_extended_edit_scope(self):
        props = ['font','pad','radius','motion','action']
        req = request('edit',text='글꼴 Arial, 여백 16px, 모서리 12px, 애니메이션 없음, 동작 none',allowed_properties=props)
        edits = [dict(target_id='focus',property=prop,value=value) for prop,value in zip(props,['Arial','16','12','없음','none'])]
        self.assertEqual(validate_answer(req,answer(req,edits=edits))['edits'],edits)
        for prop,value in [('font','Georgia'),('pad','120'),('motion','바운스'),('action','navigate'),('color','#123abc')]:
            with self.subTest(prop=prop),self.assertRaisesRegex(Invalid,'wrong_edit'):
                validate_answer(req,answer(req,edits=[dict(target_id='focus',property=prop,value=value)]))

    def test_analysis_is_data_only(self):
        for kind in NOTES:
            q = request(kind)
            self.assertTrue(validate_answer(q, answer(q, notes=["가독성 확인"]))["notes"])
            with self.assertRaisesRegex(Invalid, "schema"):
                validate_answer(q, answer(q))

    def test_same_content(self):
        req = request()
        o, g = [payload(req, model) for model in (OPENAI, GEMINI)]
        self.assertEqual(o["input"], g["contents"][0]["parts"][0]["text"])
        self.assertEqual(o["text"]["format"]["schema"], g["generationConfig"]["responseJsonSchema"])
        ranking = o["text"]["format"]["schema"]["properties"]["ranking"]
        self.assertEqual((ranking["minItems"], ranking["maxItems"]), (3, 3))
        self.assertNotIn(req.project_id, o["input"])
        self.assertFalse(o["store"])


class ServiceTests(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.budget = Budget(Path(temp.name) / "test.sqlite")
        self.q = request()
        self.calls = []
        self.reply = success(OPENAI, answer(self.q))
        def respond(r):
            self.calls.append(r)
            if isinstance(self.reply, Exception):
                raise self.reply
            return self.reply
        self.service = Service(self.budget, lambda _: "dummy-private", httpx.MockTransport(respond))

    def test_two_protocols(self):
        for model in [OPENAI, GEMINI]:
            self.reply = success(model, answer(self.q))
            out = self.service.run(self.q, model)
            self.assertEqual([out["source"], out["input_tokens"], out["output_tokens"]], ["ai", 123, 45])
            self.assertNotIn("dummy-private", str(out))
            self.assertNotIn("dummy-private", str(self.calls[-1].url))
        self.assertEqual(self.budget.report()["total"]["calls"], 2)

    def test_combined(self):
        self.service.reranker = lambda _, ids: list(reversed(ids))
        result = self.service.run(self.q, OPENAI)
        self.assertEqual(result["source"], "hybrid")
        self.assertEqual(result["ranking"][0]["id"], self.q.candidate_ids[2])
        for rerank in [lambda *_: ["x"], lambda *_: 1 / 0]:
            self.service.reranker = rerank
            self.assertEqual(self.service.run(self.q, OPENAI)["source"], "ai")

    def test_no_request(self):
        self.assertEqual(self.service.run(self.q, None)["error"], "missing_key")
        self.budget.reserve("parallel", GEMINI, "test", 0, 8888888)
        self.assertEqual(self.service.run(self.q, OPENAI)["error"], "budget")
        self.assertFalse(self.calls)

    def test_missing_image_scopes_do_not_change_text_auth_errors(self):
        self.reply = httpx.Response(403, json={"error": {"message": "Missing scopes: api.images.write"}})
        self.assertEqual(self.service.run(self.q, OPENAI)["error"], "auth")

    def test_fallbacks_charge_even_invalid_output(self):
        for r, code in [(success(OPENAI, "broken"), "invalid_json"),
                        (success(OPENAI, answer(self.q).replace(self.q.candidate_ids[0], "new")), "unknown_id"),
                        (httpx.Response(401), "auth"), (httpx.Response(429), "rate_limit"),
                        (httpx.Response(429, text="insufficient_quota"), "quota"),
                        (httpx.ReadTimeout("test"), "timeout"), (httpx.ConnectError("test"), "network")]:
            self.reply = r
            out = self.service.run(self.q, OPENAI)
            self.assertEqual([out["source"], out["error"], out["edits"]], ["rules", code, []])
            if code in {"invalid_json", "unknown_id", "network", "timeout"}:
                self.assertGreater(out["cost_krw"], 0)
        self.assertEqual(self.budget.report()["total"]["uncertain"], 2)

    def test_local_http_and_measurement(self):
        with TestClient(create_app(self.service), base_url="http://localhost") as browser:
            token = browser.get("/api/status").json()["token"]
            h = {"X-UI-Pick": token}
            self.assertIn("connect-src 'self'", browser.get("/").text[:550])
            self.assertEqual(browser.get("/.local/ai/usage.sqlite").status_code, 404)
            self.assertEqual(browser.get("/api/status", headers={"Host":"evil.test"}).status_code, 400)
            def post(headers, **updates):
                return browser.post("/api/recommend", json={**self.q.model_dump(), **updates}, headers=headers)
            self.assertEqual(post({}).status_code, 403)
            self.assertEqual(post({**h, "Origin": "http://elsewhere.test"}).status_code, 403)
            error = post(h, text="private@example.com")
            self.assertEqual(error.status_code, 422)
            self.assertNotIn("private", error.text)
            self.assertFalse(self.calls)
            result = post(h).json()
            self.assertEqual((result["source"], result["model"], result["cost_krw"]), ("ai", TERRA, .522))
            self.assertEqual(json.loads(self.calls[-1].content)["model"], TERRA)
            self.assertEqual(browser.post("/api/session/finish", headers=h, json={
                "project_id":self.q.project_id, "completed":True}).status_code, 200)
            report = browser.get("/api/report", headers=h).json()
            self.assertEqual(report["completed"]["avg_calls"], 1)
            self.assertNotIn(self.q.project_id, str(report))
            self.assertNotIn("dummy-private", str(report))
