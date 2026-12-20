"""Offline experiment on repeated, localized human requests for the same edit.

Only public UICrit rows joined to Screen Annotation's training split qualify.
Neither screen identifiers nor comments, coordinates, tasks or weights leave
the process. No access to either official validation or test annotations.
"""

import os

for key in ("MKL_NUM_THREADS", "OPENBLAS_NUM_THREADS", "BLIS_NUM_THREADS", "OMP_NUM_THREADS"):
    os.environ[key] = "1"

import ast
from collections import Counter, defaultdict
import csv
from hashlib import sha256
import json
from pathlib import Path
import re
import sys

sys.path.insert(0, str(Path(__file__).resolve().parent))
import mobile_review as review


TRAIN = review.ROOT / ".local/screenai/train.csv"
# Freeze the feasibility rule before inspecting repeated-correction counts.
MIN_SCREENS, MIN_FAMILIES, FAMILY_SUPPORT = 50, 5, 5
MIN_EDITS, EDIT_SUPPORT = 2, 15
MIN_IOU = 0.30

# A task is used to group screens for validation, never as a model feature.
# Combine the task descriptions of a screen so all its reports stay together.
TASK_FAMILIES = {
    "account": r"\b(?:login|log in|sign in|sign up|signin|signup|register|profile|account|password)\b",
    "commerce": r"\b(?:price|shop\w*|basket|order\w*|pay\w*|buy|cart|coupon\w*|checkout|purchase\w*|sale)\b",
    "place": r"\b(?:map|directions?|address|location|routes?|nearby|trips?|destinations?|hotels?|flights?)\b",
    "media": r"\b(?:read\w*|articles?|books?|videos?|watch\w*|games?|play\w*|music|songs?|news|photos?|images?)\b",
    "communication": r"\b(?:send\w*|chat\w*|social|message\w*|post\w*|comment\w*|email\w*|friends?|share\w*)\b",
    "search": r"\b(?:search\w*|browse\w*|find\w*|filters?|explore\w*)\b",
    "settings": r"\b(?:set|settings?|configur\w*|choos\w*|select\w*|preferences?|adjust\w*|enable|chang\w*)\b",
    "authoring": r"\b(?:creat\w*|add\w*|edit\w*|updat\w*|make|sav\w*|delete\w*)\b",
    "view": r"\b(?:view\w*|check\w*|look\w*|display\w*|details?|see)\b",
}

# Directional correction cues only in the remedy clause. Do not conflate
# "already too small" in the description with a request to shrink it.
EDITS = {
    "enlarge": r"\b(?:enlarg\w*|bigger|larger|increas\w*.{0,30}?\b(?:font size|text size|button size|icon size|size|width|height))\b",
    "shrink": r"\b(?:shrink\w*|smaller|narrower|(?:decreas|reduc)\w*.{0,30}?\b(?:font size|text size|button size|icon size|size|width|height))\b",
    "contrast": r"\b(?:(?:increas|improv|enhanc|rais|boost)\w*.{0,28}?contrast|(?:greater|more|better|higher|stronger|high)[ -]contrast)\b",
    "align": r"\b(?:align|realign|re-align|cent(?:er|re)|line up|justify|aligned|cent(?:er|re)d)\b",
    "spaceOut": r"\b(?:(?:add\w*|more|extra|additional|increas\w*|widen\w*|expand\w*).{0,25}?|(?:larger|bigger) )\b(?:spacing|padding|white ?space|space|gaps?|margins?)\b",
    "tighten": r"\b(?:less|smaller|narrower|decreas\w*|reduc\w*|remov\w*).{0,25}?\b(?:spacing|padding|white ?space|space|gaps?|margins?)\b",
    "addLabel": r"\b(?:add\w*|includ\w*|insert\w*|provid\w*).{0,25}?\b(?:labels?|text|captions?|descriptions?|placeholders?|hints?)\b",
}
CONFLICTS = (("enlarge", "shrink"), ("spaceOut", "tighten"))


def action_tags(remedy):
    tags = set()
    for clause in re.split(r"[.;!\n]", remedy.lower()):
        if re.search(r"\b(?:avoid|never|not|without|instead of|rather than)\b|n't\b", clause):
            continue
        # Explicit spacing phrases take precedence over bare size adjectives.
        plain = re.sub(
            r"\b(?:bigger|larger|smaller|narrower) (?:spacing|padding|space|gaps?|margins?)\b",
            "",
            clause,
        )
        for name, pattern in EDITS.items():
            if re.search(pattern, plain if name in ("enlarge", "shrink") else clause):
                tags.add(name)
    return tags


def task_group(tasks):
    text = " ".join(sorted(tasks))
    return next((k for k, pattern in TASK_FAMILIES.items() if re.search(pattern, text)), "other")


def training_boxes():
    with TRAIN.open(encoding="utf-8-sig", newline="") as f:
        for r in csv.DictReader(f):
            raw = {
                (tag, *map(int, coords))
                for token, *coords in review.BOX.findall(r["screen_annotation"])
                if (tag := review.TAGS.get(token))
            }
            boxes = tuple(
                sorted(
                    (k, l, rgt, t, b)
                    for k, l, rgt, t, b in raw
                    if rgt - l >= 20
                    and b - t >= 10
                    and not (k == "image" and ("icon", l, rgt, t, b) in raw)
                )
            )
            if boxes:
                yield r["screen_id"], boxes


