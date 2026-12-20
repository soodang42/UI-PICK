import hashlib
import json
import math
import unicodedata
import unittest
from unittest.mock import patch

from server import atelier_intent as intent


class AtelierIntentTests(unittest.TestCase):
    def test_normalized_and_no_request_state(self):
        text = "산길에서 만난 구름을 사진으로 기록하는 앱"
        first = intent.probabilities(text)
        self.assertEqual(tuple(first), intent.TASKS)
        self.assertAlmostEqual(sum(first.values()), 1.)
        self.assertTrue(all(math.isfinite(v) and 0<=v<=1 for v in first.values()))
        self.assertGreater(first["capture"], 1/len(first))
        self.assertEqual(first, intent.probabilities(unicodedata.normalize("NFD",text)+"?!"))
        self.assertEqual(first, intent.probabilities(text.replace(" ", "")))
        self.assertNotEqual(first, intent.probabilities("함께 연주할 악기 파트너와 이야기를 나누는 모임"))
        first.clear()
        self.assertEqual(len(intent.probabilities(text)), 6)

    def test_full_length_and_graceful_fallback(self):
        self.assertNotEqual(intent.vector("가"*1200), intent.vector("가"*1200+"편집"))
        uniform = dict.fromkeys(intent.TASKS, 1/6)
        for text in ("", None, "  ? ! ", "___"):
            self.assertEqual(intent.probabilities(text), uniform)
        with patch.object(intent, "_WEIGHTS", None):
            self.assertEqual(intent.probabilities("버스 노선과 도착 시간"), uniform)

    def test_export_and_held_out_evidence(self):
        data = intent.MODEL.read_bytes()
        self.assertLess(len(data),350000)
        params = json.loads(data)
        self.assertEqual(set(params), {"sources","tasks","schema","bias","scale","report","quantized"})
        self.assertEqual(len(intent.decode(params)[0]), len(intent.TASKS)*intent.WIDTH)
        report = params["report"]
        self.assertTrue(report["accepted"])
        self.assertEqual(sum(n for n,_,_ in report["validation"]), report["briefs"])
        self.assertEqual(len(report["validation"]),5)
        self.assertEqual(len(report["domains"]),4)
        self.assertLess(report["max_delta"], .05)
        for ref in ("baseline","uniform"):
            self.assertGreater(report["learned"]["top1"], report[ref]["top1"])
            self.assertLess(report["learned"]["nll"], report[ref]["nll"])

    def test_provenance_when_training_data_is_present(self):
        directory = intent.MODEL.parents[1]/"training"
        if not (directory/"atelier").exists():
            self.skipTest("No local authored briefs")
        params = json.loads(intent.MODEL.read_text(encoding="utf8"))
        self.assertEqual(len(params["sources"]),8)
        for name, sha in params["sources"].items():
            lines = (directory/name).read_text(encoding="utf-8-sig").splitlines()
            encoded = ("\n".join(lines)+"\n").encode("utf8")
            self.assertEqual(hashlib.sha256(encoded).hexdigest(),sha)
