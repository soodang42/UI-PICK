"""Fit UI PICK layout prototypes and an experimental human aesthetics regressor."""
import argparse
import json
from collections import Counter

import numpy as np
from sklearn.cluster import KMeans
from sklearn.linear_model import RidgeCV
from sklearn.model_selection import KFold
from sklearn.preprocessing import StandardScaler
from threadpoolctl import threadpool_limits

if __package__:
    from .visual_data import ROOT, HASHES, SCREEN, CRIT, verified_csv, ratings
    from .visual_features import boxes, features
else:
    from visual_data import ROOT, HASHES, SCREEN, CRIT, verified_csv, ratings
    from visual_features import boxes, features

SEED = 42


def screens(rows, labels, seen_ids, seen_layouts):
    counts = Counter()
    x, y, names = [], [], []
    for row in rows:
        counts["rows"] += 1
        key = row["screen_id"]
        if key in seen_ids:
            counts["duplicate_id"] += 1
            continue
        seen_ids.add(key)
        layout = boxes(row["screen_annotation"])
        if layout in seen_layouts:
            counts["duplicate_layout"] += 1
            continue
        vector = features(layout)
        if vector is None:
            counts["too_sparse"] += 1
            continue
        if not names:
            names = list(vector)
        seen_layouts.add(layout)
        x.append(list(vector.values()))
        y.append(labels.get(key, np.nan))
        counts["screens"] += 1
        if key in labels:
            counts["rated"] += 1
    return names, np.array(x), np.array(y), dict(counts)


def quality(y, pred):
    # Fraction of all pairs of differently rated screens in the right order.
    # A tie in the prediction gets half credit. Pairs are not independent.
    higher, lower = np.where(y[:, None] > y)
    delta = pred[higher] - pred[lower]
    return dict(mae=round(float(np.mean(abs(y-pred))), 5),
                pair_accuracy=round(float(np.mean((delta > 0) + .5*(delta == 0))), 5))


def evaluate(x, y, km, ridge, offset):
    groups = km.predict(x)
    prototypes = km.cluster_centers_[groups]
    target = np.isfinite(y)
    scores = y[target]
    return dict(
        layout_mse=round(float(np.mean((x-prototypes)**2)), 5),
        global_center_mse=round(float(np.mean(x**2)), 5),
        mean_rating=quality(scores, np.full_like(scores, ridge.intercept_)),
        regression=quality(scores, ridge.predict(x[target]-offset)),
        prototype=quality(scores, ridge.predict(prototypes[target]-offset)),
    )


def passed(metrics):
    # Gate the score used at serving time, not the more detailed screen prediction.
    result = metrics["prototype"]
    return result["mae"] < metrics["mean_rating"]["mae"] and result["pair_accuracy"] > .5


def fit(download=False):
    labels, n = ratings(verified_csv("uicrit", download))
    report = dict(sha256=HASHES, rating_rows=n, rated_screens=len(labels))
    seen_ids, seen_layouts = set(), set()

    def load(split):
        data = screens(verified_csv(split, download), labels, seen_ids, seen_layouts)
        report[split] = data[-1]
        return data[:3]

    names, x, y = load("train")
    scaler = StandardScaler().fit(x)
    z = scaler.transform(x)
    km = KMeans(n_clusters=20, n_init=10, random_state=SEED).fit(z)
    rated = np.isfinite(y)
    # Center on the rated training subset so the intercept equals the mean score.
    offset = z[rated].mean(axis=0)
    ridge = RidgeCV(alphas=[1, 10, 100, 1000, 10000], scoring="neg_mean_absolute_error",
                    cv=KFold(5, shuffle=True, random_state=SEED)).fit(z[rated]-offset, y[rated])
    centers = km.cluster_centers_
    scores = ridge.predict(centers-offset)
    for split in ("valid", "test"):
        fields, a, b = load(split)
        assert fields == names
        report[split].update(evaluate(scaler.transform(a), b, km, ridge, offset))

    def vector(values):
        return dict(zip(names, values.round(8).tolist()))

    model = dict(
        schema="screen-annotation-uicrit-v1",
        sources=[
            dict(name="Screen Annotation", revision=SCREEN, license="CC BY 4.0",
                 url="https://github.com/google-research-datasets/screen_annotation"),
            dict(name="UICrit", revision=CRIT, license="CC BY 4.0",
                 url="https://github.com/google-research-datasets/uicrit"),
        ],
        attribution="Google Research datasets. Layout statistics and rating model derived by UI PICK. "
                    "https://creativecommons.org/licenses/by/4.0/ See learning/NOTICE.txt.",
        samples=len(x), rated=int(rated.sum()),
        scale=vector(scaler.scale_),
        regression=dict(alpha=float(ridge.alpha_), mean=round(float(ridge.intercept_), 8),
                        origin=vector(scaler.inverse_transform(offset.reshape(1,-1))[0]),
                        weights=vector(ridge.coef_/scaler.scale_)),
        rank_by_rating=passed(report["valid"]),
        centers=[dict(layout=vector(center), count=int(count), rating=round(float(score), 5))
                 for center, count, score in zip(scaler.inverse_transform(centers),
                                                 np.bincount(km.labels_), scores)],
    )
    return model, report


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--download", action="store_true", help="Fetch missing pinned CSVs")
    parser.add_argument("--check", action="store_true", help="Compare without overwriting artifacts")
    args = parser.parse_args()
    with threadpool_limits(limits=1):
        model, report = fit(args.download)
    print(json.dumps(report, indent=2))
    print("Use rating for ranking:", model["rank_by_rating"])
    for path, data in ((ROOT/"server/visual.json", model),
                       (ROOT/"training/visual_metrics.json", report)):
        if args.check:
            if json.loads(path.read_text(encoding="utf8")) != data:
                raise SystemExit(f"Reproduction mismatch: {path}")
        else:
            path.write_text(json.dumps(data, indent=2, allow_nan=False)+"\n", encoding="utf8", newline="\n")


if __name__ == "__main__":
    main()
