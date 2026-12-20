"""Train a mixed geometry critic and compare equal-size pools on development groups.

Draws have fixed role inventories. A score is a real-vs-generated classifier
logit, not a human rating. Only predicted scores and candidate geometry enter
selection. The reference is used afterwards to measure mismatch and alignment.
Differences are second minus first, paired by screen and bootstrapped by group.
"""

from hashlib import sha256
from itertools import combinations

from training import flow_samples as src, geometry_check as check
from training.flow_samples import np, corpus, inv, base, old, audit, threadpool_limits

EPSILON = 0.25
METRICS = ("partial", "alignmentError", "mismatch", "diversity", "closestDistance", "structure")
REPORT = src.STORE / "comparison-dev-v1.json"


def blocks(raw, split, digest):
    """Yield one reference and all equal-inventory options per screen."""
    inv.check_stop()
    ids, counts = src.phase(raw, split)
    edges = np.r_[0, counts.cumsum()]
    packed = []
    for mode in (False, True):
        for trial in range((1, 4)[split]):
            inv.check_stop()
            saved, tokens, offsets = old.candidate(raw, split, mode, trial)
            if not np.array_equal(ids, saved) or not np.array_equal(edges, offsets):
                raise ValueError("Unmatched autoregressive samples")
            packed.append(tokens)
    for trial in range((2, 6)[split]):
        for seed in base.SEEDS:
            inv.check_stop()
            packed.append(src.load(raw, split, seed, trial))
    draws = np.stack(packed)
    if not np.issubdtype(draws.dtype, np.integer) or draws.shape != (len(packed), edges[-1], 5):
        raise ValueError("Unexpected numerical sample format")
    digest.update(draws.tobytes())
    for i, ref in enumerate(audit.ref_boxes(raw, ids)):
        if i % 16 == 0:
            inv.check_stop()
        rows = draws[:, edges[i] : edges[i + 1]]
        if (np.sort(rows[..., 0], axis=1) != np.sort(ref[:, 0])).any():
            raise ValueError("Changed role inventory")
        yield ref, rows


def train(raw, digest):
    # One real row, two AR negatives, then two negatives per Flow seed.
    records = []
    for ref, draws in blocks(raw, 0, digest):
        records.append(np.stack([check.relation.geometry(r)[0] for r in (ref, *draws)]))
    x = np.stack(records)
    models = {}
    for name, matrix in (("legacy", x[:, :3]), ("mixed", x)):
        inv.check_stop()
        models[name] = check.ranker(matrix)
        print("fit", name, matrix.shape[:2], flush=True)
    return models


def footprints(rows):
    """Fraction of annotated area by role and coarse 3x3 cell, for audit only."""
    boxes = rows[..., 1:].astype(float)
    edges = np.linspace(0, corpus.QUANTA, 4)
    lengths = np.maximum(
        0, np.minimum(boxes[..., 1::2, None], edges[1:]) - np.maximum(boxes[..., ::2, None], edges[:-1])
    )
    area = lengths[:, :, 0, :, None] * lengths[:, :, 1, None, :]
    mass = np.zeros((len(rows), corpus.DIM, 3, 3))
    np.add.at(mass, (np.arange(len(rows))[:, None], rows[..., 0]), area)
    flat = mass.reshape(len(rows), -1)
    return flat / flat.sum(axis=1, keepdims=True)


def distances(rows, eligible):
    # Exact matching is shared across all candidate pools and both critics.
    result = np.zeros((len(rows), len(rows)))
    for mask in (eligible[eligible < 8], eligible[eligible >= 8]):
        for i, j in combinations(mask, 2):
            result[i, j] = result[j, i] = 1 - audit.matches(rows[i], rows[j])
    return result


def order(pool, scores, signatures, distance, epsilon):
    """Greedy maximum separation with a pointwise regret bound on every prefix."""
    choices = {}
    for i in sorted(pool, key=lambda j: -scores[j]):
        if signatures[i] is not None:
            choices.setdefault(signatures[i], i)
    remaining = list(choices.values())
    picks = []
    while remaining and len(picks) < 9:
        selected = remaining[0]
        if epsilon and picks:
            near = [j for j in remaining if scores[j] >= scores[selected] - epsilon]
            d = distance[np.ix_(near, picks)]
            # Favor the least similar nearest neighbor, breaking ties by mean distance.
            selected = near[np.lexsort((-d.mean(1), -d.min(1)))[0]]
        picks.append(selected)
        remaining.remove(selected)
    return picks


def evaluate(picks, k, quality, distance, area):
    if len(picks) < k:
        return np.full(len(METRICS), np.nan)
    selection = picks[:k]
    i, j = np.array(list(combinations(selection, 2))).T
    d = distance[i, j]
    tv = np.abs(area[i] - area[j]).sum(1) / 2
    return np.r_[quality[selection].mean(axis=0), d.mean(), d.min(), tv.mean()]


