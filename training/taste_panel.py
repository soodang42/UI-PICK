"""Final, read-only HCB transfer check after selection on other development data.

Reproduces expert_appeal.py's two targets, measurement eligibility and baseline.
The candidate must already be frozen. Its single input is a stack of static RGB
captures. No HCB labels, identifiers or other models' scores enter the callback.
Only aggregate results leave this function. No fitting, caches, logs or writes.

The primary 'visual' target excludes equal visual ratings by the same reviewer.
'overall' retains those comparisons for the reviewer's separate blind choice.
Bootstrap units are whole briefs across stages, not votes. Reviewers can recur,
and this public corpus has been analyzed before. See expert_appeal.md for the
Contra Labs HCB attribution, static rendering limitations and scope of transfer.
"""

from collections import defaultdict
import csv
from hashlib import sha256
import json
import os
import sys

import numpy as np


DOMAINS = ("Desktop App", "Landing Pages")
BOOTSTRAPS, SEED = 5000, 70


def _brief(item):
    # designer.service keeps the different stages of the same brief together.
    return item["domain"] + item["prompt_id"].rsplit("_", 1)[1]


def _comparisons(items, ix, votes, ratings, roles):
    """designer.collect's two numeric targets without qualitative text or logging."""
    picks = defaultdict(set)
    for row in votes:
        if row["domain"] not in DOMAINS or row["user_core_skill"] not in roles:
            continue
        a, b = sorted((row["content_id_left"], row["content_id_right"]))
        if a not in ix or b not in ix:
            continue
        chosen = row["content_id_chosen"]
        if (a == b or chosen not in (a, b)
                or not items[a]["prompt_id"] == items[b]["prompt_id"] == row["prompt_id"]
                or not items[a]["domain"] == items[b]["domain"] == row["domain"]
                or items[chosen]["model_id"] != row["chosen_model"]):
            raise ValueError("Invalid within-brief comparison")
        picks[row["evaluator_id"], a, b].add(1 if chosen == a else -1)
    keys = {(row["prompt_id"], row["model_id"]): key for key, row in items.items()}
    appeal = {}
    for row in ratings:
        key = keys.get((row["prompt_id"], row["model_id"]))
        if (key in ix and row["user_core_skill"] in roles
                and row.get("record_type", "per_output") == "per_output"):
            appeal[key, row["evaluator_id"]] = float(row["visual_appeal"])
    pairs = []
    for (user, a, b), choices in sorted(picks.items()):
        if len(choices) != 1:
            continue
        gap = appeal.get((a, user), np.nan) - appeal.get((b, user), np.nan)
        if not np.isfinite(gap):
            raise ValueError("Expected paired visual ratings from the same reviewer")
        pairs.append((ix[a], ix[b], int(np.sign(gap)), next(iter(choices)), _brief(items[a])))
    if not pairs:
        raise ValueError("No eligible comparisons")
    return tuple(map(np.asarray, zip(*pairs)))


