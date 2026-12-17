"""Checks operate on the bundled development set and public catalog only."""
import hashlib
import unittest
from pathlib import Path

import numpy as np
from sklearn.model_selection import LeaveOneGroupOut
from threadpoolctl import threadpool_limits

from training import train


class RankingTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.catalog = train.Catalog(train.load(train.CATALOG)["items"])
        cls.queries = train.development(cls.catalog)
        cls.extra = list(train.augmentation(cls.catalog))

    def test_request_boundaries_and_balanced_comparisons(self):
        x, weights, groups = train.pairs(self.queries)
        self.assertEqual(len(self.queries), 30)
        self.assertEqual(sum(len(q.ids) for q in self.queries), 150)
        self.assertEqual(len(x[0]), len(train.FEATURES))
        np.testing.assert_allclose(x[::2], -x[1::2])
        held = set()
        for learn, check in LeaveOneGroupOut().split(x, groups=groups):
            key, = set(groups[check])
            self.assertNotIn(key, groups[learn])
            self.assertNotIn(key, held)
            self.assertAlmostEqual(weights[check].sum(), 1.0)
            held.add(key)
        self.assertEqual(held, {q.key for q in self.queries})

    def test_catalog_supervision_is_disjoint_and_does_not_read_project_data(self):
        inputs = {train.normalize(" ".join([r["text"], *r["answered"]])) for r in train.load(train.REQUESTS)}
        vocabulary = {train.normalize(row[key]) for row in self.catalog.items.values()
                      for key in ("name", "easyName", "alias")}
        self.assertTrue(inputs.isdisjoint(vocabulary))
        self.assertGreater(len(self.extra), 0)
        for q in self.extra:
            self.assertTrue(q.key.startswith("catalog:"))
            self.assertEqual(q.grades[0], 2)
            self.assertTrue(np.all(q.grades[1:] == 0))
            first = set(self.catalog.items[q.ids[0]]["actions"])
            self.assertTrue(all(first.intersection(self.catalog.items[k]["actions"]) for k in q.ids))

    def test_export_is_the_actual_full_fit(self):
        weights = train.load(train.OUTPUT)
        self.assertEqual(weights["features"], train.FEATURES)
        self.assertEqual(weights["minGap"], train.MIN_GAP)
        with threadpool_limits(limits=1):
            beta, _ = train.fit(train.pairs(self.queries), train.pairs(self.extra), include_forest=False)
        np.testing.assert_allclose(beta, weights["weights"], rtol=1e-8, atol=1e-10)
        summary = train.load(Path(__file__).with_name("metrics.json"))
        for f in (train.CATALOG, train.REQUESTS, train.LABELS):
            self.assertEqual(summary["inputs"][f.name], hashlib.sha256(f.read_bytes()).hexdigest())


if __name__ == "__main__":
    unittest.main()
