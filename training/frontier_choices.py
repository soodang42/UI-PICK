"""Offline, brief-disjoint expert preference probe for Frontier Design Benchmark.

Source: Contra Labs (CC BY 4.0), release pinned below. Only anonymous aggregate
statistics are printed. No browser, website builds, downloads or saved weights.
"""

import os

for name in (
    "OPENBLAS_NUM_THREADS",
    "MKL_NUM_THREADS",
    "OMP_NUM_THREADS",
    "NUMEXPR_NUM_THREADS",
    "ARROW_NUM_THREADS",
    "BLIS_NUM_THREADS",
):
    os.environ[name] = "1"

import hashlib
import itertools
from pathlib import Path

import numpy as np
import pyarrow as pa
import pyarrow.parquet as pq

pa.set_cpu_count(1)
pa.set_io_thread_count(1)

ROOT = Path(__file__).resolve().parents[1] / ".local" / "night-1221"
REV = "79a245ddfb2bdebfd83ba0d9db2103942de06fa0"
SOURCE = "https://huggingface.co/datasets/contralabs/Frontier-Design-Benchmark/tree/" + REV + "/data"
DIGESTS = {
    "votes": "8354af042da168d1e1a6c3ea0fef07744f7038c9c6314f374f080030353392c4",
    "briefs": "47140726d99b21717ef12453514de9ea61255debd49b235354a7221fa424fe02",
    "rubric_scores": "fd27d7a249f2afaf7400b8220f36b575dbcafa0a1b3d245b1f2c4c03e685b06b",
    "outputs": "c13a3f8cce3f9ccd54d3cedeeb44bb7a2af4af6cebd68e95e645774a3f7519f0",
}
AREAS = ["area_structure", "area_visual_craft", "area_content_use"]
DIMS = [
    "dim_D1_hierarchy_emphasis",
    "dim_D2_typography",
    "dim_D3_colour",
    "dim_D4_composition_layout",
    "dim_D6_consistency_polish",
    "dim_D7_imagery_icons_graphics",
    "dim_D8_usability_affordance",
    "dim_D9_content_copy",
    "dim_D11_accessibility",
]
METRICS = ["overall"] + AREAS + DIMS
GRID = (0.003, 0.03, 0.3, 3.0)


def load(name, fields):
    path = ROOT / ("fdb-" + name + ".parquet")
    if hashlib.sha256(path.read_bytes()).hexdigest() != DIGESTS[name]:
        raise ValueError("Unexpected local file: " + name)
    return pq.read_table(path, columns=fields, use_threads=False).to_pylist()


def join():
    """Read no brief prose or rater IDs. Generator keys only join and split."""
    briefs = load("briefs", ["brief_id", "brief_public", "task_slug"])
    slugs = {r["brief_id"]: r["task_slug"] for r in briefs if r["brief_public"]}
    key = ["task_slug", "model_id"]
    scores = load("rubric_scores", key + METRICS)
    outputs = load("outputs", key + ["source"])
    votes = load(
        "votes",
        [
            "vote_id",
            "brief_id",
            "set_id",
            "round",
            "model_a",
            "model_b",
            "winner",
            "rater_reported_error",
        ],
    )
    table = {(r["task_slug"], r["model_id"]): [r[k] for k in METRICS] for r in scores}
    source = {(r["task_slug"], r["model_id"]): r["source"] for r in outputs}
    assert len(table) == len(scores) == len(source) == len(outputs)
    assert table.keys() == source.keys()
    assert len(set(r["vote_id"] for r in votes)) == len(votes)
    groups, makers, observed = {}, {}, set()
    x, g, ids, machine, sets = [], [], [], [], set()
    for v in votes:
        if v["brief_id"] not in slugs or v["rater_reported_error"]:
            continue
        a, b = v["model_a"], v["model_b"]
        assert a != b and v["winner"] in (a, b)
        slug = slugs[v["brief_id"]]
        win, lose = ((slug, a), (slug, b)) if v["winner"] == a else ((slug, b), (slug, a))
        # One human website was revised. Earlier rounds do not have a matched build.
        if any("earlier version" in source[k] for k in (win, lose)) and v["round"] not in ("4a", "4b"):
            continue
        observed.update((win, lose))
        sets.add(v["set_id"])
        x.append((np.array(table[win]) - np.array(table[lose])) / 20.0)
        g.append(groups.setdefault(slug, len(groups)))
        ids.append(tuple(makers.setdefault(k[1], len(makers)) for k in (win, lose)))
        machine.append(all(source[k] == "model output" for k in (win, lose)))
    assert np.isfinite(x).all()
    print(
        "votes, published briefs, joined votes, sets, joined briefs, observed outputs, machine pairs",
        len(votes),
        len(slugs),
        len(x),
        len(sets),
        len(groups),
        len(observed),
        sum(machine),
    )
    return np.array(x), np.array(g), np.array(ids), np.array(machine)


