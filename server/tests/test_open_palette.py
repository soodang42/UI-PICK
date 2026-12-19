"""No network access, private projects or original archives needed."""
import copy
import json
from pathlib import Path
import re
from tempfile import TemporaryDirectory
from types import SimpleNamespace
from unittest import TestCase
from unittest.mock import patch

from server import open_palette as api
from training import open_palette as train


class PaletteTest(TestCase):
    def test_gate_and_malformed(self):
        model = api.DEFAULT
        self.assertTrue(api.valid_model(model))
        m = api.metrics(model)
        self.assertEqual(m["heldout"], 10)
        self.assertLess(m["rmse"], m["baseline_rmse"]*.95)
        for value in (True, None, "instructions", float("inf"), float("nan"), 500):
            bad = copy.deepcopy(model)
            bad["weights"][1][1] = value
            self.assertFalse(api.valid_model(bad))
            self.assertEqual(api.guidance(None, bad), "")
        for invalid in (dict(source="external"), dict(version="6.0.0"), dict(schema=True), dict(text="user"),
                        dict(metrics={**m,"rmse":m["baseline_rmse"]})):
            self.assertFalse(api.valid_model({**model, **invalid}))

    def test_no_unrequested_color_and_no_injected_text(self):
        for text in ("credit history", "어린이가 그린 그림", "다크 모드", "밝은 화면 빨간색 제외",
                     "파란색과 초록색", "밝은 화면 흑백", "dark mode credit"):
            hint = api.guidance(SimpleNamespace(text=text,phase="plan"))
            self.assertIn("명도차",hint)
            self.assertNotIn("#", hint)
        for mode in ("dark", "light"):
            hint = api.guidance(SimpleNamespace(text=mode+" mode primary #573DE1",phase="render"))
            colors = [tuple(bytes.fromhex(s)) for s in re.findall(r"#([0-9A-F]{6})", hint)]
            self.assertEqual(len(colors),5)
            bg, panel, ink, accent, on = colors
            self.assertEqual(accent,(87,61,225))
            self.assertEqual(api.to_lab(bg)[0] < .5, mode == "dark")
            self.assertGreaterEqual(min(api.contrast(bg,ink),api.contrast(panel,ink),api.contrast(accent,on)),4.5)

    def test_ridge_and_grouping(self):
        rows = {}
        for i,name in enumerate(sorted(train.HELDOUT)+["new","fresh"]):
            rows[name] = {k: (i/20,.01,.02) for k in train.TOKENS}
        samples, heldout = train.split(rows)
        self.assertEqual((len(samples),len(heldout)),(6,30))
        self.assertEqual(len(train.fit(samples)),9)
        rows["fresh"] = rows["dim"]
        with self.assertRaises(ValueError):
            train.split(rows)

    def test_fail_closed_and_byte_exact_noop(self):
        with TemporaryDirectory() as d:
            target, previous = Path(d)/"new.json", Path(d)/"old.json"
            prior = json.dumps(api.DEFAULT).encode()
            previous.write_bytes(prior)
            with patch.object(train,"release",return_value=(api.DEFAULT["version"],api.DEFAULT["sha512"])):
                train.refresh(target,previous,latest=True)
            self.assertEqual(target.read_bytes(),prior)
            with patch.object(train,"release",return_value=("5.9999.9999","a"*128)), \
                 patch.object(train,"read",return_value=b"bad"):
                with self.assertRaises(ValueError):
                    train.refresh(target,previous,latest=True)
            self.assertEqual(previous.read_bytes(),prior)
            self.assertEqual(target.read_bytes(),prior)
        with self.assertRaises(ValueError):
            train.parse(b"--color-base-100: oklch(999% 0 0);")
