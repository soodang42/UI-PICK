"""Fixed-mean OOF evaluation. Do not switch to a winning arm or checkpoint."""

from training import panel_fit as fit, panel_metrics as metrics
from training.panel_fit import np, net, data
from threadpoolctl import threadpool_limits
from hashlib import sha256
import json
from pathlib import Path

OUT = fit.DIR / "review.json"


def estimates(s, stamp):
    # One prediction per screen from an ensemble which never saw its group.
    result = {k: np.empty(len(s.ids), float) for k in ("mean",) + net.MODES}
    for fold in range(5):
        tr, va = fit.split(s, fold)
        result["mean"][va] = s.ratings[tr, 0].mean()
        for mode in net.MODES:
            ensemble = []
            for seed in fit.SEEDS:
                fit.stop()
                f = fit.file(fold, seed, mode)
                k = fit.key(stamp, fold, seed, mode)
                ensemble.append(fit.read(f, k, va)[:, :, 0])
            result[mode][va] = np.mean(ensemble, axis=(0, 1), dtype=float)
    return result


def gate(summary, contrasts):
    return dict(
        accuracy=all(d["rmse"]["delta"] > 0 for d in contrasts.values()),
        order=all(
            d["spearman"]["delta"] is not None and d["spearman"]["delta"] > 0 for d in contrasts.values()
        ),
        matched=summary["panel"]["appPairAccuracy"] >= summary["vision"]["appPairAccuracy"],
        interval=all(contrasts["vision"][k]["lo"] > 0 for k in ("rmse", "spearman")),
    )


def run():
    fit.stop()
    s = data.load()
    if set(s.folds) != set(range(5)):
        raise ValueError("Incorrect fold count")
    stamp = fit.token(s)
    pred = estimates(s, stamp)
    y = s.ratings[:, 0]
    summary, contrasts = {}, {}
    for name, values in pred.items():
        fit.stop()
        row = metrics.report(y, values, s.folds, s.apps)
        summary[name] = row
        if name != "panel":
            contrasts[name] = metrics.compare(y, pred["panel"], values, s.groups, s.folds)
        print(
            name,
            "rmse, rho, pair, same app",
            np.round([row[k] for k in ("rmse", "spearman", "pairAccuracy", "appPairAccuracy")], 6),
            flush=True,
        )
    checks = gate(summary, contrasts)
    record = dict(
        checks=checks,
        improvement=all(checks.values()),
        models=len(net.MODES) * len(fit.SEEDS) * 5,
        n=len(y),
        groups=len(set(s.groups)),
        apps=len(set(s.apps)),
        summary=summary,
        differences=contrasts,
        stamp=stamp,
        scoring=[sha256(Path(f).read_bytes()).hexdigest() for f in (__file__, metrics.__file__)],
    )
    print(checks, flush=True)
    fit.stop()
    temp = OUT.with_suffix(".part")
    temp.write_text(json.dumps(record, allow_nan=False, indent=2, sort_keys=True), encoding="utf8")
    temp.replace(OUT)


if __name__ == "__main__":
    with threadpool_limits(limits=2):
        run()
