"""One development-only test of adding app-local rating differences to ridge.

See protocol.md. The command emits aggregate JSON, never screen data or weights.
"""
from hashlib import sha256
import json
import re
import unicodedata

import numpy as np
from PIL import Image
from sklearn.model_selection import GroupKFold
from sklearn.preprocessing import StandardScaler

from training import panel_data as panel
from training.web_appeal import features

SEED = 221226
MODELS = ("mean", "ridge", "ridge_with_app_pairs")


def development():
    ids, previous = panel._keys_and_folds()
    index = {k: i for i, k in enumerate(ids)}
    totals = np.zeros(len(ids))
    counts = np.zeros(len(ids), dtype=int)
    tasks = [set() for _ in ids]
    for i, row in panel._rows(panel.critique.DATA, index, panel.REVIEWS):
        score = float(row["aesthetics_rating"])
        if not 1 <= score <= 10:
            raise ValueError("Invalid aesthetics rating")
        totals[i] += score
        counts[i] += 1
        task = re.sub(r"[^\w]", "", unicodedata.normalize("NFKC", row["task"]).casefold())
        if task:
            tasks[i].add(task)
    if counts.sum() != 2455 or not counts.all():
        raise ValueError("Unexpected development ratings")
    groups, apps = panel._groups(ids, index, tasks, previous)
    rows = []
    for key in ids:
        path = panel.LOCAL / "rico" / f"{key}.jpg"
        with Image.open(path, formats=("JPEG",)) as img:
            frame = img.convert("RGB").resize((112, 196), Image.Resampling.LANCZOS)
            rows.append(features(np.asarray(frame)))
    x = np.stack(rows)
    if x.shape != (panel.N, 68) or not np.isfinite(x).all():
        raise ValueError("Unexpected density descriptors")
    return x, totals / counts, groups, apps


def app_pairs(apps):
    """Every app with 2+ screens has unit total weight before averaging."""
    left, right = np.triu_indices(len(apps), k=1)
    match = apps[left] == apps[right]
    left, right = left[match], right[match]
    if not len(left):
        return left, right, np.empty(0)
    _, which, counts = np.unique(apps[left], return_inverse=True, return_counts=True)
    return left, right, 1 / (len(counts) * counts[which])


def forecast(x, y, apps, unseen):
    """All fitting inputs are confined to the current training fold."""
    scale = StandardScaler().fit(x)
    z = scale.transform(x)
    test = scale.transform(unseen)
    mean = y.mean()
    h = z.T @ z / len(x) + 5 * np.eye(z.shape[1])
    b = z.T @ (y - mean) / len(x)
    regular = np.linalg.solve(h, b)
    i, j, weights = app_pairs(apps)
    dz, dy = z[i] - z[j], y[i] - y[j]
    weighted = dz.T * (0.25 * weights / 2)
    candidate = np.linalg.solve(h + weighted @ dz, b + weighted @ dy)
    return mean + np.column_stack((np.zeros(len(test)), test @ regular, test @ candidate))


def cross_fit(x, y, groups, apps):
    pred = np.full((len(x), len(MODELS)), np.nan)
    fold = np.full(len(x), -1, dtype=np.int8)
    splitter = GroupKFold(5, shuffle=True, random_state=SEED)
    for k, (train, held) in enumerate(splitter.split(x, groups=groups)):
        if (np.any(fold[held] != -1) or set(groups[train]) & set(groups[held])
                or set(apps[train]) & set(apps[held])):
            raise ValueError("Overlapping evaluation groups")
        pred[held] = forecast(x[train], y[train], apps[train], x[held])
        fold[held] = k
    if not np.isfinite(pred).all() or np.any(fold < 0):
        raise ValueError("Incomplete predictions")
    return pred, fold


def resample(values, groups, folds):
    """Paired cluster bootstrap. A component may contain multiple rated apps."""
    rng = np.random.default_rng(SEED + 1)
    weights = np.zeros((5000, len(values)), dtype=np.int32)
    for k in np.unique(folds):
        selected = folds == k
        units, unit_index = np.unique(groups[selected], return_inverse=True)
        counts = rng.multinomial(len(units), np.full(len(units), 1 / len(units)), size=len(weights))
        weights[:, selected] = counts[:, unit_index]
    estimates = (weights @ values) / weights.sum(axis=1, keepdims=True)
    return np.quantile(estimates, (0.025, 0.975), axis=0).T


def pair_metrics(y, pred, groups, apps, fold):
    i, j = np.triu_indices(len(y), k=1)
    keep = (fold[i] == fold[j]) & (np.abs(y[i] - y[j]) > 1e-10)
    i, j = i[keep], j[keep]
    diff = pred[i] - pred[j]
    order = np.sign(y[i] - y[j])[:, None]
    score = np.where(np.abs(diff) <= 1e-10, 0.5, order * diff > 0)
    same = apps[i] == apps[j]
    if not same.any():
        raise ValueError("No non-tied within-app pairs")
    keys, first = np.unique(apps[i[same]], return_index=True)
    ix = i[same][first]
    per_app = np.stack([score[same & (apps[i] == k)].mean(axis=0) for k in keys])
    delta = per_app[:, 2] - per_app[:, 1]
    bounds = resample(np.column_stack((per_app, delta)), groups[ix], fold[ix])
    coverage = {
        "fold_pairs": len(i), "app_pairs": int(same.sum()), "paired_apps": len(keys),
        "paired_components": len(np.unique(groups[ix])),
    }
    return coverage, score.mean(axis=0), per_app.mean(axis=0), bounds


def evaluate(x, y, groups, apps):
    pred, fold = cross_fit(x, y, groups, apps)
    sample, overall, within, bounds = pair_metrics(y, pred, groups, apps, fold)
    rmse = np.sqrt(np.mean((pred - y[:, None]) ** 2, axis=0))
    passed = bounds[2, 0] > .5 and bounds[3, 0] > 0 and rmse[2] <= rmse[:2].min()
    return {
        "scope": "uicrit_development_only", "split_seed": SEED,
        "fold_sha256": sha256(fold.tobytes()).hexdigest(),
        "fold_sizes": np.bincount(fold).tolist(),
        "coverage": {"screens": len(y), "apps": len(np.unique(apps)),
                     "components": len(np.unique(groups)), **sample},
        "models": {
            name: {"rmse": float(rmse[k]), "fold_pair_order": float(overall[k]),
                   "app_macro_order": float(within[k]), "app_macro_ci95": bounds[k].tolist()}
            for k, name in enumerate(MODELS)
        },
        "paired_improvement": {"app_macro_order": float(within[2] - within[1]),
                               "ci95": bounds[3].tolist()},
        "passes_followup_gate": bool(passed),
    }


if __name__ == "__main__":
    print(json.dumps(evaluate(*development()), indent=2, allow_nan=False))
