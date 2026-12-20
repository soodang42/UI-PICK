"""No provider, renderer or personal feedback."""
from copy import deepcopy
import unittest
from unittest.mock import patch

from server import atelier_release as release, structural_diversity as metric, study_prior
from training.check_diversity import evaluate


class DiversityTests(unittest.TestCase):
    def test_repaint_or_menu_alone_has_zero_credit(self):
        a = study_prior.sample("도서관")[0]
        b = a.copy()
        for i in (5,6,7,8,11,12,14,15,16):
            b[i] += 1
        self.assertEqual(metric.distance(a,b,metric.WEIGHTS),0)
        b[10] += 60
        self.assertGreater(metric.distance(a,b,metric.WEIGHTS),0)
        self.assertEqual(metric.features(a,b),metric.features(b,a))

    def test_closest_pair_improves_for_short_and_long_decks(self):
        stats=evaluate(72)
        for count in (2,3,6,9):
            self.assertGreater(stats["after",count]["closest"],stats["before",count]["closest"])
            self.assertGreaterEqual(stats["after",count]["orders"],stats["before",count]["orders"])
        for count in (3,6,9):
            self.assertGreaterEqual(stats["after",count]["menu"],stats["before",count]["menu"]-.06)

    def test_no_studies_or_edited_layouts_are_retrieved(self):
        for name in ("연습","책방","푸른 새"):
            deck=study_prior.sample(name)
            self.assertEqual(len(set(tuple(x) for x in deck)),9)
            pool=[study_prior._draw(name)]+[study_prior._draw("composition-set-"+str(i)+"/"+name) for i in range(1,9)]
            self.assertTrue(all(any(row in family for family in pool) for row in deck))

    def test_daily_and_approved_release_do_not_overwrite_each_other(self):
        from server import atelier_online as a
        old=dict(run="100",base=a.BASE,rows=deepcopy(a.INITIAL))
        new=dict(run="101",base=a.BASE,rows=deepcopy(a.INITIAL))
        earlier=deepcopy(old)
        self.assertIs(release.combine(old,None),old)
        self.assertIs(release.combine(old,new),old)
        self.assertIs(release.combine(None,new),new)
        pos=next(i for i,(k,_) in enumerate(a.ROWS) if k=="button" and a.supported()[i])
        row=new["rows"][pos]
        p=row.index(max(row))
        row[p]-=1
        row[p-1]+=1
        before=a.losses(old["rows"])
        after={**before,"buttons":before["buttons"]-.1,"tabs":before["tabs"]+.1}
        with patch.object(a,"losses",side_effect=(before,after)):
            joint=release.combine(old,new)
        self.assertEqual(old,earlier)
        self.assertEqual(joint["rows"][pos],row)
        self.assertTrue(a.valid(joint))
