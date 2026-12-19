"""Fit action-conditioned estimates of bottom control geometry on Screen Annotation."""
import csv
from hashlib import sha256
import json
import os
from pathlib import Path
import sys

for key in ("OMP_NUM_THREADS", "OPENBLAS_NUM_THREADS", "MKL_NUM_THREADS"):
    os.environ[key] = "1"

import numpy as np
from sklearn.linear_model import Ridge

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from training.affordance import TAG
from learning.layout.train import BOX, LEX

TARGETS = ("density", "span", "labels", "emphasis")
CONTAINERS = {"NAVIGATION_BAR", "TOOLBAR"}


def _row(boxes, kind):
    row = sorted((x, y, w*h) for k, x, y, w, h in boxes if k == kind and w <= 370)
    if not 3 <= len(row) <= 5:
        return []
    xs, ys, _ = zip(*row)
    steps = [b-a for a, b in zip(xs, xs[1:])]
    if (max(ys)-min(ys) > 32 or xs[-1]-xs[0] < 500 or
            min(steps) < 100 or max(steps) > 1.85*min(steps)):
        return []
    return row


def extract(annotation):
    """Require a marked app control strip. Reject the Android bottom system bar."""
    if not any(k in annotation for k in CONTAINERS):
        return None
    boxes, bars = [], []
    for kind, *coords in BOX.findall(annotation):
        left, right, top, bottom = map(int, coords)
        width, height = right-left, bottom-top
        if width < 14 or height < 9:
            continue
        if kind in CONTAINERS and 760 <= top <= 900 and 885 <= bottom <= 953 and width >= 620 and 35 <= height <= 155:
            bars.append((left, right, top, bottom))
        if top >= 735 and kind in ("BUTTON", "PICTOGRAM", "TEXT", "LABEL"):
            boxes.append((kind, (left+right)/2, (top+bottom)/2, width, height))
    for left, right, top, bottom in bars:
        inside = [r for r in boxes if left <= r[1] <= right and top <= r[2] <= bottom]
        buttons = _row(inside, "BUTTON")
        icons = _row(inside, "PICTOGRAM")
        row = buttons or icons
        if not row or (buttons and icons and (len(buttons) != len(icons)
                or any(abs(b[0]-i[0]) > 65 for b, i in zip(buttons, icons)))):
            continue
        n = len(row)
        stacked = sum(any(k in ("TEXT", "LABEL") and abs(x-i) <= 48 and 10 <= y-j <= 92
                          for k, x, y, _, _ in inside) for i, j, _ in icons)
        areas = sorted(a for _, _, a in (icons or buttons))
        y = [(n-3)/2, (row[-1][0]-row[0][0])/999, float(stacked*3 >= n*2),
             float(areas[-1] >= areas[-2]*1.5)]
        # Retain only action indicators, never caption words or object types.
        caption = TAG.sub(" ", annotation)
        x = [int(bool(rx.search(caption))) for rx in LEX.values()]
        return x, y
    return None


def load(split, used):
    path = ROOT / ".local" / "screenai" / (split+".csv")
    pairs, total = [], 0
    with path.open(encoding="utf-8-sig", newline="") as stream:
        for row in csv.DictReader(stream):
            uid = row["screen_id"]
            if not uid or uid in used:
                raise ValueError("Missing or reused screen ID")
            total += 1
            used.add(uid)
            pair = extract(row["screen_annotation"])
            if pair:
                pairs.append(pair)
    x, y = map(np.array, zip(*pairs))
    return x, y, dict(screens=total, usable=len(y), with_action=int((x.sum(axis=1)>0).sum()),
                      counts=[int((y[:, 0] == d).sum()) for d in (0, .5, 1)],
                      positives=y[:, 2:].sum(axis=0).astype(int).tolist(),
                      sha256=sha256(path.read_bytes()).hexdigest())


def predict(x, weights, bias, prior):
    values = np.clip(x @ weights.T + bias, 0, 1)
    values[x.sum(axis=1)==0] = prior
    return values


def fit(x, y, val_x, val_y):
    prior = y.mean(axis=0).round(7)
    penalties = np.array([2, 8, 24, 64, 128])
    models, losses = [], []
    for alpha in penalties:
        model = Ridge(alpha=float(alpha)).fit(x, y)
        pred = predict(val_x, model.coef_, model.intercept_, prior)
        losses.append(((pred-val_y)**2).mean(axis=0))
        models.append(model)
    best = np.argmin(losses, axis=0)
    weights = np.stack([models[j].coef_[i] for i, j in enumerate(best)]).round(7)
    bias = np.array([models[j].intercept_[i] for i, j in enumerate(best)]).round(7)
    return dict(schema="dock-v1", actions=list(LEX), targets=TARGETS, alpha=penalties[best].tolist(),
                weights=weights.tolist(), bias=bias.tolist(), prior=prior.tolist())


def evaluate(model, x, y, info):
    estimate = predict(x, np.array(model["weights"]), model["bias"], model["prior"])
    def mse(pred):
        return ((pred-y)**2).mean(axis=0).round(7).tolist()
    return {**info, "prior_mse": mse(model["prior"]), "learned_mse": mse(estimate)}


def main():
    used = set()
    x, y, train = load("train", used)
    a, b, valid = load("valid", used)
    model = fit(x, y, a, b)
    model["metrics"] = dict(train=train, valid=evaluate(model, a, b, valid),
                            test=evaluate(model, *load("test", used)))
    out = ROOT / "server/dock.json"
    out.write_text(json.dumps(model, separators=(",", ":"))+"\n", encoding="utf-8")
    print(model["alpha"], model["prior"], model["metrics"])


if __name__ == "__main__":
    main()
