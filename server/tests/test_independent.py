"""Offline contracts for joint and isolated rendering of a planned screen batch."""
import json
import unittest
from copy import deepcopy
from unittest.mock import patch

from pydantic import ValidationError

from server.composition import Compose, parse, prompt
from server.contracts import Invalid


BRIEF = dict(text="기온의 변화를 비교하고 관측 일지를 작성하는 웹", surface="web",
             project_id="offline_workspace", consent=True, detailed=True)
PLAN = dict(
    name="기온계", bindings="temp, day",
    directions=["방향_모눈종이", "방향_계기판", "방향_제본일지"],
    screens=[dict(name="기온 입력", goal="현재 기온 설정"),
             dict(name="관측 기록", goal="다른 날과 비교"),
             dict(name="세부 메모", goal="별도 메모 입력")],
)
VISUALS = ["시각_연필선", "시각_중앙눈금", "시각_세로여백"]


def render(direction=None, **changes):
    args = dict(BRIEF, phase="render", outline=PLAN, direction=direction, batch=1)
    return Compose(**{**args, **changes})


def design():
    layouts = [
        ["0|row||gap=8", "1|range|오늘 기온|key=temp min=-20 max=45"],
        ["0|col||gap=10", "1|meter|현재 기온|key=temp", "1|step|기온|key=temp"],
        ["0|grid||cols=2", "1|date|날짜|key=day", "1|input|기온|key=temp"],
    ]
    variants = []
    for nav, lines in zip(("rail", "tabs", "bar"), layouts):
        block = dict(kind="layout", span="full", label="기온", look="plain",
                     items=lines + ["1|button|기록 보기|target=관측 기록"])
        page = dict(name="기온 입력", blocks=[block],
                    journey=dict(action="기온 입력", why="관측값 비교", recovery="", external=""))
        variants.append(dict(title=nav, reason="관측값을 비교하기 위해", nav=nav,
                             bg="#ffffff", ink="#121212", accent="#166756",
                             font="sans", round=12, pages=[page]))
    return dict(name="기온계", variants=variants)


def layout(variant):
    return variant["pages"][0]["blocks"][0]["items"]


