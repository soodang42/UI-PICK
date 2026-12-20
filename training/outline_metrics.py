"""CPU-only free-generation metrics for caption-conditioned sets.

evaluate(predictions, references, known) returns one row per screen. The
order is purpose_sample.COLUMNS except column 9 measures an observed count
above 96, not a decoder reaching its stop guard. known holds the original
purpose_sample.fingerprint byte strings. No screen is truncated for scoring.
"""

import numpy as np
from scipy.optimize import linear_sum_assignment


COLUMNS = (
    "inventoryF1",
    "categoryF1",
    "areaIoUF1",
    "overlap50F1",
    "absoluteCountError",
    "partial",
    "duplicate",
    "aligned",
    "tooFew",
    "over",
    "copyTrain",
    "copyTarget",
)
ROLES = 13
GRID = 48
CAP = 96
ACTIVE = np.isin(np.arange(ROLES + 1), [1, 2, 6, 7, 8, 9, 10])


def _validate(rows, name):
    a = np.asarray(rows)
    if a.ndim != 3 or a.shape[2] != 5 or a.dtype.kind not in "ui":
        raise ValueError(f"{name}: expected an integer [screens, slots, 5] array")
    # Check before narrowing, including unsigned integers that would wrap.
    if a.size and (a.min() < 0 or a.max() > GRID or a[..., 0].max() > ROLES):
        raise ValueError(f"{name}: outside the role vocabulary or grid")
    role, l, r, t, b = a.transpose(2, 0, 1)
    live = role > 0
    if np.any(live[:, 1:] & ~live[:, :-1]):
        raise ValueError(f"{name}: live roles must form a contiguous prefix")
    if np.any(np.where(live, (l >= r) | (t >= b), (l | r | t | b) != 0)):
        raise ValueError(f"{name}: degenerate box or nonempty padding")
    return a, live.sum(1)


def _hist(role):
    offset = np.arange(len(role))[:, None] * (ROLES + 1)
    flat = np.bincount((role + offset).ravel(), minlength=len(role) * (ROLES + 1))
    return flat.reshape(len(role), ROLES + 1)[:, 1:]


def _keys(rows, lengths):
    # Sorting five unsigned bytes lexicographically reproduces sorted tuples.
    # Padding sorts first. Strip exactly those bytes, even for an empty set.
    n, w = rows.shape[:2]
    records = np.ascontiguousarray(rows, dtype=np.uint8).view("V5").reshape(n, w)
    ordered = np.sort(records, axis=1)
    keys = [row[start:].tobytes() for row, start in zip(ordered, w - lengths, strict=True)]
    repeat = ordered[:, 1:] == ordered[:, :-1]
    duplicate = (repeat & (ordered[:, 1:] != np.void(bytes(5)))).any(1)
    return keys, duplicate


def _intersect(a, b):
    _, x0, x1, y0, y1 = a
    _, l, r, t, u = b
    dx = np.minimum(x1[..., None], r[:, None]) - np.maximum(x0[..., None], l[:, None])
    dy = np.minimum(y1[..., None], u[:, None]) - np.maximum(y0[..., None], t[:, None])
    return dx.clip(min=0) * dy.clip(min=0)


def _area(a):
    return (a[2] - a[1]) * (a[4] - a[3])


