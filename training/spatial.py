"""Fit a mixture of local linear layout generators from Screen Annotation."""
import csv
from hashlib import sha256
import json
import os
from pathlib import Path
import sys

for key in ("OMP_NUM_THREADS", "OPENBLAS_NUM_THREADS", "MKL_NUM_THREADS"):
    os.environ[key] = "1"

import numpy as np
from sklearn.cluster import KMeans
from sklearn.linear_model import LogisticRegression, Ridge

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from training.affordance import TAG
from learning.layout.train import BOX, LEX

CONTENT = {"LIST_ITEM", "IMAGE", "MAP", "TEXT", "LABEL", "PICTOGRAM", "VIDEO"}
TOOLS = {"BUTTON", "TEXT_INPUT", "CHECKBOX", "SWITCH", "RADIO_BUTTON", "SLIDER"}
NAV = {"NAVIGATION_BAR", "TOOLBAR"}
SEED = 427
SCALE = np.array([.24, .30, .34, .28, .31, .27])


def spatial_targets(text):
    """Labels are geometric proxies, not user gaze or human ratings."""
    content, tools, nav, occupied = [], [], [], set()
    for kind, *coords in BOX.findall(text):
        left, right, top, bottom = [int(c) / 999 for c in coords]
        width, height = right-left, bottom-top
        if width < .02 or height < .01 or width * height > .9:
            continue
        box = ((left+right)/2, (top+bottom)/2, width, height)
        if kind in CONTENT:
            content.append(box)
        elif kind in TOOLS:
            tools.append(box)
        elif kind in NAV:
            nav.append(box)
        else:
            continue
        occupied.add((round(box[0]*12), round(box[1]*24)))
    if not content or not (tools or nav):
        return None
    area = lambda r: r[2]*r[3]
    focus = max(content, key=area)
    command = max(tools or nav, key=area)
    return [*focus, command[1], min(1, (len(occupied)/48)**.5)]


def load(split, used):
    path = ROOT / ".local/screenai" / (split+".csv")
    pairs, total = [], 0
    with path.open(encoding="utf-8-sig", newline="") as f:
        for row in csv.DictReader(f):
            uid = row["screen_id"]
            if not uid or uid in used:
                raise ValueError("missing or reused screen ID")
            used.add(uid)
            total += 1
            text = row["screen_annotation"]
            target = spatial_targets(text)
            if target is None:
                continue
            caption = TAG.sub(" ", text)
            pairs.append(([int(bool(rx.search(caption))) for rx in LEX.values()], target))
    x, y = map(np.array, zip(*pairs))
    return x, y, dict(screens=total, usable=len(y), combinations=len(set(map(tuple, x))),
                      sha256=sha256(path.read_bytes()).hexdigest())


def array(a):
    return np.round(a, 7).tolist()


def fit(x, y):
    # Labels and quantization scales use no validation/test observations.
    groups = KMeans(n_clusters=16, random_state=SEED, n_init=8).fit_predict(y/SCALE)
    gate = LogisticRegression(alpha=3.0, max_iter=600).fit(x, groups)
    components = []
    for j in gate.classes_:
        inside = groups == j
        inputs, targets = x[inside], y[inside]
        model = Ridge(alpha=60).fit(inputs, targets)
        residuals = targets - model.predict(inputs)
        # Cholesky factors preserve dependencies between location and size.
        chol = np.linalg.cholesky(np.cov(residuals.T) + 1e-6*np.eye(y.shape[1]))
        components.append(dict(n=len(inputs), center=array(targets.mean(axis=0)),
                               bias=array(model.intercept_), weights=array(model.coef_), noise=array(chol)))
    return dict(schema="spatial-v1", actions=list(LEX), scale=array(SCALE),
                gates=dict(weights=array(gate.coef_), bias=array(gate.intercept_)),
                components=components)


def evaluate(model, x, y, meta, patterns, mean):
    comp = model["components"]
    centroids = np.array([c["center"] for c in comp])
    prior = np.array([c["n"] for c in comp], dtype=float)
    prior /= prior.sum()
    logits = x@np.array(model["gates"]["weights"]).T + model["gates"]["bias"]
    prob = np.exp(logits - logits.max(axis=1, keepdims=True))
    prob /= prob.sum(axis=1, keepdims=True)
    targets = (((y[:,None,:]-centroids)/SCALE)**2).sum(axis=-1).argmin(axis=1)
    estimates = np.array([x@np.array(c["weights"]).T+c["bias"] for c in comp])
    pred = np.einsum("nk,knf->nf", prob, estimates)

    def measure(idx):
        actual = targets[idx]
        if not len(actual):
            return None
        def rmse(v):
            return round(float(np.sqrt(np.mean((v-y[idx])**2))), 6)
        def nll(p):
            return round(float(-np.log(p).mean()), 6)
        return dict(n=len(actual), prior_nll=nll(prior[actual]), learned_nll=nll(prob[idx, actual]),
                    mean_rmse=rmse(mean), learned_rmse=rmse(pred[idx]))
    unseen = np.array([tuple(row) not in patterns and row.sum() >= 2 for row in x])
    return {**meta, **measure(np.ones(len(y), dtype=bool)), "new_combinations": measure(unseen)}


def main():
    used = set()
    x, y, meta = load("train", used)
    model = fit(x, y)
    patterns = set(map(tuple, x))
    metrics = {"train": meta}
    for split in ("valid", "test"):
        metrics[split] = evaluate(model, *load(split, used), patterns, y.mean(axis=0))
    model["metrics"] = metrics
    out = ROOT / "server/spatial.json"
    out.write_text(json.dumps(model, separators=(",", ":"))+"\n", encoding="utf8")
    print(metrics)
    print("Sizes and centers")
    for c in model["components"]:
        print(c["n"], np.round(c["center"], 2))


if __name__ == "__main__":
    main()
