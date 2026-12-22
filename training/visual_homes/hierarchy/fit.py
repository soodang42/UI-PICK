"""Offline leave-one-app-out test of transferable heading styles. See protocol.md."""

import hashlib
import json
import math
from pathlib import Path
from statistics import median

import numpy as np
from sklearn.ensemble import GradientBoostingRegressor
from sklearn.model_selection import LeaveOneGroupOut

HERE = Path(__file__).resolve().parent
CORPUS = HERE.parents[2] / ".local/visual-home-corpus"
SEED = 407
FEATURES = ["h1", "gap", "radius", "bg_luma", "dark", "bg_r_b", "accent_luma",
            "accent_chroma", "ink_log_contrast", "muted_log_contrast", "surface_log_contrast"]
METHODS = ["median", "level", "conditional", "ridge", "boost"]
TARGETS = ["sizePx", "weight", "bodyPx"]
METRICS = ["joint", *TARGETS, "ratio"]


def rgb(token):
    value = token.removeprefix("#")
    if len(value) == 3:
        value = "".join(c * 2 for c in value)
    assert len(value) == 6
    return [v / 255 for v in bytes.fromhex(value)]


def luma(color):
    linear = [c / 12.92 if c <= .04045 else ((c + .055) / 1.055) ** 2.4 for c in color]
    return np.dot(linear, [.2126, .7152, .0722])


def inputs(theme, h1):
    """Only independently selectable theme tokens and heading tier enter the model."""
    bg, accent = rgb(theme["bg"]), rgb(theme["accent"])
    base = luma(bg)
    contrast = [abs(math.log2((luma(rgb(theme[k])) + .05) / (base + .05)))
                for k in ("ink", "muted", "surface")]
    return [int(h1), float(theme["gap"].removesuffix("px")), float(theme["radius"].removesuffix("px")),
            base, int(base < .18), bg[0] - bg[2], luma(accent), max(accent) - min(accent), *contrast]


def measure(page):
    """Select by HTML level and DOM order, never by glyph size or box position."""
    regions = page["regions"]
    headings, body = set(), []
    for fragment in regions:
        if fragment["kind"] != "text":
            continue
        chain = []
        key = fragment["parent"]
        while key is not None:
            region = regions[key]
            assert region["key"] == key and (region["parent"] is None or region["parent"] < key)
            chain.append(region)
            key = region["parent"]
        kinds = {a["kind"] for a in chain}
        if "nav" in kinds:
            continue
        for a in chain:
            if a["kind"] == "heading" and a["tag"] in ("h1", "h2", "h3"):
                headings.add((a["tag"], a["key"]))
        if kinds.isdisjoint({"heading", "button", "input"}):
            body.append(fragment["fontSize"])
    if not headings:
        return None
    tag, idx = min(headings)
    header = regions[idx]
    return tag, [header["fontSize"], header["fontWeight"], median(body)]


def dataset():
    index, pages = (json.loads((CORPUS / f"{name}.json").read_text(encoding="utf-8"))
                    for name in ("index", "regions"))
    assert len(index) == len(pages) == len({r["id"] for r in index}) == 189
    assert len({r["sha256"] for r in index}) == 189 and len({r["appId"] for r in index}) == 63
    rows = []
    for meta, page in zip(index, pages, strict=True):
        assert (meta["id"], meta["appId"]) == (page["id"], page["appId"])
        label = measure(page)
        if label:
            tag, y = label
            rows.append((meta["appId"], inputs(meta["theme"], tag == "h1"), y))
    apps, x, y = map(np.asarray, zip(*rows))
    assert x.shape == (142, len(FEATURES)) and np.sum(x[:, 0]) == 103 and len(set(apps)) == 55
    assert np.isfinite(x).all() and np.isfinite(y).all() and y.min() > 0
    digest = hashlib.sha256(json.dumps(rows, separators=(",", ":")).encode()).hexdigest()
    return apps, x, y, digest


def weights(groups):
    _, inverse, n = np.unique(groups, return_inverse=True, return_counts=True)
    return 1 / n[inverse] / len(n)


def midpoint(values, w):
    order = np.argsort(values)
    cumulative = np.cumsum(w[order])
    # Take the midpoint of the valid interval on an exact 50/50 split.
    i = np.searchsorted(cumulative, cumulative[-1] / 2 - 1e-12)
    if abs(cumulative[i] - cumulative[-1] / 2) < 1e-12:
        return np.mean(values[order[i:i + 2]])
    return values[order[i]]


