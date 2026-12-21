"""Offline checks for generated recording controls. No device or API access."""
import json
import unittest
from copy import deepcopy

from server.canvas import layer
from server.composition import parse, prompt
from server.navigation import generated_icon, plan_navigation
from server.overview import unpack
from server.tests.test_canvas import example
from server.tests.test_independent import render, layout, design
from server.tests.test_overview import brief, home


class RecordIcons(unittest.TestCase):
    def test_menu_and_fallback_match_recording(self):
        screens = [{"name": s, "goal": s} for s in ("홈", "새 소리 녹음", "보관함")]
        proposal = [dict(label="녹음", target="새 소리 녹음", icon="camera")]
        saved = deepcopy(proposal)
        for suggested in (proposal, None):
            pages, tabs = plan_navigation(screens, "", "app", suggested)
            self.assertEqual(tabs[1]["icon"], "mic")
            self.assertEqual(tabs[1]["target"], "새 소리 녹음")
            self.assertEqual(plan_navigation(pages, "", "app", tabs), (pages, tabs))
        self.assertEqual(proposal, saved)

    def test_canvas_schema_and_parse_preserve_existing_plan(self):
        req = brief(freeCanvas=True)
        req.outline.tabs[1].icon = "camera"
        contract = prompt(req)[2]
        self.assertIn("mic", contract["properties"]["layers"]["items"]["properties"]["icon"]["enum"])
        for icon in ("mic", "camera", "video", "scan", "image", "grid"):
            data = example()
            data["layers"][1].update(label="새 소리 녹음", icon=icon)
            variant = parse(req, json.dumps(data))["design"]["variants"][0]
            block = variant["pages"][0]["blocks"][1]
            self.assertEqual(block["plane"]["icon"], "mic")
            self.assertEqual(block["items"], ["관측"])
        self.assertEqual(req.outline.tabs[1].icon, "camera")

    def test_glyph_only_button_can_use_destination(self):
        row = dict(example()["layers"][1], label="", to="녹음 시작", size=0, icon="camera")
        self.assertEqual(layer(row, ["녹음 시작"])["plane"]["icon"], "mic")
        self.assertEqual(row["icon"], "camera")

    def test_panel_and_free_layout(self):
        content, sections = home()
        sections[2].update(action="음성 녹음 시작하기", icon="camera")
        panels = unpack(content, brief(), lambda _: True)
        self.assertEqual(panels[2]["icon"], "mic")
        sample = design()
        sample["variants"] = sample["variants"][:1]
        rows = layout(sample["variants"][0])
        rows.insert(1, "1|icon|녹음하기|size=18 value=camera")
        rows.insert(2, "1|icon|녹음하기|glyph=heart value=camera")
        result = layout(parse(render(0), json.dumps(sample))["design"]["variants"][0])
        self.assertEqual(result[1], "1|icon|녹음하기|size=18 value=mic")
        self.assertEqual(result[2], rows[2])

    def test_disambiguation_and_no_new_marks(self):
        for label in ("녹음", "목소리 담기", "음성 기록", "소리 채집", "Record audio", "Start recording"):
            self.assertEqual(generated_icon("camera", label), "mic", label)
        for label in ("사진 촬영", "영상과 녹음", "Record", "Record video", "사진", "녹음 파일 삭제",
                      "녹음 다시 듣기", "녹음 종료", "라이브 카메라", "녹음 보관함", "녹화"):
            self.assertEqual(generated_icon("camera", label, "녹음"), "camera", label)
        for icon in ("", "play", "bookmark", "mic", "plus"):
            self.assertEqual(generated_icon(icon, "새 소리 녹음"), icon)
