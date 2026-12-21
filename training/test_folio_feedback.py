"""Synthetic, in-memory ballots only. No downloads, prompts or local captures."""

from base64 import b64decode
from collections import Counter
from copy import deepcopy
from io import BytesIO
import unittest
from unittest.mock import patch

import numpy as np
from PIL import Image

from training import folio_feedback as f
from training.human_gate import Invalid


def png(level, compression=6):
    buffer = BytesIO()
    Image.new("RGB", (12, 24), (level, 20, 45)).save(buffer, "PNG", compress_level=compression)
    return buffer.getvalue()


def memory(pictures):
    files = {}
    for n, items in enumerate(pictures, 1):
        files[n, "request.txt"] = str(n).encode()
        for i, image in enumerate(items, 1):
            files[n, f"home-{i}.png"] = image
    return lambda n, name: files.get((n, name))


def ballot(source, choices, *, revision=1, session=1, rate=False, rounds=(1, 2)):
    key, groups = f.inventory(rounds, source, {})
    result, total = [], Counter()
    choices = iter(choices)
    serial = 0
    for request, items in groups.items():
        ids = [i["key"] for i in items]
        individual = ([dict(key=i, usable=True, reasons={"finish": "polished"}) for i in ids]
                      if rate else [])
        pairs, unanswered = [], dict(individual=[] if rate else ids, pairs=[])
        for index in range(0, len(ids), 2):
            if len(ids) == 1:
                break
            serial += 1
            row = dict(key=f"{serial:032x}", left=ids[index], right=ids[(index+1) % len(ids)])
            choice = next(choices)
            if choice is None:
                unanswered["pairs"].append(row)
            else:
                pairs.append(dict(row, choice=choice))
        summary = dict(originals=sum(1 + len(i["duplicates"]) for i in items), unique=len(ids),
                       rated=len(individual), usable=len(individual), needsWork=0,
                       unrated=len(ids)-len(individual), compared=len(pairs), uncompared=len(unanswered["pairs"]))
        summary.update({k: sum(p["choice"] == k for p in pairs) for k in f.CHOICES})
        total.update(summary)
        result.append(dict(requestKey=request, inventory=items, individual=individual, pairs=pairs,
                           unanswered=unanswered, summary=summary))
    status = ("empty" if not total["compared"] and not total["rated"] else
              "complete" if not total["unrated"] and not total["uncompared"] else "partial")
    return dict(schema="ui-pick.folio-vote.v1", key=key, responseId=f"{session:032x}",
                revision=revision, indexBase=1, groups=result, summary=dict(total), status=status)


