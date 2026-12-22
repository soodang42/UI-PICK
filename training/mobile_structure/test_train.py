"""Synthetic geometry checks and a check of the small distributable artifact."""
import json
import unittest

import numpy as np
from scipy.spatial.distance import pdist

from training.mobile_structure.train import HERE, measure, normalize, project


def box(key, kind, y, h, parent=None, x=0, w=300):
    return dict(key=key, parent=parent, kind=kind, visibleRatio=1,
                visible=dict(x=x, y=y, w=w, h=h), backgroundColor="rgb(1,2,3)")


def field(*nodes):
    return measure({"width": 300, "height": 800, "regions": list(nodes)}).reshape(4, 8, 3)


class MobileStructureTest(unittest.TestCase):
    def test_exclude_nav_descendants_and_occluded_body(self):
        m = field(box(1, "nav", 700, 100), box(2, "container", 650, 150, parent=1),
                  box(3, "button", 650, 50, parent=2), box(4, "text", 720, 55))
        self.assertEqual(m.sum(), 0)

    def test_primary_vs_large_clickable_image(self):
        m = field(box(1, "button", 0, 400), box(2, "image", 0, 400, parent=1),
                  box(3, "button", 500, 50))
        np.testing.assert_array_equal(np.flatnonzero(m[0].sum(1)), [5])
        np.testing.assert_array_equal(m[1, :4], np.ones((4, 3)))
        np.testing.assert_array_equal(m[3, :4], np.ones((4, 3)))

    def test_area_union_and_partial_visibility(self):
        m = field(box(1, "text", 0, 50), box(2, "text", 0, 50, parent=1),
                  {**box(3, "image", 400, 200), "visibleRatio": .1})
        np.testing.assert_allclose(m[2, 0], np.sqrt(.5))
        self.assertEqual(m[3].sum(), 0)

    def test_fit_excludes_held_rows(self):
        rng = np.random.default_rng(41)
        x = rng.normal(size=(24, 4, 24))
        train = np.arange(16)
        codes = project(normalize(x, train), train, 8)
        x[17:] *= 100
        after = project(normalize(x, train), train, 8)
        np.testing.assert_array_equal(codes[:17], after[:17])

    def test_candidate_table(self):
        rows = json.loads((HERE / "profiles.json").read_bytes())
        old = json.loads((HERE.parent / "visual_homes/profiles.json").read_bytes())
        self.assertEqual(set(rows), set(old))
        z = np.array(list(rows.values()))
        self.assertEqual(z.shape, (189, 8))
        self.assertTrue(np.issubdtype(z.dtype, np.integer))
        self.assertAlmostEqual(float(np.median(pdist(z))), 100., delta=1)
        self.assertGreater(pdist(z).min(), 0)
