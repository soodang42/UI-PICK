"""Offline checks for the bundled model, safety and prefix coverage."""
import hashlib
import json
import math
from pathlib import Path
import unittest
from unittest.mock import patch
from server import choice_energy as energy, atelier, study_prior


class Tests(unittest.TestCase):
    def test_matches_audited_artifact(self):
        net=energy.NET
        self.assertTrue(net["validated"])
        audit_dir=Path(__file__).resolve().parents[2]/"training"
        if net["fields"]==energy.CONTEXT:
            reports=json.loads((audit_dir/"context_audit.json").read_bytes()).values()
        else:
            reports=[json.loads((audit_dir/"choice_audit.json").read_bytes())]
        stream=json.dumps(dict(net,validated=False),sort_keys=True,ensure_ascii=False,
                          separators=(",",":"),allow_nan=False)
        for report in reports:
            self.assertTrue(report["passed"])
            self.assertEqual(report["frozen"],hashlib.sha256(stream.encode()).hexdigest())
            self.assertTrue(report["synthetic"])
            self.assertGreater(report["lossGain95"][0],0)
        for k in net["fields"]:
            rows=net["input"][k]
            self.assertEqual(len(rows),len(atelier.VALUES[k]))
            for row in rows:
                self.assertEqual(len(row),len(net["output"]))
                self.assertTrue(all(map(math.isfinite,row)))
        self.assertEqual(len(net["output"]),len(net["bias"]))

    def test_prefix_protection_even_for_short_decks(self):
        changes=0
        for i in range(18):
            seed="short-and-long/"+str(i)
            rows=study_prior.sample(seed)[:1+i%9]
            chosen=atelier.select(rows,seed,{})
            with patch.object(energy,"NET",None):
                base=atelier.select(rows,seed,{})
            for old,new in zip(base,chosen,strict=True):
                changes+=old!=new
                self.assertGreaterEqual(energy.merit(new,atelier.likelihood),
                                        energy.merit(old,atelier.likelihood))
                for k in ("dark","span","display","headline","nav","medium"):
                    self.assertEqual(old[k],new[k])
            for a,b in zip(energy.coverage(base,atelier._difference),
                           energy.coverage(chosen,atelier._difference),strict=True):
                self.assertTrue(all(x<=y for x,y in zip(a,b)))
        self.assertGreater(changes,0)
