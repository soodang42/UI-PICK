"""Conservative ablation. Use individual predictions when joint changes collide.

Use exactly the same predictions, projection and per-deck distance guards.
The search never sets a new value that is not from the conditional model or
the baseline. The only permitted rounding is the existing canvas validation.
"""

from training import anchor_math as placement
from statistics import median


def split_candidates(row, sketch, cloud):
    if not cloud or not (sketch.art or "").strip() or sketch.art.strip().lower() in ("none", "없음"):
        return []
    center = tuple(map(median, zip(*cloud, strict=True)))
    start = placement.observable(row)

    def error(proposal):
        return sum(placement.distance(proposal, z) for z in cloud) / len(cloud)

    initial = error(start)
    candidates = {}
    for mask in range(1, 16):
        point = tuple(center[i] if mask & (1 << i) else start[i] for i in range(4))
        trial = placement.proposal(row, sketch.typeBox[2], point)
        if trial is None or trial == row or trial in candidates:
            continue
        gain = initial - error(placement.observable(trial))
        if gain > 0.005:
            candidates[trial] = gain
    return sorted(((s, r) for r, s in candidates.items()), reverse=True)


def use(sketches, baseline, clouds, signature):
    if len(sketches) != len(baseline) or len(baseline) != len(clouds):
        raise ValueError("Wrong number of alternatives")
    checks = [
        (n, placement.diversity(sketches[:n], baseline[:n], signature))
        for n in range(1, len(baseline) + 1)
        if n % 3 == 0 or n == len(baseline)
    ]
    choices = []
    for i, (sketch, row, cloud) in enumerate(zip(sketches, baseline, clouds, strict=True)):
        for gain, replacement in split_candidates(row, sketch, cloud):
            choices.append((gain, i, replacement))
    current = list(baseline)
    for _, i, row in sorted(choices, reverse=True):
        if current[i] != baseline[i]:
            continue
        current[i] = row
        for n, floor in checks:
            if i >= n:
                continue
            measured = placement.diversity(sketches[:n], current[:n], signature)
            if any(u < v for u, v in zip(measured, floor, strict=True)):
                current[i] = baseline[i]
                break
    return current