def group_weights(groups):
    _, inverse, count = np.unique(groups, return_inverse=True, return_counts=True)
    return 1 / (len(count) * count[inverse])


def fit(x, weights, lam):
    """Pairwise logistic. Win minus loss is equivalent to swapping each row
    together with its target. No intercept, no information about display order.
    """
    beta = np.zeros(x.shape[1])
    eye = lam * np.eye(len(beta))
    for _ in range(40):
        z = x @ beta
        miss = np.exp(-np.logaddexp(0, z))
        grad = lam * beta - x.T @ (weights * miss)
        h = eye + (x.T * (weights * miss * (1 - miss))) @ x
        step = np.linalg.solve(h, grad)
        if grad @ step < 1e-13:
            return beta
        old = weights @ np.logaddexp(0, -z) + lam * (beta @ beta) / 2
        for k in range(25):
            candidate = beta - step / (2**k)
            new = weights @ np.logaddexp(0, -x @ candidate) + lam * (candidate @ candidate) / 2
            if new < old:
                beta = candidate
                break
        else:
            raise ArithmeticError("Failed descent")
    raise ArithmeticError("Failed convergence")


def tune(x, g):
    """Nested grouped CV. Hyperparameters never see the outer brief."""
    errors = np.zeros(len(GRID))
    for b in np.unique(g):
        out = g == b
        w = group_weights(g[~out])
        coeff = np.stack([fit(x[~out], w, lam) for lam in GRID])
        errors += np.logaddexp(0, -x[out] @ coeff.T).mean(axis=0)
    lam = GRID[np.argmin(errors)]
    return fit(x, group_weights(g), lam)


def partitions(g, ids, mode):
    pairs = np.sort(ids, axis=1)
    for brief in np.unique(g):
        base = g != brief
        if mode == "brief":
            yield base, ~base
            continue
        for a, b in np.unique(pairs[~base], axis=0):
            same = (pairs[:, 0] == a) & (pairs[:, 1] == b)
            forbidden = same if mode == "pair" else np.isin(pairs, [a, b]).any(axis=1)
            yield base & ~forbidden, ~base & same


def cv(x, g, ids, mode="brief"):
    margins = np.full(len(g), np.nan)
    coeff = []
    for train, out in partitions(g, ids, mode):
        assert not np.any(train & out) and np.isnan(margins[out]).all()
        assert not set(g[train]).intersection(g[out])
        if mode == "makers":
            assert not np.isin(ids[train], ids[out]).any()
        beta = tune(x[train], g[train])
        margins[out] = x[out] @ beta
        coeff.append(beta)
    assert np.isfinite(margins).all()
    return margins, np.array(coeff)


def wins(m):
    return (m > 1e-10).astype(float) + 0.5 * (np.abs(m) <= 1e-10)


def metrics(m, g):
    w = group_weights(g)
    return np.array([w @ wins(m), wins(m).mean(), w @ np.logaddexp(0, -m)])


