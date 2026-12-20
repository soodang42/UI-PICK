"""Learning first-second spatial attention on published stimuli.
A visual prior is not an appraisal of the designer and is not a click predictor.
"""

from training.gaze_features import LOCAL, DIMENSIONS, OUT, gd, v, np
from scipy.sparse.csgraph import connected_components
from scipy.spatial.distance import pdist, squareform
from scipy.special import softmax
from sklearn.model_selection import GroupKFold
from hashlib import sha256
import argparse
import json


LOCK = LOCAL / "fixation-development.json"
SCALES = np.array([0.10, 0.23, 0.45, 0.8, 1.2, 1.8, 2.5, 3.5, 5.0])
PENALTIES = [0.03, 0.3, 3.0, 30.0]


def read(kind, part, preview=False):
    records = gd.labels(gd.index())
    ids = [k for k, lab in records.items() if lab == (kind, part)]
    have = [k for k in ids if (OUT / (k + ".npz")).is_file()]
    if not preview and len(have) != len(ids):
        raise ValueError("Incomplete visual dataset")
    w, h = DIMENSIONS[kind]
    used = []
    arrays = []
    for k in have:
        with np.load(OUT / (k + ".npz"), allow_pickle=False) as row:
            if row["encoder"].item() != v.DIGEST or sha256(k.encode()).hexdigest() != row["key"].item():
                raise ValueError("Changed input")
            if row["missing"].item():
                continue
            used.append(k)
            arrays.append(
                (
                    row["thumb"],
                    row["mass"].reshape(-1),
                    row["smooth"].reshape(-1),
                    row["hand"].reshape(h * w, -1),
                    row["tokens"].reshape(h * w, -1),
                )
            )
    if len(used) < 12:
        raise ValueError("Need more stimulus maps")
    thumb, mass, tgt, hand, token = [np.stack(a).astype("f") for a in zip(*arrays)]
    if not np.allclose(mass.sum(axis=1), 1.0, atol=1e-5):
        raise ValueError("Expected one unit per stimulus")
    return used, thumb / 255, mass, tgt, hand, token


def groups(thumb):
    thumb = thumb.reshape(len(thumb), -1)
    return connected_components(
        squareform(pdist(thumb)) / np.sqrt(thumb.shape[1]) < 0.04, directed=False
    )[1]


def center(x):
    return x - x.mean(axis=1, keepdims=True)


def design(kind, hand, token):
    # Within-screen contrasts. No stimulus IDs, task text or gaze inputs.
    if kind == "hand":
        return center(hand)
    if kind == "visual":
        return center(token)
    if kind == "both":
        return np.concatenate([center(hand), center(token)], axis=-1)
    raise ValueError(kind)


def estimate(data, tgt, tr):
    expected = tgt[tr].mean(axis=0)
    expected = (expected + 0.01 / len(expected)) / 1.01
    # Unpenalized spatial baseline prevents a network from getting credit
    # just for rediscovering the center of the average screen.
    gram = np.zeros((data.shape[2], data.shape[2]), float)
    linear = np.zeros(data.shape[2], float)
    for start in range(0, len(tr), 18):
        idx = tr[start : start + 18]
        matrix = data[idx].reshape(-1, data.shape[-1])
        response = ((tgt[idx] - expected) * len(expected)).ravel()
        gram += matrix.T @ matrix
        linear += matrix.T @ response
    n = len(tr) * tgt.shape[1]
    deviation = np.sqrt(np.diag(gram) / n).clip(1e-5)
    basis = gram / deviation[:, None] / deviation[None, :] / n
    d, q = np.linalg.eigh(basis)
    u = q.T @ (linear / deviation / n)
    weights = (q @ (u[:, None] / (d.clip(0)[:, None] + PENALTIES))) / deviation[:, None]
    return expected, weights.astype("f")


def score(pred, mass):
    n = pred.shape[1]
    top = np.partition(pred, n - int(np.ceil(n * 0.2)), axis=1)[:, n - int(np.ceil(n * 0.2))]
    above = pred > top[:, None]
    ties = pred == top[:, None]
    fraction = (int(np.ceil(n * 0.2)) - above.sum(axis=1)) / ties.sum(axis=1).clip(1)
    z = (pred - pred.mean(axis=1, keepdims=True)) / (pred.std(axis=1, keepdims=True) + 1e-10)
    return dict(
        bits=-(mass * np.log2(pred.clip(1e-10))).sum(axis=1),
        nss=(mass * z).sum(axis=1),
        top20=(mass * (above + fraction[:, None] * ties)).sum(axis=1),
    )


def describe(measures):
    return {key: round(float(row.mean()), 6) for key, row in measures.items()}


