import json
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

import httpx
from fastapi.testclient import TestClient
from pydantic import ValidationError
from server.app import create_app
from server.budget import Budget, TERRA
from server.planning import Analysis, parse
from server.contracts import CATALOG, Invalid
from server.keys import OPENAI, GEMINI
from server.tests.test_service import request, success
from server.service import payload, Service, MAX_OUT, INTAKE_MAX_OUT


def brief(**updates):
    return Analysis.model_validate({**{"project_id": "trial-local", "surface": "both",
                                  "text": "운동 일지를 기록하고 싶어요.", "consent": True}, **updates})


def sample(with_avatar=False):
    avatar = {"kind": "rabbit", "color": "#9B67ED", "accent": "#FFCF36",
              "accessory": "crown", "mood": "happy", "body": "round"}
    return {"summary": "운동을 기록하는 앱과 웹을 계획했어요.",
            "findings": [{"kind": "feature", "text": "운동 일지 작성", "evidence": "운동 일지"},
                         {"kind": "screen", "text": "지난 기록 보기", "evidence": "추가 제안"}],
            "questions": [{"topic": "environment", "prompt": "어디에서 주로 기록하나요?",
                           "options": ["운동 중 한 손으로", "집에서 앉아서"], "tip": "운동 직후에는 짧은 입력이 편해요."}],
            "blueprint": {"name": "오늘의 운동", "accent": "#494CDD", "avatar": avatar if with_avatar else None,
                          "screens": [
                {"title": "운동한 날", "description": "달력에서 운동한 날을 골라 주세요.",
                 "action": "운동한 날 고르기", "pattern": "pro-month", "role": "customer",
                 "components": [{"pattern": "pro-slots", "label": "운동 시작 시간"}]},
                {"title": "오늘의 운동 일지", "description": "운동한 종목과 시간을 짧게 남겨 보세요.",
                 "action": "운동 기록하기", "pattern": "text-field", "role": "customer",
                 "components": [{"pattern": "pro-chips", "label": "운동 종류"},
                                {"pattern": "pro-range", "label": "오늘의 운동 강도"}]},
                {"title": "한 주의 운동량", "description": "이번 주 운동량이 목표에 얼마나 가까워졌는지 확인해 보세요.",
                 "action": "이번 주 기록 보기", "pattern": "progress-bar", "role": "customer", "components": []},
            ]}}