def _load():
    """Read only pinned public inputs and existing captures. Never execute UI code."""
    from training import designer_inputs as source
    from PIL import Image

    # Older script entry points adjust the search path, thread variables and
    # CSV parser limit. Leave the caller's settings intact, including on error.
    path = sys.path[:]
    env = {k: os.environ.get(k) for k in ("OPENBLAS_NUM_THREADS", "MKL_NUM_THREADS", "OMP_NUM_THREADS")}
    limit = csv.field_size_limit()
    try:
        from training.web_preference import web, score, REFERENCE
        items = source.designs()
        votes = source.rows("pairwise_comparisons")
        ratings = source.rows("scalar_feedback")
    finally:
        sys.path[:] = path
        for name, value in env.items():
            if value is None:
                os.environ.pop(name, None)
            else:
                os.environ[name] = value
        csv.field_size_limit(limit)

    model = web.OUTPUT.read_bytes()
    if sha256(model).hexdigest() != REFERENCE:
        raise ValueError("The published web-appeal.json baseline has changed")
    measures = json.loads((source.LOCAL / "measures.json").read_bytes())
    images, ix, seen = [], {}, {}
    for key in sorted(items):
        m = measures[key]
        if m["nodes"] < 3 or m["body"] < 1:
            continue
        with Image.open(source.LOCAL / "frames" / (key + ".png")) as frame:
            full = frame.convert("RGB")
            if web.features(np.asarray(full))[1] < .012:
                continue
            rgb = np.asarray(full.resize((160, 100), Image.Resampling.LANCZOS))
        digest = sha256(rgb.tobytes()).digest()
        group = _brief(items[key])
        if seen.setdefault(digest, group) != group:
            raise ValueError("Identical capture spans different briefs")
        ix[key] = len(images)
        images.append(rgb)
    pairs = _comparisons(items, ix, votes, ratings, source.ROLES)
    i, j, visual, _, groups = pairs
    desktop = np.char.startswith(groups, DOMAINS[0])
    if (len(images) != 152 or len(i) != 543 or len(set(zip(i, j))) != 221
            or np.count_nonzero(visual) != 318 or len(set(groups)) != 13
            or len(set(groups[visual != 0])) != 13 or len(set(groups[desktop])) != 7
            or desktop.sum() != 262 or np.count_nonzero(visual[desktop]) != 140):
        raise ValueError("HCB coverage differs from expert_appeal and studio_jury")
    x = np.stack([np.r_[web.features(rgb), web.details(rgb)] for rgb in images])
    baseline = score(json.loads(model), x)
    return np.stack(images), baseline, pairs


def _compare(scores, i, j, y, group):
    # Strict order on the original scores, half a point for exact ties.
    # Comparisons avoid subtraction overflow (including unsigned scores).
    a, b = scores[i], scores[j]
    order = (a > b).astype(int) - (a < b).astype(int)
    hits = .5 + .5 * order * y
    means = np.array([hits[group == g].mean() for g in np.unique(group)])
    return means, {
        "accuracy": float(hits.mean()), "mean": float(means.mean()),
        "median": float(np.median(means)), "winsAboveChance": int((means > .5).sum()),
        "predictionTies": int((order == 0).sum()),
    }


def _summary(baseline, candidate, i, j, y, groups):
    old, ref = _compare(baseline, i, j, y, groups)
    new, proposed = _compare(candidate, i, j, y, groups)
    diff = new - old
    draws = np.random.default_rng(SEED).choice(diff, (BOOTSTRAPS, len(diff))).mean(1)
    return {
        "n": len(y), "briefs": len(diff), "baseline": ref, "candidate": proposed,
        "gain": float(diff.mean()), "medianGain": float(np.median(diff)),
        "gain95": np.quantile(draws, [.025, .975]).tolist(),
        "wins": int((diff > 0).sum()), "ties": int((diff == 0).sum()),
        "losses": int((diff < 0).sum()),
    }


def _scores(x, n):
    v = np.asarray(x)
    if v.shape != (n,) or v.dtype.kind not in "iuf" or not np.isfinite(v).all():
        raise ValueError("Expected one finite real score per screen")
    return v


def evaluate(predict):
    """Call predict(uint8[152,100,160,3]) once. A higher score means preferred.

    Accuracy pools comparisons. Mean and median weight briefs equally. Gain
    and gain95 are the paired mean change and its 95% percentile interval,
    in proportions. Wins count briefs beating the baseline, excluding ties.
    """
    if not callable(predict):
        raise TypeError("A frozen pixel scoring callback is required")
    rgb, baseline, (i, j, visual, vote, groups) = _load()
    if rgb.shape != (152, 100, 160, 3) or rgb.dtype != np.uint8:
        raise ValueError("Unexpected RGB captures")
    baseline = _scores(baseline, len(rgb))
    candidate = _scores(predict(rgb), len(rgb))
    result = {
        "screens": len(rgb), "comparisons": len(i), "visualTies": int((visual == 0).sum()),
        "bootstrapDraws": BOOTSTRAPS, "bootstrapSeed": SEED,
    }
    for name, target in (("visual", visual), ("overall", vote)):
        def summarize(mask):
            return _summary(baseline, candidate, i[mask], j[mask], target[mask], groups[mask])

        eligible = target != 0
        row = summarize(eligible)
        row["domains"] = {
            domain: summarize(eligible & np.char.startswith(groups, domain)) for domain in DOMAINS
        }
        result[name] = row
    return result
