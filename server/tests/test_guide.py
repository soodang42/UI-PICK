import json
import tempfile
import unittest
from pathlib import Path

import httpx
from fastapi.testclient import TestClient

from server.api import build_api
from server.budget import Budget
from server.guide import Guide, parse
from server.contracts import Invalid
from server.service import Service

PLAN = dict(purpose="잔여석 확인", subject="좌석", audience="대학생", style="파란색",
            required=["seats", "list"], excluded=["timer"], examples=["창가", "일반", "집중"], unsupported=[])
CARDS = [dict(slot=n, lead="좌석 배치도", home=["seats"], tools=["seats", "list"],
              labels=["빈자리 현황"]) for n in range(1, 10)]
REVIEW = dict(best=2, notes=[dict(slot=n, reason="좌석을 바로 확인해요.", promote="keep") for n in range(1, 10)])
BODY = dict(project_id="test-study", surface="app", text="스터디 카페 빈자리를 보여 줘", consent=True, phase="interpret")
SECOND = dict(BODY, phase="review", plan=PLAN, cards=CARDS)


class GuideTests(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.sent = []
        self.result = PLAN

        def respond(request):
            self.sent.append(json.loads(request.content))
            item = dict(type="output_text", text=json.dumps(self.result))
            return httpx.Response(200, json=dict(status="completed", usage=dict(input_tokens=100, output_tokens=70),
                                                  output=[dict(type="message", content=[item])]))

        self.service = Service(Budget(Path(temp.name) / "test.sqlite"), lambda _: "fake", httpx.MockTransport(respond))
        self.client = TestClient(build_api(self.service), base_url="http://localhost")
        self.status = self.client.get("/api/status").json()
        self.client.headers["X-UI-Pick"] = self.status["token"]

    def send(self, data):
        return self.client.post("/api/guide", json=data)

    def test_two_paid_stages(self):
        for req, result in [(BODY, PLAN), (SECOND, REVIEW)]:
            self.result = result
            response = self.send(req).json()
            self.assertEqual(response["guide"], result, response)
            self.assertLessEqual(response["cost_krw"], self.status["guide_max_krw"])
            self.assertNotIn("test-study", str(self.sent[-1]))
        self.assertEqual(len(self.sent), 2)
        self.assertEqual(self.service.budget.report()["total"]["calls"], 2)

    def test_guard_before_call(self):
        for change in [dict(text="person@example.com"), dict(consent=False), dict(surface="web"),
                       dict(phase="review"), dict(cards=CARDS), dict(text="웹사이트를 만들어 줘")]:
            self.assertEqual(self.send(dict(BODY, **change)).status_code, 422)
        bad = dict(PLAN, excluded=["seats"])
        self.assertEqual(self.send(dict(SECOND, plan=bad)).status_code, 422)
        self.assertEqual(self.sent, [])

    def test_invalid_reply_no_retry(self):
        self.result = dict(PLAN, required=["unknown"])
        self.assertIsNone(self.send(BODY).json()["guide"])
        self.assertEqual(len(self.sent), 1)
        for change in [dict(slot=9), dict(promote="timer"), dict(reason="<script>")]:
            bad = [dict(REVIEW["notes"][0], **change), *REVIEW["notes"][1:]]
            with self.assertRaises(Invalid):
                parse(Guide(**SECOND), json.dumps(dict(REVIEW, notes=bad)))

    def test_unavailable_and_limit(self):
        self.service.key_reader = lambda _: None
        for n in range(12):
            self.assertIsNone(self.send(BODY).json()["guide"])
        self.assertEqual(self.send(BODY).status_code, 429)
        self.assertEqual(self.sent, [])
