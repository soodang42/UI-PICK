"""Use OOF forecasts for model choice; retain the small official test as a check."""

from training import appsthetics_fit as task
from training.appsthetics_fit import np, torch, ds, net, json, Path, threadpool_limits
from scipy.stats import spearmanr
from sklearn.linear_model import Ridge
import argparse

FINAL = ds.ROOT / "evaluation-v1.json"
BASELINES = ("mean", "base", "simple", "dino", "pooled", "globalView")


def metrics(y, p, g, s):
    if len(y) != len(p) or not np.all(np.isfinite(p)):
        raise ValueError("Prediction coverage")
    rho = 0 if np.ptp(p) < 1.0e-7 or np.ptp(y) < 1e-7 else float(spearmanr(y, p).statistic)
    pair = (g[:, None] != g[None]) & (y[:, None] > y[None])
    same = pair & (s[:, None] == s[None])
    correct = (p[:, None] > p[None]) + 0.5 * (p[:, None] == p[None])
    return dict(
        rmse=round(float(np.mean((p - y) ** 2) ** 0.5), 6),
        mae=round(float(np.abs(p - y).mean()), 6),
        rank=round(rho, 6),
        order=round(float(correct[pair].mean()), 6) if np.any(pair) else None,
        within=round(float(correct[same].mean()), 6) if np.any(same) else None,
        total=int(pair.sum()),
        withinPairs=int(same.sum()),
    )


def paired(y, a, b, groups):
    # Resample clusters jointly, not the much larger number of pairs.
    key = np.unique(groups, return_inverse=True)[1]
    n = np.bincount(key)
    e1 = np.bincount(key, weights=(a - y) ** 2)
    e2 = np.bincount(key, weights=(b - y) ** 2)
    rng = np.random.default_rng(41253)
    draws = []
    for _ in range(50):
        i = rng.integers(len(n), size=(100, len(n)))
        count = n[i].sum(1)
        draws.extend(np.sqrt(e1[i].sum(1) / count) - np.sqrt(e2[i].sum(1) / count))
    return np.quantile(draws, [0.025, 0.975]).round(6).tolist()


def predict_linear(raw, y, train, val, method):
    if method == "mean":
        return np.full(len(val), y[train].mean())
    x = net.normalize(raw[method], train)
    # Fixed penalty after normalization, no test calibration.
    model = Ridge(alpha=x.shape[1], solver="cholesky")
    return model.fit(x[train], y[train]).predict(x[val]).clip(0, 1)


def oof(raw, y, fold, config):
    ident = task.stamp(config)
    result = {k: np.full(len(y), np.nan) for k in BASELINES}
    for m in net.MODES:
        for epoch in task.STEPS:
            result[f"{m}-{epoch}"] = np.full(len(y), np.nan)
    for j in range(5):
        tr = np.flatnonzero(fold != j)
        va = np.flatnonzero(fold == j)
        for k in BASELINES:
            result[k][va] = predict_linear(raw, y, tr, va, k)
        for mode in net.MODES:
            seed_list = []
            for seed in task.SEEDS:
                with np.load(task.folder(seed, j, mode), allow_pickle=False) as f:
                    if f["source"].item() != ident or not np.array_equal(f["index"], va):
                        raise ValueError("Inconsistent development split")
                    seed_list.append(f["pred"])
            mean = np.stack(seed_list).mean(0)
            for epoch, p in zip(task.STEPS, mean, strict=True):
                result[f"{mode}-{epoch}"][va] = p
    if not all(np.isfinite(a).all() for a in result.values()):
        raise ValueError("Missing forecasts")
    return result


def review(config):
    raw, y, fold, groups, stratum = task.setup()
    p = oof(raw, y, fold, config)
    measures = {k: metrics(y, v, groups, stratum) for k, v in p.items()}
    loss = lambda name: measures[name]["rmse"]
    baseline = min(BASELINES, key=loss)
    winner = min((k for k in measures if k not in BASELINES), key=loss)
    per_model = [min((k for k in measures if k.startswith(m + "-")), key=loss) for m in net.MODES]
    avg_err = paired(y, p[baseline], p[winner], groups)
    record = dict(
        measured=measures,
        reference=baseline,
        candidate=winner,
        family=per_model,
        delta95=avg_err,
        n=len(y),
        groups=len(np.unique(groups)),
    )
    print(
        baseline,
        winner,
        avg_err,
        [(k, loss(k), measures[k]["rank"]) for k in (*BASELINES, *per_model)],
        flush=True,
    )
    return record


def test(config):
    plan = json.loads(ds.LOCK.read_bytes())
    if config != plan["config"] or FINAL.exists():
        raise ValueError("Locked experiment changed or already checked")
    prior = plan["development"]
    raw, y, _, groups, stratum = task.setup(held=True)
    va = np.arange(len(y), len(y) + len(groups))
    tr = np.arange(len(y))
    if len(va) != 19 or len(y) != 589:
        raise ValueError("Coverage")
    p = {k: predict_linear(raw, y, tr, va, k) for k in BASELINES}
    # Refit the best epoch of each predeclared architecture to all training
    # samples. Only the precommitted OOF winner is compared as primary.
    device = task.device(False)
    tensors = net.tensors(raw, tr, device)
    labels = torch.as_tensor(y, dtype=torch.float32, device=device)
    for name in prior["family"]:
        mode, epoch = name.split("-")
        runs = []
        for seed in task.SEEDS:
            ds.check_stop()
            runs.append(task.fit(tensors, labels, tr, va, mode, seed, [int(epoch)], device)[0])
        p[name] = np.mean(runs, 0)
        print("prediction complete", name, flush=True)
    actual = ds.labels(final=True)
    measured = {k: metrics(actual, v, groups, stratum) for k, v in p.items()}
    a, b = prior["reference"], prior["candidate"]
    interval = paired(actual, p[a], p[b], groups)
    results = dict(
        measured=measured,
        reference=a,
        candidate=b,
        delta95=interval,
        n=len(groups),
        groups=len(np.unique(groups)),
        precommit=ds.digest(ds.LOCK),
    )
    print(a, measured[a], b, measured[b], interval, flush=True)
    return results


def run(phase):
    evidence = dict(source=task.provenance(), review=ds.digest(Path(__file__)))
    if phase == "freeze":
        if ds.LOCK.exists():
            raise ValueError("Already frozen")
        payload = dict(config=evidence, development=review(evidence["source"]))
        dest = ds.LOCK
    else:
        payload = test(evidence)
        dest = FINAL
    with dest.open("x", encoding="utf-8") as f:
        json.dump(payload, f, sort_keys=True, allow_nan=False)


if __name__ == "__main__":
    cli = argparse.ArgumentParser()
    cli.add_argument("mode", choices=("freeze", "confirm"))
    with ds.awake(True), threadpool_limits(limits=2):
        run(cli.parse_args().mode)
