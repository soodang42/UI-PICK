"""Only synthetic images and anonymous fixture data, never real reviews."""

from hashlib import sha256
from io import BytesIO
from pathlib import Path
import unittest
from unittest.mock import Mock, patch

import numpy as np
from PIL import Image

from training import folio_preference as study
from training.human_gate import Invalid


def png(color):
    stream = BytesIO()
    Image.new("RGBA", (18, 32), color).save(stream, "PNG")
    return stream.getvalue()


def fixtures():
    manifest = dict(batch="fixtures", cases=[])
    feedback = dict(batch="fixtures", reviewer="synthetic", ratings=[])
    captures = []
    for n in range(10):
        captures.append(png((n, 50, 60)))
        row = dict(id=f"{n + 1:02d}", sha256=sha256(captures[-1]).hexdigest())
        manifest["cases"].append(dict(row, prompt=str(n)))
        feedback["ratings"].append(dict(row, usable=n % 2 == 1, reason=""))
    return manifest, feedback, captures


class StudyTests(unittest.TestCase):
    def test_verification_precedes_model(self):
        for failure in ("", "file", "hash", "response", "request", "duplicate"):
            with self.subTest(failure=failure):
                manifest, feedback, captures = fixtures()
                first = dict(pages=[dict(blocks=[])])
                if failure == "file":
                    captures[0] = png("white")
                if failure == "hash":
                    feedback["ratings"][0]["sha256"] = "1" * 64
                if failure == "duplicate":
                    manifest["cases"][-1]["prompt"] = "0"
                data = [manifest, feedback]
                for case in manifest["cases"]:
                    data.append(dict(idea="" if failure == "request" else case["prompt"], variants=[first]))
                    data.append([dict(v=None if failure == "response" else first)])
                with patch.object(study, "read", side_effect=data), patch.object(
                        Path, "read_bytes", side_effect=captures):
                    if failure:
                        with self.assertRaises(Invalid):
                            study.reviewed(Path("fake"))
                    else:
                        x, widths, labels = study.reviewed(Path("fake"))
                        self.assertEqual(x.shape, (10, len(study.FEATURES)))
                        self.assertEqual(widths.shape, (10, 1))
                        self.assertEqual(labels.dtype, bool)

    def test_whole_screen_and_alpha(self):
        white = study.features(study.screenshot(png((0, 0, 0, 0))))
        flat = Image.new("RGB", (180, 320), "white")
        np.testing.assert_array_equal(white, study.features(flat))
        self.assertTrue(np.isfinite(white).all())
        for y in (0, 319):
            change = flat.copy()
            change.paste("black", (0, y, 180, y + 1))
            f = study.features(change)
            self.assertEqual(f[-1], 1.)
            self.assertGreater(f[3], 0.)

    def test_training_uses_only_remaining_requests(self):
        x = np.arange(6, dtype=float)[:, None]
        y = x[:, 0] >= 3
        with patch.object(study, "fit", wraps=study.fit) as fit:
            result = study.leave_pairs(x, y)
        self.assertEqual(result, dict(pairs=9, wins=9, ties=0, agreement=1.))
        self.assertEqual(fit.call_count, 9)
        omitted = [set(range(6)) - set(call.args[0][:, 0]) for call in fit.call_args_list]
        self.assertCountEqual(omitted, [{i, j} for i in range(3) for j in range(3, 6)])
        self.assertEqual(study.leave_pairs(x[::-1], y[::-1]), result)

    def test_label_order_and_exact_tie_null(self):
        x = np.arange(6, dtype=float)[:, None]
        y = x[:, 0] >= 3
        oscore = study.score(study.fit(x, y), x)
        np.testing.assert_allclose(study.score(study.fit(x, ~y), x), -oscore, atol=1e-10)
        result = study.evaluate(np.zeros_like(x), x, y)
        self.assertEqual(result["screen"]["ties"], 9)
        self.assertEqual(result["screen"]["agreement"], .5)
        self.assertEqual(result["permutations"], 20)
        self.assertEqual(result["p"], 1.)
        self.assertFalse(result["independent_validation_candidate"])

    def test_rank_excludes_scrolled_captures_and_stabilizes_ties(self):
        folder = Mock()
        files = [Mock() for _ in range(3)]
        for path, name in zip(files, ["home-9.png", "home-2.png", "home-2-bottom.png"]):
            path.name = name
            path.read_bytes.return_value = png("white")
        folder.iterdir.return_value = files
        model = study.fit(np.ones((2, len(study.FEATURES))), np.array([True, False]))
        self.assertEqual(set(model), {"center", "scale", "coef"})
        rows = study.rank(folder, dict(model, features=list(study.FEATURES)))
        self.assertEqual([r["slot"] for r in rows], [2, 9])
        files[-1].read_bytes.assert_not_called()


if __name__ == "__main__":
    unittest.main()
