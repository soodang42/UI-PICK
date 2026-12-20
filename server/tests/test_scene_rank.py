import math
import unittest
from unittest.mock import patch

from server import scene_rank as rank, scene_relation as scene
from server.tests.test_scene_relation import drawings


class SceneRankTests(unittest.TestCase):
    def test_selected_weights_and_evidence(self):
        model=rank.model()
        report=model['report']
        self.assertEqual(report['splits'],[1421,220,358])
        self.assertEqual(report['selected'],max(report['validation'],
                         key=lambda k:report['validation'][k]['mean']))
        self.assertTrue(report['gain_interval'][0]>0)
        for key,val in report['test'].items():
            self.assertGreater(val,report['baseline'][key])
        self.assertLess(report['max_roundtrip_error'],1e-5)
        self.assertEqual(set(model),{'schema','mean','scale','layers','report','hashes'})
        self.assertTrue(all(math.isfinite(v) and v>0 for v in model['scale']))

    def test_inference_normalization_and_orientation(self):
        # Uniform artificial numeric probes, not copied source screens.
        self.assertAlmostEqual(rank.score([.5]*10),-2.5639383343471684,places=6)
        self.assertAlmostEqual(rank.score([.2]*10),-.5289185622325306,places=6)
        with patch.object(rank,'score',return_value=0) as check:
            self.assertEqual(rank.compatibility((90,135,180,270,90,250,180,90,244,180),40),.5)
        self.assertEqual(list(check.call_args.args[0]),[.5]*10)

    def test_live_inference_uses_learned_weights_without_resampling(self):
        # Compare with identical random draws and all quality scores disabled.
        changes=0
        for seed in range(6):
            sketches=drawings()
            with patch.object(rank,'compatibility',return_value=0):
                prior=scene.propose(str(seed),sketches)
            with patch.object(rank,'compatibility',wraps=rank.compatibility) as calls:
                rows=scene.propose(str(seed),sketches)
            self.assertGreaterEqual(calls.call_count,len(rows))
            self.assertLessEqual(calls.call_count,len(rows)*8)
            self.assertEqual(len(set(rows)),len(sketches))
            # Up to the first divergence the prefix and all candidates match.
            for i,(old,new) in enumerate(zip(prior,rows)):
                if old==new:
                    continue
                changes+=1
                self.assertGreater(rank.compatibility(new,38),rank.compatibility(old,38))
                def distance(target):
                    return min((math.dist(scene._signature(target),scene._signature(p))
                                for p in rows[:i]),default=0)
                self.assertGreaterEqual(distance(new),distance(old))
                break
        self.assertGreater(changes,0)
