"""Fit the cross-property distribution of the studio's authored studies.

The four source files describe teaching examples, NOT user votes. No samples,
free text, source colours or project names are served at inference time.
"""
import json
import re
from collections import Counter
from pathlib import Path

import numpy as np
from scipy.stats import norm, rankdata
from sklearn.covariance import OAS

from server.open_palette import to_lab
from training.study_data import read_rows

OUT = Path(__file__).resolve().parents[1] / "server" / "study_prior.json"
CATEGORIES = {2: ("photo", "print", "craft", "3d", "drawing", "data"),
              16: ("icons", "text", "both"), 15: ("top", "bottom")}
NUMERIC = 14


def features(row):
    def box(i):
        x, y, w, h = map(int, row[i].split(","))
        return x+w/2, y+h/2, w, h
    def lab(i):
        return to_lab(bytes.fromhex(row[i][1:]))
    mx, my, w, h = box(7)
    tx, ty, *_ = box(9)
    _, ay, aw, _ = box(14)
    L, a, b = lab(4)
    accent, u, v = lab(6)
    overlap = abs(tx-mx)*2 < w and abs(ty-my)*2 < h
    # Colour differences, not specific hues. Preserve the request's subject.
    return [w, h, my, ty, int(row[10]), L*100, abs(L-accent)*100, np.hypot(a-u,b-v)*100,
            float(overlap), aw, ay, int(row[18]), int(row[17]), box(12)[1]] + [
                int(row[i] == tag) for i, tags in CATEGORIES.items() for tag in tags]


def latent(X):
    z = norm.ppf((rankdata(X, axis=0) - .5) / len(X))
    return (z-z.mean(axis=0))/np.maximum(z.std(axis=0), .00001)


def correlation(X):
    # Analytical shrinkage towards independence, fit on training groups only.
    cov = OAS().fit(latent(X)).covariance_
    d = np.sqrt(cov.diagonal())
    return cov / np.outer(d, d)


def validate(rows, X):
    # Measure whether relations transfer. This is a structural two-choice
    # diagnostic, not a classifier of user preference or a visual quality score.
    rng = np.random.default_rng(417)
    groups = np.array([r[0] for r in rows])
    unique = np.unique(groups)
    rng.shuffle(unique)
    folds = []
    for held in np.array_split(unique, 5):
        test = np.isin(groups, held)
        train = X[~test]
        z = latent(train)
        # Interpolate held-out scores against training ranks only.
        def transform(col, vals, score):
            x, indices = np.unique(col, return_index=True)
            return np.interp(vals, x, score[indices])
        V = np.column_stack([transform(c, v, s) for c, v, s in zip(train.T,X[test].T,z.T)])
        delta = np.linalg.inv(correlation(train))-np.eye(X.shape[1])
        def merit(v):
            return -np.sum((v @ delta)*v, axis=1)
        # Keep the geometry and all category labels valid. Exchange entire
        # appearance/menu/action blocks with a DIFFERENT, held-out product.
        labels = groups[test]
        choices = [np.flatnonzero(labels != name) for name in labels]
        noise = np.array([[rng.choice(idx) for idx in choices] for _ in range(48)])
        swapped = np.concatenate((np.tile(V[:,:5], (48,1)), V[noise.flatten(),5:]), axis=1)
        diff = np.tile(merit(V),48)-merit(swapped)
        folds.append(round(float(np.mean((diff>0)+.5*(diff==0))),4))
    return folds


def fit(rows):
    X = np.array([features(r) for r in rows])
    lower = np.linalg.cholesky(correlation(X))
    # Role-specific Korean copy statistics, without retaining any words.
    copy = []
    for index in (8,11,13):
        texts = [r[index] for r in rows]
        copy.append([int(np.quantile(list(map(len,texts)),.9,method="nearest")),
                     sum(bool(re.search("[가-힣]",s)) for s in texts),
                     sum(bool(re.search("[一-鿿]",s)) for s in texts)])
    return dict(n=len(X), groups=len(set(r[0] for r in rows)), copy=copy,
                lower=[np.round(row[:i+1],7).tolist() for i,row in enumerate(lower)],
                quantiles=np.quantile(X[:,:NUMERIC],np.linspace(0,1,25),axis=0,
                                      method="nearest").T.round(4).tolist(),
                counts=[[sum(r[k]==t for r in rows) for t in tags] for k,tags in CATEGORIES.items()])


if __name__ == "__main__":
    rows = read_rows()
    assert all(v >= 2 for v in Counter(r[0] for r in rows).values())
    learned = fit(rows)
    print("Grouped diagnostics",validate(rows,np.array([features(r) for r in rows])))
    print("Studied",learned["groups"],"projects,",learned["n"],"directions",learned["counts"])
    OUT.write_text(json.dumps(learned,separators=(",",":"))+"\n",encoding="utf8")