def pools():
    flow = np.arange(8, 26)  # interleaved by training seed within each draw
    yield "ar8", np.arange(8), (3,)
    yield "flow8", flow[:8], (3,)
    for i, seed in enumerate(base.SEEDS):
        yield f"single{seed}", flow[i::3], (3,)
    yield "flow6", flow[:6], (3,)
    yield "flow18", flow, (3, 6, 9)


def review(ref, rows, diagnostics, scores):
    # Reject repeated role-box entries. Collapse identical arrangements of
    # rectangles across proposals, even if their row order or role names differ.
    signatures = [
        None if duplicate else tuple(sorted(map(tuple, row[:, 1:])))
        for row, duplicate in zip(rows, diagnostics[:, 0], strict=True)
    ]
    eligible = np.flatnonzero(diagnostics[:, 0] == 0)
    distance = distances(rows, eligible)
    area = footprints(rows)
    aligned = check.relation.geometry(ref)[1][2]
    mismatch = [1 - audit.matches(row, ref) for row in rows]
    quality = np.c_[diagnostics[:, 1], abs(diagnostics[:, 2] - aligned), mismatch]
    for name, pool, sizes in pools():
        for critic, score in scores.items():
            top = order(pool, score, signatures, distance, 0)
            spread = order(pool, score, signatures, distance, EPSILON)
            if (score[top] - score[spread] > EPSILON + 1e-9).any():
                raise ValueError("Exceeded critic budget")
            for policy, chosen in (("rank", top), ("spread", spread)):
                for k in sizes:
                    key = f"{name}/{k}/{critic}/{policy}"
                    yield key, evaluate(chosen, k, quality, distance, area)


def summarize(values):
    valid = np.isfinite(values[:, 0])
    return dict(
        coverage=round(float(valid.mean()), 6),
        unresolved=int((~valid).sum()),
        mean=dict(zip(METRICS, values[valid].mean(0).round(6).tolist())) if valid.any() else None,
    )


def paired(first, second, groups):
    left, right = np.isfinite(first[:, 0]), np.isfinite(second[:, 0])
    both = left & right

    def delta(x, g):
        inv.check_stop()
        return [round(float(x.mean()), 6), *audit.appraisal(x, g)]

    report = dict(
        common=int(both.sum()),
        groups=int(len(np.unique(groups[both]))),
        coverage=delta(right.astype(float) - left, groups),
    )
    if both.any():
        for key, x in zip(METRICS, (second[both] - first[both]).T, strict=True):
            report[key] = delta(x, groups[both])
    return report


def comparisons():
    for pool, _, sizes in pools():
        for k in sizes:
            name = f"{pool}/{k}"
            yield name + "/legacy/rank", name + "/mixed/rank"
            yield name + "/mixed/rank", name + "/mixed/spread"
    for policy in ("rank", "spread"):
        suffix = f"/3/mixed/{policy}"
        yield "ar8" + suffix, "flow8" + suffix
        for seed in base.SEEDS:
            yield f"single{seed}" + suffix, "flow6" + suffix


def run():
    inv.check_stop()
    raw = corpus.read()
    train_ids, dev_ids = (src.phase(raw, k)[0] for k in (0, 1))
    groups = raw[4][dev_ids]
    if set(raw[4][train_ids]) & set(groups) or len(base.SEEDS) != 3:
        raise ValueError("Unexpected study groups or seeds")
    digest = sha256()
    models = train(raw, digest)
    dev = list(blocks(raw, 1, digest))
    features, metrics = [], []
    for i, (_, rows) in enumerate(dev):
        if i % 16 == 0:
            inv.check_stop()
        z, m = zip(*(check.relation.geometry(row) for row in rows))
        features.append(z)
        metrics.append(m)
    x = np.asarray(features)
    scores = {name: predict(x) for name, predict in models.items()}
    results = {}
    for i, (ref, rows) in enumerate(dev):
        if i % 8 == 0:
            inv.check_stop()
        screen = {name: score[i] for name, score in scores.items()}
        for key, value in review(ref, rows, np.asarray(metrics[i]), screen):
            results.setdefault(key, []).append(value)
    results = {key: np.stack(records) for key, records in results.items()}
    report = dict(
        source=base.signature(),
        draws=digest.hexdigest(),
        seeds=base.SEEDS,
        train=len(train_ids),
        development=len(dev_ids),
        groups=len(set(groups)),
        epsilon=EPSILON,
        comparison="second minus first [mean, group bootstrap low, high]",
        policies={name: summarize(z) for name, z in results.items()},
        paired={f"{a} -> {b}": paired(results[a], results[b], groups) for a, b in comparisons()},
    )
    inv.check_stop()
    base.write(report, REPORT)
    for key, value in report["policies"].items():
        if key.endswith("mixed/spread"):
            print(key, value, flush=True)


if __name__ == "__main__":
    with base.awake(True), threadpool_limits(limits=2):
        run()
