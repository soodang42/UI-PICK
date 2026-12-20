"""Offline-only first-party Korean brief experiment. No generated scenes.

The default run checks training folds only. --final runs one prospective
comparison after fitting and freezing, then writes a new offline report.
"""
import argparse
from hashlib import sha256
import json
import os

for _key in ("OMP_NUM_THREADS", "MKL_NUM_THREADS", "OPENBLAS_NUM_THREADS",
             "BLIS_NUM_THREADS", "NUMEXPR_NUM_THREADS"):
    os.environ[_key] = "1"

import numpy as np
from sklearn.metrics import roc_auc_score
from sklearn.model_selection import KFold, LeaveOneGroupOut
from server import atelier_art as deployed_art, atelier_intent as deployed_task
from training import atelier_art as art, atelier_intent as task, night_train as night


LABELS = {"task": list(deployed_task.TASKS), **art.LABELS}
EVENTS = {
    "photo": ("medium", ("photo",)),
    "data": ("medium", ("data",)),
    "landscape": ("shot", ("landscape",)),
    "low_light": ("light", ("dusk", "night")),
    "grid": ("form", ("grid",)),
}
RESULT = night.OUT / "brief_challenger.json"
DIRECT = .5
PRIOR = 20


def dataset():
    # The split function itself validates the partition. Only the 72 additional
    # training briefs enter the training set. No inspection of staged probes.
    _, split = night.sources()
    old = night.data.briefs()
    rows = [r[:6] for r in old + split[0][0]]
    domains = [i for i, path in enumerate(sorted((art.HERE/"atelier").glob("*.tsv")))
               for _ in path.read_text(encoding="utf-8-sig").splitlines()]
    domains.extend([4] * len(split[0][0]))
    assert len(domains) == len(rows) == 336 and len(old) == 264
    ensure_independent(rows)
    return rows, np.asarray(domains)


def ensure_independent(rows):
    grams = []
    for r in rows:
        t = deployed_task.normalized(r[0]).replace(" ", "")
        g = {t[i:i+3] for i in range(len(t)-2)}
        if not g or any(len(g & u) >= .7 * len(g | u) for u in grams):
            raise ValueError("Empty or closely repeated training request")
        grams.append(g)


def labels(rows):
    return {k: np.asarray([choices.index(r[i]) for r in rows])
            for i, (k, choices) in enumerate(LABELS.items(), 1)}


def fit(rows):
    # The production task encoder has a fixed vocabulary size; artistic
    # feature support and class counts are always fitted inside this fold.
    text = [r[0] for r in rows]
    y = labels(rows)
    tasks = np.eye(6)[y["task"]]
    action = task.pack(*task.fit(task.matrix(list(map(task.vector, text))), tasks, .003))
    ids, raw = art.columns(text, art.MODES[0])
    tr = np.arange(len(rows))
    keep, x = art.scale(raw, tr)
    heads = {}
    for name, target in y.items():
        if name == "task":
            continue
        # Balance sparse task cross-tabs with the training marginal.
        table = tasks.T @ np.eye(6)[target]
        marginal = table.sum(0) / len(rows)
        conditional = (table + PRIOR*marginal) / (table.sum(1, keepdims=True) + PRIOR)
        w, b = art.learn(x, target, tr, .5)
        heads[name] = dict(conditional=conditional.round(9).tolist(), bias=b.tolist(),
                           weights=np.rint(w.T*10000).astype(int).tolist())
    return dict(task=action, direct=DIRECT, mode=art.MODES[0], ids=ids[keep].tolist(),
                heads=heads)


def predict(model, texts):
    # Only the input sentence is visible at inference, including to the
    # conditional branch. Never use the author's true task for a prediction.
    weights = task.decode(model["task"])
    p = np.asarray([list(task.predict(task.vector(s), weights).values()) for s in texts])
    vectors = [art.grams(s, model["mode"]) for s in texts]
    x = np.asarray([[v.get(k, 0.) for k in model["ids"]] for v in vectors])
    x /= np.maximum(np.linalg.norm(x, axis=1, keepdims=True), 1e-12)
    out = {"task": p}
    for name, head in model["heads"].items():
        params = np.asarray(head["weights"]).T/10000, np.asarray(head["bias"])
        direct = art.score(x, None, np.arange(len(x)), params)
        q = (1-model["direct"])*(p @ head["conditional"]) + model["direct"]*direct
        out[name] = q / q.sum(1, keepdims=True)
    return out


def priors(rows, n):
    return {k: np.tile(np.bincount(v, minlength=6)/len(v), (n, 1))
            for k, v in labels(rows).items()}


def encoded(y, probs):
    for name in probs:
        yield name, y[name], probs[name]
    for name, (field, group) in EVENTS.items():
        if field in probs:
            idx = [LABELS[field].index(value) for value in group]
            p = probs[field][:, idx].sum(1)
            yield name, np.isin(y[field], idx).astype(int), np.column_stack((1-p, p))


def score(y, p):
    assert np.allclose(p.sum(1), 1) and np.all(p > 0)
    correct = p.argmax(1) == y
    losses = -np.log(p[np.arange(len(y)), y])
    summary = dict(nll=float(losses.mean()), hits=int(correct.sum()),
                   macro=float(np.mean([correct[y == k].mean() for k in np.unique(y)])))
    if p.shape[1] == 2:
        summary.update(positives=int(y.sum()), brier=float(np.mean((p[:, 1]-y)**2)),
                       auc=float(roc_auc_score(y, p[:, 1])) if len(set(y)) == 2 else .5)
    return summary, losses


