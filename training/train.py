"""Offline, pairwise UI ranking experiment on the public development split."""
from collections import Counter
from dataclasses import dataclass
import hashlib
from itertools import combinations
import json
import math
from pathlib import Path
import re
import unicodedata

import numpy as np
import sklearn
from sklearn.ensemble import RandomForestClassifier
from sklearn.linear_model import LogisticRegression
from sklearn.model_selection import LeaveOneGroupOut
from sklearn.preprocessing import StandardScaler
from threadpoolctl import threadpool_limits

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
CATALOG = ROOT / "data/ui-catalog.json"
REQUESTS = ROOT / "data/day3/train.json"
LABELS = HERE / "labels.json"
OUTPUT = ROOT / "src/learned/weights.json"
SEED = 412
MIN_GAP = 0.20  # raw logistic margin, not a calibrated probability
AUGMENTATION = 0.25  # total weight relative to the development groups
FIELDS = ("name", "easyName", "alias", "description", "use", "pro", "context", "all")
FEATURES = [f"{field}-{n}" for field in FIELDS for n in (2, 3)] + ["name-in-query"]


def load(path):
    return json.loads(path.read_text(encoding="utf-8"))


def save(path, content):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(content, indent=2, ensure_ascii=False, allow_nan=False) + "\n",
                    encoding="utf-8", newline="\n")


def normalize(s):
    return re.sub("[^가-힣a-z0-9]", "", unicodedata.normalize("NFKC", s).lower())


def grams(values):
    return tuple({value[i:i+n] for value in values for i in range(len(value)-n+1)} for n in (2, 3))


def describe(item):
    fields = [[item["name"], item["en"]], [item["easyName"]], [item["alias"]],
              [item["description"]], [item["use"]], [item["pro"]], [item["feature"], *item["actions"]]]
    groups = [[normalize(s) for s in field] for field in fields]
    return [grams(group) for group in [*groups, sum(groups, [])]]


@dataclass
class Query:
    key: str
    ids: list
    x: np.ndarray
    grades: np.ndarray
    matches: list


class Catalog:
    """IDF uses the public, fixed UI collection only. No query or grade is used."""
    def __init__(self, items):
        self.items = {item["id"]: item for item in items}
        if len(items) != len(self.items):
            raise ValueError("Duplicate catalog ID")
        self.docs = {key: describe(row) for key, row in self.items.items()}
        freq = Counter(g for doc in self.docs.values() for field in doc[-1] for g in field)
        self.weight = {g: (1 + math.log((len(items)+1)/(df+1)))**2 for g, df in freq.items()}

    def mass(self, values):
        return math.fsum(self.weight.get(g, 0) for g in values)

    def query(self, text, ids, grades=None, key=""):
        query = normalize(text)
        parts = grams([query])
        lengths = [self.mass(s) for s in parts]
        rows, matches = [], []
        for uid in ids:
            item, doc = self.items[uid], self.docs[uid]
            row = []
            for field in doc:
                for n, gs in enumerate(field):
                    norm = math.sqrt(self.mass(gs)*lengths[n])
                    row.append(self.mass(gs & parts[n])/norm if norm else 0.0)
            names = [normalize(item[s]) for s in ("name", "en", "easyName")]
            exact = any(len(name) >= 2 and name in query for name in names)
            row.append(float(exact))
            matches.append(exact or len(parts[0] & doc[-1][0]) >= 2 or bool(parts[1] & doc[-1][1]))
            rows.append(row)
        return Query(key, ids, np.array(rows), np.array(grades), matches)


