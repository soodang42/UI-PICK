"""Select one foreground estimator by cross-sheet validation. Freeze or decline."""

from training import focal_measure as metric, focal_fit as fit
from training.focal_fit import torch, np, json, stop, digest, base, m
from training.focal_measure import MARGINS
from threadpoolctl import threadpool_limits
import argparse


def source():
    return dict(
        training=fit.identity(),
        experiment=digest(__file__),
        geometry=digest(metric.actual.__file__),
        measure=digest(metric.__file__),
        legacy=digest(m.data.source.MODEL),
        dev=m.data.signature("dev"),
        devInputs=digest(m.data.path("dev")),
    )


def cv(batch):
    train = fit.identity()
    matrix = metric.data("train", batch)
    results = []
    for kind in m.TYPES:
        density = np.zeros((len(m.WARM), len(batch["x"]), m.S, m.S), dtype="d")
        for fold in range(3):
            subset = np.flatnonzero(batch["group"] == fold)
            for seed in m.SEEDS:
                stop()
                folder = fit.folder(fold, kind, seed)
                saved = json.loads((folder / "train.json").read_bytes())
                if (
                    saved["stamp"] != train
                    or saved["config"] != [fold, kind, seed]
                    or saved["prediction"] != digest(folder / "prediction.npz")
                ):
                    raise ValueError("Changed training code or model")
                with np.load(folder / "prediction.npz", allow_pickle=False) as z:
                    if not np.array_equal(z["held"], subset) or not np.allclose(
                        z["p"].sum((2, 3)), 1, atol=1e-4
                    ):
                        raise ValueError("Incorrect fold")
                    density[:, subset] += z["p"] / len(m.SEEDS)
        for i, epoch in enumerate(m.WARM):
            for margin in MARGINS:
                value = metric.objective(matrix, density[i], margin)
                results.append(dict(kind=kind, epoch=epoch, margin=margin, value=value))
    pick = max(results, key=lambda row: row["value"])
    return pick, results


def infer(batch, choice):
    device = torch.device("cpu")
    values = []
    hashes = []
    x = torch.tensor(batch["x"], device=device, dtype=torch.float32).permute(0, 3, 1, 2) / 255
    with torch.inference_mode():
        z = m.features(x)
        for seed in m.SEEDS:
            stop()
            net = fit.read(3, choice["kind"], seed, choice["epoch"], device)
            hashes.append(digest(fit.checkpoint(3, choice["kind"], seed, choice["epoch"])))
            values.append(m.score(net, z).numpy().astype("d"))
    return np.mean(values, 0), hashes


def controls(train):
    mat = metric.data("train", train)
    return {
        name: max(MARGINS, key=lambda t: metric.objective(mat, v, t))
        for name, v in metric.baselines(train).items()
    }


def matched(part, batch, options, margins):
    out = {}
    for code, real in (("stress", False), ("actual", True)):
        matrix = metric.data(part, batch, real)
        out[code] = {key: metric.aggregate(batch, matrix, z, margins[key]) for key, z in options.items()}
    return out


def decision(stats, final):
    main = stats["stress"]["fit"]
    src = stats["actual"]["fit"]
    refs = [stats["stress"][key] for key in ("legacy", "color")]
    checks = {
        "clearer": main["gain"] >= (0.01 if final else 0.005),
        "alternatives": all(main["gain"] > v["gain"] for v in refs),
        "observed": src["gain"] > 0 if final else src["gain"] >= -0.002,
        "many": sum(v > 0 for v in main["sheets"].values()) >= (3 if final else 1),
        "risk": main["damaged"] < 0.05 and src["worst"] > -0.1,
        "reduced": main["better"] > main["worse"],
    }
    return checks


def run(final):
    dest = metric.TEST if final else m.data.FREEZE
    if dest.exists():
        raise ValueError("Locked checkpoint")
    torch.set_num_threads(2)
    part = "check" if final else "dev"
    if final:
        dev = json.loads(m.data.FREEZE.read_bytes())
        if dev["stamp"] != source() or not dev["eligible"]:
            raise ValueError("No eligible candidate")
        pick = dev["choice"]
        grid = []
        margins = dev["margins"]
    else:
        train = m.data.load("train")
        pick, grid = cv(train)
        margins = controls(train)
        margins["fit"] = pick["margin"]
    batch = m.data.load(part)
    pred, hashes = infer(batch, pick)
    if final and hashes != dev["weights"]:
        raise ValueError("Weights changed")
    options = metric.baselines(batch)
    options["fit"] = pred
    stats = matched(part, batch, options, margins)
    gate = decision(stats, final)
    # Secondary analyses do not choose a network or rescue a failed decision.
    by_label = []
    for k in range(2):
        view = {**batch, "roi": batch["roi"][:, k : k + 1]}
        by_label.append(matched(part, view, {"fit": pred}, margins))
    doc = dict(
        part=part,
        stamp=source(),
        data=m.data.signature(part),
        choice=pick,
        margins=margins,
        training=grid,
        weights=hashes,
        metrics=stats,
        labels=by_label,
        checks=gate,
        eligible=all(gate.values()),
    )
    base.write(doc, dest)
    print(pick, gate)
    for surface, v in stats.items():
        for key, s in v.items():
            print(
                surface,
                key,
                s["images"],
                np.round(
                    [s[k] for k in ("center", "mean", "gain", "better", "worse", "damaged", "worst")], 5
                ),
            )


if __name__ == "__main__":
    p = argparse.ArgumentParser()
    p.add_argument("--check", action="store_true")
    with base.awake(True), threadpool_limits(limits=2):
        run(p.parse_args().check)
