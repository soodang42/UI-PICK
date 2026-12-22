"""Report screen-weighted errors and order, and cluster uncertainty by app."""
import numpy as np
from scipy.stats import spearmanr
from .models import SEED


def pairs(y):
    a, b = np.triu_indices(len(y), 1)
    distinct = np.abs(y[a] - y[b]) > 1e-8
    return a[distinct], b[distinct]


def concordance(y, z, a, b):
    return .5 + .5*np.sign(y[a] - y[b])*np.sign(z[a] - z[b])


def metrics(y, forecasts, apps):
    a, b = pairs(y)
    same = apps[a] == apps[b]
    groups = [np.where(same & (apps[a] == g))[0] for g in np.unique(apps[a[same]])]
    report = dict(screens=len(y), apps=len(np.unique(apps)), pairs=len(a),
                  sameAppPairs=int(same.sum()), sameAppCount=len(groups))
    for key, z in forecasts.items():
        agreement = concordance(y, z, a, b)
        report[key] = dict(
            rmse=float(np.sqrt(np.mean((y-z)**2))),
            rho=float(spearmanr(y, z).statistic) if np.ptp(z) > 1e-10 else 0.,
            ordered=float(agreement.mean()),
            sameAppOrdered=float(np.mean([agreement[idx].mean() for idx in groups])) if groups else None,
        )
    return report


def passes(scores):
    current, previous = scores["candidate"], scores["previous"]
    return (current["rho"] > max(.10, previous["rho"])
            and current["ordered"] > max(.50, previous["ordered"])
            and current["rmse"] < min(previous["rmse"], scores["mean"]["rmse"]))


def intervals(y, forecasts, apps):
    """Sample complete apps jointly across predictors. Reweight each distinct-screen pair."""
    packages, ids = np.unique(apps, return_inverse=True)
    n = len(packages)
    rng = np.random.default_rng(SEED)
    weight = rng.multinomial(n, np.full(n, 1/n), size=4000)[:, ids].astype(float)
    total = weight.sum(1)
    errors = {k: np.sqrt((weight @ ((y - z)**2)) / total) for k, z in forecasts.items()}
    a, b = pairs(y)

    def weighted_pairs(values):
        m = np.zeros((len(y), len(y)))
        m[a, b] = values
        return ((weight @ m) * weight).sum(1)

    denominator = weighted_pairs(1.)
    if not np.all(denominator > 0):
        raise ValueError("Degenerate bootstrap sample")
    order = weighted_pairs(concordance(y, forecasts["candidate"], a, b)) / denominator
    gains = dict(vsMean=errors["mean"] - errors["candidate"],
                 vsPrevious=errors["previous"] - errors["candidate"], orderedVsHalf=order-.5)
    return {name: np.quantile(draws, [.0125, .9875]).tolist() for name, draws in gains.items()}
