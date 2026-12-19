"""Offline only. No user key, remote requests or production budget entries."""
import json
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

import httpx
from fastapi.testclient import TestClient

from server.app import create_app
from server.budget import Budget
from server.composition import Compose, camera_policy, parse
from server.contracts import Invalid
from server.keys import OPENAI, GEMINI
from server.service import COMPOSE_MAX_IN, COMPOSE_MAX_OUT, Service, compose_max_krw, payload
from server.tests.test_service import success

BRIEF = "친구랑 캠을 키고 공부하는 열품타 같은 웹을 만들고 싶어"


def request(text=BRIEF, surface="web"):
    return Compose(text=text, surface=surface, project_id="private_project", consent=True)


def sample_design():
    def block(kind, label, *items, half=False):
        return dict(kind=kind, label=label, items=list(items), span="half" if half else "full")

    def page(name, *blocks):
        return dict(name=name, blocks=list(blocks))

    return dict(name="나란서재", variants=[
        dict(title="같은 책상 양옆에", reason="친구들과 나란히 공부하다가 집중 시간을 바로 조절해요.",
             bg="#f6f7fa", ink="#1f2341", accent="#514ad4", round=18, font="sans", nav="rail", pages=[
                 page("집중실", block("camera", "우리의 공부방", "윤", "초록", half=True),
                      block("timer", "함께 집중할 시간", "25", "40", "60", half=True),
                      block("button", "친구 더 부르기", "스터디 친구")),
                 page("스터디 친구", block("people", "접속 중", "윤", "초록", half=True),
                      block("invite", "초대할 친구", "봄비", "라온", half=True),
                      block("button", "집중실로 돌아가기", "집중실"))]),
        dict(title="심야 집중 라운지", reason="어두운 방에서 영상에 집중하고 짧은 휴식 때만 대화를 확인해요.",
             bg="#152333", ink="#ecf3f8", accent="#6cded1", round=10, font="mono", nav="tabs", pages=[
                 page("라이브", block("checklist", "오늘의 목표", "과제 제출", "오답 정리", half=True),
                      block("timer", "이번 세션", "50", "25", half=True),
                      block("camera", "심야 자습방", "파도", "하루", "밤하늘")),
                 page("휴식 공간", block("chat", "쉬는 시간", "다들 한 세트 더 할까?", "좋아!"),
                      block("invite", "같이 할 친구", "바다", "오후")),
                 page("나의 기록", block("chart", "주간 집중 시간", "40", "60", "55", "70"))]),
        dict(title="한 장의 공부 일지", reason="이번 목표를 먼저 정하고 친구와 공부한 기록을 차곡차곡 남겨요.",
             bg="#fff8eb", ink="#3c2e27", accent="#a84c29", round=22, font="serif", nav="bar", pages=[
                 page("오늘의 책상", block("field", "지금 끝낼 일", "교재 한 단원 읽기"),
                      block("timer", "정해 둔 시간", "30", "45", half=True),
                      block("camera", "서재에 함께 있는 친구", "연두", half=True),
                      block("invite", "옆자리 초대", "하늘", "모리")),
                 page("공부 일지", block("calendar", "함께한 날"),
                      block("list", "오늘 함께 마친 일", "노트 필기", "핵심 단어 암기"))]),
    ])


def detailed_sample():
    design = sample_design()
    for v in design["variants"]:
        for p in v["pages"]:
            p["journey"] = dict(action=p["name"]+" 사용하기", why="함께 집중하기 위해", recovery="", external="")
        v["pages"][0]["blocks"].append(dict(kind="layout", span="full", label="오늘의 목표",
            items=["0|row||gap=12", "1|input|오전|key=am value=20", "1|input|오후|key=pm value=30",
                   "0|sum|총 공부 시간|key=am,pm unit=분"]))
    return design