def assess(rows, probs, baselines, fold=None, eligible=None):
    """Report every target. Eligibility uses fixed gates, not best-of reruns."""
    y = labels(rows)
    baselines = {name: {k: p for k, _, p in encoded(y, values)}
                 for name, values in baselines.items()}
    report = {}
    for name, true, prediction in encoded(y, probs):
        if eligible is not None and name not in eligible:
            continue
        learned, error = score(true, prediction)
        entry = {"model": learned, "passes": True, "against": {}}
        for kind, values in baselines.items():
            if name not in values:
                continue
            ref, old = score(true, values[name])
            gain = old - error
            passed = gain.mean() > .005
            if fold is not None:
                wins = sum(float(gain[fold == i].mean()) > 0 for i in np.unique(fold))
                ref["fold_wins"] = wins
                passed &= wins >= 3 and gain.mean() > gain.std(ddof=1)/len(gain)**.5
            if name in EVENTS:
                floor = 20 if fold is not None else 4
                passed &= min(int(true.sum()), len(true)-int(true.sum())) >= floor
                passed &= learned["brier"] < ref["brier"] and learned["auc"] > max(.6, ref["auc"])
            else:
                passed &= learned["hits"] > ref["hits"] and learned["macro"] > ref["macro"]
            entry["against"][kind] = ref
            entry["passes"] &= bool(passed)
        report[name] = entry
    return report


def cross_validate(rows, splits):
    out = {k: np.zeros((len(rows), 6)) for k in LABELS}
    baseline = {k: np.zeros_like(p) for k, p in out.items()}
    folds = np.full(len(rows), -1)
    for i, (tr, va) in enumerate(splits):
        assert np.all(folds[va] == -1) and not set(tr) & set(va)
        folds[va] = i
        train = [rows[j] for j in tr]
        pred = predict(fit(train), [rows[j][0] for j in va])
        null = priors(train, len(va))
        for name in out:
            out[name][va] = pred[name]
            baseline[name][va] = null[name]
    assert np.all(folds >= 0)
    return assess(rows, out, {"frequency": baseline}, folds)


def training():
    rows, domains = dataset()
    result = dict(source=cross_validate(rows, LeaveOneGroupOut().split(rows, groups=domains)),
                  mixed=cross_validate(rows, KFold(5, shuffle=True, random_state=741).split(rows)))
    allowed = [k for k in result["source"] if all(report[k]["passes"] for report in result.values())]
    frozen = json.loads(night.stable(fit(rows)))
    return rows, result, allowed, frozen


def development(rows, model, names):
    # A separate, deliberately late call. Night checkpoint cohorts never enter
    # any scoring, input vectors, summaries or fitted weights here.
    _, splits = night.sources()
    dev = [r[:6] for r in splits[1][0]]
    assert len(dev) == 36
    ensure_independent(rows + dev)
    texts = [r[0] for r in dev]
    candidate = predict(model, texts)
    live = {"task": np.asarray([list(deployed_task.probabilities(s).values()) for s in texts])}
    current = [deployed_art.probabilities(s) for s in texts]
    for k in deployed_art._MODELS:
        live[k] = np.asarray([[item[k][label] for label in LABELS[k]] for item in current])
    report = assess(dev, candidate, {"frequency": priors(rows, len(dev)), "installed": live},
                    eligible=names)
    accepted = [k for k in names if report[k]["passes"]]
    return report, accepted


def suggestions(report, text):
    """Offline diagnostic only. Never expose rejected internal dependencies."""
    model = report["model"]
    if not model or not deployed_task.normalized(text):
        return {}
    allowed = set(report["allowed"])
    if not allowed.issubset(report["candidates"]):
        raise ValueError("Unverified target")
    predictions = predict(model, [text])
    result = {}
    for name in sorted(allowed):
        if not report["development"][name]["passes"]:
            raise ValueError("Unverified target")
        if name in EVENTS:
            field, values = EVENTS[name]
            if field not in allowed:  # Do not double-count the same signal.
                idx = [LABELS[field].index(value) for value in values]
                result[name] = float(predictions[field][0, idx].sum())
        else:
            result[name] = dict(zip(LABELS[name], predictions[name][0].tolist(), strict=True))
    return result


def main(final):
    if final and RESULT.exists():
        raise FileExistsError("Refusing to repeat the one-time development evaluation")
    rows, cv, candidates, frozen = training()
    print("Training CV", night.stable(cv))
    print("Eligible before development", candidates)
    if not final:
        return
    fingerprint = sha256(night.stable(frozen).encode("utf8")).hexdigest()
    result, accepted = development(rows, frozen, candidates)
    print("Development", night.stable(result))
    print("Accepted for offline use only", accepted)
    # A binary event does not qualify its underlying six-way classifier.
    fields = {EVENTS[name][0] if name in EVENTS else name for name in accepted}
    frozen["heads"] = {k: v for k, v in frozen["heads"].items() if k in fields}
    if not frozen["heads"]:
        frozen["ids"] = []
    report = dict(schema="brief-challenger-1", training=night.sha(rows), n=len(rows),
                  frozen=fingerprint, cv=cv, candidates=candidates, development=result,
                  allowed=accepted, labels=LABELS, events=EVENTS, model=frozen if accepted else None)
    with RESULT.open("x", encoding="utf8") as handle:
        handle.write(night.stable(report)+"\n")


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--final", action="store_true")
    main(parser.parse_args().final)
