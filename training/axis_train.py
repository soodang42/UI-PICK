"""Fit a distribution committee by held-app proper probability scores.

Cross-fit both the original neural field and conditional ordinal trees. Keep
the older network's training-only epoch choice fixed. No access to dev or test
during fitting, weighting or tree selection.
"""

from training import anchor_field as prior, axis_vote as inference
from training.anchor_field import (
    original,
    stop,
    digest,
    write,
    SEEDS,
    FOLDS,
    a,
    torch,
    np,
    json,
    awake,
    threadpool_limits,
    BINS,
)
from sklearn.tree import DecisionTreeRegressor
from scipy.optimize import minimize
from time import monotonic

TYPES = ("neural", "shallow", "local", "jitter")
DIR = prior.DEST.parent / "axis-v1"
REPORT = DIR / "fit.json"
MODEL = DIR / "model.json"
TREES = 64
FLOOR = 12


def signature():
    saved = json.loads(prior.TRAIN.read_bytes())
    if saved["code"] != prior.signature() or saved["weights"] != digest(prior.WEIGHTS):
        raise ValueError("Wrong geometry field")
    return dict(source=digest(prior.TRAIN), fit=digest(__file__), predict=digest(inference.__file__))


def features(x):
    return np.array([inference.vector(s[:4], s[4:]) for s in x])


def pack(tree, groups, x, y, mass):
    assigned = tree.apply(x)
    raw = tree.tree_
    entries = []
    for node, j in enumerate(raw.feature):
        if j < 0:
            ids = np.flatnonzero(assigned == node)
            if len(np.unique(groups[ids])) < FLOOR:
                raise ValueError("Too few applications per leaf")
            row = np.average(y[ids], weights=mass[ids], axis=0)
            entries.append([np.rint(row * 16384).astype(int).tolist()])
        else:
            entries.append(
                [
                    int(j),
                    float(raw.threshold[node]),
                    int(raw.children_left[node]),
                    int(raw.children_right[node]),
                ]
            )
    return entries


def forest(kind, train, seed):
    rng = np.random.default_rng(seed)
    if kind not in TYPES[1:]:
        raise ValueError("Unsupported method")
    response = prior.label(torch.tensor(train.y)).numpy()
    # Split each leaf by cumulative error, not the mean of the coordinates.
    objective = response.cumsum(2).reshape(len(response), -1)
    distinct, g = np.unique(train.group, return_inverse=True)
    g = g.ravel()
    order = np.argsort(g)
    counts = np.bincount(g)
    starts = counts.cumsum() - counts
    if len(distinct) < FLOOR * 4:
        raise ValueError("Not enough independent source groups")
    trees = []
    for n in range(TREES):
        stop()
        # A single screen per app to prevent a popular app dominating a leaf.
        ids = order[starts + rng.integers(0, counts)]
        ids = ids[rng.permutation(len(ids))[: round(0.94 * len(ids))]]
        perturbed = kind == "jitter" and n % 3 != 0
        x = features(train.draw(int(rng.integers(0, 2**30)), perturbed)[ids])
        depth = 5 if kind == "shallow" else 8
        leaf = 30 if kind == "shallow" else FLOOR
        t = DecisionTreeRegressor(
            max_depth=depth,
            min_samples_leaf=leaf,
            max_features=0.52,
            random_state=int(rng.integers(1, 2**30)),
        )
        t.fit(x, objective[ids])
        trees.append(pack(t, g[ids], x, response[ids], np.ones(len(ids))))
    return trees


def estimate(bank, points):
    x = features(points)
    z = np.zeros((len(points), 4, BINS))
    for tree in bank:
        # Use the exact portable split rule after calibration and rounding.
        rows = np.array([inference.traverse(tree, q) for q in x], dtype=float)
        z += rows / rows.sum(2, keepdims=True) / len(bank)
    return z


