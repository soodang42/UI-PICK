import json
import tempfile
import unittest
from pathlib import Path

import httpx
from fastapi.testclient import TestClient
from server.app import create_app
from server.budget import Budget
from server.feedback import Feedback, parse
from server.contracts import Invalid
from server.keys import OPENAI
from server.service import Service
from server.tests.test_service import success


class FeedbackTest(unittest.TestCase):
    data = dict(task="feedback", project_id="private-project", consent=True,
                screen="공부방", text="함께하는 사람들 너무 구려", brief="친구와 공부하기",
                layers=[dict(label="함께하는 사람들", kind="people", selected=True, state="pad=4", items=[], options=["pad","label"])])

    def test_route(self):
        def provider(request):
            body = json.loads(request.content)
            self.assertNotIn("private-project", body["input"])
            self.assertEqual(json.loads(body["input"])["layers"], [dict(index=0, **self.data["layers"][0])])
            return success(OPENAI, json.dumps(dict(changes=[dict(index=0, field="pad", value="12")], question="")))
        with tempfile.TemporaryDirectory() as folder:
            service = Service(Budget(Path(folder)/"db"), lambda _: "fixture", httpx.MockTransport(provider))
            with TestClient(create_app(service), base_url="http://localhost") as client:
                headers = {"X-UI-Pick": client.get("/api/status").json()["token"]}
                for bad in [dict(consent=False), dict(text="010-1234-5678")]:
                    self.assertEqual(client.post("/api/recommend", headers=headers, json=self.data | bad).status_code, 422)
                data = client.post("/api/recommend", headers=headers, json=self.data).json()
                self.assertEqual(data["source"], "ai", data)
                self.assertEqual(data["changes"][0]["value"], "12")

    def test_scope(self):
        req = Feedback(**self.data)
        for index, field, value in [(-1, "pad","4"), (1,"pad","8"), (0,"bg","#FFFFFF"), (0,"pad","70"), (0,"label","<script>"), (0,"delete","all")]:
            with self.assertRaises(Invalid):
                parse(req, json.dumps(dict(changes=[dict(index=index, field=field, value=value)], question="")))
        self.assertEqual(parse(req, '{"changes":[],"question":"어느 부분인가요?"}')["changes"], [])

    def test_item_bounds(self):
        layer = dict(self.data["layers"][0], items=["첫째"], options=["item1","item2"])
        req = Feedback(**(self.data | dict(layers=[layer])))
        def edit(field):
            return parse(req,json.dumps(dict(changes=[dict(index=0,field=field,value="친구")],question="")))
        self.assertEqual(edit("item1")["changes"][0]["value"],"친구")
        with self.assertRaises(Invalid):
            edit("item2")

    def test_composition(self):
        req = Feedback(**(self.data | dict(layers=[dict(self.data["layers"][0],options=["page","section"])])))
        def edit(value):
            return parse(req,json.dumps(dict(changes=[dict(index=0,field="page",value=value)],question="")))
        self.assertTrue(edit("연습|field:곡|counter:반복|checklist:준비:악기:악보"))
        for value in ["연습|script:run","연습|field:","연습|choice:선택","연습|text:https://example.com"]:
            with self.assertRaises(Invalid):
                edit(value)