class PlanningTests(unittest.TestCase):
    def test_minimal_content(self):
        req = brief()
        data = payload(req, OPENAI)
        self.assertEqual(json.loads(data["input"]), {"brief": req.text, "surface": "both"})
        out = parse(req, json.dumps(sample()))
        self.assertEqual([f["evidence"] for f in out["findings"]], ["운동 일지", ""])
        self.assertEqual(out["blueprint"], sample()["blueprint"])

    def test_reference_names_and_sentence_fragments_never_become_project_names(self):
        req = brief(text="배달의민족 같은 음식 배달 앱을 만들고 싶어요.")
        self.assertIn("참고 브랜드", payload(req, OPENAI)["instructions"])
        for proposed in ("배달의민족", "배달의 민족 같은", "배민 플러스", "음식 배달", "만들고 싶어요"):
            data = sample()
            data["blueprint"]["name"] = proposed
            out = parse(req, json.dumps(data))["blueprint"]
            self.assertRegex(out["name"], "^[가-힣]{2,8}$")
            self.assertNotIn(out["name"], req.text)
            self.assertNotRegex(out["name"], "배민|배달의민족")
            self.assertEqual(out["screens"], data["blueprint"]["screens"])
        data["blueprint"]["name"] = "밥마중"
        self.assertEqual(parse(req, json.dumps(data))["blueprint"]["name"], "밥마중")
        data["blueprint"]["name"] = "누리장터 플러스"
        other = brief(text="누리장터와 비슷한 이웃 장터를 기획해 줘.")
        self.assertNotIn("누리장터", parse(other, json.dumps(data))["blueprint"]["name"])

    def test_project_name_survives_an_unrelated_suggestion(self):
        for label, name in [("프로젝트명: Day Spoon", "Day Spoon"), ("앱 이름은 ‘밥 한 술’로 해줘", "밥 한 술"),
                            ("서비스 이름은 맛동네로 해 줘", "맛동네"), ("**웹사이트명**: 맛.Zip", "맛.Zip"),
                            ("이름은 밥친구라고 할게", "밥친구"), ("앱 이름은 찬이야.", "찬")]:
            req = brief(text="배달의민족처럼 동네 식당에서 주문하고 싶어.\n" + label)
            self.assertEqual(parse(req, json.dumps(sample()))["blueprint"]["name"], name)
        req = brief(text="운동 기록 앱 이름은 알아서 해줘")
        self.assertEqual(parse(req, json.dumps(sample()))["blueprint"]["name"], "오늘의 운동")

    def test_schema_matches_both_providers_and_renderers(self):
        req = brief()
        data, other = payload(req, OPENAI), payload(req, GEMINI)
        shape = data["text"]["format"]["schema"]
        self.assertEqual(shape, other["generationConfig"]["responseJsonSchema"])
        self.assertIn("blueprint", shape["required"])
        screens = shape["properties"]["blueprint"]["properties"]["screens"]
        self.assertEqual((screens["minItems"], screens["maxItems"]), (3, 7))
        self.assertFalse(screens["items"]["additionalProperties"])
        self.assertEqual(set(screens["items"]["required"]),
                         {"title", "description", "action", "role", "pattern", "components"})
        blueprint = shape["properties"]["blueprint"]
        self.assertEqual(set(blueprint["required"]), {"name", "accent", "avatar", "screens"})
        avatar, empty = blueprint["properties"]["avatar"]["anyOf"]
        self.assertEqual(empty, {"type": "null"})
        self.assertFalse(avatar["additionalProperties"])
        self.assertEqual(len(avatar["properties"]["kind"]["enum"]), 16)
        components = screens["items"]["properties"]["components"]
        self.assertEqual((components["minItems"], components["maxItems"]), (0, 2))
        patterns = screens["items"]["properties"]["pattern"]["enum"]
        self.assertEqual(components["items"]["properties"]["pattern"]["enum"], patterns)
        for key in patterns:
            self.assertIn(key, data["instructions"])
            self.assertEqual(set(CATALOG[key]["devices"]), {"iOS", "Android", "desktop", "tablet", "mobile"})
        self.assertNotIn(req.project_id, json.dumps(data))
        self.assertEqual(data["max_output_tokens"], INTAKE_MAX_OUT)
        self.assertEqual(other["generationConfig"]["maxOutputTokens"], INTAKE_MAX_OUT)
        self.assertEqual(payload(request(), OPENAI)["max_output_tokens"], MAX_OUT)

    def test_character_requires_explicit_request_and_respects_exclusions(self):
        reply = sample(with_avatar=True)
        for text in ("보라색 토끼 캐릭터에 노란 왕관", "토끼 그림을 넣어 줘", "마스코트로 수달을 그려줘"):
            result = parse(brief(text=text), json.dumps(reply))["blueprint"]
            self.assertEqual(result["avatar"], reply["blueprint"]["avatar"])
            self.assertNotEqual(result["accent"], result["avatar"]["accent"])
        for text in ("운동 기록 앱", "강아지 산책 앱", "마스코트는 제외", "캐릭터가 없는 디자인",
                     "캐릭터 넣지 마", "토끼 캐릭터 없이", "아바타를 사용하지 않아요", "제외: 마스코트",
                     "마스코트 X", "캐릭터는 필요가 없어", "no mascot", "토끼 그림은 빼줘",
                     "캐릭터는 절대 넣지 말아줘", "마스코트는 굳이 그리지 마", "without a mascot"):
            with self.subTest(text=text):
                result = parse(brief(text=text), json.dumps(reply))["blueprint"]
                self.assertIsNone(result["avatar"])
                self.assertEqual(len(result["screens"]), 3)

    def test_visuals_accept_only_known_shapes_and_six_digit_colors(self):
        req = brief(text="보라색 토끼 캐릭터를 그려줘")
        for changes in ({"kind": "url"}, {"body": "square"}, {"mood": "unlisted"}, {"color": "red"},
                        {"accessory": "hat<script>"}, {"accent": "#AAA"}, {"svg": "<path/>"}):
            data = sample(with_avatar=True)
            data["blueprint"]["avatar"].update(changes)
            with self.subTest(changes=changes), self.assertRaisesRegex(Invalid, "schema"):
                parse(req, json.dumps(data))
        for value in ("url(evil)", "#FFF", "#FFFFFF00", "black", [0, 0, 0]):
            data = sample()
            data["blueprint"]["accent"] = value
            with self.assertRaisesRegex(Invalid, "schema"):
                parse(req, json.dumps(data))

    def test_control_deduplication_and_unsafe_text(self):
        data = sample()
        first, second, third = data["blueprint"]["screens"]
        first["components"].append({"pattern": first["pattern"], "label": "달력 복제"})
        second["components"][1]["pattern"] = second["components"][0]["pattern"]
        third["components"] = [{"pattern": "list", "label": "기록 목록"},
                               {"pattern": "grid", "label": "기록 목록"}]
        out = parse(brief(), json.dumps(data))
        self.assertEqual([len(s["components"]) for s in out["blueprint"]["screens"]], [1, 1, 1])
        for invalid in ({"pattern": "custom"}, {"label": "너"*27}, {"label": " "},
                        {"label": "<script>"}, {"label": "010-1234-5678"}, {"code": "alert(1)"}):
            third["components"][1] = {"pattern": "list", "label": "기록 목록", **invalid}
            with self.subTest(change=invalid), self.assertRaises(Invalid):
                parse(brief(), json.dumps(data))
        third["components"] = [third["components"][0]]*3
        with self.assertRaisesRegex(Invalid, "schema"):
            parse(brief(), json.dumps(data))

    def test_invalid_blueprints(self):
        valid = sample()["blueprint"]
        for change in [None, {}, {**valid, "name": " "}, {**valid, "name": "긴"*25},
                       {**valid, "screens": valid["screens"][:2]}, {**valid, "screens": valid["screens"]*3}]:
            with self.subTest(change=change), self.assertRaisesRegex(Invalid, "schema"):
                parse(brief(), json.dumps({**sample(), "blueprint": change}))
        for change, code in [
                ({"pattern": "not-in-catalog"}, "schema"), ({"pattern": "swipe"}, "schema"),
                ({"role": "root"}, "schema"), ({"title": "관리자 홈"}, "schema"),
                ({"title": "로그인 화면"}, "schema"), ({"title": "운동  한 날!"}, "repeat"),
                ({"action": "안"*23}, "schema"), ({"description": ""}, "schema"),
                ({"target": "hidden"}, "schema"), ({"description": "https://example.org"}, "unsafe"),
                ({"action": "javascript:run()"}, "unsafe"), ({"title": "010-1234-5678"}, "unsafe")]:
            data = sample()
            data["blueprint"]["screens"][1].update(change)
            with self.subTest(change=change), self.assertRaisesRegex(Invalid, code):
                parse(brief(), json.dumps(data))

    def test_local_http_reservation_and_invalid_reply(self):
        # No real keys, project storage, network or model call.
        received = []
        def reply(req):
            received.append(json.loads(req.content))
            return success(OPENAI, json.dumps(sample() if len(received) == 1 else {"summary": "불완전"}))
        with tempfile.TemporaryDirectory() as temp:
            budget = Budget(Path(temp) / "test.sqlite")
            service = Service(budget, lambda _: "fake", httpx.MockTransport(reply))
            with TestClient(create_app(service), base_url="http://localhost") as browser, \
                    patch.object(budget, "reserve", wraps=budget.reserve) as reserve:
                h = {"X-UI-Pick": browser.get("/api/status").json()["token"]}
                req = brief(surface="app").model_dump()
                private = browser.post("/api/analyze", headers=h, json={**req, "text": "bad@example.org"})
                self.assertEqual(private.status_code, 422)
                self.assertEqual(len(received), 0)
                good = browser.post("/api/analyze", headers=h, json=req).json()
                self.assertEqual(good["source"], "ai")
                self.assertEqual((received[0]["model"], reserve.call_args.args[1], good["model"]), (TERRA,)*3)
                self.assertEqual(good["cost_krw"], .522)
                self.assertEqual(good["blueprint"], sample()["blueprint"])
                self.assertEqual(reserve.call_args.args[4], received[0]["max_output_tokens"])
                bad = browser.post("/api/analyze", headers=h, json=req).json()
                self.assertEqual((bad["source"], bad["error"]), ("rules", "schema"))
                self.assertNotIn("blueprint", bad)
                self.assertGreater(bad["cost_krw"], 0)
                self.assertEqual(len(received), 2)
                self.assertNotIn(req["text"], json.dumps(budget.report(), ensure_ascii=False))

    def test_private(self):
        for obj in [{"consent": False}, {"text": "가"*6001 + " 010-1234-5678"}, {"text": "   "}, {"file": "anything"}]:
            with self.assertRaises(ValidationError):
                brief(**obj)

    def test_unsafe(self):
        for changes in [{"summary": "코드 실행 <script>"}, {"summary": "방문 https://example.org"},
                        {"findings": []}, {"action": "run"}]:
            with self.assertRaises(Invalid):
                parse(brief(), json.dumps({**sample(), **changes}))
