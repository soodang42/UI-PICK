"""Calibrate visible-component distance on training products and a withheld width."""

from training import reading_distance as data
from training.reading_distance import np, PAIRS
from scipy.optimize import nnls
from scipy.stats import spearmanr
from hashlib import sha256
import json

FILE = data.OUT / "metric-v1.json"
# Compare a categorical-only and a scaled direct treatment, without fitting
# weights for these two baselines on development data.
VISIBLE = ((12, 13, 14, 15, 16), (7, 8, 9, 10, 11, 17), (0, 1, 2, 3, 4, 5, 6))
CATEGORIES = ((15, 16), (7, 8), (0, 1, 2, 3, 4))


def index_block(xx, keys):
    return np.column_stack([xx[:, group].mean(1) for group in keys])


def metrics(pred, truth, names):
    # Compare candidates which belong to the same underlying topic only.
    n = len(PAIRS)

    def summarize(y, p):
        if len(y) % n or not np.all(np.isfinite(p)):
            raise ValueError("Missing deck entries")
        rows = y.reshape(-1, n)
        order = p.reshape(-1, n)
        rank = spearmanr(y, p).statistic
        closest = rows[np.arange(len(rows)), order.argmin(1)]
        lo, hi = np.triu_indices(n, 1)
        a = rows[:, lo] - rows[:, hi]
        b = order[:, lo] - order[:, hi]
        keep = np.abs(a) > 1.0e-9
        penalty = closest - rows.min(1)
        return dict(
            mae=round(float(np.abs(y - p).mean()), 6),
            rank=round(float(rank), 6),
            within=round(float(((a * b > 0) + 0.5 * (b == 0))[keep].mean()), 6),
            nearest=round(float(penalty.mean()), 6),
            groups=len(np.unique(names)),
        )

    total = summarize(truth.mean(1), pred.mean(1))
    return dict(
        overall=total,
        **{k: summarize(truth[:, i], pred[:, i]) for i, k in enumerate(("type", "button", "tabs"))},
    )


def solve():
    x, y, _ = data.build("learn")
    u, v, subjects = data.build("dev")
    estimates = {}
    for arm, groups in (("scaled", VISIBLE), ("categorical", CATEGORIES)):
        estimates[arm] = metrics(index_block(u, groups), v, subjects)
    # Block-diagonal nonnegative model. A change in the tab strip contributes
    # zero to the button distance, even if they covary in the training source.
    out = np.zeros((len(data.NAMES), 3))
    for j, columns in enumerate(VISIBLE):
        out[list(columns), j] = nnls(x[:, columns], y[:, j])[0]
    out = np.round(out, 8)
    scores = np.clip(u @ out, 0, 1)
    estimates["learned"] = metrics(scores, v, subjects)
    passed = all(
        estimates["learned"]["overall"][k]
        > max(estimates[arm]["overall"][k] for arm in ("scaled", "categorical"))
        for k in ("within", "rank")
    )
    result = dict(
        version=1,
        source={
            k: sha256((data.OUT / f"dist-{k}.npz").read_bytes()).hexdigest() for k in ("learn", "dev")
        },
        fields=list(data.NAMES),
        weights=out.T.tolist(),
        passes=passed,
        training=len(x),
        validation=len(u),
        metrics=estimates,
    )
    if FILE.exists():
        if json.loads(FILE.read_bytes()) != result:
            raise ValueError("Metric drift")
    else:
        with FILE.open("x", encoding="utf-8") as f:
            json.dump(result, f, ensure_ascii=False, allow_nan=False, sort_keys=True)
    print("dev pairs", len(u), passed, {k: s["overall"] for k, s in estimates.items()}, flush=True)
    return result


if __name__ == "__main__":
    solve()