def compare(base, new, g):
    # Descriptive brief variation only. OOF fits share training observations.
    delta = np.stack(
        [metrics(new[g == b], g[g == b]) - metrics(base[g == b], g[g == b]) for b in np.unique(g)]
    )[:, [0, 2]]
    delta[:, 1] *= -1
    for name, v in zip(("accuracy gain", "loss reduction"), delta.T):
        print(
            name,
            "better/tie/worse",
            sum(v > 1e-10),
            sum(abs(v) <= 1e-10),
            sum(v < -1e-10),
            "mean",
            round(v.mean(), 5),
            "range",
            np.round([v.min(), v.max()], 5),
        )


def reversals(x, g, ids):
    """When two generators swap winners across briefs, sum the two differences.
    This cancels a constant per-generator advantage in the predicted logits.
    """
    cache, combos, result = {}, {}, []
    for i, j in itertools.combinations(range(len(g)), 2):
        if g[i] == g[j] or not np.array_equal(ids[i], ids[j, ::-1]):
            continue
        pair = tuple(sorted(ids[i]))
        key = tuple(sorted([g[i], g[j]]))
        if key not in cache:
            train = ~np.isin(g, key)
            cache[key] = tune(x[train, 4:], g[train])
        z = x[i] + x[j]
        result.append([z[0], z[4:] @ cache[key]])
        combos.setdefault(pair, []).append(len(result) - 1)
    print("swaps combinations, generator pairs, brief pairs", len(result), len(combos), len(cache))
    print(
        "swaps accuracy overall and dimensions, per generator pair",
        np.mean([wins(np.array(result)[idx]).mean(axis=0) for idx in combos.values()], axis=0),
    )


def main():
    np.set_printoptions(precision=5, suppress=True)
    x, g, ids, machine = join()
    print("accuracy per brief, accuracy per vote, per-brief log loss")
    for label, mode, keep in [
        ("all", "brief", np.ones(len(g), bool)),
        ("generated", "brief", machine),
        ("pair", "pair", np.ones(len(g), bool)),
        ("makers", "makers", np.ones(len(g), bool)),
    ]:
        u, v, z = x[keep], g[keep], ids[keep]
        a, _ = cv(u[:, :1], v, z, mode)
        b, coef = cv(u[:, 4:], v, z, mode)
        assert np.all(wins(a) == wins(u[:, 0]))
        print(
            label,
            "n, briefs, train min-max",
            len(v),
            len(np.unique(v)),
            np.quantile([t.sum() for t, _ in partitions(v, z, mode)], [0, 1]),
        )
        print("overall", metrics(a, v), "dimensions", metrics(b, v))
        compare(a, b, v)
        if label != "all":
            continue
        area, _ = cv(u[:, 1:4], v, z)
        avg, _ = cv(u[:, 4:].mean(axis=1, keepdims=True), v, z)
        print("areas", metrics(area, v), "equal dimensions", metrics(avg, v))
        for j, name in enumerate(DIMS):
            single = wins(u[:, 4 + j])
            reduced, _ = cv(np.delete(u[:, 4:], j, axis=1), v, z)
            print(
                name,
                "direct",
                round(group_weights(v) @ single, 5),
                "min/median/max",
                np.quantile(coef[:, j], [0, 0.5, 1]),
                "loss without minus with",
                round(metrics(reduced, v)[2] - metrics(b, v)[2], 5),
            )
        # Delete a whole brief, refit all nested folds, compare macro estimates.
        changes = []
        for k in np.unique(v):
            sub = v != k
            ref, _ = cv(u[sub, :1], v[sub], z[sub])
            pred, _ = cv(u[sub, 4:], v[sub], z[sub])
            changes.append(metrics(pred, v[sub]) - metrics(ref, v[sub]))
        print("refit delete-brief delta min/max", np.quantile(changes, [0, 1], axis=0))
    reversals(x, g, ids)


if __name__ == "__main__":
    main()
