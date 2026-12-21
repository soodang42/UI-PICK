"""Order-independent diagnostics of repeated roles on a 48 by 48 grid.

No templates, correction, scoring of aesthetics or annotation access. Input
is integer [screens, slots, 5] (role, left, right, top, bottom). The 13 roles
match sequence_data.TYPES. Ignore role 0 anywhere, without a length cap.

repeatedShare is the fraction of all live slots whose role occurs >=3 times.
For each direction, a run shares a role and one exact transverse start, end
or center. Consider consecutive triples ordered by longitudinal center.
Each middle slot votes at most once per direction, using its most local
triple. There is no assumption that TEXT or PICTOGRAM is a navigation tab.
Callers can zero other roles to study only LIST_ITEM (3) or BUTTON (4).

Present, Triples, Coverage: support flag, number of votes, and fraction of
all live slots participating in a retained triple. GapError is mean absolute
difference between the two signed clearances, in grid cells. All other
columns are fractions of retained triples. Even includes Exact. Even,
Irregular and Overlap are disjoint and sum to Present. A gap of zero is
touching, not overlap. CenterEven checks pitch instead of clearance.
SpanEven and CrossEven compare sizes along and across the run, including
overlaps. The one-cell tolerance reflects coordinate quantization.

Missing support yields zero in every directional column. Compare support
alongside rates. A mean over supported screens divides a rate's sum by
the sum of Present. A triple-weighted mean uses Triples as weights.
Intentional overlays, nested objects, sections and missing rows can all
produce differences. These numbers alone cannot establish a design defect.
"""

import numpy as np

GRID = 48
ROLES = 13
_FIELDS = (
    "Present", "Triples", "Coverage", "Exact", "Even", "Irregular", "Overlap",
    "CenterEven", "SpanEven", "CrossEven", "GapError",
)
COLUMNS = ("repeatedShare",) + tuple(
    axis + key for axis in ("vertical", "horizontal") for key in _FIELDS
)


def _neighbors(group, start, end, cross_start, cross_end):
    """Pick the shortest center span, ties by start/end/center in that order.

    A shared left edge with occasional repeated widths must not create extra
    votes via those widths' right edges or center lines. Selection never
    reads the gap error. Doubled centers retain half-cell precision.
    """
    center = start + end
    triples = []
    for anchor in (cross_start, cross_end, cross_start + cross_end):
        key = group * (2*GRID + 1) + anchor
        order = np.lexsort((cross_end, cross_start, start, center, key))
        left, right = order[:-2], order[2:]
        # Coincident neighbors in a progressing run still count as overlap.
        # Three coincident centers do not specify a direction.
        valid = (key[left] == key[right]) & (center[left] < center[right])
        triples.append(np.stack((left[valid], order[1:-1][valid], right[valid])))
    candidates = np.concatenate(triples, axis=1)
    if not candidates.shape[1]:
        return candidates
    left, middle, right = candidates
    # lexsort is stable, preserving the anchor order on exact ties.
    priority = np.lexsort((center[right] - center[left], middle))
    unique = np.r_[True, np.diff(middle[priority]) != 0]
    return candidates[:, priority[unique]]


def _axis(group, total, start, end, cross_start, cross_end):
    screen = group // (ROLES+1)
    members = _neighbors(group, start, end, cross_start, cross_end)
    i, j, k = members
    ids = screen[j]
    n = len(total)
    votes = np.bincount(ids, minlength=n)
    covered = np.zeros(len(group), dtype=bool)
    covered[members] = True
    coverage = np.bincount(screen[covered], minlength=n) / total.clip(min=1)
    gap1, gap2 = start[j] - end[i], start[k] - end[j]
    clear = np.minimum(gap1, gap2) >= 0
    error = np.abs(gap2-gap1)
    center = start+end
    drift = np.abs(center[k] - 2*center[j] + center[i])
    span = np.ptp((end-start)[members], axis=0)
    cross = np.ptp((cross_end-cross_start)[members], axis=0)
    metrics = (
        clear & (error == 0), clear & (error <= 1), clear & (error > 1), ~clear,
        clear & (drift <= 2), span <= 1, cross <= 1, error,
    )
    sums = np.column_stack([np.bincount(ids, weights=x, minlength=n) for x in metrics])
    return np.column_stack([votes > 0, votes, coverage, sums / votes[:, None].clip(min=1)])


def _chunk(rows):
    screen, slot = np.nonzero(rows[..., 0])
    boxes = rows[screen, slot]
    if boxes.size and (boxes.min() < 0 or boxes.max() > GRID or boxes[:, 0].max() > ROLES):
        raise ValueError("Unknown role or coordinate outside the grid")
    # Check before narrowing to avoid wrapping large unsigned values.
    role, left, right, top, bottom = boxes.astype(np.int64, copy=False).T
    if np.any(left >= right) or np.any(top >= bottom):
        raise ValueError("Expected positive area")
    total = np.bincount(screen, minlength=len(rows))
    group = screen * (ROLES+1) + role
    keep = np.bincount(group)[group] >= 3
    if not keep.any():
        return np.zeros((len(rows), len(COLUMNS)))
    repeated = np.bincount(screen[keep], minlength=len(rows)) / total.clip(min=1)
    groups = group[keep]
    x = left[keep], right[keep]
    y = top[keep], bottom[keep]
    return np.column_stack([repeated, _axis(groups, total, *y, *x), _axis(groups, total, *x, *y)])


def evaluate(rows):
    """Return finite float64 per-screen measurements, with names in COLUMNS."""
    rows = np.asarray(rows)
    if rows.ndim != 3 or rows.shape[2] != 5 or rows.dtype.kind not in "iu":
        raise ValueError("Expected an integer [screens, slots, 5] array")
    out = np.empty((len(rows), len(COLUMNS)), dtype=np.float64)
    size = max(1, min(2048, 131072 // max(1, rows.shape[1])))
    for first in range(0, len(rows), size):
        out[first:first+size] = _chunk(rows[first:first+size])
    return out
