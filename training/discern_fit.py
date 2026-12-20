"""Learn pairwise UI selection, withholding the complete official test split.

Development candidates are selected on repeat-balanced Brier score including a
separate slice of comparisons between two phone screens from the same source.
No prompt, filename, artist, original row order, or label text enters predictions.
"""

from training import discern_data as ds
from training.discern_data import np, LOCAL, LOCK
from scipy.sparse.csgraph import connected_components
from scipy.spatial.distance import pdist, squareform
from scipy.special import expit
from hashlib import sha256
import argparse
import json

EVIDENCE = LOCAL / "discern-test.json"
REG = (0.5, 2.0, 8.0, 32.0)
VIEWS = {
    "pixel": (1, 0, 0, 0, 0, 0),
    "semantic": (0, 0.4, 0.4, 0.2, 0, 0),
    "mixed": (0.25, 0.2, 0.2, 0.15, 0.1, 0.1),
    "composition": (0, 0, 0.15, 0.25, 0.3, 0.3),
}
SOURCES = ("Android", "iphone", "Rico", "uplabs", "mixtral")


def corpus():
    items = {}
    membership = {}
    for split in ds.PINS:
        m = ds.load(split)
        for name, src, tiny, hand, deep in zip(
            *(m[k] for k in ("key", "source", "tiny", "hand", "deep"))
        ):
            if name in items and not np.array_equal(items[name][1], tiny):
                raise ValueError("One id maps to different images")
            items[name] = (src, tiny, hand, deep)
            membership[name] = split
    keys = sorted(items)
    index = {k: j for j, k in enumerate(keys)}
    category, thumb, hand, deep = [np.stack(t) for t in zip(*(items[k] for k in keys))]
    if not set(category) <= set(SOURCES):
        raise ValueError("Unidentified source")
    # Reserve complete near duplicates for the latest split. This does not
    # require inspecting any held-out annotations or learning their values.
    pixels = thumb.reshape(len(keys), -1).astype(float) / 255
    near = squareform(pdist(pixels)) / np.sqrt(pixels.shape[1]) < 0.04
    group = connected_components(near, directed=False)[1]
    latest = np.array([list(ds.PINS).index(membership[k]) for k in keys])
    limit = np.zeros(group.max() + 1, int)
    np.maximum.at(limit, group, latest)
    bucket = limit[group]
    signature = sha256("|".join(keys).encode() + bucket.astype("i1").tobytes()).hexdigest()
    return index, category, group, bucket, signature, hand.astype(float), deep.astype(float)


def pairset(index, category, group, bucket, which):
    row = []
    order = tuple(ds.PINS).index(which)
    raw = ds.annotated(which)
    for x, y, src, other, task, defects in raw:
        a, b = index[x], index[y]
        if category[a] != src or category[b] != other:
            raise ValueError("Mismatched screenshot")
        if bucket[a] != order or bucket[b] != order or group[a] == group[b]:
            continue
        # Canonical orientation hides any ordering convention.
        row.append((min(a, b), max(a, b), int(a < b), task, *defects))
    if not row:
        raise ValueError("Empty comparison set")
    left, right, vote, text, *issues = [np.array(col) for col in zip(*row)]
    edges, order_index, count = np.unique(
        np.column_stack((left, right)), axis=0, return_counts=True, return_inverse=True
    )
    tied = np.bincount(order_index, weights=vote) * 2 == count
    phone = (category[left] != "mixtral") & (category[right] != "mixtral")
    same = category[left] == category[right]
    # Components track all linked comparisons; one interface, its near copies
    # and repeated choices must not count as independent observations.
    connected = np.equal.outer(group, group)
    connected[left, right] = True
    batch = connected_components(connected, directed=False)[1][left]
    return dict(
        a=left,
        b=right,
        y=vote,
        key=order_index,
        w=1 / count[order_index],
        phone=phone,
        same=same,
        groups=batch,
        task=text,
        issues=np.array(issues).T,
        counts=dict(
            raw=len(raw),
            decisions=len(left),
            pairs=len(edges),
            tied=int(tied.sum()),
            images=len(set(left) | set(right)),
            components=len(set(batch)),
        ),
    )


def encoded(hand, deep, indices):
    """Standardize only over training images actually used in the comparisons."""

    def unit(z):
        centered = z - z[indices].mean(axis=0)
        return centered / np.maximum(np.linalg.norm(centered, axis=1, keepdims=True), 1.0e-7)

    intensity = hand[indices]
    standardized = ((hand - intensity.mean(axis=0)) / intensity.std(axis=0).clip(1.0e-5)).clip(-3, 3)
    return [unit(standardized)] + [unit(deep[:, j]) for j in range(deep.shape[1])]


def estimators(views, category, train):
    # Optional source effects are nuisance terms in TRAINING ONLY. They are
    # discarded when computing the actual out-of-source image scores.
    cohort = (category[:, None] == np.array(SOURCES)).astype(float)
    a, b, w = train["a"], train["b"], train["w"]
    contrasts = cohort[a] - cohort[b]
    target = 2.0 * train["y"] - 1
    deltas = [u[a] - u[b] for u in views]
    kernels = [u @ u.T for u in deltas]
    outs = {}
    for name, mix in VIEWS.items():
        raw = sum(beta * k for beta, k in zip(mix, kernels) if beta)
        for controlled in (False, True):
            gram = raw + (5 * contrasts @ contrasts.T if controlled else 0.0)
            weight = np.sqrt(w)
            values, basis = np.linalg.eigh(weight[:, None] * gram * weight[None, :])
            response = basis.T @ (target * weight)
            solution = weight[:, None] * (basis @ (response[:, None] / (values[:, None].clip(0) + REG)))
            params = [beta * (d.T @ solution) for beta, d in zip(mix, deltas)]
            z = sum(u @ mat for u, mat in zip(views, params))
            for i in range(len(REG)):
                label = f"{name}-{int(controlled)}-{i}"
                outs[label] = (z[:, i], [mat[:, i] for mat in params])
    return outs