class CompositionTests(unittest.TestCase):
    def test_dynamic_plan_and_cross_batch_target(self):
        base = request("새 관측 기록을 비교하는 서비스").model_copy(update={"detailed": True, "phase": "plan"})
        outline = dict(name="새별", directions=["달빛", "석양", "파도"], bindings="count",
                       screens=[dict(name=f"관측{i}", goal="시기별 이동 비교") for i in range(31)])
        self.assertEqual(parse(base, json.dumps(outline))["design"], outline)
        for model in [OPENAI, GEMINI]:
            self.assertIn("screens", json.dumps(payload(base, model)))
        req = Compose(**{**base.model_dump(), "phase": "render", "outline": outline, "offset": 30})
        design = detailed_sample()
        for v in design["variants"]:
            v["font"] = "sans"
            v["pages"] = [v["pages"][0]]
            page = v["pages"][0]
            page["name"] = "관측30"
            page["blocks"] = [dict(kind="button", label="처음", items=["관측0"], span="full"),
                              dict(kind="illustration", label="날개", span="full",
                                   items=["#112233|none|0|M 10 60 Q 90 0 180 60 L 80 120 Z"])]
        self.assertEqual(parse(req, json.dumps(design))["design"], design)
        page["blocks"][1]["items"] = ["#112233|none|0|M 10 60 C 90 0 Z"]
        with self.assertRaisesRegex(Invalid, "schema"):
            parse(req, json.dumps(design))
        page["name"] = "다른 화면"
        with self.assertRaisesRegex(Invalid, "missing_flow"):
            parse(req, json.dumps(design))

    def test_detailed_order_and_actions(self):
        req = request().model_copy(update={"detailed": True})
        design = detailed_sample()
        pages = design["variants"][0]["pages"]
        camera = next(b for b in pages[0]["blocks"] if b["kind"] == "camera")
        pages[0]["blocks"].remove(camera)
        pages[1]["blocks"].append(camera)
        for i in range(6):
            pages.append(dict(name=f"훈련 {i}", journey=dict(action="기록", why="비교", recovery="", external=""),
                              blocks=[dict(kind="layout", label="훈련량", span="full",
                                           items=["0|switch|계산|key=on", "0|calc|거리|fields=a,b op=add when=on:1"])]))
        self.assertEqual(parse(req, json.dumps(design))["design"], design)
        del pages[-1]["journey"]
        with self.assertRaisesRegex(Invalid, "missing_flow"):
            parse(req, json.dumps(design))

    def test_style_model_and_duplicate_opening(self):
        from server.visual import MODEL, profiles
        self.assertEqual([s["name"] for s in MODEL["sources"]], ["Screen Annotation", "UICrit"])
        self.assertTrue(all(s["license"] == "CC BY 4.0" for s in MODEL["sources"]))
        self.assertEqual(len(MODEL["centers"]), 20)
        self.assertEqual(sum(c["count"] for c in MODEL["centers"]), MODEL["samples"])
        self.assertGreater(MODEL["rated"], 0)
        for center in MODEL["centers"]:
            self.assertEqual(center["layout"].keys(), MODEL["scale"].keys())
            self.assertTrue(1 <= center["rating"] <= 10)
        self.assertNotEqual(profiles("여행 지도"), profiles("집중 습관 공부"))
        plan = request("여행 지도").model_copy(update={"phase":"plan","detailed":True})
        self.assertEqual(json.loads(payload(plan, OPENAI)["input"])["visual"], profiles("여행 지도"))
        design = detailed_sample()
        v = design["variants"][0]
        v["pages"][0]["blocks"].append(dict(kind="illustration", label="경로", span="full",
            items=["motion|timer|100|travel", "#112233|none|0|M 10 20 L 20 40 L 30 10 Z"]))
        req = Compose(**{**request().model_dump(), "detailed":True, "phase":"render",
            "outline":dict(name="집중", directions=["정원","항해","무대"],bindings="",
            screens=[dict(name=p["name"],goal="친구와 공부") for p in v["pages"]])})
        duplicate = json.loads(json.dumps(v))
        duplicate["title"] = "다른 제목"
        duplicate["pages"][0]["blocks"][-2]["items"].append("0|badge|새 문구|bg=#137EB2")
        design["variants"][1] = duplicate
        with self.assertRaisesRegex(Invalid, "repeat"):
            parse(req, json.dumps(design))

    def test_unrated_element_and_tone_suggestions(self):
        from server.visual import placement, profiles
        self.assertIn("입력창", placement("입력창", "direct"))
        self.assertIn("지도", placement("여행 지도", "explore"))
        self.assertIn("버튼", placement("타이머 버튼", "direct"))
        self.assertIn("세로 간격", placement("주문 내역", "sequence"))
        for line in profiles("다크 모드 #121212 공부 타이머"):
            self.assertIn("어두운 바탕", line)
            self.assertNotIn("강조색 후보", line)
            self.assertNotIn("UICrit", line)

    def test_composition_contrast(self):
        from server.composition import close_composition
        from server.visual import profiles
        a = ((), ("timer",), ("timer", "pick", "pick", "save"))
        self.assertTrue(close_composition(a, ((), a[1], (*a[2], "button"))))
        self.assertFalse(close_composition(a, ((("0","grid"),), a[1], a[2])))
        self.assertFalse(close_composition(a, ((), ("plot","timer"), a[2])))
        for text in ["집중 공부 타이머","옷 쇼핑 상품 추천","여행 일정 지도","생소한 도구"]:
            self.assertEqual(len(set(v.split(" · ")[0] for v in profiles(text))),3)
        self.assertNotEqual(profiles("여행 위치 지도")[0],profiles("수면 통계 관리")[0])

    def test_custom_layout(self):
        req = request().model_copy(update={"detailed": True})
        self.assertGreater(payload(req, OPENAI)["max_output_tokens"], COMPOSE_MAX_OUT)
        design = detailed_sample()
        self.assertEqual(parse(req, json.dumps(design))["design"], design)
        with self.assertRaises(Invalid):
            parse(req, json.dumps(sample_design()))
        for bad in ["0|script|bad|", "0|text|<iframe>|", "0|text|bad|bg=https://invalid.test"]:
            design["variants"][0]["pages"][0]["blocks"][-1]["items"][0] = bad
            with self.assertRaises(Invalid):
                parse(req, json.dumps(design))

    def test_new_product_no_preset_or_catalog_in_prompt(self):
        req = request("관찰자가 해안 식생 변화를 촬영해 종별로 기록하는 현장 도감", surface="both")
        one, two = payload(req, OPENAI), payload(req, GEMINI)
        self.assertEqual(json.loads(one["input"]), {"brief": req.text, "surface": "both"})
        self.assertEqual(one["input"], two["contents"][0]["parts"][0]["text"])
        self.assertFalse(one["store"])
        self.assertEqual(one["max_output_tokens"], COMPOSE_MAX_OUT)
        for shape in (one["text"]["format"]["schema"], two["generationConfig"]["responseJsonSchema"]):
            variants = shape["properties"]["variants"]
            self.assertEqual((variants["minItems"], variants["maxItems"]), (3, 3))
            self.assertFalse(variants["items"]["additionalProperties"])
            blocks = variants["items"]["properties"]["pages"]["items"]["properties"]["blocks"]
            self.assertIn("scene", blocks["items"]["properties"]["kind"]["enum"])
        self.assertNotIn("pattern", json.dumps(two["generationConfig"]["responseJsonSchema"]))
        for body in (one, two):
            wire = json.dumps(body, ensure_ascii=False)
            for forbidden in (req.project_id, "candidates", "열품타", "나란서재", "consent"):
                self.assertNotIn(forbidden, wire)
        data = sample_design()
        data["name"] = "갯잎"
        for i, variant in enumerate(data["variants"]):
            kind = ("list", "map", "calendar")[i]
            variant["title"], variant["reason"] = kind + " 관찰", "식생 사진을 기록해요."
            variant["pages"] = [
                dict(name="현장 관찰", blocks=[dict(kind="photo", label="새 표본", items=[], span="full"),
                                          dict(kind=kind, label="관찰한 표본", items=["갯메꽃"], span="full")]),
                dict(name="종별 기록", blocks=[dict(kind="search", label="식물 이름", items=[], span="full")])]
        self.assertEqual(parse(req, json.dumps(data))["design"], data)

    def test_live_video_camera_and_explicit_exclusions(self):
        for text in (BRIEF, "카메라를 켜서 함께 공부", "친구와 화상 통화 중 채팅 없이", "video conference"):
            self.assertEqual(camera_policy(text), "first", text)
        for text in ("캠핑장 예약", "캠퍼스 체육대회", "캠페인 참여", "필름 카메라 대여", "카메라로 사진 스캔"):
            self.assertIsNone(camera_policy(text), text)
        for text in ("카메라를 켜지 않고", "캠 없이", "공부 캠 제외", "카메라 기능은 빼 줘", "without a webcam"):
            self.assertEqual(camera_policy(text), "exclude", text)
            with self.assertRaisesRegex(Invalid, "excluded_camera"):
                parse(request(text), json.dumps(sample_design()))
        d = sample_design()
        self.assertEqual(parse(request(), json.dumps(d))["design"], d)
        d["variants"][2]["pages"][0]["blocks"][2]["kind"] = "photo"
        with self.assertRaisesRegex(Invalid, "missing_camera"):
            parse(request(), json.dumps(d))

    def test_safe_names_and_button_completion(self):
        data = sample_design()
        data["name"] = "열품타"
        data["variants"][0]["pages"][0]["blocks"][2]["items"] = [""]
        design = parse(request(), json.dumps(data))["design"]
        self.assertNotIn("열품타", design["name"])
        self.assertEqual(design["variants"][0]["pages"][0]["blocks"][2]["items"], [])
        named = parse(request("앱 이름: 모인밤\n" + BRIEF), json.dumps(data))["design"]
        self.assertEqual(named["name"], "모인밤")

    def test_custom_canvas_numeric_shapes_and_plain_text_only(self):
        data = sample_design()
        block = data["variants"][0]["pages"][0]["blocks"][1]
        valid = "05|10|95|40|#a05a52|rect|독서 공간"
        block.update(kind="scene", label="공유 서재 배치도", items=[valid, "0|0|12|31|#889966|oval"])
        parsed = parse(request(), json.dumps(data))["design"]
        self.assertEqual(parsed["variants"][0]["pages"][0]["blocks"][1]["items"],
                         [valid[1:], "0|0|12|31|#889966|oval|"])
        for item in ("-1|0|10|10|#ababab|pill|A", "52|20|50|24|#facede|rect|B", "0|0|1|3|#abcdef|oval|C",
                     "0|1|55|66|red|rect|D", "1|1|23|24|#abcdef|img|E", "0|0|90|99|#abcdef|pill|<img>"):
            block.update(items=[item])
            with self.subTest(item=item), self.assertRaises(Invalid):
                parse(request(), json.dumps(data))

    def test_structure_targets_and_unsafe_data(self):
        for change, code in [
            ({"kind": "script"}, "schema"), ({"span": "huge"}, "schema"),
            ({"label": "가"*65}, "schema"), ({"items": ["x"*91]}, "schema"),
            ({"unknown": "unknown"}, "schema"), ({"label": "<svg>"}, "unsafe"),
            ({"kind": "text", "items": ["person@example.org"]}, "unsafe"),
            ({"items": ["없는 페이지"]}, "target"), ({"items": ["집중실", "스터디 친구"]}, "target")
        ]:
            d = sample_design()
            d["variants"][0]["pages"][0]["blocks"][2].update(change)
            with self.subTest(change=change), self.assertRaisesRegex(Invalid, code):
                parse(request(), json.dumps(d))
        d = sample_design()
        d["variants"][1]["pages"] = d["variants"][0]["pages"]
        with self.assertRaisesRegex(Invalid, "repeat"):
            parse(request(), json.dumps(d))
        for malformed in ("{", '{"name":"one","name":"two"}'):
            with self.assertRaisesRegex(Invalid, "invalid_json"):
                parse(request(), malformed)
        for change in ({"round": True}, {"round": 37}, {"accent": "#abc"}, {"pages": []}, {"font": "unknown"}):
            d = sample_design()
            d["variants"][1].update(change)
            with self.subTest(change=change), self.assertRaisesRegex(Invalid, "schema"):
                parse(request(), json.dumps(d))

    def test_budget_ceiling_and_no_key(self):
        with patch.dict("os.environ", UIPICK_GEMINI_FREE="0"):
            for model, price in [(OPENAI, 8.1), (GEMINI, 21.6)]:
                req = request("캠 공부" + "🌱" * 5996, "both")
                wire = json.dumps(payload(req, model), ensure_ascii=False).encode()
                self.assertLessEqual(len(wire) + 2048, COMPOSE_MAX_IN)
                self.assertEqual(compose_max_krw(model), price)
        with patch.dict("os.environ", UIPICK_GEMINI_FREE="1"):
            self.assertEqual(compose_max_krw(GEMINI), 0)
        self.assertIsNone(compose_max_krw(None))
        with tempfile.TemporaryDirectory() as folder:
            budget = Budget(Path(folder) / "test.sqlite")
            service = Service(budget, lambda _: None, httpx.MockTransport(self.fail))
            self.assertEqual(service.run(request(), None)["error"], "missing_key")
            budget.reserve("other", OPENAI, "compose", 133333333, 0)
            service.key_reader = lambda _: "offline"
            result = service.run(request(), OPENAI)
            self.assertEqual((result["design"], result["error"]), (None, "budget"))

    def test_http_consent_and_no_retry_on_invalid_or_timeout(self):
        for model in (OPENAI, GEMINI):
            sent = []

            def reply(req):
                sent.append(json.loads(req.content))
                if len(sent) == 3:
                    raise httpx.ReadTimeout("timeout")
                if len(sent) == 4:
                    limited = success(model, "partial content").json()
                    if model == OPENAI:
                        limited.update(status="incomplete", incomplete_details={"reason": "max_output_tokens"})
                    else:
                        limited["candidates"][0]["finishReason"] = "MAX_TOKENS"
                    return httpx.Response(200, json=limited)
                return success(model, json.dumps(sample_design() if len(sent) == 1 else {}))

            with self.subTest(model=model), tempfile.TemporaryDirectory() as folder, \
                    patch.dict("os.environ", UIPICK_GEMINI_FREE="0"):
                budget = Budget(Path(folder) / "test.sqlite")
                service = Service(budget, lambda _: "offline", httpx.MockTransport(reply))
                service.model = lambda: model
                with TestClient(create_app(service), base_url="http://localhost") as browser:
                    status = browser.get("/api/status").json()
                    self.assertTrue(status["compose"])
                    headers = {"X-UI-Pick": status["token"]}
                    req = request().model_dump(exclude={"task"})
                    self.assertEqual(browser.post("/api/compose", json=req).status_code, 403)
                    for changes in ({"text": "person@example.org"}, {"text": "x"*6001}, {"consent": False},
                                    {"model": model}, {"surface": "unknown"}, {"task": "recommend"}):
                        out = browser.post("/api/compose", headers=headers, json={**req, **changes})
                        self.assertEqual(out.status_code, 422)
                    self.assertFalse(sent)
                    good = browser.post("/api/compose", headers=headers, json=req).json()
                    self.assertEqual(good["design"], sample_design())
                    self.assertEqual((good["mode"], good["source"], good["model"]), ("ai", "ai", model))
                    self.assertGreater(good["cost_krw"], 0)
                    for reason in ("schema", "timeout", "output_limit"):
                        bad = browser.post("/api/compose", headers=headers, json=req).json()
                        self.assertEqual((bad["mode"], bad["error"], bad["design"]), ("rules", reason, None))
                        self.assertEqual(bad["uncertain"], reason == "timeout")
                        self.assertGreater(bad["cost_krw"], 0)
                        self.assertLessEqual(bad["cost_krw"], status["compose_max_krw"])
                    self.assertEqual(len(sent), 4)
                    self.assertNotIn(BRIEF, json.dumps(budget.report(), ensure_ascii=False))
