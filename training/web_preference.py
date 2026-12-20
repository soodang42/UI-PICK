"""Train a small screen scorer on same-rater differences. No product writes."""
import csv
from hashlib import sha256
import json
from pathlib import Path
import sys

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from training import web_appeal as web
import numpy as np
from scipy.special import expit
from sklearn.ensemble import ExtraTreesRegressor
from sklearn.tree import DecisionTreeRegressor
from sklearn.model_selection import GroupKFold

DATA = web.DATA
REFERENCE = "1b6d28d798e7dc14e90b6a4ec7239c5cd2dbf64eaae7f53966d329563690ce5b"
SEED = 752
CANDIDATE = DATA / "web-preference-candidate.json"
N = 180


def ratings():
    file = DATA/"aesthetics.txt"
    assert sha256(file.read_bytes()).hexdigest() == "3741f758c1eb3cb9f3803d8d3f36cc0620c7fc7d0039a8df50e910cabfd4563e"
    with file.open(encoding="utf8", newline="") as f:
        reader = csv.reader(f, delimiter="\t")
        next(reader)
        scores = {name[:-4]: [float(v) if v != "NA" else np.nan for v in row]
                  for name, *row in reader}
    return np.array([scores[k] for k in sorted(scores)])


def comparisons(person, group):
    wins = np.zeros((len(group), len(group)))
    for col in person.T:
        i = np.flatnonzero(np.isfinite(col))
        wins[np.ix_(i, i)] += (col[i, None] > col[i][None, :]) & (group[i, None] != group[i][None, :])
    return wins


def fit(x, y, group, personal):
    """Newton boosting of the same-person pairwise logistic objective."""
    wins = comparisons(personal, group)
    a, b = np.nonzero(wins)
    count = wins[a, b]
    size = len(x)
    # Equalize the influence of frequently and rarely rated screens.
    volume = np.maximum(1, (wins + wins.T).sum(axis=0))
    weights = count / np.sqrt(volume[a] * volume[b])
    rank, trees = np.zeros(size), []
    for j in range(N):
        p = expit(rank[b] - rank[a])
        gradient = np.bincount(a, weights*p, size) - np.bincount(b, weights*p, size)
        curvature = weights*p*(1-p)
        hess = np.bincount(a, curvature, size) + np.bincount(b, curvature, size) + .025
        tree = DecisionTreeRegressor(max_depth=3, min_samples_leaf=16,
                                     max_features=.42, random_state=SEED+j)
        tree.fit(x, gradient/hess, sample_weight=hess)
        rank += .055 * tree.predict(x)
        trees.append(web.pack_tree(tree, .055))
    # Distinct pointwise target, using only the training partition.
    extra = ExtraTreesRegressor(n_estimators=128, max_features=.40, min_samples_leaf=6,
                                max_depth=8, n_jobs=1, random_state=SEED).fit(x, y)
    return trees, [web.pack_tree(tree, 1/128) for tree in extra.estimators_]


def score(model, x):
    """Match webAppeal.ts. Only the tree comparisons use single precision."""
    result = model["bias"] + x @ model["weights"]
    fp = x.astype(np.float32).astype(float)
    def visit(tree, node, idx):
        if not len(idx):
            return
        row = tree[node]
        if row[0] == -1:
            result[idx] += row[1]
        else:
            left = fp[idx, row[0]] <= row[1]
            visit(tree, row[2], idx[left])
            visit(tree, row[3], idx[~left])
    for tree in model["trees"]:
        visit(tree, 0, np.arange(len(x)))
    return result


def predictions(pair, x):
    return np.column_stack([score(dict(trees=t, bias=0., weights=np.zeros(175)), x) for t in pair])


def calibrated(x, y, g, personal):
    # Calibration is based solely on group-disjoint out-of-fold predictions.
    oof = np.empty((len(x), 2))
    for tr, va in GroupKFold(n_splits=4).split(x, y, g):
        models = fit(x[tr], y[tr], g[tr], personal[tr])
        oof[va] = predictions(models, x[va])
    slopes = (oof-oof.mean(axis=0)).T @ (y-y.mean()) / (len(y)*oof.var(axis=0))
    intercept = y.mean() - slopes * oof.mean(axis=0)
    print("train pairs", int(comparisons(personal, g).sum()), "calibration", slopes, intercept, flush=True)
    return fit(x, y, g, personal), slopes, intercept


