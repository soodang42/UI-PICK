"""Learn six task probabilities from authored brief/task pairs, without copy or art."""
import argparse
import base64
from collections import Counter, defaultdict
from hashlib import sha256
import json
import os
from pathlib import Path

for key in ("OMP_NUM_THREADS", "MKL_NUM_THREADS", "OPENBLAS_NUM_THREADS"):
    os.environ[key] = "1"

import numpy as np
from scipy.optimize import minimize
from scipy.sparse import csr_matrix
from scipy.special import log_softmax, softmax
from sklearn.model_selection import GroupKFold
from server.atelier_intent import TASKS, WIDTH, MODEL, SCHEMA, normalized, vector, decode, predict


ROOT = Path(__file__).resolve().parent
SEED = 741


def read_rows():
    sizes, hashes, rows = {}, {}, []
    for name, fields in (("atelier", 11), ("studies", 19)):
        files = sorted((ROOT/name).glob("*.tsv"))
        if len(files) != 4:
            raise ValueError("Need all four TSV files in " + name)
        for path in files:
            key = path.relative_to(ROOT).as_posix()
            data = path.read_text(encoding="utf-8-sig").splitlines()
            hashes[key] = sha256(("\n".join(data)+"\n").encode("utf8")).hexdigest()
            sizes[key] = len(data)
            for line in data:
                row = line.split("\t")
                if len(row) != fields or row[1] not in TASKS:
                    raise ValueError("Invalid row in " + key)
                rows.append((row[0], row[1]))
    return rows, sizes, hashes


def group(rows):
    # One unit per normalized brief. Different layouts of the same task add
    # no weight. Co-existing tasks split the unit equally.
    data = defaultdict(set)
    for text, task in rows:
        key = normalized(text).replace(" ", "")
        if not key:
            raise ValueError("Empty training brief")
        data[key].add(task)
    keys = sorted(data)
    y = np.array([[float(k in data[b])/len(data[b]) for k in TASKS] for b in keys])
    # Keep near duplicates together as well. Never use the labels for grouping.
    grams = [set(b[i:i+3] for i in range(len(b)-2)) for b in keys]
    groups = np.arange(len(keys))
    for i, a in enumerate(grams):
        for j, b in enumerate(grams[:i]):
            if len(a & b) >= .7 * max(1, len(a | b)):
                groups[groups == groups[i]] = groups[j]
    return [vector(k) for k in keys], y, groups


def matrix(rows):
    i, j, values = zip(*((i, key, value) for i, row in enumerate(rows)
                          for key, value in row.items()))
    return csr_matrix((values, (i, j)), shape=(len(rows), WIDTH))


def fit(x, y, alpha):
    # Optimize L2 multinomial regression in the span of the training rows.
    # Using X X^T keeps the optimization small at 32,768 hashed features.
    basis = np.linalg.cholesky((x @ x.T).toarray() + np.eye(len(y))*1e-10)

    def objective(flat):
        params = flat.reshape(-1, len(TASKS))
        w, bias = params[:-1], params[-1]
        logp = log_softmax(basis @ w + bias, axis=1)
        cost = .5*alpha*np.sum(w*w) - np.sum(y*logp)
        error = np.exp(logp) - y
        return cost, np.vstack([basis.T@error + alpha*w, error.sum(axis=0)]).ravel()

    result = minimize(objective, np.zeros((len(y)+1)*len(TASKS)), jac=True,
                      method="L-BFGS-B", options={"ftol": 1e-10, "maxiter": 500})
    if not result.success:
        raise RuntimeError(result.message)
    params = result.x.reshape(-1, len(TASKS))
    coef = x.T @ np.linalg.solve(basis.T, params[:-1])
    return coef, params[-1]


def folds(groups, k):
    for a, b in GroupKFold(k, shuffle=True, random_state=SEED).split(groups, groups=groups):
        assert not set(groups[a]) & set(groups[b])
        yield a, b


def tune(x, y, groups):
    def cross_entropy(alpha):
        loss = 0.
        for tr, va in folds(groups, 4):
            w, b = fit(x[tr], y[tr], alpha)
            loss -= np.sum(y[va]*log_softmax(x[va] @ w + b, axis=1))
        return loss / len(y)
    return min((.003, .01, .03, .1, .3), key=cross_entropy)


