"""Offline, provisional three-class ranking. No final split or provider access."""
import argparse
import csv
import re
from collections import Counter

from sklearn.feature_selection import VarianceThreshold
from sklearn.model_selection import GroupKFold
from sklearn.pipeline import make_pipeline
from training.train import (Catalog, CATALOG, FEATURES, HERE, ROOT, LogisticRegression,
                            StandardScaler, load, normalize, np, save, sklearn, threadpool_limits)

DATA = ROOT / "data/day3"
OUT = HERE / "practice"
TAGS = {"간결한": "간결|간단|짧게|한눈|하나만", "큰 글자 중심": "크게|큰 글자|글자 크기",
        "정보 중심": "현황|정보|비교|목록|진행", "촘촘한": "여러|많은|한꺼번에",
        "이미지 중심": "사진|이미지|작품|포스터", "감성적인": "감성|따뜻"}
NAMES = FEATURES + ["purpose", "role", "device", "taste", "unspecified",
                    "density_gap", "fast_steps", "preserves_target"]
DENSE = set("sidebar pro-month pro-week pro-map-list grid pro-gallery pro-products list".split())
LIGHT = set("toast snackbar spinner primary-button loading-button floating-action-button pro-dates".split())
EXTRA = set("drawer speed-dial flip-card searchable-sheet multi-select-sheet pro-wizard".split())


def requests():
    rows = load(DATA / "train.json") + load(DATA / "compare.json")
    if len(rows) != 45 or len({r["project_id"] for r in rows}) != 45:
        raise ValueError("Expected 45 distinct development projects")
    return rows


def labels(rows, consensus=None):
    keys = {(r["project_id"], uid) for r in rows for uid in r["candidate_ids"]}
    values = {}
    if consensus:
        with open(consensus, encoding="utf-8-sig", newline="") as file:
            for row in csv.DictReader(file):
                k = (row["프로젝트 ID"], row["UI 번호"])
                if k not in keys or k in values:
                    raise ValueError("Unexpected or duplicate development key")
                for grade, reason in [("평가자 A 점수", "A 근거"), ("평가자 B 점수", "B 근거"),
                                      ("합의 점수", "합의 근거")]:
                    if row[grade] not in {"0", "1", "2"} or not row[reason].strip():
                        raise ValueError("Missing independent review or consensus")
                values[k] = int(row["합의 점수"])
    else:
        for record in load(HERE / "labels.json") + load(HERE / "practice_labels.json"):
            for uid, grade in record["grades"].items():
                k = (record["project_id"], uid)
                if k in values or grade not in (0, 1, 2):
                    raise ValueError("Invalid development grade")
                values[k] = grade
    if values.keys() != keys or len(keys) != 225:
        raise ValueError("Incomplete labels")
    return values


def features(catalog, row):
    text = " ".join([row["text"], *row["answered"]])
    ids = row["candidate_ids"]
    if len(set(ids)) != 5 or len(ids) != 5 or len({catalog.items[k]["feature"] for k in ids}) != 1:
        raise ValueError("Check candidate group")
    query = catalog.query(text, ids)
    tags = {t for t, regex in TAGS.items() if re.search(regex, text)}
    density = 3 if re.search("목록|비교|여러|현황|한눈|월간", text) else (
        1 if re.search("짧게|간단|바로|하나만|한 손", text) else 2)
    fast = bool(re.search("한 손|바로|빠르|빠른|즉시|한 번|자주", text))
    target = next((e["kind"] for e in row["elements"] if not e["locked"]
                   and e["id"] in row["allowed_targets"]), None)
    needed = {"app": {"iOS", "Android"}, "web": {"mobile", "tablet", "desktop"}}
    devices = needed.get(row["surface"], needed["app"] | needed["web"])
    extra = []
    for k in ids:
        item = catalog.items[k]
        if not devices.issubset(item["devices"]):
            raise ValueError("Incompatible candidate")
        purpose = any(normalize(a) in normalize(text) for a in item["actions"] + [item["feature"]])
        role = ("관리자" if row["role"] == "admin" else "일반 사용자") in item["audience"]
        gap = abs(density - (3 if k in DENSE else 1 if k in LIGHT else 2))
        extra.append([purpose, role, 1, len(tags.intersection(item["styles"])) / max(len(tags), 1),
                      not tags, gap, (1 + int(k in EXTRA)) if fast else 0, k == target])
    return np.column_stack((query.x, extra))


def fit(x, y):
    return make_pipeline(VarianceThreshold(), StandardScaler(),
                         LogisticRegression(max_iter=2000, alpha=4.0)).fit(x, y)


