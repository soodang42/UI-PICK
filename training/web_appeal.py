"""Learn layout-level appeal from averaged human ratings, without exporting screenshots."""
import argparse
import csv
from hashlib import sha256
import json
import os
from pathlib import Path

for key in ("OMP_NUM_THREADS", "OPENBLAS_NUM_THREADS", "MKL_NUM_THREADS"):
    os.environ[key] = "1"

import numpy as np
from PIL import Image
from scipy.spatial.distance import pdist, squareform
from scipy.sparse.csgraph import connected_components
from scipy.stats import spearmanr
from sklearn.ensemble import GradientBoostingRegressor
from sklearn.linear_model import Ridge
from sklearn.model_selection import GroupShuffleSplit
from sklearn.preprocessing import StandardScaler

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / ".local/webbeauty"
OUTPUT = ROOT / "src/composed/web-appeal.json"
SEED = 372


def features(rgb):
    """Feature order, integer thresholds and edge padding match visualFeatures()."""
    r, g, b = rgb.astype(np.int32).transpose(2, 0, 1)
    h, w = r.shape
    yy, xx = np.indices((h, w))
    x, y = (xx+.5)/w, (yy+.5)/h
    lum = 3*r + 6*g + b
    light = lum / 2550
    hi, lo = rgb.max(axis=2), rgb.min(axis=2)
    chroma = hi-lo
    hue = np.where(chroma < 22, 6,
                   np.where(r == hi, np.where(g >= b, 0, 5),
                            np.where(g == hi, np.where(r >= b, 1, 2), np.where(g >= r, 3, 4))))
    swatch = r//64*16 + g//64*4 + b//64
    def hist(code, size):
        return np.bincount(code.ravel(), minlength=size)/code.size
    colors = hist(swatch, 64)
    probs = colors[colors > 0]
    dx = abs(np.diff(lum, axis=1, prepend=lum[:, :1]))
    dy = abs(np.diff(lum, axis=0, prepend=lum[:1, :]))
    diff = np.maximum(dx, dy)
    edge = diff/2550
    mass = edge.sum()
    def weighted(z):
        return float((edge*z).sum()/mass) if mass else .5
    cx, cy = weighted(x), weighted(y)
    result = [
        light.mean(), light.std(), chroma.mean()/255, chroma.std()/255,
        ((r-g)/255).std(), ((r+g-2*b)/510).std(),
        (lum < 180).mean(), (lum > 2390).mean(), (chroma > 110).mean(),
        colors.max(), -np.dot(probs, np.log2(probs))/6,
        *hist(np.minimum(lum//510, 4), 5), *hist(hue, 7),
        dx.mean()/2550, dy.mean()/2550, edge.mean(), edge.std(),
        (diff < 10).mean(), (diff >= 70).mean(), (diff >= 200).mean(), (diff >= 480).mean(),
        np.abs(light-light[::-1, :]).mean(), np.abs(light-light[:, ::-1]).mean(),
        cx, cy, weighted((x-cx)**2) if mass else 0., weighted((y-cy)**2) if mass else 0.,
        edge.mean(axis=0).std(), edge.mean(axis=1).std(),
        edge.mean(axis=0).max(), edge.mean(axis=1).max(),
    ]
    cells = yy*3//h*3 + xx*3//w
    count = np.bincount(cells.ravel(), minlength=9)
    for plane in (light, edge, chroma/255):
        result.extend(np.bincount(cells.ravel(), weights=plane.ravel(), minlength=9)/count)
    return np.array(result)


def prepare():
    with (DATA/"labels.csv").open(encoding="utf-8", newline="") as f:
        entries = sorted(csv.DictReader(f), key=lambda e: e["id"])
    images, hashes, small = [], [], []
    for e in entries:
        with Image.open(DATA/e["path"]) as im:
            if "A" in im.getbands() or "transparency" in im.info:
                im = Image.alpha_composite(Image.new("RGBA", im.size, "white"), im.convert("RGBA"))
            im = im.convert("RGB")
            images.append(np.asarray(im.resize((160, 100), Image.Resampling.LANCZOS)))
            gray = np.asarray(im.convert("L").resize((9, 8), Image.Resampling.LANCZOS), dtype=int)
            hashes.append((np.diff(gray, axis=1) > 0).ravel())
            small.append(np.asarray(im.resize((12, 8), Image.Resampling.LANCZOS)).ravel()/255.)

    # Connect near-duplicates transitively before splitting, without using scores.
    related = (pdist(hashes, "hamming") <= 5/64) | (pdist(small) <= .04*np.sqrt(12*8*3))
    sites = np.array([e["group"] for e in entries])
    edges = squareform(related) | (sites[:, None] == sites[None, :])
    _, groups = connected_components(edges, directed=False)
    ids = np.arange(len(entries))
    base, test = next(GroupShuffleSplit(n_splits=1, test_size=.2, random_state=SEED).split(ids, groups=groups))
    tr, va = next(GroupShuffleSplit(n_splits=1, test_size=.2, random_state=SEED+1).split(base, groups=groups[base]))
    train, valid = base[tr], base[va]
    split = np.zeros(len(ids), dtype=int)
    split[valid], split[test] = 1, 2
    assert not np.any(edges & (split[:, None] != split[None, :]))
    print("grouped", len(ids), len(set(groups)), "largest", np.bincount(groups).max(), "splits", np.bincount(split))
    np.savez(DATA/"pixels.npz", images=images, y=[float(e["score"]) for e in entries],
             groups=groups, train=train, valid=valid, test=test)


def evaluate(actual, scores, prior):
    return {"n": len(actual), "rmse": round(float(np.sqrt(np.mean((scores-actual)**2))), 6),
            "baseline": round(float(np.sqrt(np.mean((prior-actual)**2))), 6),
            "spearman": round(float(spearmanr(scores, actual).statistic), 6)}


def pack_tree(estimator, rate):
    tree = estimator.tree_
    return [[int(tree.feature[i]), float(tree.threshold[i]), int(tree.children_left[i]), int(tree.children_right[i])]
            if tree.feature[i] >= 0 else [-1, float(tree.value[i, 0, 0]*rate)]
            for i in range(tree.node_count)]


def train(final):
    with np.load(DATA/"pixels.npz") as arrays:
        images, y, groups, tr, va, te = (arrays[k] for k in ("images", "y", "groups", "train", "valid", "test"))
    x = np.stack([features(img) for img in images])
    scaler = StandardScaler().fit(x[tr])
    center, scale = y[tr].mean(), y[tr].std()
    choices = []
    for alpha in (20, 100, 500):
        ridge = Ridge(alpha=alpha).fit(scaler.transform(x[tr]), y[tr])
        estimates = ridge.predict(scaler.transform(x[va]))
        choices.append((np.mean((estimates-y[va])**2), alpha, ridge, estimates))
    _, alpha, ridge, linear = min(choices)
    choices = []
    for depth in (2, 3):
        boost = GradientBoostingRegressor(max_depth=depth, n_estimators=120, min_samples_leaf=10,
                                          learning_rate=.07, random_state=SEED).fit(x[tr], y[tr])
        for n, tree in enumerate(boost.staged_predict(x[va]), start=1):
            if n not in (40, 80, 120):
                continue
            for blend in (0., .25, .5, .75, 1.):
                estimate = linear*(1-blend) + tree*blend
                choices.append((np.mean((estimate-y[va])**2), depth, n, blend, boost, estimate))
    _, depth, n, blend, boost, estimate = min(choices)
    valid = evaluate(y[va], estimate, center)
    print(alpha, depth, n, blend, valid, "train", len(tr), "groups", len(set(groups)))
    if not final:
        return

    # Lock the model and the acceptance rule before computing test metrics.
    weights = ridge.coef_/scaler.scale_
    bias = (ridge.intercept_-weights@scaler.mean_)*(1-blend) + blend*center
    trees = [pack_tree(t[0], boost.learning_rate*blend) for t in boost.estimators_[:n]] if blend else []
    model = dict(schema="web-appeal-v1", alpha=alpha, depth=depth, blend=blend, weights=(weights*(1-blend)).tolist(),
                 bias=bias, center=center, scale=scale, trees=trees)
    pred = (1-blend)*ridge.predict(scaler.transform(x[te]))+blend*list(boost.staged_predict(x[te]))[n-1]
    test = evaluate(y[te], pred, center)
    model["accepted"] = all(m["rmse"] < m["baseline"] and m["spearman"] >= .2 for m in (valid, test))
    model["report"] = dict(total=len(images), groups=len(set(groups)), largest=int(np.bincount(groups).max()),
                           train=len(tr), valid=valid, test=test,
                           labels=sha256((DATA/"labels.csv").read_bytes()).hexdigest())
    OUTPUT.write_text(json.dumps(model, separators=(",", ":"), allow_nan=False)+"\n", encoding="utf-8")
    print("test", test, "accepted", model["accepted"])

    # Only training pixels are used for cross-language parity checks.
    sample = tr[:24]
    scores = (1-blend)*ridge.predict(scaler.transform(x[sample]))+blend*list(boost.staged_predict(x[sample]))[n-1]
    (DATA/"parity.rgb").write_bytes(images[sample].tobytes())
    (DATA/"parity.json").write_text(json.dumps(dict(features=x[sample].tolist(), z=((scores-center)/scale).tolist())))


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--prepared", action="store_true", help="Reuse local pixels.npz for the same input files")
    parser.add_argument("--validate-only", action="store_true", help="Do not evaluate on test or write deployment files")
    args = parser.parse_args()
    if not args.prepared:
        prepare()
    train(not args.validate_only)