def pack(coef, bias):
    scale = float(np.max(np.abs(coef))) / 127
    values = np.rint(coef.T / scale).astype(np.int8).tobytes()
    return dict(tasks=list(TASKS), schema=SCHEMA, bias=bias.tolist(), scale=scale,
                quantized=base64.b64encode(values).decode("ascii"))


def metrics(pred, y):
    right = y[np.arange(len(y)), pred.argmax(axis=1)]
    single = (y>0).sum(axis=1) == 1
    best2 = np.argsort(-pred, axis=1, kind="stable")[:, :2]
    score = dict(top1=np.mean(right > 0), top1_mass=right.mean(),
                 single=np.mean(right[single] > 0),
                 top2=(np.take_along_axis(y,best2,axis=1).sum(axis=1) > 0).mean(),
                 nll=-np.sum(y*np.log(pred))/len(y))
    return {key:round(float(value),6) for key, value in score.items()}


def domain_checks(rows, sizes, x, y, groups, features):
    """Hold both generations of one topic aside, including all near matches."""
    lookup = defaultdict(set)
    offset = 0
    for key, n in sizes.items():
        domain = Path(key).stem
        for text, _ in rows[offset:offset+n]:
            lookup[normalized(text).replace(" ", "")].add("tools" if domain=="work" else domain)
        offset += n
    membership = [lookup[k] for k in sorted(lookup)]
    report = {}
    for domain in ("culture", "field", "life", "tools"):
        test = np.array([domain in m for m in membership])
        train = ~np.isin(groups, groups[test])
        assert not set(groups[train]) & set(groups[test])
        alpha = tune(x[train], y[train], groups[train])
        decoded = decode(pack(*fit(x[train], y[train], alpha)))
        pred = np.array([list(predict(features[i], decoded).values()) for i in np.where(test)[0]])
        report[domain] = dict(n=int(test.sum()),top1=metrics(pred,y[test])["top1"],
                              nll=metrics(pred,y[test])["nll"])
    return report


def main(export):
    rows, sizes, hashes = read_rows()
    if export and not all(sizes.values()):
        raise ValueError("Wait for complete atelier training files")
    features, y, groups = group(rows)
    x = matrix(features)
    prior = np.empty_like(y)
    learned = np.empty_like(y)
    selected = []
    summaries = []
    max_diff = 0.
    for tr, va in folds(groups, 5):
        alpha = tune(x[tr], y[tr], groups[tr])
        selected.append(alpha)
        w, b = fit(x[tr], y[tr], alpha)
        decoded = decode(pack(w,b))
        learned[va] = [list(predict(features[i], decoded).values()) for i in va]
        prior[va] = y[tr].mean(axis=0)
        max_diff = max(max_diff,float(np.abs(learned[va]-softmax(x[va]@w+b,axis=1)).max()))
        summaries.append([len(va),metrics(prior[va], y[va])["top1"],
                          metrics(learned[va], y[va])["top1"]])
    reference, scores = metrics(prior,y), metrics(learned,y)
    uniform = dict(top1=round(float((y>0).mean()),6),nll=round(float(np.log(len(TASKS))),6))
    accepted = bool(scores["top1"] > reference["top1"] and scores["nll"] < reference["nll"]
                    and scores["single"] > reference["single"] and max_diff < .05
                    and scores["top1"] > uniform["top1"] and scores["nll"] < uniform["nll"])
    alpha = tune(x,y,groups)
    report = dict(sizes=sizes, briefs=len(y), groups=len(set(groups)),
                  label_counts=dict(Counter(map(int,(y>0).sum(axis=1)))),
                  baseline=reference, uniform=uniform, learned=scores,
                  domains=domain_checks(rows,sizes,x,y,groups,features),
                  validation=summaries, penalties=selected,
                  final_alpha=alpha, max_delta=round(max_diff,8), accepted=accepted)
    print(report)
    if export and accepted:
        params = pack(*fit(x,y,alpha))
        params.update(report=report, sources=hashes)
        encoded = (json.dumps(params,separators=(",",":"),allow_nan=False)+"\n").encode("utf8")
        assert len(encoded) < 350000
        MODEL.write_bytes(encoded)
        print("Exported bytes", len(encoded))


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--export",action="store_true")
    main(parser.parse_args().export)