def development(catalog):
    rows, labels = load(REQUESTS), load(LABELS)
    labels_by_id = {entry["project_id"]: entry for entry in labels}
    groups = {row["project_id"] for row in rows}
    if not (len(rows) == len(groups) == len(labels) == 30 and labels_by_id.keys() == groups):
        raise ValueError("Expected 30 unique, labeled development projects")
    queries = []
    for row in rows:
        key, ids = row["project_id"], row["candidate_ids"]
        label = labels_by_id[key]
        grades = label["grades"]
        if not (key.startswith("train-") and len(ids) == len(set(ids)) == 5 and set(ids) == grades.keys()
                and label["reason"].strip() and set(grades.values()) <= {0, 1, 2}
                and min(grades.values()) < 2 and max(grades.values()) == 2):
            raise ValueError(f"Invalid development grades for {key}")
        # A real user may add clarification text. Never pass focus IDs, target
        # elements, existing design, project ID, row position or labels as features.
        text = " ".join([row["text"], *row["answered"]])
        queries.append(catalog.query(text, ids, [grades[k] for k in ids], key))
    return queries


def augmentation(catalog):
    """Low-weight metadata supervision. Never included in validation counts."""
    sources = {}
    for key, row in catalog.items.items():
        for field in ("name", "alias", "easyName"):
            term = normalize(row[field])
            if len(term) >= 2:
                sources.setdefault(term, set()).add(key)
    for term, keys in sources.items():
        if len(keys) != 1:
            continue
        key, = keys
        actions = set(catalog.items[key]["actions"])
        others = [k for k, row in catalog.items.items() if k != key and actions.intersection(row["actions"])]
        if others:
            yield catalog.query(term, [key, *others], [2]+[0]*len(others), "catalog:"+key)


def pairs(queries):
    # Each request gets unit weight. Large candidate sets cannot dominate.
    features, weights, owners = [], [], []
    for q in queries:
        ordered = [(i, j) if q.grades[i] > q.grades[j] else (j, i)
                   for i, j in combinations(range(len(q.ids)), 2) if q.grades[i] != q.grades[j]]
        total = sum(q.grades[i]-q.grades[j] for i, j in ordered)
        for i, j in ordered:
            delta = q.x[i] - q.x[j]
            weight = (q.grades[i] - q.grades[j]) / (2*total)
            features.extend([delta, -delta])
            weights.extend([weight, weight])
            owners.extend([q.key, q.key])
    return np.array(features), np.array(weights), np.array(owners)


