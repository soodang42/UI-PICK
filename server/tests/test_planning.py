import json
import unittest

from pydantic import ValidationError
from server.planning import Analysis, parse
from server.contracts import Invalid
from server.keys import OPENAI
from server.tests.test_service import success
from server.service import payload


def brief(**updates):
    return Analysis.model_validate({**{"project_id": "trial-local", "surface": "both",
                                  "text": "운동 일지를 기록하고 싶어요.", "consent": True}, **updates})


def sample():
    return {"summary": "운동을 기록하는 앱과 웹을 계획했어요.",
            "findings": [{"kind": "feature", "text": "운동 일지 작성", "evidence": "운동 일지"},
                         {"kind": "screen", "text": "지난 기록 보기", "evidence": "추가 제안"}],
            "questions": [{"topic": "environment", "prompt": "어디에서 주로 기록하나요?",
                           "options": ["운동 중 한 손으로", "집에서 앉아서"], "tip": "운동 직후에는 짧은 입력이 편해요."}]}


class PlanningTests(unittest.TestCase):
    def test_minimal_content(self):
        req = brief()
        data = payload(req, OPENAI)
        self.assertEqual(json.loads(data["input"]), {"brief": req.text, "surface": "both"})
        out = parse(req, json.dumps(sample()))
        self.assertEqual([f["evidence"] for f in out["findings"]], ["운동 일지", ""])

    def test_private(self):
        for obj in [{"consent": False}, {"text": "010-1234-5678"}, {"text": "가"*6001}, {"file": "anything"}]:
            with self.assertRaises(ValidationError):
                brief(**obj)

    def test_unsafe(self):
        for changes in [{"summary": "코드 실행 <script>"}, {"summary": "방문 https://example.org"},
                        {"findings": []}, {"action": "run"}]:
            with self.assertRaises(Invalid):
                parse(brief(), json.dumps({**sample(), **changes}))
