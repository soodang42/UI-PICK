"""Portable marginal predictors. No user examples, site list or assets."""

import math
from training import anchor_math as geometry


def probabilities(sketch, model):
    terms = geometry.vector(sketch.focus, sketch.typeBox)
    x = [
        max(-4.0, min(4.0, (t - u) / v))
        for t, u, v in zip(terms, model["mean"], model["sd"], strict=True)
    ]
    bins = model["bins"]
    field = [[0.0] * bins for _ in range(4)]
    for run in model["runs"]:
        z = x
        for j, (weights, bias) in enumerate(run):
            z = [
                b + sum(v * u for v, u in zip(z, a, strict=True))
                for a, b in zip(weights, bias, strict=True)
            ]
            if j != len(run) - 1:
                z = list(map(math.tanh, z))
        if len(z) != bins * 4 or not all(map(math.isfinite, z)):
            raise ValueError("Invalid field")
        for k in range(4):
            bank = z[k * bins : (k + 1) * bins]
            top = max(bank)
            values = [math.exp(v - top) for v in bank]
            total = sum(values) * len(model["runs"])
            for i, v in enumerate(values):
                field[k][i] += v / total
    return field


def expected(field):
    # Cost of each coordinate under its learned marginal. Prefix sums
    # produce the expected absolute error for all values in linear time.
    result = []
    for p in field:
        n = len(p) - 1
        row = [sum(i * v for i, v in enumerate(p)) / n]
        left = 0.0
        for v in p[:-1]:
            left += v
            row.append(row[-1] + (2 * left - 1) / n)
        result.append(row)
    return result


def error(value, curve):
    u = value * (len(curve) - 1)
    lo = min(len(curve) - 2, max(0, int(u)))
    return curve[lo] + (u - lo) * (curve[lo + 1] - curve[lo])


def cost(point, curves):
    return 0.25 * sum(error(v, c) for v, c in zip(point, curves, strict=True))


def offer(row, sketch, curves):
    current = geometry.observable(row)
    original = cost(current, curves)
    for ax, c in enumerate(curves):
        here = error(current[ax], c)
        for j, e in enumerate(c):
            if here <= e + 0.02:
                continue
            v = j / (len(c) - 1)
            proposal = (*current[:ax], v, *current[ax + 1 :])
            trial = geometry.proposal(row, sketch.typeBox[2], proposal)
            if trial is None or trial == row:
                continue
            gain = original - cost(geometry.observable(trial), curves)
            if gain > 0.005:
                yield (gain, ax, v)


def use(sketches, baseline, clouds, signature):
    if len(sketches) != len(baseline) or len(sketches) != len(clouds):
        raise ValueError("Length mismatch")
    checks = [
        (i, geometry.diversity(sketches[:i], baseline[:i], signature))
        for i in range(1, len(sketches) + 1)
        if i % 3 == 0 or i == len(sketches)
    ]
    curves = [expected(p) if p is not None else None for p in clouds]
    current = baseline.copy()
    options = []
    for i, (s, row, risk) in enumerate(zip(sketches, baseline, curves, strict=True)):
        if risk is not None and (s.art or "").strip().lower() not in ("", "none", "없음"):
            options.extend((gain, i, ax, v) for gain, ax, v in offer(row, s, risk))
    taken = set()
    for _, i, ax, val in sorted(options, reverse=True):
        if (i, ax) in taken:
            continue
        old = current[i]
        coords = geometry.observable(old)
        trial = geometry.proposal(old, sketches[i].typeBox[2], (*coords[:ax], val, *coords[ax + 1 :]))
        if (
            trial is None
            or cost(coords, curves[i]) - cost(geometry.observable(trial), curves[i]) <= 0.005
        ):
            continue
        current[i] = trial
        for n, floor in checks:
            if i < n:
                stats = geometry.diversity(sketches[:n], current[:n], signature)
                if any(x < y for x, y in zip(stats, floor, strict=True)):
                    current[i] = old
                    break
        else:
            taken.add((i, ax))
    return current
