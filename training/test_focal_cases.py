"""Synthetic bounding boxes only. No files, images or training data required."""

import json
import unittest
from unittest.mock import mock_open, patch

from training import focal_cases as cases


def layer(x=50, y=40, w=200, h=100, *, kind="text", label="XX", **attrs):
    p = dict(x=x, y=y, w=w, h=h, size=0, align="l", radius=0, fill="none", end="none", icon="", paths=[])
    p.update(attrs)
    return dict(kind=kind, label=label, plane=p)


def photo(tile=0, **attrs):
    # Envelope sentinel for the metadata check. Never decoded.
    art = cases._JPEG + "/9j/" + "A" * 12 + "/9k="
    return layer(photo=f"art{tile + 1}", artwork=art, **attrs)


def payload(blocks, tile=0):
    return dict(
        idea="PRIVATE",
        project_id="PRIVATE",
        variants=[
            dict(
                title="PRIVATE",
                canvas=dict(height=600),
                pages=[
                    dict(blocks=blocks if i == tile else [layer()]),
                    dict(blocks=[photo(i)]),
                ],
            )
            for i in range(9)
        ],
    )


def extract(data):
    return cases._cases(json.loads(json.dumps(data), object_pairs_hook=cases._metadata))


class TestFocalCases(unittest.TestCase):
    def test_no_unrelated_cache_or_private_fields(self):
        for name in ("../after", "stamps-check", "trail", "", None, 1, ["ice"]):
            with self.subTest(name=name), patch.object(cases.Path, "open", side_effect=AssertionError):
                with self.assertRaises(ValueError):
                    cases.load(name)
        result = extract(payload([photo(7)], tile=7))
        self.assertEqual(result, [dict(tile=7, width=200, height=100, obstacles=[])])

    def test_skip_noncustom_or_nonfirst_page(self):
        data = payload([layer(photo="sea2"), layer(), layer(photo="daily1")])
        self.assertEqual(extract(data), [])

    def test_only_later_layers_clipped_to_display_rectangle(self):
        result = extract(
            payload(
                [
                    layer(fill="#aabbcc"),
                    photo(),
                    layer(0, 10, 100, 80, kind="button", fill="#111111", size=12),
                    layer(250, 40, 50, 70, fill="#111111"),
                    layer(200, 90, 100, 80, fill="#123456", end="#050505"),
                    layer(paths=["none|stroke"]),
                ]
            )
        )
        self.assertEqual(result[0]["obstacles"], [[0, 0, 0.25, 0.5, 1], [0.75, 0.5, 1, 1, 1]])

    def test_unfilled_caption_weight_alignment_and_icon(self):
        for align, start in (("l", 0), ("c", 0.5), ("r", 1)):
            text = layer(align=align, icon="star", size=20, label="AB가")
            (obs,) = extract(payload([photo(), text]))[0]["obstacles"]
            width = (0.59 * 2 + 0.94 + 1.6) * 20 / 200
            self.assertAlmostEqual(obs[0], start * (1 - width))
            self.assertAlmostEqual(obs[2] - obs[0], width)
            self.assertAlmostEqual(obs[1], 0.392)
            self.assertAlmostEqual(obs[3], 0.608)
            self.assertEqual(obs[-1], 0.35)

    def test_overlap_is_disjoint_even_for_foreground_caption(self):
        a = layer(50, 40, 80, 100, fill="#ffcc00", kind="button")
        b = layer(110, 40, 40, 100, fill="#000000")
        text = layer(label="가" * 20, size=20)
        for front in ([text, a, b], [b, text, a], [a, b, text, text]):
            obs = extract(payload([photo()] + front))[0]["obstacles"]
            for i, piece in enumerate(obs):
                self.assertTrue(0 <= piece[0] < piece[2] <= 1)
                self.assertTrue(0 <= piece[1] < piece[3] <= 1)
                for previous in obs[:i]:
                    self.assertIsNone(cases._intersect(previous, piece))
            area = sum((r - l) * (bottom - t) * w for l, t, r, bottom, w in obs)
            self.assertAlmostEqual(area, 0.5 + 0.5 * 0.216 * 0.35)

    def test_tiling_hole_and_fully_hidden_ink(self):
        box = (0, 0, 10, 10)
        pieces = list(cases._subtract(box, (1, 2, 8, 9)))
        self.assertEqual(len(pieces), 4)
        self.assertEqual(sum((r - l) * (b - t) for l, t, r, b in pieces), 51)
        panel = layer(50, 40, 100, 100, fill="#080808")
        obs = extract(payload([photo(), layer(size=14), panel]))[0]["obstacles"]
        self.assertEqual(obs, [[0, 0, 0.5, 1, 1]])

    def test_uncertainty_is_reported_without_image_or_text(self):
        for blocks in (
            [photo(1)],
            [layer(photo="art1")],
            [photo(technique="flat")],
            [photo(radius=50)],
            [photo(), layer(fill="#000000")],
            [photo(), layer(paths=["opaque|shape"])],
            [photo(), layer(end="#fefefe")],
        ):
            with self.assertWarns(UserWarning):
                self.assertEqual(extract(payload(blocks)), [])

    def test_reject_invalid_positions_and_missing_variants(self):
        for attrs in (dict(w=0), dict(h=True), dict(x=170), dict(y=510), dict(size=8)):
            with self.assertRaises(ValueError):
                extract(payload([photo(**attrs)]))
        with self.assertRaises(ValueError):
            extract(dict(variants=[]))

    def test_bounded_local_reader_and_neutral_error(self):
        path = cases._ROOT / ".local" / "glass" / "plate-ice" / "result.json"
        data = json.dumps(payload([photo()])).encode()
        with (
            patch.object(cases.Path, "resolve", return_value=path),
            patch.object(cases.Path, "is_file", return_value=True),
        ):
            with patch.object(cases.Path, "open", mock_open(read_data=data)) as opened:
                self.assertEqual(len(cases.load("ice")), 1)
                opened().read.assert_called_once_with(cases._LIMIT + 1)
            for bad in (b'{"PRIVATE"', b'{"variants": [],"variants": []}', b"x" * (cases._LIMIT + 1)):
                with patch.object(cases.Path, "open", mock_open(read_data=bad)):
                    with self.assertRaisesRegex(
                        ValueError, "^Unavailable or invalid commission geometry$"
                    ):
                        cases.load("ice")
            with patch.object(cases.Path, "open", side_effect=AssertionError):
                with self.assertRaises(ValueError):
                    cases.load("after")


if __name__ == "__main__":
    unittest.main()
