"""Numerical candidate descriptors. No training examples or design templates."""

import math
from functools import lru_cache
from pathlib import Path
import json


def fields(sketch, proposal):
    x, y, w, h, tx, ty, tw, ax, ay, aw = proposal
    l, t, W, H = (min(max(0, n), 540) for n in sketch.focus)
    u, v, font = (min(max(0, n), 540) for n in sketch.typeBox)
    font = max(24, min(62, font))

    def image(a, b, c, d):
        return a / 360.0, b / 540.0, (a + c) / 360.0, (b + d) / 540.0

    picture = image(x, y, w, h)
    lead = image(tx, ty, tw, font)
    action = image(ax, ay, aw, 52)
    observed = image(l, t, W, H)
    heading = image(u, v, 0, font)

    def center(box):
        a, b, c, d = box
        return (a + c) / 2, (b + d) / 2

    def signature(box):
        a, b, c, d = box
        mx, my = center(box)
        return [
            a,
            b,
            c,
            d,
            mx,
            my,
            c - a,
            d - b,
            abs(mx - 0.5),
            min(a, 1 - c),
            min(b, 1 - d),
            max(0.0, c - a) * (d - b),
        ]

    def compare(a, b):
        cx, cy = center(a)
        dx, dy = center(b)
        diff = [x - y for x, y in zip(a, b)]
        w = min(a[2], b[2]) - max(a[0], b[0])
        h = min(a[3], b[3]) - max(a[1], b[1])
        common = max(0.0, w) * max(0.0, h)
        return [
            *diff,
            *map(abs, diff),
            cx - dx,
            cy - dy,
            abs(cx - dx),
            abs(cy - dy),
            w,
            h,
            abs(w),
            abs(h),
            common,
            float(w > 0 and h > 0),
            float(a[3] <= b[1]),
            float(b[3] <= a[1]),
            float(a[0] <= dx <= a[2] and a[1] <= dy <= a[3]),
            min(abs(cx - dx), abs(diff[0]), abs(diff[2])),
        ]

    values = []
    for box in (picture, lead, action, observed, heading):
        values.extend(signature(box))
    for a, b in (
        (observed, picture),
        (heading, lead),
        (picture, lead),
        (picture, action),
        (lead, action),
        (observed, action),
        (heading, action),
        (observed, lead),
    ):
        values.extend(compare(a, b))
    return values


def predict(x, p):
    z = [max(-5.0, min(5.0, (a - b) / s)) for a, b, s in zip(x, p["center"], p["scale"], strict=True)]
    for j, (weights, bias) in enumerate(p["layers"]):
        if j:
            z = [max(0.0, v) for v in z]
        z = [
            b + sum(t * v for t, v in zip(row, z, strict=True))
            for row, b in zip(weights, bias, strict=True)
        ]
    if not math.isfinite(z[0]):
        raise ValueError("Non-finite score")
    return z[0]


@lru_cache(maxsize=1)
def model():
    path = Path(__file__).with_suffix(".json")
    if not path.is_file():
        return None
    item = json.loads(path.read_bytes())
    if item.get("schema") != "placement-v1" or item.get("review", {}).get("eligible") is not True:
        raise ValueError("Unverified placement estimator")
    return item["net"]


def alternatives(sketch, candidates, winner):
    """Score nearby alternatives for a whole-deck comparison."""
    p = model()
    if not p or len(candidates) < 2:
        return []

    def evaluate(item):
        baseline, row = item
        score = predict(fields(sketch, row), p)
        return baseline + p["strength"] * min(2.0, max(-2.0, score))

    reference = evaluate(winner)
    better = []
    for item in candidates:
        if item[1] != winner[1] and item[0] >= winner[0] - 0.32:
            gain = evaluate(item) - reference
            if gain > 0:
                better.append((gain, item[1]))
    return sorted(better, reverse=True)
