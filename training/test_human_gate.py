"""In-memory unit fixtures only. Never copy these into a real panel."""
import contextlib
from io import StringIO
import unittest
from unittest.mock import patch

from training.human_gate import Invalid, main, read, report


def fixture():
    return dict(batch="TEST-ONLY",cases=[
        dict(id=f"{i:02d}",sha256=f"{i:064x}",metadata="fixture") for i in range(1,11)])


def response(n, reviewer="FIXTURE_A"):
    return dict(batch="TEST-ONLY",reviewer=reviewer,ratings=[
        dict(id=c["id"],sha256=c["sha256"],usable=i<n,reason="test text")
        for i,c in enumerate(fixture()["cases"])])


class HumanGateTest(unittest.TestCase):
    def test_no_score_until_all_finished(self):
        self.assertNotIn("%",report(fixture(),[]))
        for filled in (0,1,9):
            half = response(9,"FIXTURE_B")
            half["ratings"] = half["ratings"][:filled]
            out = report(fixture(),[response(9),half])
            self.assertIn(f"{filled}/10건",out)
            for word in ("%","통과","미달","사용 가능","과반수"):
                self.assertNotIn(word,out)

    def test_threshold_and_majority_differ(self):
        b = response(7,"FIXTURE_B")
        b["ratings"].reverse()
        a = response(8)
        out = report(fixture(),[a,b])
        self.assertIn("평가자 1 · 8/10개 (80%) · 통과",out)
        self.assertIn("평가자 2 · 7/10개 (70%) · 미달",out)
        self.assertIn("과반수 통과 7/10개 · 동점 보류 1개",out)
        self.assertIn("목표 판정 · 보류",out)
        self.assertNotIn("FIXTURE_",out)
        self.assertNotIn("test text",out)
        self.assertIn("목표 판정 · 통과",report(fixture(),[a,b,response(8,"FIXTURE_C")]))
        self.assertIn("목표 판정 · 미달",report(fixture(),[b]))

    def test_incorrectly_typed_and_injected_fields(self):
        for key,value in (("usable",1),("usable","true"),("usable",None),
                          ("reason",[]),("id",1),("id","11"),("hash",False),
                          ("sha256","1"*64)):
            doc = response(8)
            doc["ratings"][0][key] = value
            with self.assertRaises(Invalid):
                report(fixture(),[doc])

    def test_duplicate_and_mixed_inputs(self):
        for bad in [response(7,"fixture_a"),response(7,""),response(7,"bad id!!!"),
                    dict(response(4),reviewer="FIXTURE_B",batch="OTHER")]:
            with self.assertRaises(Invalid):
                report(fixture(),[response(8),bad])
        doc = response(8)
        doc["ratings"][2] = doc["ratings"][1]
        with self.assertRaises(Invalid):
            report(fixture(),[doc])

    def test_manifest_guards(self):
        for key,value in (("id","10"),("id","01"),("sha256","A"*64),
                          ("sha256","abc"),("sha256",f"{1:064x}")):
            data = fixture()
            data["cases"][2][key] = value
            with self.assertRaises(Invalid):
                report(data,[])
        with self.assertRaises(Invalid):
            report(dict(fixture(),cases=[]),[])

    def test_input_parser_and_fail_closed(self):
        for raw in ('{"id":"01","id":"02"}','{"id":NaN}',"[]]"):
            with patch("pathlib.Path.read_text",return_value=raw),self.assertRaises(Invalid):
                read("never-read")
        out = StringIO()
        with patch("training.human_gate.read",side_effect=[fixture(),response(8),response(7)]), \
             contextlib.redirect_stdout(out),contextlib.redirect_stderr(StringIO()):
            self.assertEqual(main(["test","a","duplicate"]),2)
        self.assertEqual(out.getvalue(),"")


if __name__=="__main__":
    unittest.main()
