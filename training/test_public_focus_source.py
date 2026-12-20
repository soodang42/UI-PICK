"""Source selection and provenance. Synthetic CSVs, HTTP responses and tensors only."""

from contextlib import nullcontext
import csv
from email.message import Message
from hashlib import sha256
from importlib.util import module_from_spec, spec_from_file_location
import json
from pathlib import Path
import sys
from tempfile import TemporaryDirectory
from types import SimpleNamespace
import unittest
from unittest.mock import Mock, patch
from urllib.error import HTTPError

import numpy as np
import training


def isolated_source(root):
    # The normal training import chain reads model files. Load only the
    # source under test and replace its external dependencies in this scope.
    def digest(path):
        path = Path(path)
        if path.parent != root:
            raise AssertionError("Unexpected input outside fixture")
        return sha256(path.read_bytes()).hexdigest()

    focal = SimpleNamespace(
        encoder=SimpleNamespace(LOCAL=root, DIGEST="fixture-encoder"),
        stop=Mock(), digest=digest, np=np, transfer=Mock(side_effect=np.stack),
        base=SimpleNamespace(write=lambda obj, path: path.write_text(json.dumps(obj), encoding="utf8")),
    )
    modules = {
        "training.focal_data": focal,
        "training.sequence_fit": SimpleNamespace(torch=Mock()),
        "PIL": SimpleNamespace(Image=Mock()),
    }
    spec = spec_from_file_location("_isolated_focus", Path(__file__).with_name("public_focus_source.py"))
    source = module_from_spec(spec)
    with patch.dict(sys.modules, modules), patch.object(training, "focal_data", focal, create=True):
        spec.loader.exec_module(source)
    source.ROOT = root
    source.CACHE = root / "cache"
    source.__file__ = str(root / "method")
    Path(source.__file__).write_bytes(b"synthetic signature")
    source.build_opener = Mock(side_effect=AssertionError("No network in tests"))
    source.ThreadPoolExecutor = lambda **_: nullcontext(SimpleNamespace(map=map))
    source.print = Mock()
    return source


CC = "https://creativecommons.org/licenses/by/2.0/"
NAMES = [("a", "Cat"), ("b", "Apple"), ("c", "Bird"), ("z", "Person")]
FLAGS = ("IsOccluded", "IsTruncated", "IsInside", "IsDepiction", "IsGroupOf")


def sample(n, label="a", **overrides):
    uid = f"{n:016x}"
    credit = dict(
        ImageID=uid, Rotation="0.0", Subset="validation", License=CC,
        Author=f"Author {n}", Title=f"가상 자료, {n}",
        AuthorProfileURL=f"https://example.invalid/author/{n}",
        OriginalLandingURL=f"https://example.invalid/work/{n}", Extra="excluded",
    )
    box = dict(ImageID=uid, LabelName=label, Confidence="1", XMin=".1", XMax=".4",
               YMin=".2", YMax=".6", **dict.fromkeys(FLAGS, "0"))
    for key, value in overrides.items():
        if key not in credit and key not in box:
            raise AssertionError(key)
        for row in (credit, box):
            if key in row:
                row[key] = value
    return credit, box


