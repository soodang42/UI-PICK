"""Offline contracts for visual design. These tests never contact providers."""

import base64
import json
import unittest

from pydantic import ValidationError

from server import folio, service
from server.canvas import Sketch, printed
from server.composition import Compose, parse
from server.contracts import Invalid
from server.tests.test_canvas import example
from server.tests.test_independent import BRIEF
from server.tests.test_overview import brief


def tile(side=224):
    # Only used for boundary tests. Browser tests exercise actual JPEG encoding.
    length = side.to_bytes(2, "big")
    data = (
        b"\xff\xd8\xff\xe0\x00\x02\xff\xc0\x00\x0b\x08"
        + length * 2
        + b"\x01\x01\x11\x00\xff\xda\x00\x02\x00\xff\xd9"
    )
    return folio.PREFIX + base64.b64encode(data).decode()


def deck():
    return [
        Sketch(
            beat=f"작업 {i} 첫 동작 관측",
            subject=f"작업 {i}",
            snapshot="새벽 4시",
            asset=f"daily{i + 1}",
            art="창밖의 도시",
            focus=[0, i * 10, 340, 184 + i * 18],
            typeBox=[10, (i * 45) % 360, 26],
            bar=[i % 2, 58, 8, 0, 8, 0, 0],
            display=[i % 3] * 3,
        )
        for i in range(9)
    ]


def request(index=0, **kw):
    obj = brief(freeCanvas=True, galleryIndex=index, vision=True)
    obj.outline.sketches = deck()
    obj.outline.studies = [s.subject for s in obj.outline.sketches]
    return Compose.model_validate({**obj.model_dump(), "artContact": tile(), **kw})


