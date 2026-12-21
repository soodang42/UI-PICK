"""Evaluate fixed out-of-fold predictions of human ratings, larger is better.

RMSE and Spearman pool screens across folds. Ordering accuracy compares
screens only within a fold, excluding equal human ratings and counting tied
predictions as half correct. App accuracy averages the eligible within-app
rates equally. An app without a comparable pair receives no vote.

Bootstrap the held-out groups, paired across methods, separately in each
fold. A group must belong to one fold. This conditions on the fitted models
and chosen folds, without refitting or estimating training variability.
Undefined statistics become JSON null. Intervals use finite replicates only.
"""

import numpy as np


def _inputs(y, *args):
    cols = [np.asarray(v) for v in (y, *args)]
    if any(v.ndim != 1 or v.shape != cols[0].shape for v in cols) or not cols[0].size:
        raise ValueError("Expected equal-length, nonempty 1D arrays")
    scores = []
    for v in cols[:-2]:
        if v.dtype.kind not in "iuf" or not np.isfinite(v).all():
            raise ValueError("Expected finite numeric ratings and predictions")
        scores.append(v.astype(np.float64, copy=False))
    codes = []
    for ids in cols[-2:]:
        if ids.dtype.kind not in "USiub" and any(
            not isinstance(x, (str, bytes, int, np.integer))
            and not (isinstance(x, (float, np.floating)) and np.isfinite(x))
            for x in ids
        ):
            raise ValueError("Missing or invalid group or fold ID")
        try:
            codes.append(np.unique(ids, return_inverse=True)[1].ravel())
        except TypeError as exc:
            raise ValueError("IDs must be sortable within each column") from exc
    return (*scores, *codes)


def _ranker(x):
    """Precompute tie blocks once. At every draw, re-rank the replicated rows."""
    order = np.argsort(x)
    sorted_x = x[order]
    lower = np.searchsorted(sorted_x, x, side="left")
    upper = np.searchsorted(sorted_x, x, side="right")

    def centered(weights):
        # Twice the centered midrank is count(less) + count(<=) - count(all).
        cdf = np.empty((len(weights), len(x) + 1))
        cdf[:, 0] = 0
        np.cumsum(weights[:, order], axis=1, out=cdf[:, 1:])
        return cdf[:, lower] + cdf[:, upper] - cdf[:, -1:]

    return centered


def _scorer(y, *predictions):
    truth = _ranker(y)
    estimates = [(_ranker(p), (p - y)**2) for p in predictions]

    def scores(weights):
        n = weights.sum(axis=1)
        a = truth(weights)
        aa = np.einsum("ij,ij,ij->i", weights, a, a)
        for ranker, squared in estimates:
            b = ranker(weights)
            bb = np.einsum("ij,ij,ij->i", weights, b, b)
            ab = np.einsum("ij,ij,ij->i", weights, a, b)
            rho = np.divide(ab, np.sqrt(aa * bb), where=(aa * bb > 0),
                            out=np.full(len(n), np.nan))
            yield np.sqrt(np.einsum("ij,j->i", weights, squared) / n), rho

    return scores


def _number(value):
    return float(value) if np.isfinite(value) else None


def report(y, p, folds, apps):
    """Return pooled screen errors, within-fold pairs and same-app macro rates."""
    y, p, f, app = _inputs(y, p, folds, apps)
    rmse, rho = next(_scorer(y, p)(np.ones((1, len(y)))))
    i, j = np.triu_indices(len(y), k=1)
    match = (f[i] == f[j]) & (y[i] != y[j])
    i, j = i[match], j[match]
    correct = np.where(p[i] == p[j], 0.5, (p[i] > p[j]) == (y[i] > y[j]))
    same = app[i] == app[j]
    ids = app[i[same]]
    counts = np.bincount(ids)
    eligible = counts > 0
    wins = np.bincount(ids, weights=correct[same])
    macro = (wins[eligible] / counts[eligible]).mean() if eligible.any() else None
    return {
        "n": len(y), "rmse": _number(rmse[0]), "spearman": _number(rho[0]),
        "pairs": len(i), "pairAccuracy": float(correct.mean()) if len(i) else None,
        "appPairs": len(ids), "apps": int(eligible.sum()),
        "appPairAccuracy": float(macro) if macro is not None else None,
    }


def _interval(delta, samples):
    valid = samples[np.isfinite(samples)]
    lo, hi = np.percentile(valid, (2.5, 97.5)) if len(valid) else (np.nan, np.nan)
    return {"delta": _number(delta), "lo": _number(lo), "hi": _number(hi),
            "valid": len(valid)}


def compare(y, p, ref, groups, folds, draws=3000):
    """Positive delta favors p for either metric. Return 95% percentile intervals.

    Pass the app/task split unit as groups, with globally unique group IDs.
    Each fold resamples its original number of groups with replacement.
    Unequal group sizes allow the number of screens in a draw to fluctuate.
    """
    if not isinstance(draws, (int, np.integer)) or isinstance(draws, bool) or draws < 1:
        raise ValueError("draws must be a positive integer")
    draws = int(draws)
    y, p, ref, g, f = _inputs(y, p, ref, groups, folds)
    first = np.unique(g, return_index=True)[1]
    group_fold = f[first]
    if not np.array_equal(group_fold[g], f):
        raise ValueError("A group occurs in multiple held-out folds")
    strata = [np.flatnonzero(group_fold == key) for key in np.unique(f)]
    score = _scorer(y, p, ref)

    def delta(weights):
        (rmse, rho), (ref_rmse, ref_rho) = score(weights)
        return np.column_stack((ref_rmse - rmse, rho - ref_rho))

    point = delta(np.ones((1, len(y))))[0]
    samples = np.empty((draws, 2))
    rng = np.random.default_rng(20261221)
    for start in range(0, draws, 256):
        block = samples[start:start+256]
        counts = np.empty((len(block), len(first)))
        for ids in strata:
            k = len(ids)
            counts[:, ids] = rng.multinomial(k, np.full(k, 1 / k), size=len(block))
        block[:] = delta(counts[:, g])
    return {
        "draws": draws, "groups": len(first), "folds": len(strata),
        "rmse": _interval(point[0], samples[:, 0]),
        "spearman": _interval(point[1], samples[:, 1]),
    }
