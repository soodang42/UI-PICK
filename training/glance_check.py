"""Precommit one thumbnail student, then compare to the deployed web scorer."""

from training import glance_fit as fit
from training.glance_fit import m, OUT, base, json, sha256, Path
from training.first_glance import np, torch, ref
from scipy.stats import rankdata
import argparse

SELECT = OUT / "selection.json"
VALID = OUT / "decide.json"
REPORT = OUT / "external.json"
COEFFICIENTS = (0.25, 0.50, 0.75, 1.0)


def script():
    return sha256(Path(__file__).read_bytes()).hexdigest()


def rows(fold, method, seed, epochs):
    path = fit.root(fold, method, seed, epochs) / "record.json"
    row = json.loads(path.read_bytes())
    if row["signature"] != fit.stamp() or any(
        row[k] != v for k, v in zip(("fold", "method", "seed", "epochs"), (fold, method, seed, epochs))
    ):
        raise ValueError("Changed training configuration")
    return row


def summary(y, z):
    return ref.evaluate(y.astype(float), z.astype(float))


def measurements(y, basecase, estimate, groups):
    """Source-cluster bootstrap and full rating-gap evaluation."""
    metrics = summary(y, estimate)
    ids, inverse = np.unique(groups, return_inverse=True)
    rng = np.random.default_rng(7251)
    weight = rng.multinomial(len(ids), np.ones(len(ids)) / len(ids), size=4000)[:, inverse.ravel()]
    weight = weight / weight.sum(axis=1, keepdims=True)
    gap = np.sqrt(weight @ (y - estimate) ** 2) - np.sqrt(weight @ (y - basecase) ** 2)
    # Rank-correlation bootstrap must re-rank after resampling. These samples
    # are reused for each method with a fixed order and source multiplicity.
    sampled = np.concatenate([np.flatnonzero(groups == k) for k in ids])
    count = np.array([(groups == k).sum() for k in ids])
    offsets = np.r_[0, np.cumsum(count)]
    corr = []
    for _ in range(1200):
        sample = rng.integers(0, len(ids), len(ids))
        take = sampled[np.concatenate([np.arange(offsets[k], offsets[k + 1]) for k in sample])]
        u, v, w = rankdata(np.stack((y[take], estimate[take], basecase[take])), axis=1)
        mat = np.corrcoef([u, v, w])
        corr.append(mat[0, 1] - mat[0, 2])
    return dict(
        values=metrics,
        rmse95=np.quantile(gap, [0.025, 0.975]).tolist(),
        rank95=np.quantile(corr, [0.025, 0.975]).tolist(),
    )


def select():
    if SELECT.exists():
        raise ValueError("Already selected")
    _, y, g, _, _, n = m.held()
    y = y[:n]
    prior = np.full(n, np.nan)
    candidates = []
    bymode = {}
    signature = fit.stamp()
    records = {}
    for name in m.MODES:
        out = np.full((len(m.SEEDS), len(m.EPOCHS), n), np.nan)
        for i, (train, valid) in enumerate(m.splits(g[:n])):
            for si, seed in enumerate(m.SEEDS):
                row = rows(i, name, seed, max(m.EPOCHS))
                if not np.array_equal(row["meta"]["index"], valid) or row["meta"]["train"] != len(train):
                    raise ValueError("Mismatched split")
                expected = np.asarray(row["meta"]["prior"])
                if np.isfinite(prior[valid]).any() and not np.allclose(
                    prior[valid], expected, atol=1e-6
                ):
                    raise ValueError("Reference mismatch")
                prior[valid] = expected
                for j, f in enumerate(row["forecasts"]):
                    if f["epoch"] != m.EPOCHS[j]:
                        raise ValueError("Unexpected checkpoint")
                    out[si, j, valid] = f["scores"]
                records[str((i, name, seed))] = sha256(
                    json.dumps(row, sort_keys=True).encode()
                ).hexdigest()
        if not np.isfinite(out).all():
            raise ValueError("Incomplete folds")
        detail = []
        for epoch, z in zip(m.EPOCHS, out.mean(0)):
            v = summary(y, z)
            detail.append([epoch, v])
            # Pick the neural method on its own predictive quality. The
            # lightweight linear/tree baseline was trained independently.
            candidates.append((v["rmse"], name, epoch, z))
        bymode[name] = detail
        print(name, min(detail, key=lambda v: v[1]["rmse"]))
    _, method, epoch, z = min(candidates, key=lambda v: v[0])
    coef = min(COEFFICIENTS, key=lambda k: np.mean((y - (prior + k * (z - prior))) ** 2))
    target = prior + coef * (z - prior)
    detail = dict(
        signature=signature,
        script=script(),
        chosen=[method, epoch],
        proportion=coef,
        n=n,
        groups=len(np.unique(g[:n])),
        models=bymode,
        basecase=summary(y, prior),
        oof=measurements(y, prior, target, g[:n]),
        sources=records,
    )
    print("choice", method, epoch, coef, detail["basecase"], detail["oof"])
    base.write(detail, SELECT)


