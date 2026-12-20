"""Offline diagnostic of the bottom menu label signal on public TRAIN data.

No calls to the planner, server, image or inference providers. No model is
saved. Only terms from the existing public action lexicon become features.
"""

import os

for key in ("OPENBLAS_NUM_THREADS", "OMP_NUM_THREADS", "MKL_NUM_THREADS", "BLIS_NUM_THREADS"):
    os.environ[key] = "1"

import csv
from hashlib import sha256
import json
from pathlib import Path
import sys

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from training import dock
import numpy as np
from sklearn.linear_model import Ridge
from sklearn.metrics import roc_auc_score
from sklearn.model_selection import GroupKFold


PATH = dock.ROOT / ".local/screenai/train.csv"
ALPHA = 64.0


def body_annotation(annotation):
    """Only descriptors inside boxes *entirely* within the main content.

    Deliberately exclude the top strip and anything touching the dock
    detection band (top >= 735). Omit tags, coordinates and unboxed prose.
    """
    text, layout = [], []
    for m in dock.BOX.finditer(annotation):
        tag, l, r, t, b = m.groups()
        l, r, t, b = map(int, (l, r, t, b))
        if t < 90 or b >= 735 or b <= t or r <= l or tag in dock.CONTAINERS:
            continue
        text.append(dock.TAG.sub(" ", annotation[m.end(1) : m.start(2)]))
        layout.append((tag, *(round(q / 20) for q in (l, r, t, b))))
    descriptor = " . ".join(text)
    return tuple(int(bool(rx.search(descriptor))) for rx in dock.LEX.values()), tuple(sorted(layout))


def read():
    seen, rows, layouts, sets = set(), [], {}, {}
    with PATH.open(encoding="utf-8-sig", newline="") as f:
        for row in csv.DictReader(f):
            uid = row["screen_id"]
            if not uid or uid in seen:
                raise ValueError("Invalid training screen ID")
            seen.add(uid)
            extracted = dock.extract(row["screen_annotation"])
            if extracted is None:
                continue
            original, y = extracted
            body, key = body_annotation(row["screen_annotation"])
            rows.append(
                (
                    original,
                    body,
                    round(3 + y[0] * 2),
                    int(y[2]),
                    layouts.setdefault(key, len(layouts)),
                    sets.setdefault(body, len(sets)),
                )
            )
    full, body, count, y, layouts, signals = map(np.asarray, zip(*rows))
    stats = dict(
        trainSHA256=sha256(PATH.read_bytes()).hexdigest(),
        screens=len(seen),
        usable=len(rows),
        positive=int(y.sum()),
        allActions=int(full.any(1).sum()),
        bodyActions=int(body.any(1).sum()),
        changed=int((full != body).any(1).sum()),
        layouts=len(set(layouts)),
        combinations=len(set(signals)),
    )
    return (full, body, count, y, layouts, signals), stats


def grouped_scores(y, count, groups, fold_ids, pred):
    groups = np.asarray(groups)
    losses = {name: (values - y) ** 2 for name, values in pred.items()}
    output = {}
    for key, loss in losses.items():
        row = dict(brier=round(float(loss.mean()), 7))
        # Compare rows with equal tab counts under the SAME fitted model.
        # Otherwise the different fold intercepts could distort ranking.
        auc = []
        for fold in range(5):
            for n in (3, 4, 5):
                idx = (count == n) & (fold_ids == fold)
                if len(np.unique(y[idx])) == 2:
                    auc.append(roc_auc_score(y[idx], pred[key][idx]))
        row["macroAucByFoldCount"] = round(float(np.mean(auc)), 6)
        output[key] = row
    # Resample entire groups, preserving paired predictions and unequal sizes.
    rng = np.random.default_rng(1221)
    _, idx = np.unique(groups, return_inverse=True)
    n = np.bincount(idx)
    draw = rng.integers(len(n), size=(4000, len(n)))
    den = n[draw].sum(1)
    for cmp, base in (
        ("full", "tabs"),
        ("body", "tabs"),
        ("body", "volume"),
        ("masked", "tabs"),
        ("dockBody", "dockFull"),
        ("dockBody", "flat"),
        ("dockRefit", "dockBody"),
    ):
        delta = losses[cmp] - losses[base]
        num = np.bincount(idx, weights=delta)[draw].sum(1)
        output[cmp + "Minus" + base] = [
            round(float(delta.mean()), 7),
            *np.quantile(num / den, [0.025, 0.975]).round(7).tolist(),
        ]
    return output


def estimate(data, grouping):
    full, body, count, y, layouts, combos = data
    groups = layouts if grouping == "geometry" else combos
    folds = GroupKFold(n_splits=5).split(body, y, groups)
    pred = {
        k: np.full(len(y), np.nan)
        for k in (
            "flat",
            "dockFull",
            "dockBody",
            "dockRefit",
            "tabs",
            "volume",
            "full",
            "body",
            "masked",
        )
    }
    fold_ids = np.full(len(y), -1)
    for fold, (train, val) in enumerate(folds):
        if set(groups[train]) & set(groups[val]):
            raise ValueError("Fold leakage")
        fold_ids[val] = fold
        # Refit the original one-output estimator on training rows only.
        # Keep its no-action fallback in both deployment approximations.
        mean = y[train].mean()
        pred["flat"][val] = mean
        for name, fit_input, observed in (
            ("dockFull", full, full),
            ("dockBody", full, body),
            ("dockRefit", body, body),
        ):
            model = Ridge(alpha=ALPHA).fit(fit_input[train], y[train])
            values = np.clip(model.predict(observed[val]), 0, 1)
            values[~observed[val].any(1)] = mean
            pred[name][val] = values
        # Hold the number of tabs constant and remove its mean from the target.
        # Center actions by the same training-only strata. No regularization
        # on the intercept for each count. No model sees development rows.
        x, z, target = (a.astype(float).copy() for a in (full, body, y))
        for level in (3, 4, 5):
            part = train[count[train] == level]
            if not len(part):
                raise ValueError("Missing tab count")
            sel = count == level
            x[sel] -= full[part].mean(0)
            z[sel] -= body[part].mean(0)
            target[sel] -= y[part].mean()
            pred["tabs"][val[count[val] == level]] = y[part].mean()
        baseline = pred["tabs"][val]
        for k, a in (("volume", z.sum(1, keepdims=True)), ("full", x), ("body", z)):
            model = Ridge(alpha=ALPHA, fit_intercept=False).fit(a[train], target[train])
            pred[k][val] = np.clip(baseline + model.predict(a[val]), 0, 1)
            if k == "full":
                # Apply a full-caption fit to body-only evidence. The same
                # full-caption scaling as in training is required.
                shift = x[val] + body[val] - full[val]
                pred["masked"][val] = np.clip(baseline + model.predict(shift), 0, 1)
    if any(not np.isfinite(p).all() for p in pred.values()):
        raise ValueError("Incomplete predictions")
    return grouped_scores(y, count, groups, fold_ids, pred)


def main():
    data, stats = read()
    print(
        json.dumps(
            {"source": stats, **{name: estimate(data, name) for name in ("geometry", "combination")}},
            indent=2,
            allow_nan=False,
        )
    )


if __name__ == "__main__":
    main()
