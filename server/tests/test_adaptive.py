import json
import unittest
from pydantic import ValidationError
from server.composition import Compose, Invalid, parse, prompt, valid_workspace
from server.tests.test_independent import BRIEF, PLAN, design, render
from server.workspace_normalize import normalize_layout


class ProductionTests(unittest.TestCase):
    def test_home_index_and_provenance(self):
        req = Compose(**{**BRIEF, "surface":"app"}, phase="plan", homeFirst=True)
        data = parse(req, json.dumps(PLAN))["design"]
        self.assertEqual([s["name"] for s in data["screens"][:2]], ["시작 화면", "홈"])
        original = design()
        for v in original["variants"]:
            v["pages"][0]["name"] = "홈"
        homes = []
        for i in range(3):
            task = render(i, outline=data, homeFirst=True, adaptive=True, offset=1)
            _, body, spec = prompt(task)
            submitted = json.loads(body)
            self.assertEqual(submitted["requested"], [data["screens"][1]])
            self.assertEqual(spec["properties"]["variants"]["maxItems"], 1)
            one = {**original, "variants":[original["variants"][i]]}
            out = parse(task,json.dumps(one))["design"]["variants"][0]
            frame = out["pages"][0]["blocks"][0]["frame"]
            homes.append(frame)
            self.assertTrue(all(frame[k]==submitted["spatial"][k] for k in frame))
            one["variants"][0]["pages"][0]["blocks"][0]["frame"] = frame
            with self.assertRaises(Invalid):
                parse(task,json.dumps(one))
        self.assertNotEqual(homes[0],homes[1])
        self.assertNotEqual(homes[1],homes[2])

    def test_response_repair_preserves_user_brief(self):
        for i in [1,2]:
            req = render(1,homeFirst=True,adaptive=True,repair=i,problem="output_limit")
            _, body, spec = prompt(req)
            self.assertEqual(json.loads(body)["brief"], req.text)
            self.assertEqual(spec["properties"]["variants"]["items"]["properties"]["pages"]["maxItems"], 1)
        for change in [dict(batch=2),dict(repair=3),dict(problem="network"),dict(problem="budget")]:
            with self.assertRaises(ValidationError):
                render(1,**{**dict(homeFirst=True,adaptive=True,repair=1,problem="schema"),**change})

    def test_launch_and_example_detail(self):
        plan = {**PLAN, "screens":[dict(name=s,goal=s+" 작업") for s in ["시작 화면","홈","촬영","결과"]],
                "subjects":[dict(name=n,detail=n+" 정보") for n in ["물병","상자","신문"]]}
        for i,row in enumerate(["1|set|시작하기|key=start value=1","1|text|나의 도구|",
                                "1|subjects|체험용 후보|cols=2","1|outcome|결과|"]):
            req = render(0,outline=plan,offset=i,homeFirst=True,adaptive=True)
            d = design()
            d["variants"] = d["variants"][:1]
            page = d["variants"][0]["pages"][0]
            page["name"] = plan["screens"][i]["name"]
            page["blocks"][0]["items"] = ["0|col||gap=8",row]
            result = parse(req,json.dumps(d))["design"]["variants"][0]["pages"][0]["blocks"]
            lines = result[0]["items"]
            if i == 0:
                self.assertIn("target=홈",lines[1])
            if i == 2:
                self.assertEqual(len([s for s in lines if "|pick|" in s]),3)
                self.assertIn("target=결과",lines[-1])
            if i == 3:
                self.assertEqual(len([s for s in lines if "when=subject:" in s]),6)

    def test_typo_recovery_and_validation(self):
        rows = normalize_layout(["0|stage||h=178","1|mark||shape=path= d=M 4 5 L 18 2",
                                 "1|mark||shape=text PET x=92 y=83",
                                 "0|when|선택|key=item value=paper","1|photo|앨범에서 선택|"])
        self.assertIn("text=PET",rows[2])
        self.assertIn("when=item:paper",rows[3])
        self.assertTrue(valid_workspace(rows))
        self.assertFalse(valid_workspace(normalize_layout(["0|stage||","1|mark||shape=path= d=unknown"])))