class IndependentRenderingTests(unittest.TestCase):
    def test_expansion_not_bound_to_the_original_three(self):
        req = render(0, explore=True, avoid=["1range 1input"], continuity="새 시안 rail #224466")
        _, message, schema = prompt(req)
        data = json.loads(message)
        self.assertNotIn("visual", data)
        self.assertNotIn("directions", data)
        self.assertFalse(any(s in message for s in PLAN["directions"]))
        self.assertEqual(data["avoid"], ["1range 1input"])
        self.assertEqual(data["continueDesign"], req.continuity)
        self.assertEqual(schema["properties"]["variants"]["maxItems"], 1)
        note, _, _ = prompt(render(0, explore=True, avoid=["#F1F2F3 0col 1date 1stage 1input", "#ffffff 1date 1range"]))
        self.assertIn("date stage input", note)
        self.assertIn("색보다 화면 구성", note)
        for bad in [dict(explore=True), dict(avoid=["k"]*13), dict(avoid=["<script>"]), dict(continuity="https://unsafe.invalid")]:
            with self.assertRaises(ValidationError):
                render(0, **bad)
        with self.assertRaises(ValidationError):
            render(None, avoid=["2step"])

    @patch("server.composition.profiles", return_value=VISUALS)
    def test_only_selected_brief_and_visual_are_sent(self, _profiles):
        for compact in (False, True):
            for index in range(3):
                with self.subTest(compact=compact, direction=index):
                    instruction, message, schema = prompt(render(index, offset=1), compact=compact)
                    body = json.loads(message)
                    self.assertEqual(body["direction"], PLAN["directions"][index])
                    self.assertEqual(body["visual"], VISUALS[index])
                    self.assertNotIn("directions", body)
                    self.assertEqual(body["bindings"], PLAN["bindings"])
                    self.assertEqual(body["brand"], PLAN["name"])
                    self.assertEqual(body["requested"], PLAN["screens"][1:2])
                    self.assertEqual(body["routes"], [s["name"] for s in PLAN["screens"]])
                    wire = json.dumps([instruction, body, schema], ensure_ascii=False)
                    for other in set(range(3)) - {index}:
                        self.assertNotIn(PLAN["directions"][other], wire)
                        self.assertNotIn(VISUALS[other], wire)

    @patch("server.composition.profiles", return_value=VISUALS)
    def test_schema_counts_are_scoped_to_each_call(self, _profiles):
        for compact in (False, True):
            for direction, count in [(0, 1), (None, 3), (2, 1)]:
                with self.subTest(compact=compact, direction=direction):
                    _, message, schema = prompt(render(direction, batch=2), compact=compact)
                    variants = schema["properties"]["variants"]
                    pages = variants["items"]["properties"]["pages"]
                    self.assertEqual((variants["minItems"], variants["maxItems"]), (count, count))
                    self.assertEqual((pages["minItems"], pages["maxItems"]), (2, 2))
                    if direction is None:
                        body = json.loads(message)
                        self.assertEqual(body["directions"], PLAN["directions"])
                        self.assertEqual(body["visual"], VISUALS)
                        self.assertNotIn("direction", body)

    def test_direction_only_valid_for_render_and_within_plan(self):
        for phase in ("plan", "single"):
            with self.subTest(phase=phase), self.assertRaises(ValidationError):
                Compose(**BRIEF, phase=phase, direction=0)
        for index in (-1, 3):
            with self.subTest(direction=index), self.assertRaises(ValidationError):
                render(index)

    def test_response_counts_are_exact_in_both_modes(self):
        for direction in (None, 0, 1, 2):
            for count in range(5):
                with self.subTest(direction=direction, count=count):
                    sample = design()
                    candidates = sample["variants"]
                    sample["variants"] = (candidates + candidates)[:count]
                    req, raw = render(direction), json.dumps(sample)
                    if count == (3 if direction is None else 1):
                        self.assertEqual(parse(req, raw)["design"], sample)
                    else:
                        with self.assertRaisesRegex(Invalid, "schema"):
                            parse(req, raw)

    def test_nested_cross_batch_button_destination(self):
        for direction in (None, 0):
            for attrs in ("target=관측 기록", "관측 기록", "page=관측 기록", "form=link target=관측 기록", "target=관측 기록 form=link"):
                with self.subTest(direction=direction, attrs=attrs):
                    sample = design()
                    if direction is not None:
                        sample["variants"] = sample["variants"][:1]
                    layout(sample["variants"][0])[-1] = "1|button|기록 보기|" + attrs
                    parsed = parse(render(direction), json.dumps(sample))
                    line = layout(parsed["design"]["variants"][0])[-1]
                    self.assertIn("target=관측 기록", line)

    def test_missing_or_invalid_nested_destination_is_rejected(self):
        for direction in (None, 2):
            for attrs in ("", "form=link", "target=", "target=관측", "target=행성 기록",
                          "target=세부 메모 target=관측 기록", "page=관측 기록실"):
                with self.subTest(direction=direction, attrs=attrs):
                    sample = design()
                    if direction is not None:
                        sample["variants"] = sample["variants"][:1]
                    layout(sample["variants"][-1])[-1] = "1|button|기록 보기|" + attrs
                    with self.assertRaisesRegex(Invalid, "target"):
                        parse(render(direction), json.dumps(sample))

    def test_joint_render_rejects_recolored_or_decorated_first_page(self):
        for decorate in (False, True):
            with self.subTest(decorate=decorate):
                sample = design()
                first, second, _ = sample["variants"]
                second["pages"] = deepcopy(first["pages"])
                second["accent"] = "#79193A"
                if decorate:
                    layout(second).insert(1, "1|badge|오늘|bg=#8899AA")
                with self.assertRaisesRegex(Invalid, "repeat"):
                    parse(render(), json.dumps(sample))

    def test_independent_response_must_still_follow_requested_batch(self):
        sample = design()
        sample["variants"] = sample["variants"][:1]
        with self.assertRaisesRegex(Invalid, "missing_flow"):
            parse(render(0, offset=1), json.dumps(sample))
