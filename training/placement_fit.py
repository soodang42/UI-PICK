"""Learn a compact ranker for planner-compatible positions.

Only normalized geometry, never a screen, prompt or target app, is exported.
"""

from training import placement_data as data
from training.placement_data import np, features, BASE, sha256
from sklearn.linear_model import Ridge
from sklearn.neural_network import MLPRegressor
from sklearn.preprocessing import StandardScaler
from threadpoolctl import threadpool_limits
import json
import argparse

LOCK = BASE / "locked.json"
RESULT = BASE / "check.json"
WEIGHTS = BASE / "ranker.json"
TARGETS = (
    "total",
    "photo",
    "title",
    "action",
    "order",
    "headlineWidth",
    "actionX",
    "actionY",
    "actionWidth",
)


def mean_bounds(x, groups):
    ids = np.unique(groups, return_inverse=True)[1]
    counts = np.bincount(ids)
    rng = np.random.default_rng(89984)
    draw = rng.integers(len(counts), size=(4000, len(counts)))
    batch = np.bincount(ids, weights=x)
    ratio = batch[draw].sum(1) / counts[draw].sum(1)
    return np.quantile(ratio, [0.025, 0.975]).round(7).tolist()


def metrics(sample, pred, intervals=False):
    groups, ids, x, baseline, loss = sample
    index = np.arange(len(x))
    old_idx = baseline.argmax(1)
    new_idx = pred.argmax(1)
    old = loss[index, old_idx]
    new = loss[index, new_idx]

    def measure(z):
        return {k: round(float(v), 7) for k, v in zip(TARGETS, z.mean(0))}

    result = dict(
        n=int(len(np.unique(ids))),
        apps=int(len(np.unique(groups))),
        changed=round(float((old_idx != new_idx).mean()), 6),
        baseline=measure(old),
        trained=measure(new),
        gain=measure(old - new),
    )
    if intervals:
        result["intervals"] = {k: mean_bounds(v, groups) for k, v in zip(TARGETS, (old - new).T)}
    return result


def fit(train):
    _, _, x, baseline, y = train
    z = x.reshape(-1, x.shape[-1]).astype(float)
    scale = StandardScaler().fit(z)
    X = scale.transform(z).clip(-5.0, 5.0)

    def pack(mats):
        return dict(
            center=scale.mean_.round(8).tolist(),
            scale=scale.scale_.round(8).tolist(),
            layers=[[w.T.round(8).tolist(), b.round(8).tolist()] for w, b in mats],
        )

    # Estimate reference reconstruction cost. This is not a human rating.
    # The listwise linear estimator removes each screen's shared component.
    target = y[:, :, 0]
    view = X.reshape(x.shape)
    centered = (view - view.mean(1, keepdims=True)).reshape(X.shape)
    for rate in (500.0, 5000.0):
        lin = Ridge(alpha=rate, fit_intercept=False).fit(
            centered, 8 * (target.mean(1, keepdims=True) - target).reshape(-1)
        )
        yield f"ridge-{rate}", pack([(lin.coef_[:, None], np.zeros(1))])
    for neurons in (8, 24):
        for rounds in (10, 26):
            model = MLPRegressor(
                hidden_layer_sizes=(neurons,),
                alpha=0.3,
                batch_size=256,
                learning_rate_init=0.0025,
                random_state=3924 + neurons,
                max_iter=rounds,
                tol=0,
                n_iter_no_change=rounds + 1,
            )
            model.fit(X, (0.15 - target.ravel()) * 8.0)
            yield f"neural-{neurons}-{rounds}", pack(zip(model.coefs_, model.intercepts_))


def model_predict(features_in, p):
    z = ((features_in - np.asarray(p["center"])) / np.asarray(p["scale"])).clip(-5.0, 5.0)
    for i, (matrix, bias) in enumerate(p["layers"]):
        if i:
            z = np.maximum(z, 0)
        z = z @ np.asarray(matrix).T + bias
    out = z.squeeze(-1)
    for point, actual in zip(features_in[::55, 0], out[::55, 0]):
        if abs(features.predict(point.tolist(), p) - actual) > 1e-6:
            raise ValueError("Incompatible inference")
    return out


