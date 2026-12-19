from email.message import Message
import json
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch
from urllib.parse import parse_qs, urlsplit

from training import discover_designs as search


def row(uid="studio/UI-Design", **kwargs):
    return {"id":uid, "private":False, "gated":False, "disabled":False,
            "tags":["license:mit"], "lastModified":"2025-06-01T00:00:00.000Z", **kwargs}


class DesignDiscovery(unittest.TestCase):
    def test_design_comparison_names(self):
        for term in ("design-arena", "landing-page-arena"):
            self.assertIn(term,search.QUERIES)
            name="datapointai/vibe-"+term
            item=search.candidate(row(name,tags=["human-preference","license:cc-by-4.0"]))
            self.assertEqual(item["url"],"https://huggingface.co/datasets/"+name)
            self.assertIsNone(search.candidate(row(name,tags=["license:cc-by-4.0"],gated="auto")))
            self.assertIsNone(search.candidate(row(name,tags=["license:other"])))

    def test_fail_closed(self):
        self.assertTrue(search.candidate(row(tags=["license:cc-by-4.0"])))
        self.assertTrue(search.candidate(row("a/mobile-ui",tags=["license:apache-2.0"])))
        for item in [row(private=True), row(gated="manual"), row(disabled=True),
                     row("a/UI-Design-Agency"), row("a/UI-Design..b"),row("a/Other"),
                     row("a/UI-Design]\n###Message"),row("a/UI-Design%2fb"),
                     row(lastModified="2025-02-30T00:00:00Z"), row(tags=[]),
                     row(tags=["license:mit","license:unknown"]),
                     row(tags=["license:cc-by-nc-4.0"]),row(tags=["license:other"])]:
            self.assertIsNone(search.candidate(item))

    @patch.object(search,"monotonic",side_effect=[0,0,51])
    @patch.object(search,"metadata",return_value=([row()],None))
    def test_search_deadline(self,mock,clock):
        result=search.discover(None)
        self.assertEqual(mock.call_count,1)
        self.assertEqual(result["status"],"partial")
        self.assertEqual(result["completed"],1)

    @patch.object(search,"HTTPSConnection")
    def test_fixed_metadata_only(self,connect):
        response=connect.return_value.getresponse.return_value
        response.status=200
        response.headers=Message()
        response.headers["Content-Type"]="application/json"
        response.read.return_value=b"[]"
        self.assertEqual(search.metadata("ui-design"),([],None))
        connect.assert_called_once_with("huggingface.co",timeout=8)
        call=connect.return_value.request.call_args
        self.assertEqual(call.args[0],"GET")
        self.assertEqual(call.kwargs,{"headers":{"Accept":"application/json"}})
        url=urlsplit(call.args[1])
        self.assertEqual(url.path,"/api/datasets")
        self.assertEqual(parse_qs(url.query)["expand"],list(search.FIELDS))
        response.read.assert_called_once_with(search.MAX_BYTES+1)
        with self.assertRaises(ValueError):
            search.metadata("https://invalid")
        for status,body in [(302,b""),(429,b""),(200,b"x"*(search.MAX_BYTES+1)),
                            (200,b"[{}]"),(200,b"<html>")]:
            response.status=status
            response.read.return_value=body
            self.assertTrue(search.metadata("ui-design")[1])
        connect.return_value.request.side_effect=TimeoutError()
        self.assertTrue(search.metadata("ui-design")[1])

    @patch.object(search,"QUERIES",("ui-design","mobile-ui"))
    @patch.object(search,"metadata")
    def test_daily_increment_failures_and_history(self,mock):
        with tempfile.TemporaryDirectory() as root:
            base=Path(root)/"report"
            manifest, summary = base/"manifest.json",base/"summary.md"
            args=["--previous",str(manifest),"--manifest",str(manifest),"--summary",str(summary)]
            safe=row(description="UNTRUSTED",url="https://invalid")
            mock.return_value=([safe,row("contralabs/HumanCreativityBenchmark")],None)
            self.assertEqual(search.main(args),0)
            result=json.loads(manifest.read_text("utf8"))
            self.assertEqual(result["new"],["studio/ui-design"])
            self.assertEqual(len(result["seen"]),2)
            for text in (summary.read_text("utf8"),manifest.read_text("utf8")):
                self.assertNotIn("UNTRUSTED",text)
                self.assertNotIn("https://invalid",text)
            self.assertEqual(search.discover(manifest)["new"],[])
            mock.side_effect=[([row(tags=["license:cc0-1.0"])],None),([],"HTTP 429")]
            self.assertEqual(search.main(args),1)
            result=json.loads(manifest.read_text("utf8"))
            self.assertEqual(result["changed"],["studio/ui-design"])
            self.assertEqual(result["status"],"partial")
            self.assertIn("HTTP 429",summary.read_text("utf8"))
            mock.side_effect=None
            mock.return_value=([],"HTTP 503")
            self.assertEqual(search.main(args),1)
            second=json.loads(manifest.read_text("utf8"))
            self.assertEqual(second["seen"],result["seen"])
            self.assertEqual(second["status"],"failed")
            mock.return_value=([row(private=True)],None)
            self.assertEqual(search.discover(manifest)["recheck"],["studio/ui-design"])
            manifest.write_text("not JSON",encoding="utf8")
            mock.return_value=([safe],None)
            report=search.discover(manifest)
            self.assertTrue(report["errors"])
            self.assertEqual(report["new"],[])
