"""Compare Contra Labs professional A/B votes with the separate FDB rubric.

The service only uses stable descriptive topics. No held-out prompt, author,
site, model, model family or winner identity is a classifier input.
"""
from collections import Counter
from hashlib import sha256
from itertools import product
import json
from pathlib import Path

import numpy as np
import pyarrow.parquet as pq
from scipy.optimize import minimize
from scipy.special import expit

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / ".local/designer"
ORIGIN = "https://huggingface.co/datasets/contralabs/Frontier-Design-Benchmark"
HASHES = {
    "briefs": "47140726d99b21717ef12453514de9ea61255debd49b235354a7221fa424fe02",
    "rubric_scores": "fd27d7a249f2afaf7400b8220f36b575dbcafa0a1b3d245b1f2c4c03e685b06b",
    "votes": "8354af042da168d1e1a6c3ea0fef07744f7038c9c6314f374f080030353392c4",
}
COLUMNS = {
    "hierarchy": "dim_D1_hierarchy_emphasis",
    "type": "dim_D2_typography",
    "color": "dim_D3_colour",
    "composition": "dim_D4_composition_layout",
    "consistency": "dim_D6_consistency_polish",
    "imagery": "dim_D7_imagery_icons_graphics",
    "action": "dim_D8_usability_affordance",
    "copy": "dim_D9_content_copy",
    "accessibility": "dim_D11_accessibility",
}


def table(name, columns):
    path = DATA / (name + ".parquet")
    if sha256(path.read_bytes()).hexdigest() != HASHES[name]:
        raise ValueError(f"Unexpected release of {name}. Recheck the data card and splits.")
    return pq.read_table(path, columns=columns).to_pylist()


def load():
    briefs = table("briefs", ["brief_id", "task_slug", "brief_public"])
    mapping = {r["brief_id"]: r["task_slug"] for r in briefs if r["brief_public"]}
    if len(set(mapping.values())) != len(mapping):
        raise ValueError("A published brief must be isolated to one slug")
    keys = [*COLUMNS.values(), "overall"]
    scores = table("rubric_scores", ["task_slug", "model_id", *keys])
    score = {(r["task_slug"], r["model_id"]): np.array([r[k] for k in keys]) for r in scores}
    if len(score) != len(scores) or not all(np.all((v >= 0) & (v <= 100)) for v in score.values()):
        raise ValueError("Duplicate output or invalid rubric")
    votes = table("votes", ["vote_id", "set_id", "brief_id", "rater_id", "winner",
                            "rater_reported_error", "model_a", "model_b", "output_a_id", "output_b_id"])
    if len(set(r["vote_id"] for r in votes)) != len(votes):
        raise ValueError("Duplicate vote")
    selected = [r for r in votes if r["brief_id"] in mapping and not r["rater_reported_error"]]
    rows, labels, builds = [], [], {}
    for r in selected:
        a, b = r["model_a"], r["model_b"]
        if a == b or r["winner"] not in (a, b):
            raise ValueError("Invalid choice")
        slug = mapping[r["brief_id"]]
        for side in ("a", "b"):
            key = (slug, r["model_" + side])
            if builds.setdefault(r["output_" + side + "_id"], key) != key:
                raise ValueError("Output reused across sites")
        rows.append(score[slug, a] - score[slug, b])
        labels.append(1 if r["winner"] == a else -1)
    rubric = np.stack(rows)
    group = np.array([r["brief_id"] for r in selected])
    reviewer = np.array([r["rater_id"] for r in selected])
    counts = dict(source_votes=len(votes), source_reviewers=len({r["rater_id"] for r in votes}),
                  available_briefs=len(mapping), votes=len(rows), sites=len(builds),
                  sets=len({r["set_id"] for r in selected}), briefs=len(set(group)),
                  reviewers=len(set(reviewer)))
    return rubric[:, :-1], rubric[:, -1], np.array(labels), group, reviewer, counts