def combine(ref, trained, amounts):
    pair, slopes, intercept = trained
    weights = np.array(amounts)
    params = dict(schema="web-appeal-v2", accepted=False, center=ref["center"], scale=ref["scale"],
                  weights=(weights[0]*np.array(ref["weights"])).tolist(),
                  bias=weights[0]*ref["bias"]+weights[1:]@intercept, trees=[])
    for factor, forest in zip([weights[0], *(weights[1:]*slopes)], [ref["trees"], *pair]):
        if factor:
            params["trees"].extend([[row if row[0]>=0 else [-1, row[1]*factor]
                                     for row in tree] for tree in forest])
    return params


def metrics(y, scores, g, people):
    a, b = np.triu_indices(len(y), 1)
    sel = (g[a] != g[b]) & (y[a] != y[b])
    agreement = np.sign(scores[a]-scores[b]) * np.sign(y[a]-y[b])
    winners = np.sign(scores[:, None]-scores[None, :])
    return dict(n=len(y), rmse=float(np.mean((scores-y)**2)**.5),
                rho=float(web.spearmanr(scores, y).statistic),
                page=float(((1+agreement[sel])/2).mean()), pairs=int(sel.sum()),
                person=float(((1+winners)*people).sum()/2/people.sum()), votes=int(people.sum()))


def improves(m, ref):
    return m["rmse"]<ref["rmse"] and all(m[k]>ref[k] for k in ("rho","page","person"))


def main():
    if CANDIDATE.exists() and "--validate-only" not in sys.argv:
        raise SystemExit("A held-out result already exists. Use --validate-only.")
    if sha256(web.OUTPUT.read_bytes()).hexdigest() != REFERENCE:
        raise SystemExit("Reference differs from the frozen web-appeal-v2 model.")
    ref = json.loads(web.OUTPUT.read_text(encoding="utf8"))
    assert ref["schema"] == "web-appeal-v2" and len(ref["weights"]) == 175
    assert sha256((DATA/"labels.csv").read_bytes()).hexdigest() == ref["report"]["labels"]
    with np.load(DATA/"pixels.npz", allow_pickle=False) as z:
        images, y, group, tr, va, te = (z[k] for k in ("images", "y", "groups", "train", "valid", "test"))
    assert [len(tr),len(va),len(te)] == [955,238,313]
    assert np.array_equal(np.sort(np.r_[tr,va,te]), np.arange(len(y)))
    assert sum(len(set(group[ix])) for ix in (tr,va,te)) == len(set(group))
    people = ratings()
    def inputs(index):
        assert np.allclose(np.nanmean(people[index],axis=1), y[index])
        return np.stack([np.r_[web.features(images[i]), web.details(images[i])] for i in index])

    trained = calibrated(inputs(tr), y[tr], group[tr], people[tr])
    def evaluate(index, label):
        x = inputs(index)
        wins = comparisons(people[index],group[index])
        reference = score(ref,x)
        assert web.evaluate(y[index], reference, ref["center"]) == ref["report"][label]
        def report(s):
            return metrics(y[index],s,group[index],wins)
        print(label, "reference", report(reference), flush=True)
        return x, report, reference

    x, report, reference = evaluate(va,"valid")
    target = report(reference)
    candidates = []
    for blend in ((0,1,0), (.5,.5,0), (.75,.25,0), (.5,.25,.25), (.25,.5,.25), (.75,.125,.125)):
        candidate = combine(ref,trained,blend)
        values = report(score(candidate,x))
        passed = improves(values,target)
        print(blend,values,passed,flush=True)
        if passed:
            candidates.append((values["person"],blend,values,candidate))

    if not candidates or "--validate-only" in sys.argv:
        print("Test not evaluated.")
        return
    _, mix, values, candidate = max(candidates)
    print("Frozen",mix,flush=True)
    x, report, reference = evaluate(te,"test")
    prediction = score(candidate,x)
    result = report(prediction)
    evidence = web.compare(y[te],reference,prediction,group[te])
    print("test",result,evidence,improves(result,report(reference)))
    candidate["experiment"] = dict(reference=REFERENCE,
                                   mix=mix, valid=values, test=result, comparison=evidence)
    with CANDIDATE.open("x",encoding="utf8") as out:
        json.dump(candidate, out, separators=(",",":"), allow_nan=False)


if __name__ == "__main__":
    main()
