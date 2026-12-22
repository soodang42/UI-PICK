"""Predict nominal phone block heights for on-device composition.

Inputs are layout metadata only. Repeated widths and sibling screens from the
same generator request never cross train/evaluation groups. No user input.
"""
import json
from pathlib import Path
import numpy as np
from sklearn.tree import DecisionTreeRegressor
from sklearn.model_selection import GroupKFold

ROOT = Path(__file__).resolve().parents[2]
DATA = ROOT / ".local/visual-home-corpus/blocks.json"
ARTIFACT = ROOT / "src/composed/heights.json"
FEATURES = ["width", "items", "longest", "label", "total", "parts", "photo", "title",
            "heading", "media", "button", "body", "first", "center", "weight", "peak", "spread", "power"]


def fit_tree(x, y):
    return DecisionTreeRegressor(max_depth=6, min_samples_leaf=4, random_state=42).fit(x, y)


def pack(tree, i=0):
    if tree.children_left[i] < 0:
        return round(float(tree.value[i].item()), 1)
    return [int(tree.feature[i]), round(float(tree.threshold[i]), 3),
            pack(tree, tree.children_left[i]), pack(tree, tree.children_right[i])]


def train(rows):
    features = FEATURES + [key + "=" + name for key in ("nav", "look") for name in
                           sorted({row[key] for row in rows if row[key]})]
    def inputs(row):
        return [row[k] for k in FEATURES] + [
            int(row[k] == v) for k, v in (key.split("=") for key in features[len(FEATURES):])]
    x = np.asarray([inputs(row) for row in rows], dtype=float)
    y = np.asarray([row["height"] for row in rows])
    groups = np.asarray([row["group"] for row in rows])
    real = np.asarray([not row["exercise"] for row in rows])
    kinds = np.asarray([row["kind"] for row in rows])
    assert len(np.unique(groups)) >= 50 and np.isfinite(x).all() and np.isfinite(y).all()
    model = {}
    heldout = []
    for kind in sorted(set(kinds)):
        idx = np.flatnonzero(kinds == kind)
        subgroups = groups[idx]
        kind_result = []
        if len(set(subgroups)) >= 4:
            for train_idx, test_idx in GroupKFold(min(7, len(set(subgroups)))).split(x[idx], groups=subgroups):
                train, test = idx[train_idx], idx[test_idx]
                test = test[real[test]]
                if len(test):
                    base = abs(y[test] - np.median(y[train]))
                    residual = abs(y[test] - fit_tree(x[train], y[train]).predict(x[test]))
                    kind_result.extend(zip(base, residual))
        if kind_result:
            heldout.extend(kind_result)
            mae, improved = np.mean(kind_result, axis=0)
            print(f"{kind:10} {len(kind_result):4} blocks | median MAE {mae:5.1f} | tree MAE {improved:5.1f}")
        else:
            mae = improved = 0
        # Small or unstable families stay at a robust nominal size.
        model[kind] = (pack(fit_tree(x[idx], y[idx]).tree_) if improved + .4 < mae
                       else round(float(np.median(y[idx])), 1))
    errors = np.asarray(heldout)
    print("All natural rows with adequate groups (before per-kind gating), MAE and p90 absolute error:")
    print(len(heldout), errors.mean(axis=0).round(2), np.percentile(errors, 90, axis=0).round(2))
    if not len(heldout) or errors.mean(axis=0)[1] >= errors.mean(axis=0)[0]:
        raise ValueError("Block size estimates did not improve. Preserve existing artifact.")
    return dict(features=features, trees=model)


if __name__ == "__main__":
    artifact = train(json.loads(DATA.read_text(encoding="utf8")))
    ARTIFACT.write_text(json.dumps(artifact, separators=(",", ":"))+"\n", encoding="utf8")
