"""Offline checks for end-to-end draft transmission and hard safety limits."""
import json
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

import httpx
from fastapi.testclient import TestClient
from pydantic import ValidationError

from server.app import create_app
from server.budget import Budget, TERRA, _price
from server.keys import GEMINI, OPENAI
from server.service import COMPOSE_MAX_IN, DETAIL_MAX_OUT, DETAIL_MIN_OUT, Service
from server.tests.test_composition import request as compose
from server.tests.test_planning import brief
from server.tests.test_service import request


class LongBriefTests(unittest.TestCase):
    def setUp(self):
        self.sent = []

        def record(req):
            self.sent.append(json.loads(req.content))
            return httpx.Response(429)

        folder = self.enterContext(tempfile.TemporaryDirectory())
        self.budget = Budget(Path(folder) / "offline.sqlite")
        self.service = Service(self.budget, lambda _: "offline", httpx.MockTransport(record))
        self.model = OPENAI
        self.service.model = lambda: self.model
        self.browser = self.enterContext(TestClient(create_app(self.service), base_url="http://localhost"))
        self.browser.headers["X-UI-Pick"] = self.browser.get("/api/status").json()["token"]

    def test_extra_style_evidence_cannot_push_a_brief_over_the_limit(self):
        from server.tests.test_study_prior import plan
        from server.atelier import OMIT_EXTRA
        from server.service import payload
        text="여행지 기록. "+"한"*5600+" 마지막은 출발 시간"
        for model in (OPENAI, GEMINI):
            self.model=model
            self.sent.clear()
            req=plan(text)
            raw=payload(req,model)
            self.assertGreater(len(json.dumps(raw,ensure_ascii=False).encode())+2048, COMPOSE_MAX_IN)
            result=self.browser.post("/api/compose",json=req.model_dump())
            self.assertEqual(result.json()["error"],"rate_limit")
            self.assertEqual(len(self.sent),1)
            body=self.sent[0]
            data=json.loads(body["input"] if model==OPENAI else body["contents"][0]["parts"][0]["text"])
            self.assertEqual(data["brief"],text)
            self.assertNotIn("탭",data["visualProfiles"][0])
            self.assertFalse(OMIT_EXTRA.get())

    def test_render_of_planned_home_drops_soft_cues_before_user_text(self):
        from server.tests.test_scene_relation import brief as home_request, drawings
        from server.atelier import OMIT_EXTRA
        from server.service import payload, COMPOSE_MAX_IN
        from server.canvas import drawing
        for model in (OPENAI, GEMINI):
            self.model=model
            self.sent.clear()
            req=home_request(galleryIndex=2)
            req.outline.sketches=drawings()
            req.outline.studies=[s.subject for s in req.outline.sketches]
            self.assertTrue(drawing(req))
            self.assertFalse(req.freeCanvas)
            req.text="기록 마지막 조건"
            size=lambda: len(json.dumps(payload(req,model),ensure_ascii=False).encode())+2048
            extra=(COMPOSE_MAX_IN-size())//3+18
            req.text="기록 "+"가"*extra+"마지막 조건"
            self.assertGreater(size(), COMPOSE_MAX_IN)
            result=self.browser.post("/api/compose",json=req.model_dump())
            self.assertEqual(result.json()["error"],"rate_limit")
            self.assertEqual(len(self.sent),1)
            body=self.sent[0]
            data=json.loads(body["input"] if model==OPENAI else body["contents"][0]["parts"][0]["text"])
            self.assertEqual(data["brief"],req.text)
            self.assertNotIn("동작",data["visualProfile"])
            self.assertFalse(OMIT_EXTRA.get())

    def test_complete_multiline_request_goes_to_each_provider(self):
        text = "소성 온도를 비교해요.\n" * 510 + "마지막 조건은 무광 유약 분류"
        self.assertGreater(len(text), 6000)
        for model in (GEMINI, OPENAI, TERRA):
            self.model = model
            for endpoint, req in [
                ("analyze", brief(text=text, surface="app")),
                ("compose", compose(text, "app")),
                ("compose", compose(text, "app").model_copy(update={"phase": "plan", "detailed": True})),
                ("recommend", request(text=text, answered=[text])),
                ("recommend", request("edit", text=text)),
            ]:
                with self.subTest(model=model, endpoint=endpoint, task=req.task):
                    self.sent.clear()
                    result = self.browser.post("/api/" + endpoint, json=req.model_dump())
                    self.assertEqual(result.status_code, 200)
                    self.assertEqual(result.json()["error"], "rate_limit")
                    self.assertEqual(len(self.sent), 1)
                    sent = self.sent[0]
                    if model == TERRA:
                        self.assertEqual(sent["model"], TERRA)
                    data = json.loads(sent["input"] if model != GEMINI
                                      else sent["contents"][0]["parts"][0]["text"])
                    self.assertEqual(data["text" if endpoint == "recommend" else "brief"], text)
                    if req.task == "recommend":
                        self.assertEqual(data["answered"], [text])

    def test_long_render_keeps_full_prompt_and_original_cost_ceiling(self):
        text = "나무마다 가지 모양을 기록하고 관찰 날짜별로 비교해요.\n" * 250 + "마지막 조건은 발아 분류"
        body = {**compose(text, "app").model_dump(), "detailed": True, "phase": "render",
                "outline": dict(name="숲", directions=["가지", "열매", "잎"], bindings="count",
                                screens=[dict(name=f"관찰{i}", goal="성장 비교") for i in range(31)])}
        for model in (OPENAI, GEMINI, TERRA):
            self.model = model
            self.sent.clear()
            with self.subTest(model=model), patch.object(self.budget, "reserve", wraps=self.budget.reserve) as reserve:
                result = self.browser.post("/api/compose", json=body)
                self.assertEqual(result.json()["error"], "rate_limit")
                reserve.assert_called_once()
                inputs, outputs = reserve.call_args.args[3:5]
                self.assertGreater(inputs, COMPOSE_MAX_IN)
                self.assertGreaterEqual(outputs, DETAIL_MIN_OUT)
                self.assertLessEqual(_price(model, inputs, outputs), _price(model, COMPOSE_MAX_IN, DETAIL_MAX_OUT))
                self.assertEqual(len(self.sent), 1)
                sent = self.sent[0]
                limit = sent["max_output_tokens"] if model != GEMINI else sent["generationConfig"]["maxOutputTokens"]
                self.assertEqual(outputs, limit)
                data = json.loads(sent["input"] if model != GEMINI else sent["contents"][0]["parts"][0]["text"])
                self.assertEqual(data["brief"], text)

    def test_size_errors_precede_reservation_and_network(self):
        with patch.object(self.budget, "reserve", wraps=self.budget.reserve) as reserve:
            body = compose("가" * 14000, "app").model_dump()
            limited = self.browser.post("/api/compose", json=body)
            self.assertEqual(limited.json()["error"], "size")
            self.assertEqual(limited.json()["cost_krw"], 0)
            detailed = self.browser.post("/api/compose", json={**body, "detailed": True})
            self.assertEqual(detailed.json()["error"], "size")
            oversized = self.browser.post("/api/analyze", json=brief(text="가" * 23000).model_dump())
            self.assertEqual(oversized.status_code, 413)
            self.assertEqual(oversized.json()["error"], "size")
            reserve.assert_not_called()
        self.assertEqual(self.sent, [])

    def test_full_tail_and_followup_privacy_checks(self):
        for tail in ("person@example.org", " 010-1234-5678", " <script>", " sk-" + "x" * 15):
            value = "가" * 20000 + tail
            for fields in ({"text": value}, {"answered": [value]}):
                with self.assertRaises(ValidationError):
                    request(**fields)