def fit(train, extra, include_forest=True):
    x, weights, _ = train
    additional, weaker, _ = extra
    x = np.vstack([x, additional])
    w = np.concatenate([weights, weaker * (weights.sum() * AUGMENTATION / weaker.sum())])
    y = np.tile([1, 0], len(x)//2)
    scaler = StandardScaler(with_mean=False).fit(x, sample_weight=w)
    linear = LogisticRegression(alpha=10.0, fit_intercept=False, max_iter=1000, tol=1e-9)
    linear.fit(scaler.transform(x), y, sample_weight=w)
    # The browser needs only one dot product per candidate.
    beta = linear.coef_[0] / scaler.scale_
    if not include_forest:
        return beta, None
    forest = RandomForestClassifier(n_estimators=64, max_depth=5, min_samples_leaf=4,
                                    bootstrap=False, random_state=SEED, n_jobs=1)
    forest.fit(x, y, sample_weight=w)
    return beta, forest


def ordered(scores):
    return sorted(range(len(scores)), key=lambda i: -round(float(scores[i]), 10))


def decision(q, beta):
    scores = q.x @ beta
    order = ordered(scores)
    best, second = order[:2]
    if not q.matches[best]:
        reason = "no-evidence"
    elif scores[best] - scores[second] < MIN_GAP:
        reason = "ambiguous"
    else:
        reason = "ranked"
    return (order if reason == "ranked" else list(range(len(order)))), reason


def forest_order(q, forest):
    n, width = q.x.shape
    delta = (q.x[:, None, :] - q.x[None, :, :]).reshape(-1, width)
    p = forest.predict_proba(delta)[:, 1].reshape(n, n)
    return ordered((p - p.T).mean(axis=1))


def measures(grades, order):
    def dcg(indices):
        return sum((2**int(grades[k])-1)/math.log2(i+2) for i, k in enumerate(indices))
    return np.array([grades[order[0]] == 2, any(grades[k] == 2 for k in order[:3]),
                     dcg(order)/dcg(ordered(grades))], dtype=float)


def evaluate(queries, train, extra):
    x, w, groups = train
    qmap = {q.key: q for q in queries}
    results = []
    predictions = {}
    for learn, check in LeaveOneGroupOut().split(x, groups=groups):
        keys = set(groups[check])
        if len(keys) != 1 or keys.intersection(groups[learn]):
            raise RuntimeError("Overlapping request groups")
        q = qmap[next(iter(keys))]
        beta, forest = fit((x[learn], w[learn], groups[learn]), extra)
        safe, reason = decision(q, beta)
        orders = {"original": list(range(len(q.ids))),
                  "cosine": ordered(q.x[:, -3:-1].mean(axis=1)),
                  "logistic": ordered(q.x @ beta), "forest": forest_order(q, forest),
                  "deployed": safe}
        predictions[q.key] = {"top": {name: q.ids[idx[0]] for name, idx in orders.items()},
                              "reason": reason}
        results.append([measures(q.grades, ids) for ids in orders.values()])
    matrix = np.array(results)
    metrics = {}
    for index, name in enumerate(orders):
        top1, top3, ndcg = matrix[:, index, :].mean(axis=0)
        metrics[name] = {"top1": round(top1*len(results)), "top3": round(top3*len(results)),
                         "ndcg5": round(float(ndcg), 6)}
    # Resample requests, not the 150 individual candidates.
    delta = matrix[:, -1] - matrix[:, 1]
    sample = np.random.default_rng(SEED).integers(len(results), size=(5000, len(results)))
    ci = np.quantile(delta[sample].mean(axis=1), [0.025, 0.975], axis=0)
    return {"metrics": metrics, "decisions": dict(Counter(p["reason"] for p in predictions.values())),
            "deployed_minus_cosine": {"top1_wins": int((delta[:, 0] > 0).sum()),
                                       "top1_losses": int((delta[:, 0] < 0).sum()),
                                       "top1_ci95": ci[:, 0].round(6).tolist(),
                                       "ndcg5_ci95": ci[:, 2].round(6).tolist()},
            "out_of_fold": predictions}


def main():
    catalog = Catalog(load(CATALOG)["items"])
    queries = development(catalog)
    synthetic = list(augmentation(catalog))
    train, extra = pairs(queries), pairs(synthetic)
    report = evaluate(queries, train, extra)
    report.update({"requests": len(queries), "pairs": sum(len(q.ids) for q in queries),
                   "catalog_items": len(catalog.items), "catalog_queries": len(synthetic),
                   "catalog_pairs": sum(len(q.ids) for q in synthetic),
                   "preference_pairs": len(train[0])//2, "sklearn": sklearn.__version__,
                   "seed": SEED, "inputs": {f.name: hashlib.sha256(f.read_bytes()).hexdigest()
                                           for f in (CATALOG, REQUESTS, LABELS)}})
    save(HERE/"metrics.json", report)
    beta, _ = fit(train, extra, include_forest=False)
    beta = beta.round(12)
    save(OUTPUT, {"version": 1, "features": FEATURES, "weights": beta.tolist(), "minGap": MIN_GAP,
                  "requests": len(queries), "catalogSize": len(catalog.items)})
    # Full-fit predictions are implementation checks only, never quality metrics.
    parity = {}
    for q in queries:
        order, reason = decision(q, beta)
        parity[q.key] = {"ids": [q.ids[i] for i in order], "reason": reason,
                         "scores": (q.x @ beta).round(10).tolist()}
    save(HERE/"parity.json", parity)
    print(json.dumps({k: v for k, v in report.items() if k != "out_of_fold"}, indent=2))


if __name__ == "__main__":
    with threadpool_limits(limits=1):
        main()