def fit(x, y, brief):
    """A no-intercept Bradley-Terry model. Swapping A/B always reverses the score."""
    counts = Counter(brief)
    weight = np.array([len(brief) / len(counts) / counts[b] for b in brief])
    margin = x * y[:, None] / 25.0

    def loss(w):
        z = margin @ w
        return weight @ np.logaddexp(0, -z) + .5 * (w @ w), w - (weight * expit(-z)) @ margin

    model = minimize(loss, np.zeros(x.shape[1]), method="L-BFGS-B",
                     bounds=[(0, None)] * x.shape[1], jac=True)
    if not model.success:
        raise RuntimeError(model.message)
    return model.x


def evaluate(x, overall, y, brief):
    # Each test fold is one entire brief, including all sites and repeated votes.
    folds = []
    for key in np.unique(brief):
        test = brief == key
        train = ~test
        weights = fit(x[train], y[train], brief[train])
        predictions = np.stack([
            x[test] @ weights, x[test].mean(axis=1), overall[test],
            np.full(test.sum(), np.sign(y[train].sum())),
        ])
        signed = np.sign(predictions.round(10)) * y[test]
        folds.append(((signed + 1) / 2).mean(axis=1))
    scores = np.stack(folds)
    draw = np.random.default_rng(811).integers(len(scores), size=(20000, len(scores)))
    boot = scores[draw].mean(axis=1)

    def limits(v):
        return np.quantile(v, [.025, .975]).round(6).tolist()

    names = ["ranker", "equal", "overall", "train_majority"]
    metrics = dict(zip(names, scores.mean(axis=0).round(6).tolist()))
    margins = {name: limits(boot[:, 0] - boot[:, i]) for i, name in enumerate(names) if i}
    return dict(mean_by_brief=metrics, ranker_interval=limits(boot[:, 0]), gain_intervals=margins)


def associations(gaps, group):
    """Exploratory, clustered winner-minus-loser averages, not independent effects."""
    means = np.stack([gaps[group == i].mean(axis=0) for i in np.unique(group)])
    # Exhaustive two-sided group sign flips with Holm correction across all 9 topics.
    signs = np.asarray(list(product((-1, 1), repeat=len(means))))
    tails = np.abs(signs @ means) >= np.abs(means.sum(axis=0)) - 1e-8
    p = tails.mean(axis=0)
    order = p.argsort()
    adjusted = np.minimum(1, np.maximum.accumulate(p[order] * np.arange(len(p), 0, -1)))
    adjusted = adjusted[order.argsort()]
    minimum = ((means.sum(axis=0) - means) / (len(means) - 1)).min(axis=0)
    return {
        key: dict(mean_gap=round(float(means[:, i].mean()), 4),
                  positive_groups=int((means[:, i] > 1e-9).sum()),
                  adjusted_p=round(float(adjusted[i]), 6),
                  min_excluding_one=round(float(minimum[i]), 4))
        for i, key in enumerate(COLUMNS)
    }


def train():
    x, overall, y, brief, reviewer, counts = load()
    metrics = evaluate(x, overall, y, brief)
    accepted = all(low > 0 for low, _ in metrics["gain_intervals"].values())
    gaps = x * y[:, None]
    by_brief = associations(gaps, brief)
    by_reviewer = associations(gaps, reviewer)
    guidance = sorted(
        (k for k in COLUMNS if all(d[k]["adjusted_p"] < .05 and d[k]["min_excluding_one"] > 0
                                  for d in (by_brief, by_reviewer))),
        key=lambda k: -by_brief[k]["mean_gap"],
    )
    record = dict(credit="Contra Labs · Frontier Design Benchmark · CC BY 4.0", origin=ORIGIN,
                  counts=counts, accepted=accepted, metrics=metrics, guidance=guidance,
                  by_brief=by_brief, by_reviewer=by_reviewer)
    if accepted:
        record["weights_per_25pt"] = dict(zip(COLUMNS, fit(x, y, brief).round(6).tolist()))
    (ROOT / "server/brief_rank.json").write_text(
        json.dumps(record, ensure_ascii=False, indent=2) + "\n", encoding="utf8")
    print(counts, metrics, accepted, guidance)


if __name__ == "__main__":
    train()
