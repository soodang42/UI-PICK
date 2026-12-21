"""Choose only on public photos. Fix choice and check development transfer once.

A fresh fitting on all public photos after the choice retains the same LR
schedule, folds, teacher and loss. Existing final illustrations are not read.
"""

from training import framing_fit as fit, subject_review as initial
from training.framing_fit import data, net, base, stop, digest, json, np, torch, K, OUT
from training.subject_review import old, metric, art
from threadpoolctl import threadpool_limits

PICK = OUT / "selected.json"
DEV = OUT / "development.json"


def assemble(stamp, batch, method):
    held = []
    for seed in net.SEEDS:
        scores = np.zeros((len(net.TIMES), len(batch["x"]), 256), dtype="f")
        for i in range(K):
            stop()
            fit.check(i, method, seed, stamp)
            ids = data.folds(batch["group"], (i,))[1]
            with np.load(fit.folder(i, method, seed) / "valid.npz", allow_pickle=False) as z:
                if not np.array_equal(ids, z["ids"]) or z["outputs"].shape != (
                    len(net.TIMES),
                    len(ids),
                    256,
                ):
                    raise ValueError("Unmatched predictions")
                scores[:, ids] = z["outputs"]
        if scores.min() < 0 or not np.allclose(scores.sum(2), 1.0, atol=0.00002):
            raise ValueError("Invalid subject contributions")
        held.append(scores)
    return np.mean(held, axis=0, dtype=float)


def source(stamp):
    return dict(
        stamp=stamp,
        comparison=digest(__file__),
        metric=digest(initial.__file__),
        underlying=digest(old.__file__),
        prior=digest(initial.SELECTED),
        oldDecision=digest(initial.DECISION),
        previousControl=digest(art.source.MODEL),
        train=art.signature("train"),
        dev=art.signature("dev"),
        archives=[digest(art.path(k)) for k in ("train", "dev")],
        cases=digest(metric.actual.__file__),
    )


def select(batch, stamp):
    matrix = data.matrix(batch)
    rows = []
    for mode in net.MODES:
        scores = assemble(stamp, batch, mode)
        for epoch, z in zip(net.TIMES, scores, strict=True):
            rows.append(dict(kind=mode, epoch=epoch, **initial.best(batch, matrix, z)))
    chosen = max(rows, key=lambda row: row["objective"])
    baselines = {k: initial.best(batch, matrix, p) for k, p in metric.baselines(batch).items()}
    baselines["previous"] = json.loads(initial.SELECTED.read_bytes())["choice"]
    return dict(choice=chosen, controls=baselines, all=rows, source=source(stamp))


def refit(batch, maps, stamp, pick):
    device = base.select_device()
    inputs = fit.inputs(batch, maps, device)
    for seed in net.SEEDS:
        fit.fit(*inputs, stamp, K, pick["kind"], seed)


@torch.inference_mode()
def predict(batch, stamp, pick):
    values = []
    weights = []
    if pick["epoch"] not in net.TIMES or type(pick["epoch"]) is not int:
        raise ValueError("Invalid epoch")
    x = torch.tensor(batch["x"], dtype=torch.float32).permute(0, 3, 1, 2) / 255
    for seed in net.SEEDS:
        stop()
        model = fit.restore(K, pick["kind"], seed, stamp, pick["epoch"])
        values.append(net.predict(model, x).cpu().numpy())
        weights.append(digest(fit.folder(K, pick["kind"], seed) / (str(pick["epoch"]) + ".safetensors")))
    return np.mean(values, axis=0, dtype=float), weights


def measure(part, view, stamp, choice, margins):
    if part not in ("train", "dev"):
        raise ValueError("Development material only")
    pred, weights = predict(view, stamp, choice)
    compare = {**metric.baselines(view), "fit": pred}
    if part == "train":
        full = metric.data(part, view)
        return {k: metric.aggregate(view, full, z, margins[k]) for k, z in compare.items()}
    result = old.matched(part, view, compare, margins)
    separate = []
    for j in range(2):
        masks = {**view, "roi": view["roi"][:, j : j + 1]}
        separate.append(old.matched(part, masks, {"fit": pred}, margins))
    return dict(weights=weights, metrics=result, individual=separate)


def run():
    stop()
    if DEV.exists():
        raise ValueError("Existing decision")
    batch, manifest = data.load()
    maps, stamp = fit.source(batch, manifest)
    if not PICK.exists():
        base.write(select(batch, stamp), PICK)
    record = json.loads(PICK.read_bytes())
    if record["source"] != source(stamp):
        raise ValueError("Changed data or training")
    choice = record["choice"]
    print("public", choice, flush=True)
    refit(batch, maps, stamp, choice)
    torch.set_num_threads(2)
    gallery = art.load("train")
    margins = old.controls(gallery)
    margins["fit"] = choice["margin"]
    check = measure("train", gallery, stamp, choice, margins)
    dev = measure("dev", art.load("dev"), stamp, choice, margins)
    tests = initial.decision(record, dev, check)
    previous = json.loads(initial.DECISION.read_bytes())["review"]["metrics"]
    tests["current"] = all(
        dev["metrics"][k]["fit"]["gain"] >= previous[k]["fit"]["gain"] for k in previous
    )
    stop()
    result = dict(
        frozen=digest(PICK),
        margins=margins,
        review=dev,
        gallery=check,
        tests=tests,
        eligible=all(tests.values()),
    )
    base.write(result, DEV)
    for k, r in dict(gallery=check, **dev["metrics"]).items():
        print(k, "gain", round(r["fit"]["gain"], 6), "damaged", round(r["fit"]["damaged"], 5))
    print("decision", tests)


if __name__ == "__main__":
    with base.awake(True), threadpool_limits(limits=2):
        run()
