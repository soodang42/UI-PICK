"""Compare a trained alignment critic to baselines on independent applications.

This is real-vs-sampled geometry classification, never a preference label. It
must not be passed off as human aesthetic quality. Sampling is conditioned on
the same list of required element types for every alternative in the group.
"""

from training import arrangement_sample as src
from training.arrangement_sample import np, corpus, fit, ROOT
from training.sequence_audit import appraisal
from sklearn.metrics import roc_auc_score
from sklearn.ensemble import HistGradientBoostingClassifier
from sklearn.linear_model import LogisticRegression
from sklearn.preprocessing import StandardScaler
from threadpoolctl import threadpool_limits
from hashlib import sha256
import json

GRID = corpus.QUANTA
ATOMS = (1, 2, 6, 7, 8, 9, 10)


def geometry(rectangles):
    """No row order, task, package, app-specific features, or pixel content."""
    tag, l, r, t, b = np.asarray(rectangles, dtype=np.int32).T
    n = len(l)
    if n < 3 or np.any(l >= r) or np.any(t >= b):
        raise ValueError("Unusable geometry")
    width = r - l
    height = b - t
    area = width * height

    def diff(x):
        return np.abs(x[:, None] - x[None, :])

    def common(a, z):
        return np.minimum(z[:, None], z[None, :]) - np.maximum(a[:, None], a[None, :])

    ix = common(l, r)
    iy = common(t, b)
    intersect = ix.clip(0) * iy.clip(0)
    relative = intersect / np.minimum(area[:, None], area[None, :])
    distance = np.sqrt(ix.clip(max=0) ** 2 + iy.clip(max=0) ** 2)
    same = tag[:, None] == tag
    eye = np.eye(n, dtype=bool)
    atom = np.isin(tag, ATOMS)
    atom_pair = atom[:, None] & atom[None, :]
    common_type = same & ~eye
    coincident = (diff(l) == 0) & (diff(r) == 0) & (diff(t) == 0) & (diff(b) == 0)
    equality = coincident & common_type
    partial = (relative > 0.25) & (relative < 0.95) & atom_pair
    ymatch = np.minimum.reduce([diff(t), diff(b), diff(t + b) / 2])
    xmatch = np.minimum.reduce([diff(l), diff(r), diff(l + r) / 2])
    aligned = np.minimum(ymatch, xmatch)
    info = [
        equality.any(),
        np.triu(partial, 1).sum() / max(1, atom.sum()),
        ((aligned == 0) & ~eye).any(1).mean(),
    ]
    summary = []

    def accumulate(x, mask):
        a = x[mask]
        if not a.size:
            summary.extend((0.0, 0.0, 0.0, 0.0))
        else:
            summary.extend((a.mean(), a.std(), a.min(), a.max()))

    for m in (np.ones(n, bool), atom):
        for value in (width / GRID, height / GRID, area / GRID**2):
            accumulate(value, m)
    for group in (~eye, common_type, ~same, atom_pair & ~eye):
        has = group.any(1)

        def shortest(x):
            return np.where(group, x, 1.0e5).min(1)

        for x in [distance, aligned, ymatch, xmatch, diff(width) + diff(height)]:
            value = shortest(x)
            accumulate(value / GRID, has)
            summary.append(np.count_nonzero(value == 0) / n)
        overlap = np.where(group, relative, 0)
        # Do not provide the audit rule (two exact cutoffs) to the classifier.
        accumulate(overlap.max(1), has)
        summary.append((overlap > 0).sum() / n)
    features = np.asarray(summary, dtype="f")
    return features, np.array(info, dtype=float)


