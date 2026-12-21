"""Search a small neighbourhood of a feasible deck using marginal costs only.

The one-axis solver is an incumbent, never a training target. A pair of
changes is tested as a single move so neither intermediate deck has to pass.
All coordinates come from the current deck and the predicted distributions.
"""

from itertools import combinations, product
from math import dist, fsum
from statistics import median

from training import anchor_decode as decode, anchor_math as geometry


def _active(sketch):
    return (sketch.art or "").strip().lower() not in ("", "none", "없음")


def _floors(sketches, baseline, signature):
    for end in range(1, len(baseline) + 1):
        if end % 3 == 0 or end == len(baseline):
            floor = geometry.diversity(sketches[:end], baseline[:end], signature)
            if floor:
                indices = tuple(i for i in range(end) if _active(sketches[i]))
                yield end, indices, tuple(combinations(indices, 2)), floor


def _safe(points, changed, floors):
    # Same projections and order statistics as anchor_math.diversity. Test
    # the action first, since many proposed moves crowd just that subspace.
    for end, indices, pairs, floor in floors:
        if changed >= end:
            continue
        for axis in (2, 1, 0):
            lo, mid, count = floor[3 * axis : 3 * axis + 3]
            gaps = []
            for a, b in pairs:
                d = dist(points[a][axis], points[b][axis])
                if d < lo:
                    return False
                gaps.append(d)
            if median(gaps) < mid:
                return False
            if lo == 0 and len({points[i][axis] for i in indices}) < count:
                return False
    return True


def _moves(row, size, curves):
    """All nonempty axis subsets, with a shorter step if a full change fails."""
    start = geometry.observable(row)
    cost = decode.cost(start, curves)
    target = tuple(min(range(len(c)), key=c.__getitem__) / (len(c) - 1) for c in curves)
    moves = {}
    partners = set()
    for step in (1.0, 0.5, 0.25):
        end = tuple(x + step * (y - x) for x, y in zip(start, target, strict=True))
        for mask in range(1, 16):
            point = tuple(end[j] if mask & (1 << j) else start[j] for j in range(4))
            trial = geometry.proposal(row, size, point)
            if trial is None or trial == row:
                continue
            if trial not in moves:
                moves[trial] = cost - decode.cost(geometry.observable(trial), curves)
            if mask == 15 or (step == 1 and mask in (1, 2, 4, 8)):
                partners.add(trial)
    # Keep the strongest projected move even if the unconstrained optimum
    # was rejected. Limit the Cartesian product, not the single-row search.
    if moves:
        partners.add(max(moves, key=moves.get))
    return moves, sorted(((moves[r], r) for r in partners), reverse=True)[:6]


def _sweep(current, sizes, curves, signature, floors):
    choices = []
    neighbours = {}
    for i, risk in enumerate(curves):
        if risk is None:
            continue
        moves, neighbours[i] = _moves(current[i], sizes[i], risk)
        choices.extend((v, ((i, r),)) for r, v in moves.items() if v > 1e-9)
    for a, b in combinations(neighbours, 2):
        for (u, r), (v, s) in product(neighbours[a], neighbours[b]):
            if u + v > 1e-9:
                choices.append((u + v, ((a, r), (b, s))))

    cache = {}

    def project(row):
        if row not in cache:
            p = geometry.observable(row)
            cache[row] = (signature(row), p, p[1:])
        return cache[row]

    active = {i for _, ids, _, _ in floors for i in ids}
    points = [project(row) if i in active else None for i, row in enumerate(current)]
    # Gain estimates stay exact for untouched rows because the objective
    # is additive. Previously accepted rows still constrain every new move.
    used = set()
    for _, changes in sorted(choices, reverse=True):
        if any(i in used for i, _ in changes):
            continue
        for i, row in changes:
            points[i] = project(row)
        if _safe(points, changes[0][0], floors):
            for i, row in changes:
                used.add(i)
                current[i] = row
        else:
            for i, _ in changes:
                points[i] = project(current[i])
    return bool(used)


def use(sketches, baseline, clouds, signature):
    """Return a feasible list no costlier than greedy. Never mutate any input."""
    if len(sketches) != len(baseline) or len(sketches) != len(clouds):
        raise ValueError("Length mismatch")
    fields = [p if _active(s) else None for s, p in zip(sketches, clouds, strict=True)]
    incumbent = decode.use(sketches, list(baseline), fields, signature)
    curves = [decode.expected(p) if p is not None else None for p in fields]
    sizes = [s.typeBox[2] if c is not None else None for s, c in zip(sketches, curves, strict=True)]
    floors = tuple(_floors(sketches, baseline, signature))

    def total(rows):
        return fsum(
            decode.cost(geometry.observable(r), c)
            for r, c in zip(rows, curves, strict=True)
            if c is not None
        )

    best = incumbent
    for start in (incumbent, baseline):
        trial = list(start)
        if _sweep(trial, sizes, curves, signature, floors) and total(trial) < total(best):
            best = trial
        if incumbent == list(baseline):
            break
    for end, _, _, floor in floors:
        measured = geometry.diversity(sketches[:end], best[:end], signature)
        if any(a < b for a, b in zip(measured, floor, strict=True)):
            return incumbent
    return best
