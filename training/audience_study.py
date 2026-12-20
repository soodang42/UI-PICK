"""Offline, cross-fitted first-impression study. No information about people is exported."""

from training import audience_data as data, audience_model as model
from training.audience_data import np, base, digest, stop, web, OUT
from training.sequence_fit import torch
from threadpoolctl import threadpool_limits
from time import monotonic
import json

REPORT = OUT / "aggregate.json"


def evaluate(ds, user, source, rows, picks):
    r = ds.scores[rows, user]
    if not np.isfinite(r).all():
        raise ValueError("Missing score")
    vals = []
    for indices in picks:
        chosen = np.take_along_axis(r, indices, 1)
        best = chosen.max(1)
        vals.append(np.stack([best, chosen.mean(1), best == r.max(1), best >= 5, chosen.min(1)], axis=1))
    return np.column_stack(
        [np.full(len(rows), user), np.full(len(rows), source), ds.groups[rows]]
    ), np.stack(vals, axis=1)


def aggregate(data_rows, scores):
    # Equal mass to a viewer, within each viewer to each eligible source-by-fold cell,
    # finally to the sampled subsets.
    who = data_rows[:, 0]
    group = data_rows[:, 1]
    key = who * 100 + group
    viewer, b = np.unique(who, return_inverse=True)
    _, idx, count = np.unique(key, return_inverse=True, return_counts=True)
    weight = 1.0 / count[idx]
    weight /= np.bincount(b, weights=weight)[b]
    vectors = np.zeros((len(viewer), *scores.shape[1:]))
    np.add.at(vectors, b, scores * weight[:, None, None])
    return vectors


def interval(vectors):
    # Conditional paired interval over viewers. Repeated sites are not
    # independent. Separately measure sensitivity to dropping any one site group.
    rng = np.random.default_rng(926)
    s = rng.integers(0, len(vectors), size=(4000, len(vectors)))
    return np.quantile(vectors[s].mean(1), [0.025, 0.975], axis=0).T


def sensitivity(info, scores):
    # For each site, omit every trial containing that group, then recalculate
    # viewer-source weights and drop depleted cells. No model refitting.
    keys = info[:, 0] * 100 + info[:, 1]
    cells, inv, n = np.unique(keys, return_inverse=True, return_counts=True)
    viewer = np.unique(cells // 100, return_inverse=True)[1]
    totals = np.zeros((len(cells), scores.shape[1]))
    np.add.at(totals, inv, scores)
    vals = []
    for gid in np.unique(info[:, 2:]):
        drop = (info[:, 2:] == gid).any(1)
        keep = n - np.bincount(inv[drop], minlength=len(cells))
        sub = totals.copy()
        np.add.at(sub, inv[drop], -scores[drop])
        out = np.zeros((viewer.max() + 1, sub.shape[1]))
        np.add.at(out, viewer, sub / keep.clip(min=1)[:, None])
        coverage = np.bincount(viewer, weights=(keep > 0).astype(float))
        vals.append((out / coverage.clip(min=1)[:, None])[coverage > 0].mean(0))
    return np.min(vals, axis=0), np.max(vals, axis=0)


def summarize(items):
    info = np.concatenate([v[0] for v in items])
    scores = np.concatenate([v[1] for v in items])
    vectors = aggregate(info, scores)
    result = dict(viewers=len(vectors), groups=len(np.unique(info[:, 2:])), sets=len(info))
    result["metrics"] = {k: v.tolist() for k, v in zip(model.POLICIES, vectors.mean(0), strict=True)}
    delta = vectors[:, -1:, :] - vectors[:, :-1, :]
    lo, hi = sensitivity(info, scores[:, -1:, 0] - scores[:, :-1, 0])
    limits = interval(delta[:, :, 0])
    result["versus"] = {
        k: dict(
            change=delta[:, i, 0].mean().item(),
            paired95=limits[i].tolist(),
            omitOne=[float(lo[i]), float(hi[i])],
            meanChange=delta[:, i, 1].mean().item(),
        )
        for i, k in enumerate(model.POLICIES[:-1])
    }
    result["promising"] = bool(
        (limits[:, 0] > 0).all() and lo.min() > 0 and delta[:, 0, 1].mean() >= -0.025
    )
    return result


def run():
    OUT.mkdir(parents=True, exist_ok=True)
    stamp = {
        str(i): digest(p)
        for i, p in enumerate(
            (
                __file__,
                model.__file__,
                data.__file__,
                web.__file__,
                web.DATA / "pixels.npz",
                web.DATA / "aesthetics.txt",
            )
        )
    }
    if REPORT.exists():
        doc = json.loads(REPORT.read_bytes())
        if doc["signature"] != stamp:
            raise ValueError("Start a fresh experiment")
        print(doc["tasks"])
        return
    torch.set_num_threads(1)
    ds = data.read()
    work = {n: [] for n, _ in data.TASKS}
    occupied = np.zeros_like(ds.scores, int)
    start = monotonic()
    for u in range(data.PEOPLE):
        for g in range(data.GROUPS):
            stop()
            learn, test, partial, valid = data.roles(ds, u, g)
            occupied += test
            inputs = model.fit(ds, learn, partial, valid)
            for n, count in data.TASKS:
                groups = data.trials(ds, test, u, g, n)
                for user, source, rows in groups:
                    selections = [model.select(inputs, rows, count, k) for k in model.POLICIES]
                    inf, v = evaluate(ds, user, source, rows, selections)
                    inf[:, 1] = inf[:, 1] * data.GROUPS + g
                    work[n].append((inf, v))
            print(
                "panel",
                u,
                "sites",
                g,
                "training",
                learn.sum(),
                "scored",
                test.sum(),
                "seconds",
                round(monotonic() - start, 1),
                flush=True,
            )
    if not np.array_equal(occupied, np.isfinite(ds.scores)):
        raise ValueError("Repeated or lost observation")
    results = {str(n): summarize(v) for n, v in work.items()}
    base.write(dict(signature=stamp, tasks=results), REPORT)
    for n, v in results.items():
        print(n, v["viewers"], v["sets"], v["versus"]["mean"], "preliminary", v["promising"])


if __name__ == "__main__":
    with base.awake(True), threadpool_limits(limits=1):
        run()
