"""Project each learned prediction onto the usable part of the current deck.

Move towards the conditional median in small steps if the full move would
lower a protected distance. The procedure is shared by all control models.
No candidate, coordinate inventory, color or manually designed layout stored.
"""

from statistics import median
from training import anchor_math as geometry


def projections(row, sketch, cloud):
    if not cloud or (sketch.art or "").strip().lower() in ("", "none", "없음"):
        return []
    # Every method, including a point or nearest neighbor, receives exactly
    # the same search budget along the segment to its central estimate.
    target = tuple(map(median, zip(*cloud, strict=True)))
    start = geometry.observable(row)
    candidates = {}
    initial = geometry.distance(start, target)
    for mask in range(1, 16):
        for step in (1.0, 0.5, 0.25, 0.125):
            pred = [
                a + (b - a) * step if mask & (1 << j) else a
                for j, (a, b) in enumerate(zip(start, target, strict=True))
            ]
            choice = geometry.proposal(row, sketch.typeBox[2], pred)
            if not choice or choice == row or choice in candidates:
                continue
            quality = initial - geometry.distance(geometry.observable(choice), target)
            if quality > 0.005:
                candidates[choice] = quality
    return sorted(((v, k) for k, v in candidates.items()), reverse=True)


def use(sketches, baseline, clouds, signature):
    if len(sketches) != len(baseline) or len(baseline) != len(clouds):
        raise ValueError("Incomplete plan")
    checks = []
    for n in range(1, len(sketches) + 1):
        if n % 3 == 0 or n == len(sketches):
            checks.append((n, geometry.diversity(sketches[:n], baseline[:n], signature)))
    options = []
    for i, (s, row, cloud) in enumerate(zip(sketches, baseline, clouds, strict=True)):
        options.extend((value, i, candidate) for value, candidate in projections(row, s, cloud))
    chosen = baseline.copy()
    for _, i, candidate in sorted(options, reverse=True):
        if chosen[i] != baseline[i]:
            continue
        chosen[i] = candidate
        for n, minimum in checks:
            if i >= n:
                continue
            v = geometry.diversity(sketches[:n], chosen[:n], signature)
            if any(x < y for x, y in zip(v, minimum, strict=True)):
                chosen[i] = baseline[i]
                break
    return chosen
