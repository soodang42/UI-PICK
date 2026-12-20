"""Predict same-brief preferences from frozen visual representations.
Only public TASTE ballots. No API, screen production, template or service export.
"""

from training.visual_encoder import extract, LOCAL, np
from training import graphic_rank as prior, graphic_challenger as study
import json


def matrices():
    data, paths = prior.load(False)
    vectors = extract([prior.DATA / p for p in paths], "taste").astype(float)
    labels = {row["image_path"]: row["model"] for row in data}
    models = np.unique([labels[k] for k in paths], return_inverse=True)[1]
    archive = LOCAL / "panel-features.json"
    if not archive.exists():
        x, hand, _, ballot = study.panels()
        archive.write_text(
            json.dumps([hand.tolist(), ballot], allow_nan=False, default=float), encoding="utf8"
        )
    hand, ballot = json.loads(archive.read_bytes())
    return np.array(hand), vectors, ballot, models


def gram(hand, features, train_ids):
    def corr(z):
        z = z - z[train_ids].mean(axis=0)
        z /= np.linalg.norm(z, axis=1, keepdims=True).clip(1e-6)
        return z @ z.T

    # Six independently normalized views, fixed weights before inspection.
    pix = corr(np.clip((hand - hand[train_ids].mean(0)) / hand[train_ids].std(0).clip(1.0e-6), -3, 3))
    cls, pool, texture, tb, lr = [corr(features[:, j]) for j in range(5)]
    deep = 0.35 * cls + 0.30 * pool + 0.15 * texture + 0.10 * tb + 0.10 * lr
    return 0.75 * deep + 0.25 * pix


def predict(k, pairs, target, models, train, test, center):
    a, b = pairs[train].T
    c, d = pairs[test].T
    z = k[:, a] - k[:, b]
    x = z[a] - z[b]
    y = 4 * target[train] - 2.0
    if center:
        # Unpenalized training-only generator offsets. Do not pass them to inference.
        indicators = np.eye(4)[models]
        code = indicators[a] - indicators[b]
        p = np.eye(len(train)) - code @ np.linalg.pinv(code)
        x = p @ x @ p
        y = p @ y
    # Fixed ridge shrinkage. Fit every training fold independently.
    coeff = np.linalg.solve(x + np.eye(len(train)) * 6, y)
    if center:
        coeff = p @ coeff
    return (z[c] - z[d]) @ coeff


def compare(hand, features, models, rows, seed):
    i, j, group, votes = map(np.array, zip(*rows))
    i, j, group = map(lambda z: z.astype(int), (i, j, group))
    pairs = np.column_stack((i, j))
    assert (models[i] != models[j]).all()
    raw, adjusted, manual, without_a, without_b = np.zeros((5, len(i)))
    for tr, te in study.fold_indices(group, seed):
        ids = np.unique(pairs[tr])
        assert set(ids).isdisjoint(pairs[te].flat)
        k = gram(hand, features, ids)
        raw[te] = predict(k, pairs, votes, models, tr, te, False)
        adjusted[te] = predict(k, pairs, votes, models, tr, te, True)
        c, s, w, _ = study.fit(hand, pairs[tr], group[tr], votes[tr])
        point = np.clip((hand - c) / s, -3, 3) @ w
        manual[te] = point[i[te]] - point[j[te]]
        for m in range(4):
            valid = tr[(models[i[tr]] != m) & (models[j[tr]] != m)]
            k = gram(hand, features, np.unique(pairs[valid]))
            idx = te[(models[i[te]] == m) | (models[j[te]] == m)]
            held = predict(k, pairs, votes, models, valid, idx, True)
            without_a[idx[models[i[idx]] == m]] = held[models[i[idx]] == m]
            without_b[idx[models[j[idx]] == m]] = held[models[j[idx]] == m]
    scores = {
        name: study.outcomes(pairs, group, votes, gap)
        for name, gap in (("prior", manual), ("raw", raw), ("adjusted", adjusted))
    }
    n = len(set(group))
    ids = np.random.default_rng(479).integers(n, size=(10000, n))

    def ci(x):
        return np.quantile(x[ids].mean(axis=1), [0.025, 0.975]).round(5).tolist()

    # Each pair evaluated twice with a different one of its generators missing.
    mixed = np.mean(
        [np.where(abs(v) < 1e-9, 0.5, (v > 0) == (votes > 0.5)) for v in (without_a, without_b)], axis=0
    )
    unfamiliar = np.array([mixed[group == g].mean() for g in np.unique(group)])

    def format_result(vals):
        return {k: round(float(arr.mean()), 5) for k, arr in vals.items()}

    report = {name: format_result(x) for name, x in scores.items()}
    report.update(
        n=n,
        comparisons=len(i),
        improvement95=ci(scores["adjusted"]["majority"] - scores["prior"]["majority"]),
        adjusted95=ci(scores["adjusted"]["majority"]),
        crossSource=round(float(unfamiliar.mean()), 5),
        crossSource95=ci(unfamiliar),
    )
    return report


def main():
    hand, vectors, groups, models = matrices()
    run = {}
    for dimension in (
        "preference",
        "typography",
        "visual_hierarchy",
        "color_harmony",
        "mood_and_color_tone",
    ):
        results = [compare(hand, vectors, models, groups[dimension], seed) for seed in (27, 73)]
        # Exploratory only. No serving or use for approving a paid run.
        run[dimension] = results
        print(dimension, json.dumps(results[0]), flush=True)
    (LOCAL / "panel-results.json").write_text(json.dumps(run, allow_nan=False), encoding="utf8")


if __name__ == "__main__":
    main()
