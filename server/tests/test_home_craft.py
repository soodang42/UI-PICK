"""Reproducibility, sampling and geometry safety of the small visual ranker."""
import json
import unittest
from copy import deepcopy
from math import isfinite
from unittest.mock import patch

from server import home_craft as craft
from training.home_craft import DATA, build, train


def block(s,y,x=23,w=200,h=32,weight=780,action=False):
    return dict(kind="button" if action else "text",
                label="계속" if action else "항목",items=["세부 정보"] if action else [],
                plane=dict(x=x,y=y,w=w,h=h,size=s,weight=weight,icon="",paths=[],
                           fill="#196e77" if action else "none",stroke="none",edge=0,
                           align="c" if action else "l",radius=20,color="#154654"))


def page():
    return [block(29,18,h=48,weight=900),block(12,96),block(11,154),block(12,214),
            block(13,322,w=314,h=40,action=True)]


class HomeCraftTest(unittest.TestCase):
    def test_anonymous_feature_replay(self):
        source=json.loads(DATA.read_text(encoding="utf8"))
        self.assertEqual(list(craft.FIELDS),source["fields"])
        samples=source["groups"]
        rows=[row for group in samples for cohort in group for row in cohort]
        self.assertEqual(len(rows),36)
        for row in rows:
            self.assertEqual(len(row),len(craft.FIELDS))
            self.assertTrue(all(type(v) in (float,int) and isfinite(v) for v in row))
        self.assertEqual(build(samples),craft.MODEL)

    def test_complete_projects_held_out_before_scaling(self):
        groups=json.loads(DATA.read_text(encoding="utf8"))["groups"]
        for i,(raw,better) in enumerate(groups):
            reference=train([groups[1-i]])
            wins=sum(craft.score(a,reference)>craft.score(b,reference) for a in better for b in raw)
            stats=craft.MODEL["holdout"][i]
            self.assertEqual((wins,len(raw)*len(better)),(stats["wins"],stats["comparisons"]))
            self.assertEqual(stats["held_out_screens"],len(raw)+len(better))
            self.assertGreater(wins,stats["comparisons"]/2)

    def test_local_safe_and_deterministic(self):
        original=page()
        photo=block(0,375,h=130)
        photo["plane"].update(photo="daily3",shade=[0,70])
        original.append(photo)
        snapshot=deepcopy(original)
        improved=craft.direct(original)
        self.assertEqual(snapshot,original)
        self.assertEqual(improved,craft.direct(original))
        self.assertEqual(improved[-1],photo)
        self.assertGreater(craft.score(craft.features(improved),craft.MODEL),
                           craft.score(craft.features(original),craft.MODEL))
        self.assertGreater(improved[1]["plane"]["size"],original[1]["plane"]["size"])
        for b,after in zip(original,improved):
            self.assertEqual(b["items"],after["items"])
            self.assertEqual(b["label"],after["label"])
            self.assertEqual(b["kind"],after["kind"])
            old=b["plane"]
            p=after["plane"]
            self.assertLessEqual(abs(p["x"]-old["x"]),3)
            self.assertGreaterEqual(p["h"],old["h"])
            self.assertGreaterEqual(p["y"],0)
            self.assertLessEqual(p["x"]+p["w"],360)
            self.assertLessEqual(p["y"]+p["h"],1800)

    def test_protect_space_and_click_targets(self):
        original=page()
        original[2]["label"]="한 줄에 두기 어려운 긴 문구"*4
        original.append(block(13,363,action=True))
        result=craft.direct(original)
        self.assertEqual(result[2]["plane"]["size"],11)
        self.assertEqual(result[4]["plane"]["h"],40)
        self.assertEqual(result[5]["plane"]["y"],363)
        with patch.object(craft,"MODEL",{}):
            self.assertEqual(craft.direct(original),original)
            self.assertEqual(craft.principles(),"")

    def test_invariant_to_subject_and_asset_id(self):
        a=page()
        b=deepcopy(a)
        for row in b:
            row["label"]="다른 주제 내용"
            row["plane"]["color"]="#aabbcc"
            if row["items"]:
                row["items"]=["이동"]
        self.assertEqual(craft.features(a),craft.features(b))
        for k in ("body","action_type","action_height","edge","vertical_gap","density"):
            self.assertIn(str(craft.MODEL["targets"][k]),craft.principles())
