"""Local statistical inference only. No API, renderer or training dependencies."""
from contextvars import Context
from types import SimpleNamespace
import unittest

from server import atelier, atelier_online as online, study_prior as prior
from server.design_learning import CURRENT


def request(text="도서 대출 기한 기록", **kwargs):
    return SimpleNamespace(**dict({"surface":"app", "text":text,
                                    "tasteHints":[], "continuity":""}, **kwargs))


class AtelierTests(unittest.TestCase):
    def test_prior_orientation_and_observed_roles_survive_sampling(self):
        seed = prior.seed(request())
        rows = prior.sample(seed)
        poses = atelier.select(rows, seed, {})
        self.assertEqual(len(poses), 9)
        self.assertEqual(poses, atelier.select(rows, seed, {}))
        self.assertEqual({row[16] for row in rows}, {0,1})
        for row, state in zip(rows, poses, strict=True):
            self.assertEqual(state["nav"], ("top","bottom")[row[16]])
            self.assertEqual(state["display"], ("icons","text","both")[row[15]])
            self.assertEqual(state["medium"], atelier.MEDIUM[row[14]])
            self.assertEqual(state["dark"], int(row[5] < 50))
            self.assertEqual(state["headline"], atelier.nearest("headline",row[4]))
            for k, allowed in online.VALUES.items():
                if k in state:
                    self.assertIn(state[k], allowed)

    def test_menu_backdrop_and_type_are_compatible_across_draws(self):
        for i in range(32):
            for p in atelier.select(prior.sample(str(i)),str(i),{}):
                self.assertEqual(p["tabTone"]<50,bool(p["dark"]) ^ (p["bar"]=="inverse"))
                if p["active"]=="line":
                    self.assertEqual(p["selectionTone"],p["tabTone"])
                if p["display"]=="both":
                    self.assertLessEqual(p["tabSize"],13)
                if p["button"]=="ink":
                    self.assertNotEqual(p["buttonTone"]<50,bool(p["dark"]))

    def test_explicit_directions_take_precedence(self):
        cases = [
            ("저녁 운동 다크 모드", {"명도100점_배경_강조", "면명도", "색차_ab", "강조색상각과채도"}),
            ("손그림 일러스트", {"시각매체", "시점과빛"}),
            ("사진만 사용", {"시각매체", "시점과빛"}),
            ("접사로", {"시점과빛"}),
            ("가느다란 글자", {"활자"}),
            ("네모난 버튼만", {"동작", "동작폭", "동작모서리", "면명도"}),
            ("아이콘만 표시", {"탭", "탐색", "동작", "동작폭", "동작모서리"}),
            ("상단 메뉴", {"탭", "탐색", "면명도"}),
        ]
        for text, blocked in cases:
            with self.subTest(text=text):
                hints = prior.profiles(request(text), planning=True)
                self.assertEqual(len(hints), 9)
                for item in hints:
                    self.assertFalse(set(item) & blocked, set(item) & blocked)
        self.assertFalse(prior.profiles(request(surface="web"), planning=True))

    def test_no_atelier_overrides_for_preferences_or_continuation(self):
        for req in (request(tasteHints=["warm","round"]), request(continuity="saved")):
            profiles = [{"탐색":["상단","글자",12]}]
            atelier.enrich(req, prior.sample("test")[:1], profiles, seed="test",
                           planning=True, color_fixed=False, medium_free=True)
            self.assertEqual(profiles, [{"탐색":["상단","글자",12]}])

    def test_conditional_backoff_and_request_scoped_weights(self):
        # Use an observed context and decode its mixed-radix key independently.
        pos = next(i for i, (field, _) in enumerate(online.ROWS)
                   if field == "bar" and sum(online.benchmark()["counts"][i]) > 0)
        name, key = online.ROWS[pos]
        parents, base, tables = online.MODEL["model"][name]
        number = int(key)
        evidence = {}
        for field in reversed(parents):
            values = online.VALUES[field]
            number, value = divmod(number,len(values))
            evidence[field] = values[value]
        self.assertEqual(number, 0)
        old = tables[-1][key]
        self.assertEqual(atelier.likelihood(name, {}), base)
        self.assertEqual(atelier.likelihood(name, evidence), old)
        partial = {k:evidence[k] for k in parents[:-1]}
        fallback = atelier.likelihood(name, partial)
        rows = [line[:] for line in online.INITIAL]
        largest = rows[pos].index(max(rows[pos]))
        rows[pos][largest] -= 10
        rows[pos][(largest+1)%len(rows[pos])] += 10
        token = CURRENT.set({"atelier":{"base":online.BASE,"rows":rows,"run":"12"}})
        try:
            updated = atelier.likelihood(name, evidence)
            self.assertNotEqual(updated,old)
            self.assertEqual(updated,[n/online.SCALE for n in rows[pos]])
            self.assertAlmostEqual(sum(updated),1.)
            self.assertEqual(atelier.likelihood(name,partial),fallback)
            self.assertEqual(Context().run(atelier.likelihood,name,evidence),old)
        finally:
            CURRENT.reset(token)
        self.assertEqual(atelier.likelihood(name, evidence), old)

    def test_button_colour_and_navigation_consistency(self):
        req = request()
        planned = prior.profiles(req, planning=True)
        drawing = prior.profiles(req, planning=False)
        self.assertEqual(len(planned),9)
        for first, later in zip(planned,drawing,strict=True):
            for k in ("동작","동작모서리","활자","탭","면명도"):
                self.assertEqual(first[k],later[k])
            face, height, label, align, icon = first["동작"]
            self.assertIn(face,atelier.FACE.values())
            self.assertIn(height,online.VALUES["height"])
            self.assertIn(label,online.VALUES["label"])
            self.assertIn(align,atelier.ALIGN.values())
            self.assertIn(icon,("문구만","앞 기호와 문구"))
            self.assertTrue(0 <= first["동작모서리"] <= height//2)
            self.assertIn(first["탭"][0],atelier.BAR.values())
            self.assertIn(first["탭"][1],atelier.MARK.values())
            self.assertIn(first["탭"][2],online.VALUES["tabSize"])
            for value,k in zip(first["면명도"],("buttonTone","tabTone","selectionTone"),strict=True):
                self.assertIn(value,online.VALUES[k])
                self.assertTrue(0 <= value <= 100)
            self.assertIn("시점과빛", first)
            self.assertIn("강조색상각과채도", first)
            self.assertNotIn("시점과빛", later)
            self.assertNotIn("강조색상각과채도", later)