def ridge(x, y, w, query):
    mu = w @ x
    scale = np.sqrt(w @ ((x - mu) ** 2))
    scale[scale < 1e-10] = 1
    z = (x - mu) / scale
    gram = z.T * w
    intercept = w @ y
    beta = np.linalg.solve(gram @ z + .25 * np.eye(z.shape[1]), gram @ (y - intercept))
    return intercept + ((query - mu) / scale) @ beta


def boost(x, y, w):
    return [GradientBoostingRegressor(
        loss="absolute_error", learning_rate=.06, max_depth=2, min_samples_leaf=8,
        n_estimators=32, random_state=SEED,
    ).fit(x, target, sample_weight=w) for target in y.T]


def predict(x, y, groups, query):
    w = weights(groups)

    def centers(mask):
        return [midpoint(col, w[mask]) for col in y[mask].T]

    pooled = centers(np.ones(len(y), bool))
    by_level, by_condition = [], []
    for q in query:
        level = x[:, 0] == q[0]
        mode = level & (x[:, 4] == q[4])
        density = mode & ((x[:, 1] < 16) == (q[1] < 16))
        chosen = next((m for m in (density, mode) if len(set(groups[m])) >= 6), level)
        by_level.append(centers(level))
        by_condition.append(centers(chosen))
    boosted = np.column_stack([reg.predict(query) for reg in boost(x, y, w)])
    estimates = np.stack([np.tile(pooled, (len(query), 1)), by_level, by_condition,
                          ridge(x, y, w, query), boosted], axis=1)
    return np.clip(estimates, y.min(axis=0), y.max(axis=0))


def errors(pred, target):
    raw = abs(pred - target[:, None, :])
    joint = (raw[:, :, 0] / 2 + raw[:, :, 1] / 100) / 2
    ratio = abs(pred[:, :, 0] / pred[:, :, 2] - (target[:, 0] / target[:, 2])[:, None])
    return np.concatenate([joint[:, :, None], raw, ratio[:, :, None]], axis=2)


def evaluate(groups, x, y):
    pred = np.full((len(y), len(METHODS), len(TARGETS)), np.nan)
    for train, test in LeaveOneGroupOut().split(x, groups=groups):
        assert set(groups[train]).isdisjoint(groups[test])
        pred[test] = predict(x[train], y[train], groups[train], x[test])
    assert np.isfinite(pred).all()
    losses = errors(pred, y)
    per_app = np.stack([losses[groups == g].mean(axis=0) for g in np.unique(groups)])
    summary = per_app.mean(axis=0)
    best = np.argmin(summary[:-1, 0])
    delta = summary[best] - summary[-1]
    gain = delta[0] / summary[best, 0]
    draw = np.random.default_rng(SEED).integers(0, len(per_app), size=(10_000, len(per_app)))
    sample = per_app[:, :, 0][draw].mean(axis=1)
    bounds = np.percentile(sample[:, :-1].min(axis=1) - sample[:, -1], [2.5, 97.5])
    eligible = gain >= .10 and min(delta[[1, 2, 4]]) >= 0 and bounds[0] > 0
    return {
        "apps": len(per_app), "screens": len(x), "pageHeadings": int(x[:, 0].sum()),
        "mae": {name: dict(zip(METRICS, row.round(6).tolist())) for name, row in zip(METHODS, summary)},
        "bestBaseline": METHODS[best], "relativeGain": round(float(gain), 6),
        "jointDifference95": bounds.round(6).tolist(), "eligible": bool(eligible)
    }


def pack(reg):
    def tree(t, node=0):
        if t.children_left[node] < 0:
            return t.value[node].item() * reg.learning_rate
        return [int(t.feature[node]), float(t.threshold[node]),
                tree(t, t.children_left[node]), tree(t, t.children_right[node])]
    return {"initial": reg.init_.constant_.item(), "trees": [tree(m.tree_) for m in reg.estimators_[:, 0]]}


def main():
    apps, x, y, digest = dataset()
    result = {"inputSha256": digest, **evaluate(apps, x, y)}
    report = json.dumps(result, indent=2) + "\n"
    (HERE / "results.json").write_text(report, encoding="utf-8")
    print(report)
    if result["eligible"]:
        models = boost(x, y, weights(apps))
        payload = {"inputSha256": digest, "features": FEATURES, "inputType": "float32",
                   "min": y.min(axis=0).tolist(), "max": y.max(axis=0).tolist(),
                   "models": {name: pack(m) for name, m in zip(TARGETS, models)}}
        (HERE / "model.json").write_text(json.dumps(payload, separators=(",", ":")) + "\n", encoding="utf-8")


if __name__ == "__main__":
    main()
