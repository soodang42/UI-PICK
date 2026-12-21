"""Portable numeric decoder for a learned distribution of title and action sizes.

Nothing in this module chooses text, colors, icons, content, page types or
an illustration. A consumer may only use it for unlocked alternatives.
"""

import math
from itertools import combinations
from statistics import median


def vector(focus, type_box):
    x, y, w, h = focus
    a, b, font = type_box
    l, t, p, q = x / 360, y / 540, w / 360, h / 540
    u, v, f = a / 360, b / 540, font / 540
    return [
        l,
        t,
        p,
        q,
        u,
        v,
        f,
        1 - l - p,
        1 - t - q,
        u - l,
        v - t,
        l + p - u,
        t + q - v - f,
        l + p * 0.5 - u,
        t + q * 0.5 - v,
        float(x <= a <= x + w and y <= b <= y + h),
        float(b + font <= y),
        float(b >= y + h),
        float(a <= x),
        abs(u - l),
        abs(v - t),
    ]


def predict(focus, type_box, model):
    x = vector(focus, type_box)
    z = [max(-4.0, min(4.0, (v - m) / s)) for v, m, s in zip(x, model["mean"], model["sd"], strict=True)]
    cloud = []
    for params in model["runs"]:
        a = z
        for j, (weights, bias) in enumerate(params):
            a = [
                b + sum(u * v for u, v in zip(row, a, strict=True))
                for row, b in zip(weights, bias, strict=True)
            ]
            if j + 1 < len(params):
                a = [math.tanh(v) for v in a]
        if len(a) % 4 or not all(map(math.isfinite, a)):
            raise ValueError("Invalid location prediction")
        values = [0.5 + 0.5 * math.tanh(0.5 * v) for v in a]
        cloud.extend(tuple(values[i : i + 4]) for i in range(0, len(values), 4))
    return cloud


def observable(row):
    return row[6] / 360, (row[7] + row[9] * 0.5) / 360, (row[8] + 26) / 540, row[9] / 360


def proposal(row, font, candidate):
    # Preserve every planned origin except the action itself. All bounds
    # match the planner's public coordinate validation.
    x, y, w, h, tx, ty, _, _, _, _ = row
    tw, cx, cy, aw = candidate
    if tx > 238:
        return None
    width = min(316, 338 - tx, max(100, round(tw * 360)))
    a = min(320, max(68, round(aw * 360)))
    ax = min(342 - a, max(18, round(cx * 360 - a * 0.5)))
    ay = min(470, max(10, round(cy * 540 - 26)))
    if min(tx + width, ax + a) > max(tx, ax) and ty + max(24, min(62, font)) + 12 > ay and ay + 64 > ty:
        return None
    return (x, y, w, h, tx, ty, width, ax, ay, a)


def distance(a, b):
    return sum(abs(x - y) for x, y in zip(a, b, strict=True)) * 0.25


def options(row, sketch, cloud):
    if not cloud:
        return []
    current = observable(row)
    targets = [tuple(map(median, zip(*cloud, strict=True))), *cloud]

    def risk(pred):
        return sum(distance(pred, ref) for ref in cloud) / len(cloud)

    original = risk(current)
    candidates = {}
    for v in targets:
        draft = proposal(row, sketch.typeBox[2], v)
        if draft is None or draft == row or draft in candidates:
            continue
        predicted = observable(draft)
        gain = original - risk(predicted)
        if gain > 0.005:
            candidates[draft] = gain
    return sorted(((gain, r) for r, gain in candidates.items()), reverse=True)[:3]


def diversity(sketches, rows, signature):
    records = []
    for s, row in zip(sketches, rows, strict=True):
        if (s.art or "").strip().lower() not in ("", "none", "없음"):
            records.append(row)
    if len(records) < 2:
        return ()
    out = []
    for project in (signature, observable, lambda r: observable(r)[1:]):
        points = list(map(project, records))
        d = [math.dist(a, b) for a, b in combinations(points, 2)]
        out.extend((min(d), median(d), len(set(points))))
    return tuple(out)


def shortlist(sketches, baseline, alternatives, signature):
    # Return only complete decks. Preserve spatial diversity of the action
    # separately, even if all pictures already have different shapes.
    paths = [(0.0, [])]
    for i, (row, extra) in enumerate(zip(baseline, alternatives, strict=True), 1):
        cutoff = i % 3 == 0 or i == len(baseline)
        floor = diversity(sketches[:i], baseline[:i], signature) if cutoff else ()
        choices = []
        for gain, plan in paths:
            for boost, proposal0 in [(0.0, row), *extra]:
                new = plan + [proposal0]
                if floor:
                    scores = diversity(sketches[:i], new, signature)
                    if any(a < b for a, b in zip(scores, floor, strict=True)):
                        continue
                choices.append((gain + boost, new))
        paths = sorted(choices, reverse=True)[:10]
        if not any(s == 0.0 for s, _ in paths):
            paths.append((0.0, baseline[:i]))
    return paths[0][1]
