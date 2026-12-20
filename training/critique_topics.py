"""Train a visual prediction of critique themes with independent screen groups.

Tags are mentions by a human, not verified flaws. No participant data, prompts,
gradient updates on held-out screens, or changes to a real UI.
"""

from training import critique_images as inp, critique, appearance_mobile as phone
from training.visual_encoder import np, LOCAL
from sklearn.model_selection import GroupKFold
from sklearn.metrics import roc_auc_score, average_precision_score
from hashlib import sha256
import csv
import ast
import re
import json

TOPICS = (
    "color",
    "contrast",
    "type",
    "focus",
    "art",
    "identity",
    "symbol",
    "density",
    "composition",
    "surface",
    "alignment",
    "proximity",
    "repetition",
)
RULES = critique.MATCH + [
    re.compile(r"align|baseline|margin|indent|cent(?:er|re)(ed|ing)?\b", re.I),
    re.compile(r"proximity|spac(?:e|ing)|gap|group|distance|padding|too close|too far", re.I),
    re.compile(r"repet|repea|inconsisten|consistency|uniform|visual pattern", re.I),
]
TRACK = ("contrast", "alignment", "proximity", "repetition")
CSV = phone.rico.LABELS
CACHE = LOCAL / "critique-topics-development.json"


def tags(ids):
    if tuple(critique.TERMS) != TOPICS[:-3]:
        raise ValueError("Original topic definitions changed")
    allowed = set(ids)
    labels = {k: [] for k in ids}
    with CSV.open(encoding="utf-8-sig", newline="") as f:
        for row in csv.DictReader(f):
            key = int(row["rico_id"])
            if key not in allowed:
                continue
            comments, authors = (ast.literal_eval(row[k]) for k in ("comments", "comments_source"))
            if len(authors) != len(comments):
                continue
            valid = [
                c for c, a in zip(comments, authors) if a == "human" and isinstance(c, str) and c.strip()
            ]
            if valid:
                labels[key].append([int(any(r.search(t) for t in valid)) for r in RULES])
    valid = np.array([len(labels[k]) > 0 for k in ids])
    freq = np.array([np.mean(labels[k], axis=0) for k in ids[valid]])
    return valid, freq


def data():
    ids, groups, ui = inp.read()
    x, d, g, _, tr, _ = phone.input_features()
    if not np.array_equal(g[tr], groups):
        raise ValueError("Group mismatch")
    keep, y = tags(ids)
    main, loc, regions = ui
    features = [
        x[tr],
        d[tr, 0],
        d[tr, 1],
        d[tr, 2],
        d[tr, 3],
        d[tr, 4],
        main,
        loc,
        *[regions[:, k] for k in range(4)],
    ]
    return ids[keep], groups[keep], y, [z[keep].astype(float) for z in features]


def normalized(features, tr):
    result = []
    for i, x in enumerate(features):
        z = x - x[tr].mean(axis=0)
        if i == 0:
            z = (z / z[tr].std(axis=0).clip(1.0e-6)).clip(-3.0, 3.0)
        result.append(z / np.linalg.norm(z, axis=1, keepdims=True).clip(1.0e-7))
    return result


def kernels(features, tr):
    grams = [z @ z.T for z in normalized(features, tr)]
    whole = np.mean(grams[1:4], axis=0)
    texture = np.mean(grams[8:], axis=0)
    relative = np.mean([grams[4], grams[5], grams[7]], axis=0)
    return {
        "simple": grams[0],
        "scene": 0.75 * whole + 0.25 * relative,
        "ui": 0.40 * grams[6] + 0.45 * texture + 0.15 * relative,
        "combined": 0.15 * grams[0] + 0.30 * whole + 0.30 * texture + 0.10 * grams[6] + 0.15 * relative,
    }


def fitted(kernel, y, tr, va, strength=6.0):
    # All screens have unit weight regardless of number of reviews.
    mean = y[tr].mean(0)
    gram = kernel[np.ix_(tr, tr)]
    transfer = kernel[np.ix_(va, tr)]
    sol = np.linalg.solve(gram + np.eye(len(tr)) * strength, y[tr] - mean)
    return (mean + transfer @ sol).clip(0.0, 1.0)


def folds(groups, n=5, seed=49057):
    return list(GroupKFold(n, shuffle=True, random_state=seed).split(groups, groups=groups))


def report(y, p, base):
    rows = {}
    for j, key in enumerate(TOPICS):
        yes = y[:, j] > 0
        rows[key] = dict(
            mentions=int(yes.sum()),
            auc=round(float(roc_auc_score(yes, p[:, j])), 5),
            ap=round(float(average_precision_score(yes, p[:, j])), 5),
            loss=round(float(np.mean((y[:, j] - p[:, j]) ** 2)), 7),
        )
        before = np.mean((y[:, j] - base[:, j]) ** 2)
        rows[key]["gain"] = round(1 - rows[key]["loss"] / float(before), 5)
    return rows


def intervals(groups, loss, draws=4000):
    r = np.random.default_rng(9142)
    index = np.unique(groups, return_inverse=True)[1]
    n = np.bincount(index)
    boot = r.integers(0, len(n), (draws, len(n)))
    count = n[boot].sum(1)
    means = []
    for col in loss.T:
        total = np.bincount(index, weights=col)
        q = total[boot].sum(1) / count
        means.append(np.quantile(q, [0.025, 0.975]).round(7).tolist())
    return means


def main():
    ids, groups, y, features = data()
    prior = np.zeros_like(y)
    pred = {}
    for tr, va in folds(groups):
        if set(groups[tr]) & set(groups[va]):
            raise ValueError("Overlapping training and validation groups")
        prior[va] = y[tr].mean(0)
        for key, k in kernels(features, tr).items():
            pred.setdefault(key, np.zeros_like(y))[va] = fitted(k, y, tr, va)
    results = {k: report(y, v, prior) for k, v in pred.items()}
    out = dict(
        n=len(y),
        groups=len(set(groups)),
        reviewerMean=y.mean(axis=0).round(5).tolist(),
        membership=sha256(ids.astype("<i4").tobytes()).hexdigest(),
        topics=TOPICS,
        rows=results,
    )
    gain = {}
    for name, base in (("mean", prior), ("simple", pred["simple"])):
        bounds = intervals(groups, (y - base) ** 2 - (y - pred["combined"]) ** 2)
        gain[name] = {k: r for k, r in zip(TOPICS, bounds)}
    out["gain95"] = gain
    out["supported"] = [k for k in TOPICS if all(a[k][0] > 0 for a in gain.values())]
    print(len(y), "training screens", len(set(groups)), "groups")
    print("AUC, relative squared error reduction")
    for k in TOPICS:
        row = results["combined"][k]
        print(k, row["mentions"], row["auc"], row["gain"], "+" if k in out["supported"] else "")
    text = json.dumps(out, sort_keys=True, allow_nan=False)
    if CACHE.exists() and CACHE.read_text(encoding="utf8") != text:
        raise ValueError("Do not overwrite an existing fit")
    CACHE.write_text(text, encoding="utf8")


if __name__ == "__main__":
    main()