def locate(note, boxes, stats):
    marks = re.findall(r"Bounding Box:\s*\[([^]]+)\]", note)
    if len(marks) != 1:
        return None
    l, t, r, b = map(float, marks[0].split(","))
    if not (0 <= l < r <= 1 and 0 <= t < b <= 1 and (r - l) * (b - t) <= 0.5):
        return None
    parts = re.split(r"\bto fix\b", note.split("Bounding Box")[0], maxsplit=1, flags=re.I)
    if len(parts) != 2 or not re.search(r"\bin the current design\b", parts[0], re.I):
        return None
    stats["locatable"] += 1
    scores = [review.iou((999 * l, 999 * r, 999 * t, 999 * b), box) for box in boxes]
    best = max(scores)
    if best < MIN_IOU or scores.count(best) != 1:
        return None
    stats["matched"] += 1
    return scores.index(best), action_tags(parts[1])


def gather():
    # The screen ID alone is checked before reading any report fields.
    layouts = dict(training_boxes())
    comments, tasks = defaultdict(dict), defaultdict(set)
    stats = Counter()
    with review.SOURCE.open(encoding="utf-8-sig", newline="") as f:
        for r in csv.DictReader(f):
            uid = r["rico_id"]
            if uid not in layouts:
                continue
            stats["joinedRows"] += 1
            notes, origins = (ast.literal_eval(r[k]) for k in ("comments", "comments_source"))
            if len(notes) != len(origins):
                stats["ambiguousRows"] += 1
                continue
            human = [v for v, a in zip(notes, origins) if a == "human" and isinstance(v, str)]
            if not human:
                continue
            # Keep one copy of a repeated set of notes, ignoring their order.
            key = frozenset(" ".join(v.casefold().split()) for v in human)
            if key in comments[uid]:
                stats["duplicateRows"] += 1
                continue
            comments[uid][key] = human
            tasks[uid].add(" ".join(r["task"].casefold().split()))
    samples = []
    for uid, reports in comments.items():
        if len(reports) < 2:
            continue
        boxes = layouts[uid]
        stats["eligibleRows"] += len(reports)
        # A repeated observation or action in one row still counts once.
        region_rows, votes = defaultdict(set), defaultdict(lambda: defaultdict(set))
        seen_text = set()
        for row_id, notes in enumerate(reports.values()):
            for note in notes:
                stats["humanNotes"] += 1
                normalized = " ".join(note.split("Bounding Box")[0].casefold().split())
                if normalized in seen_text:
                    stats["copiedNotes"] += 1
                    continue
                seen_text.add(normalized)
                match = locate(note, boxes, stats)
                if match is None:
                    continue
                idx, tags = match
                region_rows[idx].add(row_id)
                if tags:
                    stats["withDirection"] += 1
                for key in tags:
                    votes[idx][key].add(row_id)
        # A contradictory direction cannot count as a positive or a negative.
        exclude, once, repeat = set(), set(), set()
        for idx, counts in votes.items():
            for a, b in CONFLICTS:
                if counts.get(a) and counts.get(b):
                    exclude.update(((idx, a), (idx, b)))
            for key, sources in counts.items():
                if (idx, key) not in exclude:
                    once.add((idx, key))
                    if len(sources) >= 2:
                        repeat.add((idx, key))
        stats["repeatedLocationScreens"] += int(any(len(rows) >= 2 for rows in region_rows.values()))
        stats["conflictingPairs"] += len(exclude) // 2
        stats["onceOrMorePairs"] += len(once)
        stats["repeatPairs"] += len(repeat)
        samples.append((task_group(tasks[uid]), boxes, repeat, exclude, once))
    return samples, stats


def group_folds(samples):
    """Leave one task family out; withhold exact geometry copies from fitting."""
    for topic in sorted({s[0] for s in samples}):
        dev = [s for s in samples if s[0] == topic]
        seen = {s[1] for s in dev}
        train = [s for s in samples if s[0] != topic and s[1] not in seen]
        if not train or set(s[1] for s in train) & seen:
            raise ValueError("Invalid grouped training fold")
        yield topic, train, dev


def assess(samples, stats):
    positive, one, repeated = (Counter() for _ in range(3))
    for topic, _, labels, _, once in samples:
        if not labels <= once:
            raise ValueError("Repeated edits must be observed at least once")
        positive[topic] += int(bool(labels))
        one.update({key for _, key in once})
        repeated.update({key for _, key in labels})
    folds = {}
    for key, train, dev in group_folds(samples):
        folds[key] = [len(train), sum(bool(s[2]) for s in train), len(dev), sum(bool(s[2]) for s in dev)]
    if sum(vals[2] for vals in folds.values()) != len(samples):
        raise ValueError("Each screen must belong to exactly one validation fold")
    result = {
        "counts": dict(stats, eligibleScreens=len(samples), positiveScreens=sum(positive.values())),
        "foldsTrainTotalPositiveDevTotalPositive": folds,
        "edits": {k: [one[k], repeated[k]] for k in EDITS},
        "evidence": {
            "screens": sum(positive.values()) >= MIN_SCREENS,
            "families": sum(n >= FAMILY_SUPPORT for n in positive.values()) >= MIN_FAMILIES,
            "edits": sum(n >= EDIT_SUPPORT for n in repeated.values()) >= MIN_EDITS,
        },
        "trainSHA256": sha256(TRAIN.read_bytes()).hexdigest(),
        "uicritSHA256": sha256(review.SOURCE.read_bytes()).hexdigest(),
    }
    print(json.dumps(result, sort_keys=True, indent=2))
    return all(result["evidence"].values())


def main():
    samples, stats = gather()
    if not assess(samples, stats):
        print("Insufficient repeated corrections. No fitting or export.")
        return
    print("Eligible for grouped training.")


if __name__ == "__main__":
    main()
