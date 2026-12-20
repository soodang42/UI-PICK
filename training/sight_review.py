"""Freeze one model per domain before the 27-screen checks."""

from training import sight_fit as fit
from training.sight_fit import m, base, old, OUT, np, json, sha256, Path
import argparse


def checksum():
    return sha256(Path(__file__).read_bytes()).hexdigest()


def stored(file, digest, va):
    with np.load(file, allow_pickle=False) as z:
        if str(z["digest"]) != digest or not np.array_equal(z["index"], va):
            raise ValueError("Missing evaluations or changed measurements")
        return {k: z[k] for k in z.files if k not in ("digest", "index")}


def evaluate(domain, final=False):
    dest = OUT / domain / ("final.json" if final else "dev.json")
    if dest.exists():
        raise ValueError("Review already recorded")
    if final:
        decision = json.loads((OUT / domain / "dev.json").read_bytes())
        if (
            not decision["eligible"]
            or decision["signature"] != fit.signature()
            or decision["evaluation"] != checksum()
        ):
            raise ValueError("Cannot evaluate this model")
        kinds = [decision["choice"]["kind"]]
        checkpoints = [decision["choice"]["epoch"]]
    else:
        kinds, checkpoints = m.KINDS, m.EPOCHS
    sets, g, mass, _, _, _, source = m.source(domain, final)
    digest = sha256((json.dumps(fit.signature(), sort_keys=True) + source).encode()).hexdigest()
    test = np.concatenate([v for _, v in sets])
    if len(test) != len(np.unique(test)):
        raise ValueError("Tested twice")
    outcomes = {"spatial": [], "ridge": []}
    preds = {key: [] for key in kinds}
    for i, (tr, va) in enumerate(sets):
        if final:
            i = 5
        folder = fit.folder(domain, i)
        c = stored(folder / "control.npz", digest, va)
        if len(tr) != int(c["train"]):
            raise ValueError("Source count mismatch")
        outcomes["spatial"].append(np.broadcast_to(c["prior"], c["baseline"].shape))
        outcomes["ridge"].append(c["baseline"])
        for key in kinds:
            attempts = []
            for seed in m.SEEDS:
                f = fit.experiment(domain, i, key, seed)
                result = stored(f, digest, va)
                pred = result["predictions"].astype("d")
                if (
                    int(result["epochs"]) != max(checkpoints)
                    or pred.shape[1:] != c["baseline"].shape
                    or np.min(pred) < 0
                    or not np.allclose(pred.sum(-1), 1, atol=0.00001)
                ):
                    raise ValueError("Invalid predictions")
                attempts.append(pred)
            preds[key].append(np.mean(attempts, axis=0))
    raw = mass[test]
    groups = g[test]
    controls = {k: old.score(np.vstack(values), raw) for k, values in outcomes.items()}
    estimates = {}
    for key, arr in preds.items():
        p = np.concatenate(arr, axis=1)
        for epoch in checkpoints:
            stats = old.score(p[m.EPOCHS.index(epoch)], raw)
            estimates[key, epoch] = stats
    winner = min(estimates, key=lambda k: estimates[k]["bits"].mean())
    metrics = estimates[winner]
    diff = {key: old.bounds(basecase, metrics, groups) for key, basecase in controls.items()}
    point = old.describe(metrics)
    basecases = {key: old.describe(z) for key, z in controls.items()}
    # Require average improvement of all three metrics and corroborating
    # cross-entropy intervals on development. Stronger requirements on final.
    eligible = all(
        point["bits"] < z["bits"] and point["top20"] > z["top20"] and point["nss"] > z["nss"]
        for z in basecases.values()
    ) and all(v["bits"][0] > 0 for v in diff.values())
    if final:
        eligible = eligible and all(
            all(interval[0] > 0 for interval in v.values()) for v in diff.values()
        )
    record = dict(
        eligible=bool(eligible),
        domain=domain,
        final=final,
        screens=len(test),
        groups=len(np.unique(groups)),
        training=[len(tr) for tr, _ in sets],
        choice=dict(kind=winner[0], epoch=winner[1]),
        scores=point,
        basecases=basecases,
        gain=diff,
        signature=fit.signature(),
        evaluation=checksum(),
        candidates={f"{k}-{j}": old.describe(val) for (k, j), val in estimates.items()},
    )
    print(domain, len(test), winner, point, basecases, diff, eligible, flush=True)
    base.write(record, dest)


if __name__ == "__main__":
    p = argparse.ArgumentParser()
    p.add_argument("domains", nargs="+", choices=tuple(old.DIMENSIONS))
    p.add_argument("--test", action="store_true")
    args = p.parse_args()
    with base.awake(True):
        for domain in args.domains:
            evaluate(domain, args.test)