class PublicFocus(unittest.TestCase):
    def setUp(self):
        tmp = TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.root = Path(tmp.name)
        self.s = isolated_source(self.root)

    def plan(self, records):
        credits, boxes = zip(*records)
        with (self.root / "names.csv").open("w", encoding="utf8", newline="") as f:
            csv.writer(f).writerows(NAMES)
        for file, rows in (("boxes.csv", boxes), ("licence.csv", credits)):
            with (self.root / file).open("w", encoding="utf8", newline="") as f:
                w = csv.DictWriter(f, fieldnames=rows[0])
                w.writeheader()
                w.writerows(rows)
        self.s.FILES = {file: self.s.digest(self.root / file) for file in self.s.FILES}
        return self.s.plan()

    def test_credit_is_exact_and_all_three_inputs_must_be_pinned(self):
        credit, box = sample(1)
        row, = self.plan([(credit, box)])
        self.assertEqual(row, dict(
            idx=credit["ImageID"], box=[.1, .2, .4, .6], label="Cat", family=0,
            credit={k: credit[k] for k in (
                "Author", "Title", "License", "AuthorProfileURL", "OriginalLandingURL"
            )},
        ))
        for name in ("boxes.csv", "licence.csv", "names.csv"):
            file = self.root / name
            original = file.read_bytes()
            file.write_bytes(original + b"\n")
            with self.subTest(name=name), self.assertRaisesRegex(ValueError, "pinned"):
                self.s.plan()
            file.write_bytes(original)

    def test_license_split_rotation_and_identity_filters(self):
        bad = [
            dict(Rotation="90.0"), dict(Subset="train"), dict(License=CC + "extra"),
            dict(Author=""), dict(AuthorProfileURL=""), dict(OriginalLandingURL=""),
            dict(ImageID="a" * 15), dict(ImageID="g" * 16), dict(ImageID="../path"),
        ]
        rows = self.plan([sample(1)] + [sample(i, **values) for i, values in enumerate(bad, 2)])
        self.assertEqual([r["idx"] for r in rows], [sample(1)[0]["ImageID"]])

    def test_single_unambiguous_box_and_area_bounds(self):
        bad = [{key: "1"} for key in FLAGS] + [
            dict(Confidence="0"), dict(LabelName="z"), dict(LabelName="unknown"),
            dict(XMin="-0.1"), dict(YMax="1.1"), dict(XMax=".1"), dict(YMin=".7"),
            dict(XMax="nan"), dict(YMin="-inf"),
            dict(XMin="0", XMax=".035", YMin="0", YMax="1"),
            dict(XMin="0", XMax=".84", YMin="0", YMax="1"),
        ]
        rows = self.plan([sample(1), sample(2), sample(2, "b"), sample(3), sample(3)] +
                         [sample(i, **values) for i, values in enumerate(bad, 4)])
        self.assertEqual([r["idx"] for r in rows], [sample(1)[0]["ImageID"]])
        with self.assertRaises(ValueError):
            self.plan([sample(1, YMax="not a number")])

    def test_family_round_robin_limit_and_global_author_dedup(self):
        records = [sample(1), sample(2), sample(3, "b"), sample(4, "c"),
                   sample(5, "b", AuthorProfileURL=sample(1)[0]["AuthorProfileURL"])]
        rows = self.plan(records)
        self.assertEqual(len(rows), 4)
        self.assertEqual(len({r["credit"]["AuthorProfileURL"] for r in rows}), 4)
        self.assertEqual([r["family"] for r in rows[:3]], [0, 2, 7])
        self.assertEqual(rows, self.plan(reversed(records)))
        self.s.LIMIT = 2
        self.assertEqual(self.s.plan(), rows[:2])

    def response(self, body=b"\xff\xd8", *, status=200, mime="image/jpeg", length=None):
        headers = Message()
        headers["Content-Type"] = mime
        if length is not None:
            headers["Content-Length"] = str(length)
        reply = Mock(headers=headers, status=status)
        reply.read.side_effect = lambda n: body[:n]
        self.s.build_opener = Mock()
        self.s.build_opener.return_value.open.return_value = nullcontext(reply)
        return reply

    def test_request_guard_host_timeout_and_redirect(self):
        row, = self.plan([sample(1)])
        for other in (dict(row, idx="../../img"), dict(row, credit={"License": "other"})):
            with self.assertRaises(ValueError):
                self.s.receive(other)
        self.s.build_opener.assert_not_called()
        self.response(status=302)
        with self.assertRaises(ValueError):
            self.s.receive(row)
        opener = self.s.build_opener
        guard, = opener.call_args.args
        with self.assertRaises(ValueError):
            guard.redirect_request(None, None, 302, "", {}, "https://example.invalid")
        req, = opener.return_value.open.call_args.args
        self.assertEqual(req.full_url, "https://open-images-dataset.s3.amazonaws.com/validation/"
                         + row["idx"] + ".jpg")
        self.assertEqual(opener.return_value.open.call_args.kwargs["timeout"], 12)

    def test_mime_signature_and_size_before_decode(self):
        row, = self.plan([sample(1)])
        n = self.s.MAX_BYTES
        self.assertEqual(n, 512 * 1024)
        reply = self.response(length=n + 1)
        self.assertEqual(self.s.receive(row), "oversize")
        reply.read.assert_not_called()
        for length in (None, 15, n):
            reply = self.response(b"x" * (n + 10), length=length)
            self.assertEqual(self.s.receive(row), "oversize")
            reply.read.assert_called_once_with(n + 1)
        for kwargs in (dict(body=b"invalid"), dict(mime="image/png"), dict(length="many")):
            self.response(**kwargs)
            with self.assertRaises(ValueError):
                self.s.receive(row)
        self.s.Image.open.assert_not_called()

    def test_dimension_limits_inclusive_and_jpeg_only(self):
        row, = self.plan([sample(1)])
        n = self.s.MAX_BYTES
        self.response(b"\xff\xd8" + b"x" * (n - 2), length=n)
        pic = Mock()
        self.s.Image.open.return_value = nullcontext(pic)
        for pic.size in ((96, 95), (2049, 2048)):
            self.assertEqual(self.s.receive(row), "size")
        pic.convert.assert_not_called()
        pic.size = (96, 2048)
        # Stop at the first operation after all envelope checks pass.
        pic.convert.side_effect = RuntimeError("accepted fixture")
        with self.assertRaisesRegex(RuntimeError, "accepted fixture"):
            self.s.receive(row)
        self.assertEqual(self.s.Image.open.call_args.kwargs["formats"], ("JPEG",))
        pic.convert.assert_called_once_with("RGB")

    def test_missing_connection_and_forbidden_are_distinct(self):
        row, = self.plan([sample(13)])
        self.response()
        self.s.build_opener.return_value.open.side_effect = [
            HTTPError("", 404, "", {}, None), TimeoutError(), HTTPError("", 403, "", {}, None),
        ]
        self.assertEqual(self.s.receive(row), "missing")
        self.assertEqual(self.s.receive(row), "connection")
        with self.assertRaises(HTTPError):
            self.s.receive(row)

    def test_cache_retains_source_slots_across_missing_items_and_invalidates_changes(self):
        s = self.s
        rows = self.plan([sample(1), sample(2, "b"), sample(3, "c", XMin=".25", YMax=".99")])

        def received(i):
            return np.full((2, 2, 3), i, np.uint8), np.array([i]), 100 + i, str(i) * 64

        s.receive = Mock(side_effect=[received(1), "missing", received(3)])
        s.collect(rows, 1)
        self.assertEqual(json.loads((s.CACHE / "sources.json").read_bytes()), rows)
        (path, items), = s.groups(rows)
        data = s.load(path, items)
        np.testing.assert_array_equal(data["indices"], [0, 2])
        np.testing.assert_array_equal(data["rect"], [rows[0]["box"], rows[2]["box"]])
        np.testing.assert_array_equal(data["category"], [0, 7])
        np.testing.assert_array_equal(data["size"], [101, 103])
        np.testing.assert_array_equal(data["x"][:, 0, 0, 0], [1, 3])
        np.testing.assert_array_equal(data["patch"][:, 0], [1, 3])
        with np.load(path, allow_pickle=False) as raw:
            np.testing.assert_array_equal(raw["sha"], ["1" * 64, "3" * 64])
            self.assertEqual(raw["source"].item(), s.asset_hash(rows))
        s.collect(rows, 1)
        self.assertEqual(s.receive.call_count, 3)
        s.focal.transfer.assert_called_once()
        changed = [dict(rows[0], credit=dict(rows[0]["credit"], Title="other")), *rows[1:]]
        with self.assertRaisesRegex(ValueError, "Changed subset"):
            s.collect(changed, 1)
        with self.assertRaisesRegex(ValueError, "provenance"):
            s.load(path, changed)
        with self.assertRaisesRegex(ValueError, "provenance"):
            s.load(path, rows[::-1])
        with patch.object(s.encoder, "DIGEST", "changed"), self.assertRaises(ValueError):
            s.load(path, rows)
        Path(s.__file__).write_bytes(b"changed fixture")
        with self.assertRaises(ValueError):
            s.load(path, rows)

    def test_batch_boundaries_and_unreliable_batch_never_commit(self):
        s = self.s
        rows = self.plan([sample(n) for n in range(35)])
        (first, part1), (last, part2) = s.groups(rows)
        self.assertNotEqual(first, last)
        self.assertEqual(part1, rows[:32])
        self.assertEqual(part2, rows[32:])
        s.receive = Mock(return_value="missing")
        with self.assertRaises(RuntimeError):
            s.collect(rows, 1)
        self.assertEqual(s.receive.call_count, 32)
        ok = (np.zeros((2, 2, 3)), np.zeros(1), 1, "0" * 64)
        s.receive = Mock(side_effect=["connection"] * 4 + [ok] * 28)
        with self.assertRaises(RuntimeError):
            s.collect(rows, 1)
        self.assertFalse(first.exists() or last.exists())
        s.focal.transfer.assert_not_called()

    def test_stop_signal_precedes_any_request(self):
        s = self.s
        row, = self.plan([sample(1)])
        s.stop.side_effect = SystemExit("stop")
        with self.assertRaises(SystemExit):
            s.receive(row)
        s.build_opener.assert_not_called()


if __name__ == "__main__":
    unittest.main()
