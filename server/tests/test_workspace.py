"""Data-only rendering and unabridged brief regressions. No provider traffic."""
import json
import unittest

from server.composition import parse, prompt, valid_workspace
from server.tests.test_composition import detailed_sample, request


class WorkspaceTests(unittest.TestCase):
    def test_user_and_model_descriptions_do_not_have_character_cutoffs(self):
        long = "선택한 지점에 맞춰 도형을 회전하고 모양을 바꿔요. " * 300 + "마지막에는 두 겹으로 저장"
        base = request(long).model_copy(update={"detailed": True, "phase": "plan"})
        plan = dict(name="지층", directions=[long, "겹", "면"], bindings=long,
                    screens=[dict(name="탐색", goal=long)])
        self.assertEqual(parse(base, json.dumps(plan))["design"], plan)
        self.assertEqual(json.loads(prompt(base)[1])["brief"], long)
        design = detailed_sample()
        variant = design["variants"][0]
        variant["reason"] = long
        variant["pages"][0]["journey"].update(why=long, recovery=long)
        self.assertEqual(parse(request().model_copy(update={"detailed": True}),
                               json.dumps(design))["design"], design)

    def test_workspace_language(self):
        items = ["0|stage|관측|h=240 fields=x,y",
                 "1|mark||shape=path d=M 0 3 C 10 40 120 10 320 40 stroke=#ddaacc width=2",
                 "1|mark||shape=circle x=x:0:320 y=y:10:190 r=z repeat=7 turn=12",
                 "0|derive||key=z fields=x,y op=avg"]
        self.assertTrue(valid_workspace(items))
        for invalid in [items[1:], items[:1], items[:1]+["1|range|바람|key=bad"],
                        items[:1]+["1|mark||shape=path d=M20 21 C4 5 6"],
                        items[:1]+["1|mark||shape=script"],
                        items[:1]+["1|mark||shape=rect x=wind:12:20:0"],
                        items+["0|derive||key=x fields=z,40 op=mul"]]:
            with self.subTest(invalid=invalid):
                self.assertFalse(valid_workspace(invalid))