def load_model(mode, seed, epoch):
    item = rows(m.FOLDS, mode, seed, epoch)
    weights = fit.root(m.FOLDS, mode, seed, epoch) / "state.safetensors"
    if item["weights"] != sha256(weights.read_bytes()).hexdigest():
        raise ValueError("Weights changed")
    net = m.Conv()
    net.load_state_dict(base.load_file(str(weights)))
    return net.eval(), item


def decision():
    info = json.loads(SELECT.read_bytes())
    if info["signature"] != fit.stamp() or info["script"] != script():
        raise ValueError("Changed study")
    return info


def require(both, reference):
    return (
        all(both[k] > reference[k] for k in ("ordered", "spearman")) and both["rmse"] < reference["rmse"]
    )


@torch.inference_mode()
def trial(final):
    if (REPORT if final else VALID).exists():
        raise ValueError("Only one comparison")
    select = decision()
    if final and not json.loads(VALID.read_bytes())["eligible"]:
        raise ValueError("Insufficient validation")
    mode, epoch = select["chosen"]
    loaded = [load_model(mode, s, epoch) for s in m.SEEDS]
    digests = [r["weights"] for _, r in loaded]
    if final and digests != json.loads(VALID.read_bytes())["weights"]:
        raise ValueError("Different network")
    torch.set_num_threads(3)
    x, y, g, hand, deep, n = m.held("test" if final else "valid")
    basecase = ref.published(hand[n:])
    estimates = []
    for model, item in loaded:
        avg, scale = np.asarray(item["meta"]["channels"], dtype="f")
        inputs = ((x[n:] - avg[:, None, None]) / scale[:, None, None]).clip(-5, 5)
        raw = torch.tensor(inputs).contiguous(memory_format=torch.channels_last)
        pred = torch.cat([model(v)[0] for v in raw.split(64)]).numpy().astype(float)
        z = pred * item["meta"]["scores"][1] + item["meta"]["scores"][0]
        if not final and not np.allclose(z, item["forecasts"][-1]["scores"], atol=0.015):
            raise ValueError("Local numerical replay mismatch")
        estimates.append(z)
    student = np.stack(estimates).mean(0)
    merged = basecase + (student - basecase) * select["proportion"]
    reference = summary(y[n:], basecase)
    result = measurements(y[n:], basecase, merged, g[n:])
    eligible = require(result["values"], reference)
    if final:
        eligible = eligible and result["rmse95"][1] < 0 and result["rank95"][0] > 0
    record = dict(
        selected=select["chosen"],
        coefficient=select["proportion"],
        reference=reference,
        weights=digests,
        student=summary(y[n:], student),
        result=result,
        eligible=eligible,
        n=len(y) - n,
        groups=len(np.unique(g[n:])),
    )
    print(
        "validation" if not final else "confirmation",
        {k: v for k, v in record.items() if k != "weights"},
    )
    base.write(record, REPORT if final else VALID)


if __name__ == "__main__":
    arg = argparse.ArgumentParser()
    arg.add_argument("step", choices=("select", "validate", "confirm"))
    with base.awake(True):
        step = arg.parse_args().step
        if step == "select":
            select()
        else:
            trial(step == "confirm")
