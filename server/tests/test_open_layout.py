"""Offline checks for provenance, unseen-family scoring and learned first-use cues."""
from copy import deepcopy
import json
from pathlib import Path
import sys
from tempfile import TemporaryDirectory
from types import SimpleNamespace
import unittest
from unittest.mock import patch
from zipfile import ZipFile

from server import open_layout as layout
from training import open_layout as training


class ModelTest(unittest.TestCase):
    def test_heldout_family_cannot_steer_its_own_prediction(self):
        model = layout.MODEL
        self.assertTrue(layout.valid_model(model))
        counts = deepcopy(model["counts"])
        original = layout.predict(counts, "compare", "tables")
        counts["tables"] = [200]+[200]*len(layout.FEATURES)
        self.assertEqual(layout.predict(counts,"compare","tables"),original)
        self.assertNotEqual(layout.predict(counts,"compare"),original)
        self.assertEqual(len(list(layout.losses(counts,counts))),24)
        self.assertGreaterEqual(model["evaluation"]["wins"],16)
        self.assertFalse(training.better(model, model))

    def test_aggregate_brier_equals_individual_loss(self):
        rows = [[0,1], [1,1], [0,1]]
        pred = [.1,.8]+[0.]*10
        summary = [3,1,3]+[0]*10
        actual = sum((p-y)**2 for row in rows for p,y in zip(pred,row))/(3*12)
        self.assertAlmostEqual(layout.brier(pred, summary),actual)

    def test_untrusted_model(self):
        for path, value in [
            (("revision",),"not a commit"), (("version",),True), (("samples",),123.0),
            (("sha256",),"1"*65), (("text",),"remote"), (("profiles","enter","entry"),"remote"),
            (("profiles","enter","entry"),float("nan")), (("profiles","enter","entry"),.4),
            (("counts","stats",0),1000), (("counts","users",1),False),
            (("evaluation","conditioned"),.04), (("evaluation","gain"),float("inf")),
        ]:
            with self.subTest(path=path):
                data=deepcopy(layout.MODEL)
                node=data
                for key in path[:-1]:
                    node=node[key]
                node[path[-1]]=value
                self.assertFalse(layout.valid_model(data))
                self.assertEqual(layout.guidance(SimpleNamespace(text="입력"),data),"")
        for invalid in [None,1,[],{},True]:
            self.assertFalse(layout.valid_model(invalid))

    def test_task_routing_and_limited_vocabulary(self):
        notes=set()
        for query in ("통계","입력","목차","전시","추천"):
            req=SimpleNamespace(text=query+" remote_metadata")
            hint=layout.guidance(req,layout.MODEL)
            self.assertTrue(hint)
            self.assertNotIn("remote_metadata",hint)
            self.assertNotIn(layout.MODEL["revision"],hint)
            notes.add(hint)
        self.assertEqual(len(notes),5)
        self.assertEqual(layout.guidance(SimpleNamespace(text="새 서비스")),"")
        req=SimpleNamespace(text="통계",phase="render",offset=0,batch=1,
                            outline=SimpleNamespace(screens=[SimpleNamespace(name="회원가입",goal="가입")]))
        self.assertIn("입력 장면",layout.guidance(req))
        self.assertNotIn("비교 장면",layout.guidance(req))

    def test_unexpected_release_rejected(self):
        with patch.object(training, "get", return_value=b'{"sha":"../x"}') as get:
            with self.assertRaises(ValueError):
                training.archive(latest=True)
            self.assertEqual(get.call_count,1)
        with TemporaryDirectory() as folder:
            path=Path(folder)/"archive.zip"
            with ZipFile(path,"w") as archive:
                archive.writestr(f"ui.mantine.dev-{training.REVISION}/LICENCE",b"unknown license")
            with self.assertRaisesRegex(ValueError,"License changed"):
                training.read(path,training.REVISION)

    def test_no_network_or_rewrite_on_rejection(self):
        with TemporaryDirectory() as folder:
            previous=Path(folder)/"old.json"
            previous.write_bytes(json.dumps(layout.MODEL).encode("utf8"))
            out=Path(folder)/"out.json"
            args=["training/open_layout.py","--previous",str(previous),"--output",str(out)]
            with (patch.object(sys,"argv",args), patch.object(training,"read",return_value=({},"")),
                  patch.object(training,"train",return_value=layout.MODEL), patch("builtins.print"),
                  patch.object(training,"get",side_effect=AssertionError)):
                training.main()
                self.assertEqual(out.read_bytes(),previous.read_bytes())
                before=out.read_bytes()
                with patch.object(training,"valid_model",return_value=False):
                    with self.assertRaises(ValueError):
                        training.main()
                self.assertEqual(before,out.read_bytes())

    def test_markup_is_read_as_data(self):
        row=training.measure("<Card><Group><Image/><Text>private</Text></Group></Card>")
        self.assertEqual(sum(row),4)
        self.assertTrue(all(type(v) is int for v in row))
