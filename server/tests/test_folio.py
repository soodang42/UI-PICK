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

    def test_legacy(self):
        req = brief(freeCanvas=True)
        p = service.payload(req, service.OPENAI)
        self.assertIsInstance(p["input"], str)
        self.assertNotIn("picture", p["text"]["format"]["schema"]["properties"])
        self.assertEqual(folio.input_ceiling(p), len(json.dumps(p, ensure_ascii=False).encode()) + 2048)