def predict(data, weights, ix):
    return np.vstack([data[ix[lo : lo + 16]] @ weights for lo in range(0, len(ix), 16)])


def prob(raw, base):
    return softmax(np.log(base) + np.clip(raw, -4.0, 4.0), axis=1)


def bounds(a, b, groups_):
    ix = np.unique(groups_, return_inverse=True)[1]
    n = np.bincount(ix)
    draws = np.random.default_rng(3921).integers(0, len(n), (4000, len(n)))
    gains = {}
    for key in a:
        dif = (a[key] - b[key]) * (1 if key == "bits" else -1)
        totals = np.bincount(ix, weights=dif)
        means = totals[draws].sum(axis=1) / n[draws].sum(axis=1)
        gains[key] = np.quantile(means, [0.025, 0.975]).round(5).tolist()
    return gains


def train(domain, preview):
    names, thumb, mass, tgt, hand, tokens = read(domain, "Train", preview)
    g = groups(thumb)
    split = list(GroupKFold(5, shuffle=True, random_state=4328).split(thumb, groups=g))
    estimates = {}
    report = dict(available=len(names), groups=int(g.max() + 1), models={})
    # The hidden test partition is not opened to fit scale, penalty or family.
    for family in ("hand", "visual", "both"):
        x = design(family, hand, tokens)
        logits = np.zeros((*mass.shape, len(PENALTIES)), dtype="f")
        base = np.zeros_like(mass)
        for tr, va in split:
            assert set(g[tr]).isdisjoint(g[va])
            expected, w = estimate(x, tgt, tr)
            logits[va] = predict(x, w, va)
            base[va] = expected
        estimates["spatial"] = score(base, mass)
        losses = []
        for j in range(len(PENALTIES)):
            for scale in SCALES:
                pred = prob(scale * logits[:, :, j], base)
                losses.append((float(score(pred, mass)["bits"].mean()), j, float(scale)))
        _, j, s = min(losses)
        estimates[family] = score(prob(s * logits[:, :, j], base), mass)
        report["models"][family] = dict(**describe(estimates[family]), penaltyIndex=j, scale=s)
    report["spatial"] = describe(estimates["spatial"])
    best = min(report["models"], key=lambda k: report["models"][k]["bits"])
    report["selected"] = best
    a = report["models"][best]
    baseline = report["spatial"]
    report["eligible"] = bool(
        a["bits"] < baseline["bits"] and a["top20"] > baseline["top20"] and a["nss"] > baseline["nss"]
    )
    print(domain, json.dumps(report), flush=True)
    return report


def test(domain, record):
    if not record["eligible"]:
        raise ValueError("Not verified in development")
    _, t0, _, tgt, h0, e0 = read(domain, "Train")
    keys, t1, mass, _, h1, e1 = read(domain, "Test")
    # Exclude all related training examples, retain every available test screen.
    membership = groups(np.vstack([t0, t1]))
    g = membership[len(t0) :]
    train = np.flatnonzero(~np.isin(membership[: len(t0)], g))
    method = record["selected"]
    fit = record["models"][method]
    expected, w = estimate(design(method, h0, e0), tgt, train)
    coefficients = w[:, fit["penaltyIndex"]] * float(fit["scale"])
    prediction = prob(design(method, h1, e1) @ coefficients, expected)
    before = score(np.broadcast_to(expected, mass.shape), mass)
    after = score(prediction, mass)
    ci = bounds(before, after, g)
    summary = dict(
        count=len(keys),
        train=len(train),
        family=method,
        prior=describe(before),
        fitted=describe(after),
        gain95=ci,
        verified=all(v[0] > 0 for v in ci.values()),
    )
    if summary["verified"]:
        np.savez_compressed(
            LOCAL / ("attention-" + domain + ".npz"),
            method=method,
            coefficients=coefficients,
            prior=expected,
            encoder=v.DIGEST,
        )
    print(domain, json.dumps(summary), flush=True)
    return summary


if __name__ == "__main__":
    cli = argparse.ArgumentParser()
    cli.add_argument("mode", choices=("preview", "development", "test"))
    args = cli.parse_args()
    if args.mode == "test":
        result = {}
        records = json.loads(LOCK.read_bytes())
        for d in DIMENSIONS:
            if records[d]["eligible"]:
                result[d] = test(d, records[d])
        output = LOCAL / "fixation-test.json"
    else:
        result = {d: train(d, args.mode == "preview") for d in DIMENSIONS}
        output = LOCK
    if args.mode != "preview":
        if output.exists() and json.loads(output.read_bytes()) != result:
            raise ValueError("Do not overwrite prior results")
        output.write_text(json.dumps(result, allow_nan=False), encoding="utf8")
