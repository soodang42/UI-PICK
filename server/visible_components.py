"""Rank already sampled, compatible component hints by observable variation.

Only numbers and category comparisons are used here. Nothing paints a UI or
edits the response. The ranker has no knowledge of the subject or user text.
"""

from functools import lru_cache
from pathlib import Path
from . import choice_energy as energy
import json
import math


@lru_cache(maxsize=1)
def read():
    path = Path(__file__).with_suffix(".json")
    if not path.is_file():
        return None
    try:
        obj = json.loads(path.read_bytes())
        if (
            obj.get("version") != 1
            or obj.get("approved") is not True
            or obj["base"] != energy.data.BASE
            or len(obj["weights"]) != 3
        ):
            return None
        rows = obj["weights"]
        if not all(
            len(row) == 18 and all(0 <= w < 3 and math.isfinite(w) for w in row) and 0 < sum(row) < 4
            for row in rows
        ):
            return None
        return tuple(tuple((i, w) for i, w in enumerate(row) if w > 0) for row in rows)
    except (ValueError, KeyError, OSError, TypeError, AttributeError):
        return None


def collapse(r, p):
    """Project the hints common to the planner and the drawing request."""
    return (
        p["nav"],
        p["display"],
        p["bar"],
        p["active"],
        round((r[12] + p["inset"]) / 2),
        p["tabSize"],
        p["button"],
        p["icon"] != "none",
        p["height"],
        p["label"],
        min(p["height"] // 2, round((r[11] + p["round"]) / 2)),
        max(24, min(62, r[4])),
        p["weight"],
        p["body"],
        p["align"],
        p["bodyAlign"],
        r[9],
    )


def delta(a, b):
    return (
        a[0] != b[0],
        (a[1] == "text") != (b[1] == "text"),
        (a[1] == "both") != (b[1] == "both"),
        a[2] != b[2],
        a[3] != b[3],
        min(1.0, abs(a[4] - b[4]) / 24),
        min(1.0, abs(a[5] - b[5]) / 3),
        a[6] != b[6],
        a[7] != b[7],
        min(1.0, abs(a[8] - b[8]) / 14),
        min(1.0, abs(a[9] - b[9]) / 3),
        min(1.0, abs(a[10] - b[10]) / 30),
        min(1.0, abs(a[11] - b[11]) / 36),
        min(1.0, abs(a[12] - b[12]) / 200),
        min(1.0, abs(a[13] - b[13]) / 4),
        a[14] != b[14],
        a[15] != b[15],
        min(1.0, abs(a[16] - b[16]) / 240),
    )


def measure(first, second, weights):
    raw = delta(first, second)
    return sum(min(1.0, sum(w * raw[i] for i, w in component)) for component in weights) / 3.0


def summary(rows, profiles, distance):
    """Every leading group, including short and nonstandard group sizes."""
    closest = float("inf")
    total = 0.0
    buttons, menus, typography = set(), set(), set()
    entries = []
    report = []
    for r, p in zip(rows, profiles, strict=True):
        a = collapse(r, p)
        buttons.add(a[6:8])
        menus.add(a[:4])
        typography.add((a[11], a[12], a[14], a[15]))
        for b in entries:
            v = distance(a, b)
            closest = min(closest, v)
            total += v
        n = len(entries)
        if n:
            report.append(
                (closest, total * 2 / (n * (n + 1)), len(buttons), len(menus), len(typography))
            )
        entries.append(a)
    return report


def retains(candidate, floor):
    return all(
        x >= y - 1.0e-12
        for now, prior in zip(candidate, floor, strict=True)
        for x, y in zip(now, prior, strict=True)
    )


def guard(p, r):
    # Approximate available label width in em. Spans can be superseded by
    # planning; candidates with less space in a tight span carry extra risk.
    size = p["label"]
    width = r[9]
    room = width - 2 * min(15.0, width * 0.08, p["height"] * 0.32)
    if p["icon"] != "none":
        mark = min(p["height"] * 0.7, size * 1.25, width * 0.28)
        room -= mark + min(9.0, width * 0.06, mark * 0.34)
    return min(8.0, room / size)


def select(rows, base, offers, score, prior, distance, *, merit_only=False):
    """Compare partial groups jointly. Always keep the original prefix.

    A good proposal for one position may depend on the other suggestions.
    Keep several alternatives alive and compare the actual visible families
    for every prefix, including when fewer than three designs are requested.
    """
    if len(base) < 2:
        return base
    old = list(energy.coverage(base, prior))
    learned = summary(rows, base, distance)
    profiles = {}
    visible_pairs = {}

    def cached(a, b):
        if (a, b) not in visible_pairs:
            visible_pairs[a, b] = distance(a, b)
        return visible_pairs[a, b]

    # Tuple fields are cumulative objective, compatibility and profile sequence.
    paths = [(0.0, 0.0, [])]
    original_gain = 0.0
    original_fit = 0.0
    for i, (r, original, choices) in enumerate(zip(rows, base, offers, strict=True)):
        threshold = score(original)
        original_fit += threshold
        room = guard(original, r)
        admit = [(threshold, original)]
        for option in choices:
            if option is original or guard(option, r) < room:
                continue
            quality = score(option)
            if quality >= threshold:
                admit.append((quality, option))
        for _, option in admit:
            profiles[id(option)] = collapse(r, option)

        if i:
            lower = learned[i - 1]
            original_gain += lower[0] + lower[1]
        grown = []
        for gain, quality, path in paths:
            previous = [profiles[id(p)] for p in path]
            for merit, p in admit:
                trial = path + [p]
                candidate = gain
                if i:
                    if not retains([list(energy.coverage(trial, prior))[-1]], [old[i - 1]]):
                        continue
                    z = previous + [profiles[id(p)]]
                    if (
                        len({q[6:8] for q in z}) < lower[2]
                        or len({q[:4] for q in z}) < lower[3]
                        or len({(q[11], q[12], q[14], q[15]) for q in z}) < lower[4]
                    ):
                        continue
                    gaps = [cached(b, a) for j, b in enumerate(z) for a in z[:j]]
                    near = min(gaps)
                    mean = sum(gaps) / len(gaps)
                    if near < lower[0] - 1.0e-12 or mean < lower[1] - 1.0e-12:
                        continue
                    candidate += near + mean
                grown.append((candidate, quality + merit, trial))

        def rank(item):
            return item[1] if merit_only else (item[0], item[1])

        grown.sort(key=rank, reverse=True)
        paths = grown[:6]
        # Keep a route back if the highest ranked prefixes cannot accommodate
        # a later member without violating the original diversity constraints.
        before = base[: i + 1]
        if not any(path == before for _, _, path in paths):
            paths.append((original_gain, original_fit, before))
    return max(paths, key=rank)[2]


def offers(rows, seed, light, sample):
    import random

    rng = random.Random("visible components / " + seed)
    return [[sample(rng, row, light) for _ in range(14)] for row in rows]


def calibrated(rows, base, seed, light, sample, prior, likelihood):
    weights = read()
    if not weights or not energy.NET or len(rows) < 2:
        return base
    return select(
        rows,
        base,
        offers(rows, seed, light, sample),
        lambda p: energy.merit(p, likelihood),
        prior,
        lambda a, b: measure(a, b, weights),
    )