def combine(b, s, w):
    # Restrict to alternatives within a small band of the initial winner.
    return np.where(b >= b.max(1, keepdims=True) - 0.32, b + w * s.clip(-2.0, 2.0), -1e4)


def digest(path):
    return sha256(path.read_bytes()).hexdigest()


def select():
    if LOCK.exists() or RESULT.exists():
        raise ValueError("Model selection has already been frozen")
    train = data.load("train", 3)
    develop = data.load("valid", 3)
    x = develop[2]
    baseline = develop[3]
    options = []
    for tag, model in fit(train):
        scores = model_predict(x, model)
        for coefficient in (0.125, 0.375, 0.75, 1.25):
            report = metrics(develop, combine(baseline, scores, coefficient))
            g = report["gain"]
            if g["action"] <= 0 or g["photo"] < -0.006 or g["title"] < -0.005:
                continue
            options.append((g["total"], dict(**model, strength=coefficient, tag=tag)))
    if not options:
        raise ValueError("No acceptable candidate on development data")
    selected = max(options, key=lambda a: a[0])[1]
    scored = combine(baseline, model_predict(x, selected), selected["strength"])
    result = metrics(develop, scored, True)
    WEIGHTS.write_text(json.dumps(selected, separators=(",", ":")), encoding="utf8")
    record = dict(
        weights=digest(WEIGHTS),
        train=digest(BASE / "train-3.npz"),
        dev=digest(BASE / "valid-3.npz"),
        method=selected["tag"],
        strength=selected["strength"],
        development=result,
        eligible=result["gain"]["total"] > 0 and result["gain"]["action"] > 0,
    )
    with LOCK.open("x", encoding="utf8") as f:
        json.dump(record, f, sort_keys=True)
    print(
        record["method"],
        record["strength"],
        result["gain"],
        result["intervals"]["total"],
        record["eligible"],
    )


def check():
    if RESULT.exists():
        raise ValueError("Locked result already recorded")
    info = json.loads(LOCK.read_bytes())
    if (
        not info["eligible"]
        or digest(WEIGHTS) != info["weights"]
        or info["train"] != digest(BASE / "train-3.npz")
        or info["dev"] != digest(BASE / "valid-3.npz")
    ):
        raise ValueError("Changed or ineligible model")
    data.build("test", 3)
    held = data.load("test", 3)
    model = json.loads(WEIGHTS.read_bytes())
    scored = combine(held[3], model_predict(held[2], model), model["strength"])
    result = metrics(held, scored, True)
    result["eligible"] = (
        result["intervals"]["total"][0] > 0
        and result["intervals"]["action"][0] > 0
        and result["gain"]["photo"] > -0.006
        and result["gain"]["title"] > -0.005
    )
    with RESULT.open("x", encoding="utf8") as f:
        json.dump(dict(weights=info["weights"], result=result), f, sort_keys=True)
    print(result)


def export():
    from pathlib import Path

    record = json.loads(RESULT.read_bytes())
    report = record["result"]
    if (
        report["eligible"] is not True
        or report["n"] != 358
        or report["intervals"]["total"][0] <= 0
        or report["intervals"]["action"][0] <= 0
        or digest(WEIGHTS) != record["weights"]
        or json.loads(LOCK.read_bytes())["weights"] != record["weights"]
    ):
        raise ValueError("Unverified checkpoint")
    net = json.loads(WEIGHTS.read_bytes())
    held = data.load("test", 3)
    results = metrics(held, combine(held[3], model_predict(held[2], net), net["strength"]), True)
    if dict(results, eligible=True) != report:
        raise ValueError("Results did not reproduce")
    out = Path(features.__file__).with_suffix(".json")
    out.write_text(
        json.dumps(
            dict(schema="placement-v1", review=report, net=net), separators=(",", ":"), allow_nan=False
        )
        + "\n",
        encoding="utf8",
    )
    print("exported", out.name, out.stat().st_size)


if __name__ == "__main__":
    cmd = argparse.ArgumentParser()
    cmd.add_argument("--confirm", action="store_true")
    cmd.add_argument("--export", action="store_true")
    args = cmd.parse_args()
    with threadpool_limits(limits=2):
        export() if args.export else (check() if args.confirm else select())