def learn_weights(pred, reference, apps):
    # E experts x P perturbations x N examples x 4 axes x 32 bin probabilities.
    n = len(pred)
    if pred.shape[2:] != reference.shape or not np.allclose(pred.sum(-1), 1.0, atol=1.0e-5):
        raise ValueError("Mismatched folds")
    err = np.cumsum(pred - reference[None, None], axis=-1)
    _, inverse, counts = np.unique(apps, return_inverse=True, return_counts=True)
    weight = 1 / counts[inverse]
    weight /= weight.sum()
    selected = []
    costs = []
    for dim in range(4):
        a = err[:, :, :, dim, :]
        q = np.einsum("epib,fpib,i->ef", a, a, weight, optimize=True) / (a.shape[1] * a.shape[-1])
        penalized = q + 1.0e-5 * np.eye(n)
        fit = minimize(
            lambda u: float(u @ penalized @ u),
            np.ones(n) / n,
            jac=lambda u: 2 * penalized @ u,
            method="SLSQP",
            bounds=[(0, 1)] * n,
            constraints=dict(type="eq", fun=lambda u: u.sum() - 1),
            options={"ftol": 1.0e-13, "maxiter": 300},
        )
        if not fit.success:
            raise ValueError("Weight estimation failed")
        coef = fit.x.clip(min=0)
        coef[coef < 0.0001] = 0
        coef /= coef.sum()
        selected.append(coef)
        costs.append([*np.diag(q), coef @ q @ coef])
    return np.array(selected).T, np.array(costs)


def train():
    stop()
    DIR.mkdir(parents=True, exist_ok=True)
    stamp = signature()
    if REPORT.exists():
        doc = json.loads(REPORT.read_bytes())
        if doc["source"] != stamp or doc["model"] != digest(MODEL):
            raise ValueError("Stale result")
        return
    torch.set_num_threads(1)
    dataset = a.load("train")
    allocation = original.folds(dataset)
    epoch = json.loads(prior.TRAIN.read_bytes())["epoch"]
    which = prior.EPOCHS.index(epoch)
    out = np.empty((len(TYPES), 3, len(allocation), 4, BINS))
    y = prior.label(torch.tensor(dataset.y)).numpy()
    start = monotonic()
    for k in range(FOLDS):
        stop()
        va = allocation == k

        def subset(index):
            return a.Batch(dataset.group[index], dataset.x[index], dataset.y[index])

        train = subset(~va)
        valid = subset(va)
        if np.intersect1d(train.group, valid.group).size:
            raise ValueError("Overlapping app")
        pred = np.mean([prior.train(train, valid, s)[0][which] for s in SEEDS], axis=0)
        out[0][:, va] = pred
        for j, kind in enumerate(TYPES[1:], 1):
            trees = forest(kind, train, 1973 + k * 237 + j * 131)
            for idx in range(3):
                probes = valid.draw(713 + idx, idx != 0)
                out[j, idx][va] = estimate(trees, probes)
        print("fold", k, "elapsed", round(monotonic() - start, 2), flush=True)
    coef, errors = learn_weights(out, y, dataset.group)
    runs = []
    for j, kind in enumerate(TYPES):
        if coef[j].sum() == 0:
            continue
        model = (
            json.loads(prior.WEIGHTS.read_bytes()) if j == 0 else forest(kind, dataset, 4957 + j * 131)
        )
        runs.append(dict(kind=kind, weights=coef[j].tolist(), model=model))
    stop()
    write(dict(experts=runs, bins=BINS), MODEL)
    write(
        dict(
            source=stamp,
            model=digest(MODEL),
            coefficients=coef.tolist(),
            loss=errors.tolist(),
            screens=len(allocation),
            apps=len(set(dataset.group)),
            kinds=TYPES,
        ),
        REPORT,
    )
    print("mixture", coef.round(4), "crps", errors.mean(0).round(6), flush=True)


if __name__ == "__main__":
    with awake(True), threadpool_limits(limits=1):
        train()