class TestFeedback(unittest.TestCase):
    def setUp(self):
        self.src = memory([[png(10), png(20), png(30)], [png(40), png(50)]])

    def test_browser_sheet_key(self):
        # Pinned output of folio_vote.mjs makeVote for these synthetic 8x8 solids.
        red, green, blue = map(b64decode, [
            "iVBORw0KGgoAAAANSUhEUgAAAAgAAAAICAIAAABLbSncAAAAEklEQVR4nGP8z4AdMOEQH6QSAM1BAQ/oQeJvAAAAAElFTkSuQmCC",
            "iVBORw0KGgoAAAANSUhEUgAAAAgAAAAICAIAAABLbSncAAAAE0lEQVR4nGNkaGDACpiwCw9WCQBqCACQJ5at+QAAAABJRU5ErkJggg==",
            "iVBORw0KGgoAAAANSUhEUgAAAAgAAAAICAIAAABLbSncAAAAFElEQVR4nGNkYPjPgA0wYRUdtBIAy0MBD1YkjLoAAAAASUVORK5CYII=",
        ])
        files = {(1, "request.txt"): "  가\r\n하  ".encode(), (2, "request.txt"): "나".encode(),
                 (3, "request.txt"): "가\n하\n".encode(), (1, "home-1.png"): red,
                 (2, "home-1.png"): green, (3, "home-1.png"): red, (3, "home-5.png"): blue}
        source = lambda n, name: files.get((n, name))
        doc = ballot(source, ["both"], rate=True, rounds=(3, 2, 1))
        self.assertEqual(doc["key"], "f3ac051d71bcc13457580921d30da39b275e6948cfef5beb5e66b5a7f87b4c23")
        result = f.report([doc], source)
        self.assertEqual(result["individual"]["usable"], 3)
        self.assertEqual(result["pairs"]["both"], 1)
        self.assertEqual(result["pairs"]["unanswered"], 0)
        files[1, "request.txt"] = b"other"
        with self.assertRaises(Invalid):
            f.report([doc], source)

    def test_only_latest_revision_counts_even_when_choices_are_cleared(self):
        first = ballot(self.src, ["left", "right", "left"], rate=True)
        last = ballot(self.src, [None, None, None], revision=2)
        other = ballot(self.src, ["both", "neither", None], session=2)
        result = f.report([last, first, deepcopy(last), other], self.src)
        self.assertEqual((result["sessions"], result["olderRevisions"]), (2, 1))
        self.assertEqual((result["inputFiles"], result["duplicateExports"]), (4, 1))
        self.assertEqual(result["individual"]["rated"], 0)
        self.assertEqual(result["individual"]["unanswered"], 10)
        self.assertEqual(result["pairs"], dict(compared=2, left=0, right=0, both=1, neither=1,
                                               unanswered=4, excludedIdentical=0))
        self.assertEqual(result["validation"]["decisive"], 0)

    def test_group_holdout_uses_only_direct_comparisons(self):
        first = ballot(self.src, ["left", "right", "left"])
        second = ballot(self.src, ["left", None, "neither"], session=2, rate=True)
        with patch.object(f, "fit", wraps=f.fit) as fit:
            result = f.report([first, second], self.src)
        self.assertEqual(result["validation"]["status"], "evaluated")
        self.assertEqual(result["validation"]["decisive"], 4)
        self.assertEqual(result["individual"]["usable"], 5)
        self.assertEqual(result["individual"]["reasons"]["finish"]["polished"], 5)
        folds = [call.args[0] for call in fit.call_args_list]
        self.assertCountEqual([len(rows) for rows in folds], [1, 3])
        self.assertEqual(len({r[0] for r in folds[0]} & {r[0] for r in folds[1]}), 0)

    def test_pixel_matches_connect_transitively_even_if_middle_is_unrated(self):
        source = memory([[png(10), png(20)], [png(20), png(30)], [png(30, 0), png(40)]])
        doc = ballot(source, ["left", None, "left"], rounds=(1, 2, 3))
        result = f.report([doc], source)
        self.assertEqual(result["validation"], dict(status="insufficient_groups", decisive=2, connectedGroups=1))
        identical = memory([[png(15), png(15, 0)], [png(20)]])
        result = f.report([ballot(identical, ["right"])], identical)
        self.assertEqual(result["pairs"]["excludedIdentical"], 1)
        self.assertEqual(result["validation"]["decisive"], 0)

    def test_direction_ties_and_component_weighting(self):
        a, b = np.array([1.]), np.array([0.])
        rows = [("a", a, b, True), ("b", b, a, False)]
        self.assertEqual(f.validate_pairs(rows)["groupAgreement"], 1.)
        tied = f.validate_pairs([("a", a, a, True), ("b", b, b, False)])
        self.assertEqual((tied["predictedTies"], tied["pairAgreement"]), (2, .5))
        for original, repeated in zip(f.fit(rows), f.fit(rows + [rows[0]]*7)):
            np.testing.assert_allclose(original, repeated)

    def test_ratings_never_create_preferences(self):
        doc = ballot(self.src, [None, None, None], rate=True)
        doc["groups"][0]["individual"][0]["usable"] = False
        for summary in (doc["groups"][0]["summary"], doc["summary"]):
            summary["usable"] -= 1
            summary["needsWork"] += 1
        result = f.report([doc], self.src)
        self.assertEqual(result["individual"]["rated"], 5)
        self.assertEqual(result["individual"]["needsWork"], 1)
        self.assertEqual(result["pairs"]["compared"], 0)
        self.assertEqual(result["validation"]["decisive"], 0)

    def test_revision_conflicts_and_changed_pairs_are_rejected(self):
        doc = ballot(self.src, ["left", "right", "both"])
        other = ballot(self.src, ["right", "right", "both"])
        with self.assertRaises(Invalid):
            f.report([doc, other], self.src)
        other["revision"] = 2
        pair = other["groups"][0]["pairs"][0]
        pair["right"], pair["left"] = pair["left"], pair["right"]
        with self.assertRaises(Invalid):
            f.report([doc, other], self.src)

    def test_malformed_ballots_and_changed_capture_are_rejected(self):
        base = ballot(self.src, ["right", "left", "neither"], rate=True)
        changed = memory([[png(11), png(20), png(30)], [png(40), png(50)]])
        with self.assertRaises(Invalid):
            f.report([base], changed)
        for field in ("round", "inventory", "summary", "other", "self", "missing", "reason", "usable"):
            doc = deepcopy(base)
            group, second = doc["groups"]
            pair = group["pairs"][0]
            if field == "round":
                group["inventory"][0]["round"] = True
            if field == "inventory":
                group["inventory"][0]["index"] = 9
            if field == "summary":
                doc["summary"]["left"] = 999
            if field == "other":
                pair["left"] = second["inventory"][0]["key"]
            if field == "self":
                pair["right"] = pair["left"]
            if field == "missing":
                group["unanswered"]["individual"].append(pair["left"])
            if field == "reason":
                group["individual"][0]["reasons"]["finish"] = "free text"
            if field == "usable":
                group["individual"][0]["usable"] = 1
            with self.subTest(field=field), self.assertRaises(Invalid):
                f.report([doc], self.src)


if __name__ == "__main__":
    unittest.main()