class TestFolio(unittest.TestCase):
    def test_header(self):
        folio.check_preview(tile())
        for invalid in [
            tile(223),
            tile(420),
            tile() + "e",
            "https://example.org",
            "not-an-image",
            folio.PREFIX + "x" * 60000,
        ]:
            with self.assertRaises(ValueError):
                folio.check_preview(invalid)

    def test_provider(self):
        req = request(4)
        res = service.payload(req, service.OPENAI)
        parts = res["input"][0]["content"]
        self.assertEqual([x["type"] for x in parts], ["input_text", "input_image"])
        self.assertEqual(parts[1]["detail"], "low")
        self.assertEqual(parts[1]["image_url"], tile())
        self.assertNotIn("base64", parts[0]["text"])
        self.assertNotIn("base64", res["instructions"])
        self.assertNotIn("artContact", req.outline.model_dump_json())
        self.assertEqual(len(json.loads(parts[0]["text"])["otherMoves"]), 8)
        self.assertIn("picture", res["text"]["format"]["schema"]["required"])
        self.assertNotIn("print", res["text"]["format"]["schema"]["required"])
        ceiling = folio.input_ceiling(res)
        self.assertLess(ceiling, service.COMPOSE_MAX_IN)
        self.assertGreater(ceiling, len(parts[0]["text"].encode()) + folio.IMAGE_HEADROOM)
        parts[1]["image_url"] += "A" * 30000
        self.assertEqual(folio.input_ceiling(res), ceiling)

    def test_scoping(self):
        for kw in [
            {"vision": False},
            {"text": "이미지 없이 짧은 기록만"},
            {"consent": False},
            {"offset": 2},
            {"artContact": tile(340)},
            {"batch": 2},
            {"continuity": "계속"},
        ]:
            with self.assertRaises(ValidationError):
                request(**kw)
        self.assertFalse(printed(request(printArt=True)))
        self.assertFalse(folio.allowed_image(request(artContact=None, text="이미지 없이 짧은 기록만")))

    def test_plan(self):
        req = Compose(
            **dict(BRIEF, surface="app", phase="plan", homeFirst=True, freeCanvas=True, vision=True)
        )
        data = service.payload(req, service.OPENAI)
        self.assertIsInstance(data["input"], str)
        self.assertLess(folio.input_ceiling(data), service.COMPOSE_MAX_IN)
        self.assertIn(
            "beat", data["text"]["format"]["schema"]["properties"]["sketches"]["items"]["required"]
        )
        plan = request().outline.model_dump(exclude_none=True)
        for k in ("studies", "directions"):
            plan.pop(k)
        plan["sketches"][4]["asset"] = plan["sketches"][0]["asset"]
        response = parse(req, json.dumps(plan))["design"]
        sketches = response["sketches"]
        self.assertEqual(response["studies"], [s["subject"] for s in sketches])
        self.assertEqual(response["directions"], response["studies"][:3])
        self.assertEqual(len({s["asset"] for s in sketches if s["asset"]}), 8)
        self.assertEqual({s["beat"] for s in sketches}, {s.beat for s in deck()})
        self.assertEqual(response, parse(req, json.dumps(plan))["design"])

    def test_collapse(self):
        for fixed in ("", "제목은 상단에 고정", "hint"):
            req = request(text=fixed if "제목" in fixed else "손으로 조립하는 도구",
                          tasteHints=["compact"] if fixed == "hint" else [])
            for i, s in enumerate(req.outline.sketches):
                s.typeBox = [20, 32 + i % 7, 24]
                s.focus = [22, 84, 300, 244]
            folio.curate(req, req.outline)
            ys = [s.typeBox[1] for s in req.outline.sketches]
            if fixed:
                self.assertEqual(sorted(ys), sorted(32 + i % 7 for i in range(9)))
            else:
                self.assertGreater(max(ys) - min(ys), 180)
            for s in req.outline.sketches:
                self.assertEqual(s.subject, f"작업 {s.studyIndex}")
        for prop in ("typeBox", "focus"):
            req = request()
            for i, s in enumerate(req.outline.sketches):
                s.focus = [22, i * 46, 300, 98]
                setattr(s, prop, getattr(req.outline.sketches[0], prop)[:])
            original = {s.subject: (s.focus[:], s.typeBox[:]) for s in req.outline.sketches}
            folio.curate(req, req.outline)
            self.assertEqual(original, {s.subject: (s.focus, s.typeBox) for s in req.outline.sketches})

    def test_new_product_does_not_evolve_to_match_stock(self):
        req = request(text="현악기 줄마다 장력을 측정해 차이를 듣는 앱")
        self.assertFalse(folio.inventory(req))
        req = request(text="바다 유리 조각으로 만드는 스테인드글라스")
        self.assertIn("sea1=", folio.inventory(req))
        self.assertNotIn("daily", folio.inventory(req))

    def test_repeated_motive_and_frame(self):
        from server.composition import TaskPage
        for fixed in ("", "홈에서 가장 먼저 관측"):
            req = request(text="관측 기록을 골라 두 지점의 온도를 비교 분석한다. " + fixed)
            tasks = [TaskPage(name=s, goal="기록을 골라 비교 분석한다") for s in ["로그인","온도 비교","설정"]]
            req.outline.screens.extend(tasks)
            for s in req.outline.sketches:
                s.entry = "관측"
            folio.curate(req, req.outline)
            entries = [s.entry for s in req.outline.sketches]
            self.assertNotIn("설정", entries)
            self.assertNotIn("로그인", entries)
            if fixed:
                self.assertEqual(set(entries), {"관측"})
            else:
                self.assertGreaterEqual(len(set(entries[:3])), 2)
        prior = "메뉴 상 14 46 기호글 그림,0,0,360,268 동작,10,404,340,48"
        req = request(avoid=[prior + " 그림,0,0,360,380", prior])
        req.outline.sketches[0].entry = "관측"
        p = service.payload(req, service.OPENAI)
        info = json.loads(p["input"][0]["content"][0]["text"])
        self.assertEqual(info["entry"], "관측")
        self.assertEqual(info["observed"]["구성"]["화면폭을 채운 대형 그림"], 2)
        self.assertEqual(info["observed"]["구성"]["가로로 긴 버튼"], 2)
        self.assertLess(folio.input_ceiling(p), service.COMPOSE_MAX_IN)

    def test_layers(self):
        for key, req in [
            ("daily1", request()),
            ("art9", request(8, projectPalette=["#113355", "#f5ffee", "#457833"])),
        ]:
            data = example()
            with self.assertRaises(Invalid):
                parse(req, json.dumps(data))
            data["picture"] = {
                "box": [0, 277, 360, 218],
                "label": "창밖",
                "radius": 14,
                "shade": [0, 0],
                "to": "관측",
            }
            result = parse(req, json.dumps(data))
            images = [
                b
                for b in result["design"]["variants"][0]["pages"][0]["blocks"]
                if b["plane"].get("photo")
            ]
            self.assertEqual(len(images), 1)
            self.assertEqual(images[0]["plane"]["photo"], key)
            self.assertEqual(images[0]["items"], ["관측"])
            self.assertNotIn("base64", json.dumps(result))

    def test_generated_crops_follow_scene_and_do_not_edit_the_final_box(self):
        found = set()
        for i in range(9):
            req = request(i, projectPalette=["#113355", "#f5ffee", "#457833"])
            s = req.outline.sketches[i]
            s.entry = "관측"
            p = service.payload(req, service.OPENAI)
            schema = p["text"]["format"]["schema"]
            props = schema["properties"]
            box = props["picture"]["properties"]["box"]
            self.assertEqual(box["type"], "string")
            self.assertLess(list(props).index("picture"), list(props).index("layers"))
            self.assertLess(folio.input_ceiling(p), service.COMPOSE_MAX_IN)
            frame = box["enum"][0]
            found.add(frame)
            data = example()
            data["picture"] = dict(box=frame, label="관측 창", radius=12, shade=[0,10], to="관측")
            result = parse(req, json.dumps(data))
            rows = result["design"]["variants"][0]["pages"][0]["blocks"]
            image = next(r["plane"] for r in rows if r["plane"].get("photo"))
            self.assertEqual([image[k] for k in ("x","y","w","h")], list(map(int, frame.split(","))))
            data["picture"]["box"] = "99,98,9,90"
            with self.assertRaises(Invalid):
                parse(req, json.dumps(data))
        self.assertGreaterEqual(len(found), 7)
        req = request(text="사진을 배경으로 가득 채운 달력")
        req.outline.sketches[0].entry = "관측"
        self.assertFalse(folio.picture_studies(req, req.outline.sketches[0]))

    def test_bespoke_menu_does_not_freeze_the_others(self):
        from server.menu_study import refine_collection
        req = request(text="직접 합주를 준비하고 연습할 수 있는 앱")
        plan = req.outline
        for s in plan.sketches:
            s.bar = [0, 58, 8, 0, 8, 0, 0]
            s.display = [2] * 3
        plan.sketches[3].display = [1, 2, 3]
        plan.sketches[6].bar[-1] = 10
        initial = plan.model_copy(deep=True)
        refine_collection(req, plan)
        self.assertNotEqual(plan, initial)
        self.assertEqual(plan.sketches[3], initial.sketches[3])
        self.assertEqual(plan.sketches[6], initial.sketches[6])
        locked = initial.model_copy(deep=True)
        refine_collection(req.model_copy(update={"text": "하단 탭 고정"}), locked)
        self.assertEqual(initial, locked)

    def test_proof_respects_targets_and_explicit_requests(self):
        def row(x, y, w, h, size, target="", photo=None):
            return dict(label="관람 순서 42", items=[target] if target else [],
                        plane=dict(x=x,y=y,w=w,h=h,size=size,fill="none",align="c",
                                   icon="",paths=[],photo=photo))
        req = request(text="공연 입장 안내")
        art = row(70,10,215,182,0,"관람","art1")
        label = row(188,60,41,56,44,"관람")
        blocks = [art, label]
        proof = folio.proof(req, blocks)
        self.assertEqual(label["plane"]["w"], 41)
        self.assertGreater(proof[1]["plane"]["w"], 75)
        self.assertEqual(proof[1]["label"], label["label"])
        self.assertEqual(proof[1]["items"], label["items"])
        self.assertEqual(art, proof[0])
        extra = blocks + [row(168,72,30,25,16,"일정")]
        self.assertIs(folio.proof(req, extra), extra)
        self.assertIs(folio.proof(request(text="위치 고정"), blocks), blocks)
        isolated = [row(20, 16, 200, 22, 15)] + [row(20, 230+i*60, 180, 40, 18, "입장") for i in range(5)]
        proof = folio.proof(req, isolated)
        self.assertEqual(proof[0], isolated[0])
        shifts = {a["plane"]["y"] - b["plane"]["y"] for a,b in zip(isolated[1:],proof[1:])}
        self.assertEqual(len(shifts), 1)
        self.assertGreater(shifts.pop(), 0)
        self.assertIs(folio.proof(request(text="여백을 넓게"), isolated), isolated)

    def test_legacy(self):
        req = brief(freeCanvas=True)
        p = service.payload(req, service.OPENAI)
        self.assertIsInstance(p["input"], str)
        self.assertNotIn("picture", p["text"]["format"]["schema"]["properties"])
        self.assertEqual(folio.input_ceiling(p), len(json.dumps(p, ensure_ascii=False).encode()) + 2048)
