"""Offline coverage of the home proposal → editable screens handoff."""
import json
import unittest

from pydantic import ValidationError
from server.composition import Compose, camera_required, parse, prompt, _link_launch
from server.dock_style import options, STYLES
from server.contracts import Invalid
from server.overview import enabled
from server.tests.test_independent import BRIEF, PLAN, design, render


def brief(**changes):
    outline = dict(PLAN,
        screens=[dict(name=n, goal="확인") for n in ("시작 화면", "홈", "관측", "관측 기록", "내 정보")],
        tabs=[dict(label=n, target=n, icon=i) for n, i in
              (("홈", "home"), ("관측 기록", "book"), ("내 정보", "user"))])
    args = dict(outline=outline, homeFirst=True, surface="app", offset=1, adaptive=True)
    return render(0, **{**args, **changes})


def home():
    def section(role, name, target="", span="full"):
        return dict(role=role, title=name, target=target, span=span, eyebrow="", action="",
                    detail="", tone="tint", icon="book", art=[])
    data = design()
    data["variants"] = data["variants"][:1]
    page = data["variants"][0]["pages"][0]
    page["name"] = "홈"
    page["blocks"] = [
        section("headline", "오늘의 관측"),
        section("feature", "서울 22도", "관측 기록"),
        section("shortcut", "기온 입력", "관측", "half"),
        section("shortcut", "기록 보기", "관측 기록", "half"),
    ]
    return data, page["blocks"]


class OverviewTests(unittest.TestCase):
    def test_only_app_home_uses_panels(self):
        for surface in ("app", "both"):
            req = brief(surface=surface)
            self.assertTrue(enabled(req))
            _, payload, shape = prompt(req)
            self.assertEqual(json.loads(payload)["tabs"], [t.model_dump() for t in req.outline.tabs])
            blocks = shape["properties"]["variants"]["items"]["properties"]["pages"]["items"]["properties"]["blocks"]
            self.assertEqual(blocks["items"]["properties"]["target"]["enum"], ["", "관측", "관측 기록", "내 정보"])
        for args in (dict(surface="web"), dict(offset=0), dict(offset=2), dict(homeFirst=False), dict(batch=2)):
            self.assertFalse(enabled(brief(**args)))
        self.assertFalse(enabled(render(0, homeFirst=True, surface="app")))

    def test_plan_adds_tabs_only_for_apps(self):
        for surface in ("app", "both", "web"):
            req = Compose(**{**BRIEF, "surface": surface}, phase="plan", homeFirst=True)
            self.assertEqual("tabs" in prompt(req)[2]["required"], surface != "web")
            result = parse(req, json.dumps(PLAN))["design"]
            if surface != "web":
                self.assertEqual(result["tabs"][0]["target"], "홈")
                self.assertNotIn("시작 화면", [t["target"] for t in result["tabs"]])

    def test_navigation_survives_compilation(self):
        data, panels = home()
        panels[1]["art"] = ["#FAFAFA|none|0|M0 0 L20 20 L20 0 Z"]
        variant = parse(brief(avoid=["rail radius=12"]), json.dumps(data))["design"]["variants"][0]
        self.assertNotEqual(variant["nav"], "rail")
        blocks = variant["pages"][0]["blocks"]
        self.assertEqual([b["kind"] for b in blocks], ["text", "button", "button", "button"])
        self.assertEqual([b["span"] for b in blocks], ["full", "full", "half", "half"])
        self.assertEqual(blocks[1]["items"], ["관측 기록"])
        self.assertTrue(blocks[1]["panel"]["art"])
        self.assertEqual(blocks[2]["panel"]["role"], "shortcut")
        self.assertIn("density", blocks[3]["frame"])

    def test_repeat_titles_and_component_hints(self):
        data, _ = home()
        req = brief(avoid=["rail #FFFFFF #111111 #774411 rail radius=12 dock=split"])
        self.assertEqual(set(json.loads(prompt(req)[1])["partHints"]),
                         {"button","image","field","row","text","icon"})
        variant = parse(req, json.dumps(data))["design"]["variants"][0]
        self.assertNotEqual(variant["title"], "rail")
        self.assertIn("서울", variant["title"])

    def test_no_invalid_routes_or_scripted_artwork(self):
        for patch in (dict(target="없는 화면"), dict(detail="<script>"), dict(art=["<script>"])):
            data, panels = home()
            panels[-1].update(patch)
            with self.assertRaises(Invalid):
                parse(brief(), json.dumps(data))
        outline = brief().outline.model_dump()
        outline["tabs"][1]["target"] = "없는 화면"
        with self.assertRaises(ValidationError):
            brief(outline=outline)

    def test_no_task_only_home(self):
        data, panels = home()
        panels[2]["target"] = "관측 기록"
        with self.assertRaises(Invalid):
            parse(brief(), json.dumps(data))
        data, panels = home()
        panels[1]["role"] = "action"
        with self.assertRaises(Invalid):
            parse(brief(), json.dumps(data))

    def test_toolbar_options_respect_previous_homes_and_accessibility(self):
        sequence = []
        req = brief()
        req.outline.tabs[1].icon = "camera"
        for i in range(len(STYLES)):
            req.avoid = ["dock="+key for key in sequence]
            choices = options(req)
            self.assertNotIn(choices[0], sequence)
            if i < 3:
                self.assertNotIn(STYLES[choices[0]][3], [STYLES[key][3] for key in sequence])
            sequence.append(choices[0])
        self.assertEqual(set(sequence), set(STYLES))
        self.assertEqual(options(brief(text="하단 메뉴에는 글자만 넣어 줘")), ["underline"])
        for option in options(brief(text="어르신이 사용하는 만보기")):
            self.assertGreaterEqual(STYLES[option][0], .9)

    def test_model_only_selects_supported_dock(self):
        req = brief()
        _, payload, shape = prompt(req)
        variant = shape["properties"]["variants"]["items"]
        choices = variant["properties"]["dockChoice"]["enum"]
        self.assertEqual(choices, list(json.loads(payload)["dockOptions"]))
        for key in (choices[-1], "unknown"):
            raw, _ = home()
            raw["variants"][0]["dockChoice"] = key
            result = parse(req, json.dumps(raw))["design"]["variants"][0]
            self.assertEqual(result["suggestedDock"], key if key in choices else choices[0])
            self.assertNotIn("dockChoice", result)

    def test_self_loop_cannot_trap_users_in_splash(self):
        page = dict(name="시작 화면", blocks=[dict(kind="button", items=["시작 화면"]),
                    dict(kind="layout", items=["1|button|열기|target=시작 화면 form=fill"])])
        _link_launch(page)
        self.assertEqual(page["blocks"][0]["items"], ["홈"])
        self.assertEqual(page["blocks"][1]["items"], ["1|button|열기|target=홈 form=fill"])

    def test_camera_belongs_on_work_screen(self):
        text = "친구들과 캠을 켜고 공부하는 앱"
        self.assertFalse(camera_required(brief(text=text)))
        self.assertTrue(camera_required(brief(text=text, offset=2)))
