"""No corpus, weights, captures or files. Run python -B -m training.test_taste_panel."""

from contextlib import redirect_stdout
from io import StringIO
import json
import unittest
from unittest.mock import patch

import numpy as np

from training import taste_panel as panel


def _synthetic():
    rgb = np.zeros((152, 100, 160, 3), dtype=np.uint8)
    rgb[:, 0, 0, 0] = np.arange(152)
    brief = np.r_[np.arange(262) % 7, 7 + np.arange(281) % 6]
    groups = np.array([panel.DOMAINS[int(b >= 7)] + "_private_" + str(b) for b in brief])
    i = 2 * brief
    j = i + 1
    vote = -np.ones(len(i), dtype=int)
    visual = np.r_[np.ones(140), np.zeros(122), np.ones(178), np.zeros(103)]
    return rgb, np.arange(152), (i, j, visual, vote, groups)


class TestPanel(unittest.TestCase):
    def test_callback_required_before_loading(self):
        with patch.object(panel, "_load") as load:
            for invalid in (None, [], 1):
                with self.assertRaises(TypeError):
                    panel.evaluate(invalid)
            load.assert_not_called()

    def test_repeated_and_reversed_votes(self):
        meta = dict(prompt_id="stage_design", domain="Desktop App")
        items = {k: dict(meta, model_id=k) for k in "ab"}

        def comparison(person, chosen, left="a", right="b"):
            return dict(meta, user_core_skill="role", evaluator_id=person,
                        content_id_left=left, content_id_right=right,
                        content_id_chosen=chosen, chosen_model=chosen)

        votes = [comparison(0, "a"), comparison(0, "a", "b", "a"),
                 comparison(1, "b"), comparison(1, "a"), comparison(2, "b")]
        ratings = [dict(meta, user_core_skill="role", evaluator_id=p,
                        model_id=k, visual_appeal=v)
                   for p, k, v in [(0, "a", 1), (0, "b", 3), (2, "a", 4), (2, "b", 4)]]
        i, j, appearance, choice, g = panel._comparisons(
            items, {"a": 0, "b": 1}, votes, ratings, {"role"})
        np.testing.assert_array_equal(i, [0, 0])
        np.testing.assert_array_equal(j, [1, 1])
        np.testing.assert_array_equal(appearance, [-1, 0])
        np.testing.assert_array_equal(choice, [1, -1])
        self.assertEqual(len(set(g)), 1)
        with self.assertRaises(ValueError):
            panel._comparisons(items, {"a": 0, "b": 1}, votes, ratings[:-1], {"role"})

    def test_exactly_one_call_only_aggregates(self):
        calls = []

        def predict(rgb):
            calls.append((rgb.shape, rgb.dtype))
            return 255 - rgb[:, 0, 0, 0]  # unsigned, higher for the first in every pair

        output = StringIO()
        with patch.object(panel, "_load", return_value=_synthetic()), redirect_stdout(output):
            result = panel.evaluate(predict)
        self.assertEqual(output.getvalue(), "")
        self.assertEqual(calls, [((152, 100, 160, 3), np.uint8)])
        self.assertNotIn("_private_", json.dumps(result, allow_nan=False))
        self.assertEqual(result["visualTies"], 225)
        for name, size, gain, wins in [("visual", 318, 1, 13), ("overall", 543, -1, 0)]:
            row = result[name]
            self.assertEqual((row["n"], row["briefs"]), (size, 13))
            self.assertEqual(row["gain95"], [gain, gain])
            self.assertEqual((row["wins"], row["losses"], row["ties"]), (wins, 13-wins, 0))
        desktop, landing = panel.DOMAINS
        self.assertEqual(result["visual"]["domains"][desktop]["n"], 140)
        self.assertEqual(result["visual"]["domains"][landing]["n"], 178)
        self.assertEqual(result["overall"]["domains"][desktop]["briefs"], 7)
        self.assertEqual(result["overall"]["domains"][landing]["briefs"], 6)

    def test_tie_credit_and_equal_brief_weight(self):
        i, j = np.zeros(6, int), np.ones(6, int)
        human = np.array([1, 1, 1, 1, -1, -1])
        group = np.array([0, 0, 0, 0, 1, 2])
        arguments = (np.array([0., 0.]), np.array([2., 1.]), i, j, human, group)
        row = panel._summary(*arguments)
        self.assertEqual(row, panel._summary(*arguments))
        self.assertEqual(row["baseline"]["predictionTies"], 6)
        self.assertEqual(row["baseline"]["accuracy"], .5)
        self.assertEqual(row["candidate"]["accuracy"], 4/6)
        self.assertEqual(row["candidate"]["mean"], 1/3)
        self.assertEqual(row["candidate"]["median"], 0)
        self.assertAlmostEqual(row["gain"], -1/6)
        self.assertEqual(row["gain95"], [-.5, .5])
        self.assertEqual((row["wins"], row["losses"], row["ties"]), (1, 2, 0))

    def test_invalid_predictions_and_identical_models(self):
        with patch.object(panel, "_load", return_value=_synthetic()):
            for bad in [np.zeros((152, 1)), np.ones(151), np.ones(152, dtype=bool),
                        np.full(152, np.inf), np.full(152, np.nan), None]:
                with self.assertRaises(ValueError):
                    panel.evaluate(lambda x: bad)
            row = panel.evaluate(lambda rgb: rgb[:, 0, 0, 0])["overall"]
        self.assertEqual(row["gain95"], [0., 0.])
        self.assertEqual(row["ties"], 13)


if __name__ == "__main__":
    unittest.main()