def rates(pair, pred):
    y = pair["y"]
    vote = np.sign((pred - 0.5) * (2 * y - 1)) * 0.5 + 0.5
    return dict(hit=vote, loss=(y - pred) ** 2)


def evaluation(pair, pred, mask):
    if not mask.any():
        raise ValueError("No comparable screens")
    stats = rates(pair, pred)
    weights = pair["w"][mask]
    return dict(
        pairs=int(round(weights.sum())),
        **{k: round(float(np.average(v[mask], weights=weights)), 6) for k, v in stats.items()},
    )


def bands(pairs):
    p = pairs["phone"]
    same = pairs["same"]
    return dict(
        all=np.ones(len(p), bool), phone=p, sameMobile=p & same, betweenMobile=p & ~same, generated=~p
    )


def compare(pairs, pred, reference, mask):
    ids = np.unique(pairs["groups"][mask], return_inverse=True)[1]
    weight = pairs["w"][mask]
    n = np.bincount(ids, weights=weight)
    draws = np.random.default_rng(4151).integers(0, len(n), (5000, len(n)))
    delta = {}
    a, b = rates(pairs, pred), rates(pairs, reference)
    for k in ("hit", "loss"):
        direction = 1 if k == "hit" else -1
        sums = np.bincount(ids, weights=weight * (a[k] - b[k])[mask] * direction)
        ratios = sums[draws].sum(axis=1) / n[draws].sum(axis=1)
        delta[k] = np.quantile(ratios, [0.025, 0.975]).round(5).tolist()
    return dict(groups=len(n), **delta)


def apply(pair, scores):
    return expit(2 * (scores[pair["a"]] - scores[pair["b"]]))


def score_rows(pair, pred):
    return {k: evaluation(pair, pred, m) for k, m in bands(pair).items()}


def pick(pair, options):
    chosen = {}
    for name, (value, _) in options.items():
        rows = score_rows(pair, apply(pair, value))
        obj = np.mean([rows[k]["loss"] for k in ("all", "phone", "sameMobile")])
        chosen[name] = round(float(obj), 7)
    simple = min((k for k in chosen if k.startswith("pixel")), key=chosen.get)
    deep = min((k for k in chosen if not k.startswith("pixel")), key=chosen.get)
    return simple, deep, chosen


def main(test=False):
    if test and EVIDENCE.exists():
        print(EVIDENCE.read_text(encoding="utf8"))
        return
    index, cat, group, bucket, signature, x, d = corpus()
    train = pairset(index, cat, group, bucket, "train")
    dev = pairset(index, cat, group, bucket, "validation")
    if test:
        locked = json.loads(LOCK.read_bytes())
        if signature != locked["partition"] or not locked["eligible"]:
            raise ValueError("Unverified configuration")
        # Keep the exact fitted estimator. No tuning on validation labels
        # after configuration selection or updates on the test samples.
        simple, deep = locked["simple"], locked["selected"]
    fit = np.unique(np.r_[train["a"], train["b"]])
    models = estimators(encoded(x, d, fit), cat, train)
    if not test:
        simple, deep, criteria = pick(dev, models)
        pair = dev
    else:
        pair = pairset(index, cat, group, bucket, "test")
    use = np.unique(np.r_[pair["a"], pair["b"]])
    assert not set(group[fit]) & set(group[use])
    base, pred = (apply(pair, models[k][0]) for k in (simple, deep))
    res = dict(
        partition=signature,
        train=train["counts"],
        held=pair["counts"],
        simple=simple,
        selected=deep,
        baseline=score_rows(pair, base),
        learned=score_rows(pair, pred),
    )
    res["eligible"] = all(
        res["learned"][k]["hit"] > 0.50 and res["learned"][k]["loss"] < 0.25
        for k in ("all", "phone", "sameMobile")
    )
    if not test:
        res["criteria"] = criteria
        res["eligible"] = res["eligible"] and criteria[deep] < criteria[simple]
        dest = LOCK
    else:
        intervals = {}
        for k, m in bands(pair).items():
            intervals[k] = dict(
                overChance=compare(pair, pred, np.full(len(pred), 0.5), m),
                overBase=compare(pair, pred, base, m),
            )
        res["intervals"] = intervals
        res["verified"] = res["eligible"] and all(
            intervals[k]["overChance"][metric][0] > 0
            for k in ("phone", "sameMobile")
            for metric in ("hit", "loss")
        )
        dest = EVIDENCE
    if dest.exists() and json.loads(dest.read_bytes()) != res:
        raise ValueError("Configuration changed")
    dest.write_text(json.dumps(res, allow_nan=False, sort_keys=True), encoding="utf8")
    print(json.dumps({k: v for k, v in res.items() if k not in ("partition", "criteria", "intervals")}))
    if test:
        print(json.dumps({k: intervals[k] for k in ("phone", "sameMobile")}))


if __name__ == "__main__":
    cmd = argparse.ArgumentParser()
    cmd.add_argument("action", choices=("development", "test"))
    main(cmd.parse_args().action == "test")
