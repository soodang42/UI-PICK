"""Estimate differences between drawn menus, without invoking Chrome in production."""

from collections import Counter
from itertools import combinations

import numpy as np
from scipy.optimize import nnls
from scipy.stats import rankdata

from training import strip_data as data, strip_model as model, menu_visual as visual
from training.strip_data import ROOT, OUT, check, json, sha

MODEL = OUT / "metric.json"
FIT = ("strip_data.py", "strip_model.py", "strip_fit.py", "menu_visual.py")
PAIRS = list(combinations(range(18), 2))


def identity():
    fingerprint = data.stamp()
    paths = [ROOT / "training" / n for n in FIT]
    paths += [ROOT / "server" / n for n in ("menu_study.json", "visual_brief.py")]
    fingerprint.update({p.relative_to(ROOT).as_posix(): sha(p) for p in paths})
    return fingerprint


def arrays(which):
    inputs = []
    labels = []
    warnings = Counter()
    formats = Counter()
    for _, words, choices, seen, width, _ in data.capture(which):
        check()
        derived = [model.dimensions(r, words) for r in choices]
        for r, actual in zip(choices, seen, strict=True):
            warnings.update(visual.pressure(actual, width))
            formats[f"{r[-1]}->{actual['format']}"] += 1
        inputs.append([model.fields(derived[i], derived[j]) for i, j in PAIRS])
        labels.append([visual.distance(seen[i], seen[j]) for i, j in PAIRS])
    return np.asarray(inputs, dtype=float), np.asarray(labels), dict(warnings), dict(formats)


def alternatives(x):
    categoric = np.stack((x[:, :, 0], x[:, :, 1], x[:, :, 2]), axis=2)
    raw = np.concatenate((categoric, x[:, :, [9, 11, 13, 15]]), axis=2)
    return dict(category=categoric, rawMean=raw.mean(axis=2, keepdims=True), raw=raw, learned=x)


def fit(x, y):
    return {
        name: nnls(arr.reshape(-1, arr.shape[2]), y.ravel())[0].round(10).tolist()
        for name, arr in alternatives(x).items()
    }


def predict(x, coef):
    p = np.clip(x @ np.asarray(coef), 0.0, 1.0)
    if not np.isfinite(p).all():
        raise ArithmeticError("Invalid forecast")
    return p


def spearman(p, y):
    a = rankdata(p, axis=1)
    b = rankdata(y, axis=1)
    a -= a.mean(axis=1)[:, None]
    b -= b.mean(axis=1)[:, None]
    den = np.linalg.norm(a, axis=1) * np.linalg.norm(b, axis=1)
    return (a * b).sum(axis=1) / np.maximum(den, 1.0e-12)


def scores(x, y, variants):
    out = {}
    for name, arr in alternatives(x).items():
        p = predict(arr, variants[name])
        err = abs(p - y)
        out[name] = {
            "mae": float(err.mean()),
            "p95": float(np.quantile(err, 0.95)),
            "rank": float(spearman(p, y).mean()),
            "close_mae": float(err[y < 0.1].mean()),
            "similar_rate": float((y < 0.1).mean()),
        }
    return out


def valid(values):
    return (
        len(values) == 26
        and min(values) >= 0
        and max(values) <= 2
        and sum(values) < 4
        and np.isfinite(values).all()
    )


def green(stats):
    metric = stats["learned"]
    return all(
        (
            metric["mae"] < stats[k]["mae"]
            and metric["rank"] > stats[k]["rank"]
            and metric["close_mae"] < stats[k]["close_mae"]
        )
        for k in ("category", "rawMean", "raw")
    )


def read():
    result = json.loads(MODEL.read_text(encoding="utf8"))
    if result["identity"] != identity() or not valid(result["coefs"]["learned"]):
        raise RuntimeError("Fresh fit required")
    return result


def main():
    x, y, w, f = arrays("learn")
    coefs = fit(x, y)
    if not valid(coefs["learned"]):
        raise ValueError(coefs["learned"])
    train = scores(x, y, coefs)
    xd, yd, wd, fd = arrays("dev")
    dev = scores(xd, yd, coefs)
    record = dict(
        identity=identity(),
        coefs=coefs,
        learn=train,
        dev=dev,
        learn_count=y.size,
        dev_count=yd.size,
        passed=green(dev),
        warnings=[w, wd],
        formats=[f, fd],
    )
    check()
    text = json.dumps(record, indent=2, sort_keys=True, allow_nan=False)
    if MODEL.exists() and text != MODEL.read_text(encoding="utf8"):
        raise RuntimeError("Preserve previous fit")
    MODEL.write_text(text, encoding="utf8")
    print("pairs", y.size, yd.size, "passed", green(dev))
    print(dev)
    print(coefs["learned"])
    print("pressure", w, wd, "formats", f, fd)


if __name__ == "__main__":
    main()
