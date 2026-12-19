"""Learn which differences between product previews best distinguish app identities.

Training and testing use cached *feature vectors*, never screenshots, text or user prompts.
ID is used exclusively to assign the target and split folds, never as a feature.
"""
import json
from pathlib import Path

import numpy as np
from scipy.optimize import minimize
from scipy.special import expit
from sklearn.metrics import roc_auc_score
from sklearn.model_selection import GroupKFold
from threadpoolctl import threadpool_limits

ROOT = Path(__file__).resolve().parents[1]


def load():
    cache = ROOT / ".local"
    feed = json.loads((cache / "kr100.json").read_text(encoding="utf8"))["feed"]["results"]
    samples = []
    for app in feed:
        uid = app["id"]
        rows = json.loads((cache / "chart-kr" / (uid + ".json")).read_text(encoding="utf8"))
        samples.extend((uid, x[:16]) for x in rows)
    for p in sorted((cache / "visual-stats").glob("*.json")):
        samples.append((p.stem.split("-")[0], json.loads(p.read_text(encoding="utf8"))[1]))
    ids, values = zip(*samples)
    return np.array(ids), np.asarray(values)


def pairs(ids, x):
    i, j = np.triu_indices(len(x), 1)
    return np.abs(x[i] - x[j]), (ids[i] != ids[j]).astype(float)


def fit(d, y):
    # Balanced logistic loss. Nonnegative coefficients make the deployed score a
    # weighted L1 distance. Standardization and the intercept use training data only.
    mu, std = d.mean(0), d.std(0).clip(.001)
    z = (d - mu) / std
    w = np.where(y > 0, .5 / y.sum(), .5 / (1 - y).sum())
    def objective(theta):
        a = z @ theta[:-1] + theta[-1]
        e = w * (expit(a) - y)
        loss = w @ (np.logaddexp(0, a) - y*a) + .002 * theta[:-1] @ theta[:-1]
        return loss, np.r_[e @ z + .004 * theta[:-1], e.sum()]
    res = minimize(objective, np.zeros(z.shape[1]+1), jac=True, method="L-BFGS-B",
                   bounds=[(0, None)] * z.shape[1] + [(None, None)])
    if not res.success:
        raise RuntimeError(res.message)
    weights = res.x[:-1] / std
    return weights / weights.sum()


@threadpool_limits.wrap(limits=1)
def train():
    ids, x = load()
    assert x.shape[1] == 16 and len(set(ids)) >= 100
    folds = []
    for tr, te in GroupKFold(n_splits=5).split(x, groups=ids):
        assert set(ids[tr]).isdisjoint(ids[te])
        weights = fit(*pairs(ids[tr], x[tr]))
        d, y = pairs(ids[te], x[te])
        folds.append(dict(apps=len(set(ids[te])), previews=len(te), same=int((y==0).sum()),
                          different=int(y.sum()), baseline=round(float(roc_auc_score(y,np.linalg.norm(d,axis=1))),6),
                          learned=round(float(roc_auc_score(y,d@weights)),6)))
    result = dict(apps=len(set(ids)), previews=len(x), folds=folds, metric="ROC AUC",
                  baseline=round(float(np.mean([f["baseline"] for f in folds])),6),
                  learned=round(float(np.mean([f["learned"] for f in folds])),6),
                  weights=fit(*pairs(ids, x)).round(8).tolist())
    print(json.dumps(result))
    if result["learned"] <= result["baseline"]:
        raise RuntimeError("Retain Euclidean distance")
    (ROOT / "server/visual_distance.json").write_text(json.dumps(result, indent=2)+"\n",encoding="utf8")


if __name__ == "__main__":
    train()