def matrix(raw, split):
    label = "train" if split == 0 else "dev"
    path = ROOT / f"relations-v1-{label}.npz"
    files = [(q, u) for q in (False, True) for u in range(1 if split == 0 else src.REPLICATES // 2)]
    digest = sha256(
        b"".join(sha256(src.locate(split, q, u).read_bytes()).digest() for q, u in files)
    ).hexdigest()
    if path.exists():
        with np.load(path, allow_pickle=False) as ar:
            if ar["digest"].item() != digest:
                raise ValueError("Incompatible numeric draws")
            return ar["ids"], ar["x"], ar["info"]
    ids = src.samples(raw, split, 6400 if split == 0 else 1232)
    values = []
    tokens, idx = raw[:2]
    values.append([geometry(tokens[idx[j] : idx[j + 1] - 1]) for j in ids])
    for mode, rep in files:
        src.trainer.check_stop()
        slots, matrix, offsets = src.candidate(raw, split, mode, rep)
        if not np.array_equal(slots, ids):
            raise ValueError("Expected matching groups")
        values.append([geometry(matrix[a:b]) for a, b in zip(offsets, offsets[1:])])
    x = np.stack([np.stack([v[0] for v in row]) for row in values], axis=1)
    info = np.stack([np.stack([v[1] for v in row]) for row in values], axis=1)
    if not np.isfinite(x).all():
        raise ValueError("Missing measurements")
    np.savez_compressed(path, ids=ids, digest=digest, x=x, info=info)
    print(label, x.shape, flush=True)
    return ids, x, info


def qualities(s, measure, groups, ix=None):
    # s includes the real observation in column zero; selecting alternatives
    # only considers the simulated candidates in columns 1...8.
    diff = s[:, :1] - s[:, 1:]
    real = ((diff > 0) + 0.5 * (diff == 0)).mean(axis=1)
    label = np.zeros_like(s)
    label[:, 0] = 1.0
    if ix is None:
        ix = s[:, 1:].argmax(1)
    chosen = measure[np.arange(len(s)), ix + 1]
    mean = measure[:, 1:].mean(axis=1)
    gain = np.abs(mean - measure[:, 0]).mean(axis=0) - np.abs(chosen - measure[:, 0]).mean(axis=0)
    return dict(
        match=round(float(real.mean()), 6),
        match95=appraisal(real, groups),
        auc=round(float(roc_auc_score(label.flatten(), s.flatten())), 6),
        selected=chosen.mean(axis=0).round(6).tolist(),
        shift=gain.round(6).tolist(),
        delta95=[appraisal(d, groups) for d in (mean - chosen).T],
        absoluteChoices=int((ix < 4).sum()),
    )


def run():
    raw = corpus.read()
    train, x, tm = matrix(raw, 0)
    dev, z, vm = matrix(raw, 1)
    g = raw[-1]
    if set(g[train]) & set(g[dev]):
        raise ValueError("Shared apps")
    n, rep, dim = x.shape
    scale = StandardScaler().fit(x.reshape(-1, dim).astype(float))

    def encode(features):
        return scale.transform(features.reshape(-1, dim).astype(float)).clip(-5.0, 5.0)

    y = np.zeros((n, rep))
    y[:, 0] = 1
    y = y.ravel()
    weights = np.where(y > 0.0, rep - 1, 1.0)
    models = {
        "linear": LogisticRegression(C=0.1, max_iter=1000),
        "tree": HistGradientBoostingClassifier(
            max_iter=100,
            learning_rate=0.068,
            max_leaf_nodes=9,
            l2_regularization=3.0,
            random_state=730,
            early_stopping=False,
        ),
    }
    result = dict(
        n=len(dev),
        groups=len(set(g[dev])),
        train=n,
        alternatives=rep - 1,
        real=vm[:, 0].mean(axis=0).round(6).tolist(),
        random=vm[:, 1:].mean(axis=(0, 1)).round(6).tolist(),
    )
    with threadpool_limits(limits=2):
        for name, model in models.items():
            model.fit(encode(x), y, sample_weight=weights)
            values = model.decision_function(encode(z)).reshape(z.shape[:2])
            result[name] = qualities(values, vm, g[dev])
            if name == "linear":
                modeldata = dict(
                    coef=model.coef_[0].tolist(),
                    mean=scale.mean_.tolist(),
                    scale=scale.scale_.tolist(),
                    bias=model.intercept_[0].item(),
                )
                fit.write(modeldata, ROOT / "linear-v1.json")
    fit.write(result, ROOT / "study.json")
    print(json.dumps(result))


if __name__ == "__main__":
    with fit.awake(True):
        run()