def metrics(grades, order):
    def dcg(indices):
        return sum((2 ** int(grades[j]) - 1) / np.log2(i + 2) for i, j in enumerate(indices[:3]))
    ideal = dcg(np.argsort(-grades))
    return [int(grades[order[0]] == 2), int(2 in grades[order[:3]]), dcg(order) / ideal]


def run(consensus=None):
    rows = requests()
    grades = labels(rows, consensus)
    catalog = Catalog(load(CATALOG)["items"])
    groups = []
    xs, ys = [], []
    for r in rows:
        xs.append(features(catalog, r))
        ys.append([grades[r["project_id"], k] for k in r["candidate_ids"]])
        # Keep edits of the same component/property family together.
        target = next((e["kind"] for e in r["elements"] if not e["locked"]), None)
        group = "edit-" + target if target else normalize(r["text"])
        groups.append(group)
    x, y = np.vstack(xs), np.array(ys)
    results = []
    for fold, (tr, val) in enumerate(GroupKFold(n_splits=5).split(rows, groups=groups), 1):
        assert set(np.array(groups)[tr]).isdisjoint(np.array(groups)[val])
        model = fit(np.vstack([xs[i] for i in tr]), y[tr].ravel())
        for i in val:
            r = rows[i]
            ids = r["candidate_ids"]
            scores = model.predict_proba(xs[i])[:, 2]
            # Fixed catalog similarity, not a proxy for a paid model.
            baseline = xs[i][:, 14:16].mean(axis=1)
            entry = {"fold": fold, "project": r["project_id"], "eligible": bool(2 in y[i])}
            for name, score in [("lexical", baseline), ("target_first", baseline + 2 * xs[i][:, -1]),
                                ("logistic", scores)]:
                order = sorted(range(5), key=lambda j: (-score[j], ids[j]))
                entry[name] = {"ranking": [ids[j] for j in order],
                               "metrics": metrics(y[i], order) if entry["eligible"] else None}
            results.append(entry)
    model = fit(x, y.ravel())
    selector, scaler, clf = model.steps[0][1], model.steps[1][1], model.steps[2][1]
    keep = selector.get_support()
    weights = clf.coef_ / scaler.scale_
    bias = clf.intercept_ - weights @ scaler.mean_
    probs = x[:, keep] @ weights.T + bias
    probs = np.exp(probs - probs.max(axis=1, keepdims=True))
    np.testing.assert_allclose(probs / probs.sum(axis=1, keepdims=True), model.predict_proba(x), atol=1e-10)
    summary = {}
    for name in ("lexical", "target_first", "logistic"):
        m = np.array([q[name]["metrics"] for q in results if q["eligible"]])
        summary[name] = dict(total=len(m), top1=int(m[:, 0].sum()), top3=int(m[:, 1].sum()),
                             ndcg3=round(float(m[:, 2].mean()), 5))
    dest = OUT if not consensus else ROOT / ".local/consensus"
    meta = dict(labels="team" if consensus else "AI-provisional", sklearn=sklearn.__version__,
                pairs=y.size, counts=dict(Counter(map(int, y.ravel()))))
    save(dest / "model.json", dict(**meta, features=NAMES, selected=np.flatnonzero(keep).tolist(),
                                    classes=clf.classes_.tolist(), weights=weights.tolist(), bias=bias.tolist()))
    save(dest / "results.json", dict(**meta, summary=summary, projects=results))
    print(meta, summary)


def predict(row, path=OUT / "model.json"):
    """Infer from exported numeric parameters without access to grades."""
    model = load(path)
    if model["features"] != NAMES:
        raise ValueError("Feature version mismatch")
    x = features(Catalog(load(CATALOG)["items"]), row)[:, model["selected"]]
    scores = x @ np.array(model["weights"]).T + model["bias"]
    probs = np.exp(scores - scores.max(axis=1, keepdims=True))
    fit_prob = (probs / probs.sum(axis=1, keepdims=True))[:, model["classes"].index(2)]
    return sorted(zip(row["candidate_ids"], fit_prob.tolist()), key=lambda item: (-item[1], item[0]))


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--consensus", help="Merged 225-row practice CSV only")
    parser.add_argument("--predict", help="Single request JSON, no labels needed")
    with threadpool_limits(limits=1):
        args = parser.parse_args()
        if args.predict:
            from pathlib import Path
            print(predict(load(Path(args.predict))))
        else:
            run(args.consensus)