def _self_stats(fields):
    # The earlier audit counts an alignment only against *earlier* active
    # elements. Preserve that order dependence for comparable diagnostics.
    active = ACTIVE[fields[0]]
    counts = active.sum(1)
    width = int(counts.max())
    if width < 2:
        return np.zeros(len(active)), np.zeros(len(active))
    row, col = active.nonzero()
    rank = np.arange(len(row)) - np.repeat(counts.cumsum() - counts, counts)
    a = np.zeros((5, len(active), width), dtype=np.int16)
    a[:, row, rank] = fields[:, row, col]
    earlier = np.tri(width, k=-1, dtype=bool)[None] & (a[0, :, :, None] > 0)
    overlap = _intersect(a, a)
    area = _area(a)
    small = np.minimum(area[..., None], area[:, None])
    # Strict 25% and 95% bounds with no floating point or int16 overflow.
    partial = earlier & (4 * overlap > small) & (overlap < small - small // 20)
    equal = a[1, :, :, None] == a[1, :, None, :]
    for v in a[2:]:
        equal |= v[..., None] == v[:, None, :]
    aligned = (earlier & equal).any(2).sum(1)
    return partial.sum((1, 2)) / counts.clip(min=1), aligned / (counts - 1).clip(min=1)


def _match(a, b):
    """Independent maximum-weight and maximum-cardinality assignments."""
    shared = _intersect(a, b)
    shared[a[0, :, :, None] != b[0, :, None, :]] = 0
    union = _area(a)[..., None] + _area(b)[:, None] - shared
    iou = shared / union.clip(min=1)
    passed = (shared > 0) & (2 * shared >= union)
    score = np.zeros(len(shared))
    hits = np.zeros(len(shared))
    # Drop all-zero rows/columns implicitly by trimming each matrix to the
    # live prefix. Empty intersections need no assignment at all.
    lengths = (a[0] > 0).sum(1)
    targets = (b[0] > 0).sum(1)
    for k in np.flatnonzero(shared.any((1, 2))):
        matrix = iou[k, : lengths[k], : targets[k]]
        i, j = linear_sum_assignment(matrix, maximize=True)
        score[k] = matrix[i, j].sum()
    # If one side has degree at most one, the smaller count of incident
    # vertices is attainable. Resolve ambiguous threshold graphs separately.
    rows = passed.sum(2)
    cols = passed.sum(1)
    hits[:] = np.minimum((rows > 0).sum(1), (cols > 0).sum(1))
    for k in np.flatnonzero((rows > 1).any(1) & (cols > 1).any(1)):
        matrix = passed[k, : lengths[k], : targets[k]]
        i, j = linear_sum_assignment(matrix, maximize=True)
        hits[k] = matrix[i, j].sum()
    return score, hits


def _chunk(pred, gold, n, m, known):
    out = np.zeros((len(n), len(COLUMNS)))
    out[:, 4] = abs(n - m)
    out[:, 8] = n < 3
    out[:, 9] = n > CAP
    if not n.any():
        out[:, 10] = b"" in known
        return out
    # Grid areas, pairwise unions and all intermediate products fit int16.
    a = np.ascontiguousarray(pred.transpose(2, 0, 1), dtype=np.int16)
    b = np.ascontiguousarray(gold.transpose(2, 0, 1), dtype=np.int16)
    h, g = _hist(a[0]), _hist(b[0])
    scale = 2 / (n + m)
    out[:, 0] = np.minimum(h, g).sum(1) * scale
    out[:, 1] = 2 * ((h > 0) & (g > 0)).sum(1) / ((h > 0).sum(1) + (g > 0).sum(1))
    area, count = _match(a, b)
    out[:, 2] = area * scale
    out[:, 3] = count * scale
    out[:, 5], out[:, 7] = _self_stats(a)
    keys, out[:, 6] = _keys(pred, n)
    out[:, 10] = [key in known for key in keys]
    equal = np.flatnonzero(n == m)
    if len(equal):
        target, _ = _keys(gold[equal], m[equal])
        out[equal, 11] = [keys[i] == key for i, key in zip(equal, target, strict=True)]
    return out


def evaluate(output, gold, known):
    """Return float64 [N,12]. Zero predictions are valid, empty targets are not."""
    pred, n = _validate(output, "output")
    ref, m = _validate(gold, "gold")
    if len(n) != len(m) or np.any(m == 0):
        raise ValueError("Every prediction needs a nonempty reference")
    result = np.empty((len(n), len(COLUMNS)))
    # Bucket by observed width only after generation. Bound the batch's pair
    # matrices so one unusually long prediction never pads all other screens.
    size = np.maximum(n, m)
    order = size.argsort()
    sorted_size = size[order]
    start = 0
    while start < len(order):
        limit = max(12, int(sorted_size[start]) * 4 // 3)
        stop = min(sorted_size.searchsorted(limit, side="right"), start + max(1, 262144 // limit**2))
        idx = order[start:stop]
        result[idx] = _chunk(pred[idx, : n[idx].max()], ref[idx, : m[idx].max()], n[idx], m[idx], known)
        start = stop
    if not np.isfinite(result).all():
        raise ValueError("Non-finite diagnostics")
    return result
