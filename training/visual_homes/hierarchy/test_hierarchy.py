"""Small synthetic checks. No screenshots or project data required."""
import unittest
import numpy as np

from training.visual_homes.hierarchy.fit import boost, errors, inputs, measure, midpoint, pack, predict, weights


class HierarchyTest(unittest.TestCase):
    def test_heading_order_and_body_separation(self):
        parts = [
            ("nav", "nav", None, 16), ("heading", "h1", 0, 50), ("text", "#text", 1, 50),
            ("heading", "h2", None, 47), ("text", "#text", 3, 47),
            ("heading", "h1", None, 20), ("text", "#text", 5, 20),
            ("button", "button", None, 42), ("text", "#text", 7, 42),
            ("text", "#text", None, 12), ("text", "#text", None, 16),
        ]
        nodes = [dict(key=i, kind=kind, tag=tag, parent=p, fontSize=size, fontWeight=600)
                 for i, (kind, tag, p, size) in enumerate(parts)]
        self.assertEqual(measure({"regions": nodes}), ("h1", [20, 600, 14]))
        self.assertIsNone(measure({"regions": nodes[:3]}))

    def test_feature_allowlist_and_weights(self):
        theme = dict(gap="16px", radius="8px", bg="#fff", accent="#000", ink="#333",
                     surface="#fafafa", muted="#888")
        x = inputs(theme, True)
        self.assertEqual(x, inputs({**theme, "weight": 700, "fontSize": 24, "id": "unseen"}, True))
        w = weights(np.array([0, 1, 1, 1]))
        self.assertAlmostEqual(w[0], w[1:].sum())
        self.assertAlmostEqual(midpoint(np.array([10, 30, 20, 40]), w), 15)

    def test_joint_metric(self):
        mae = errors(np.array([[[22., 800., 11.]]]), np.array([[20., 700., 10.]]))
        np.testing.assert_allclose(mae[0, 0], [1, 2, 100, 1, 0])

    def test_model_roundtrip_and_query_independence(self):
        rng = np.random.default_rng(47)
        x = rng.random((48, 11))
        x[:, 0] = x[:, 4] = np.arange(48) % 2
        x[:, 1] = rng.integers(12, 19, len(x))
        y = np.column_stack([19 + 9 * x[:, 2], 600 + 150 * x[:, 0], 12 + 3 * x[:, 3]])
        g = np.arange(48) // 3
        a, b = predict(x, y, g, x[:1]), predict(x, y, g, x[:3])
        np.testing.assert_allclose(a, b[:1])
        for model in boost(x, y, weights(g)):
            saved = pack(model)

            def replay(row):
                value = saved["initial"]
                for tree in saved["trees"]:
                    while isinstance(tree, list):
                        i, threshold, left, right = tree
                        tree = left if row[i] <= np.float64(threshold) else right
                    value += tree
                return value
            np.testing.assert_allclose(model.predict(x), [replay(row) for row in x.astype("float32")])
