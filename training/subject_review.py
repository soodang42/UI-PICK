"""Select on public object families. Test the chosen model on distinct illustrations.

This study must earn its own independent review. Never read cache identifiers
or targets from the withheld illustration split before passing development.
"""

from training import subject_fit as fit, focal_review as old
from training.subject_fit import data, digest, json, base, stop, torch, np, K, ROOT, m
from training.subject_data import metric
from threadpoolctl import threadpool_limits
import argparse
import subprocess

SELECTED = ROOT / "selected.json"
DECISION = ROOT / "dev.json"
FINAL = ROOT / "check.json"
art = m.fm.data


def signature(stamp):
    return dict(
        training=stamp,
        judgment=digest(__file__),
        test=digest(old.__file__),
        baseline=digest(art.source.MODEL),
        project=art.signature("dev"),
        parser=digest(metric.actual.__file__),
        gallery=art.signature("train"),
        evidence=[digest(art.path(k)) for k in ("dev", "train")],
    )


def held(stamp, batch, kind):
    predictions = []
    for seed in m.SEEDS:
        part = np.zeros((len(m.EPOCHS), len(batch["x"]), 256), dtype="f")
        for i in range(K):
            stop()
            fit.verify(i, kind, seed, stamp)
            ids = data.folds(batch["group"], (i,))[1]
            with np.load(fit.folder(i, kind, seed) / "held.npz", allow_pickle=False) as z:
                if not np.array_equal(ids, z["ids"]) or z["prob"].shape != (
                    len(m.EPOCHS),
                    len(ids),
                    16,
                    16,
                ):
                    raise ValueError("Unchecked measurements")
                part[:, ids] = z["prob"].reshape(len(m.EPOCHS), len(ids), 256)
        if not np.allclose(part.sum(2), 1, atol=1e-5) or part.min() < 0:
            raise ValueError("Invalid predicted distribution")
        predictions.append(part)
    return np.mean(predictions, axis=0, dtype="d")


def score(batch, matrix, dist, margin):
    truth = matrix[0]
    z, _ = metric.outcomes(matrix, dist, margin)
    d = z - truth[..., 0]
    # Match original objective. Weight generalization to each unseen group
    # equally and limit the influence of occasional large losses.
    gains = (d - 0.8 * np.maximum(-d - 0.035, 0)).mean(1)
    results = [float(gains[batch["group"] == g].mean()) for g in range(K)]
    return dict(
        objective=float(np.mean(results)),
        folds=results,
        gain=float(d.mean()),
        damaged=float((d < -0.1).mean()),
    )


def best(batch, matrix, dist):
    return max(
        [dict(margin=a, **score(batch, matrix, dist, a)) for a in metric.MARGINS],
        key=lambda v: v["objective"],
    )


def choose(batch, stamp):
    matrix = data.matrix(batch)
    grid = []
    for kind in m.METHODS:
        prob = held(stamp, batch, kind)
        for epoch, p in zip(m.EPOCHS, prob, strict=True):
            grid.append(dict(kind=kind, epoch=epoch, **best(batch, matrix, p)))
    refs = {k: best(batch, matrix, p) for k, p in metric.baselines(batch).items()}
    selection = max(grid, key=lambda v: v["objective"])
    for kind in m.METHODS:
        print(max([v for v in grid if v["kind"] == kind], key=lambda v: v["objective"]), flush=True)
    print("controls", refs, flush=True)
    return dict(all=grid, choice=selection, controls=refs, signature=signature(stamp))


def refit(batch, maps, stamp, choice):
    device = base.select_device()
    pack = data.tensors(batch, device)
    op = torch.tensor(data.operator().reshape(-1, 256).T, dtype=torch.float32, device=device)
    aux = torch.as_tensor(maps, device=device)
    for seed in m.SEEDS:
        fit.train(pack, aux, op, stamp, K, choice["kind"], seed)


def infer(batch, stamp, pick):
    results = []
    hashes = []
    with torch.inference_mode():
        x = torch.tensor(batch["x"], dtype=torch.float32).permute(0, 3, 1, 2) / 255
        inp = m.fm.features(x)
        for seed in m.SEEDS:
            stop()
            net = fit.restore(K, pick["kind"], seed, stamp, pick["epoch"])
            f = fit.checkpoint(K, pick["kind"], seed, pick["epoch"])
            hashes.append(digest(f))
            results.append(m.fm.score(net, inp).cpu().numpy())
    return np.mean(results, axis=0, dtype="d").reshape(len(x), -1), hashes


def summary(part, batch, stamp, pick, margins):
    pred, weights = infer(batch, stamp, pick)
    baselines = metric.baselines(batch)
    options = {**baselines, "fit": pred}
    if part == "train":
        matrix = metric.data(part, batch)
        return {k: metric.aggregate(batch, matrix, z, margins[k]) for k, z in options.items()}
    rates = old.matched(part, batch, options, margins)
    annotators = []
    for i in range(2):
        isolated = {**batch, "roi": batch["roi"][:, i : i + 1]}
        annotators.append(old.matched(part, isolated, {"fit": pred}, margins))
    return dict(weights=weights, metrics=rates, individual=annotators)


def decision(stage, evidence, sanity, final=False):
    pick = stage["choice"]
    # Preserve all thresholds of the original experiment. In addition the
    # algorithm must generalize on photos and an extra 34 illustration tiles.
    tests = old.decision(evidence["metrics"], final)
    tests.update(
        families=min(pick["folds"]) > 0,
        photoGain=pick["objective"] > max(x["objective"] for x in stage["controls"].values()),
        gallery=sanity["fit"]["gain"] >= 0 and sanity["fit"]["damaged"] < 0.05,
        annotation=all(x["stress"]["fit"]["gain"] >= 0 for x in evidence["individual"]),
    )
    if final:
        actual = evidence["metrics"]["actual"]
        tests["favorable"] = all(actual["fit"]["gain"] >= actual[k]["gain"] for k in ("legacy", "color"))
    return tests


def check_batch(stage, stamp):
    proof = json.loads(DECISION.read_bytes())
    if (
        not proof["eligible"]
        or proof["stage"] != digest(SELECTED)
        or stage["signature"] != signature(stamp)
        or not all(decision(stage, proof["review"], proof["gallery"]).values())
    ):
        raise ValueError("No valid development result")
    pick = stage["choice"]
    for seed, expected in zip(m.SEEDS, proof["review"]["weights"], strict=True):
        if digest(fit.checkpoint(K, pick["kind"], seed, pick["epoch"])) != expected:
            raise ValueError("Changed weights")
    stop()
    root = art.encoder.ROOT
    groups = art.SPLIT["check"]
    for name in groups:
        if digest(root / ".local/glass" / ("plate-" + name) / "sheet.jpg") != art.PIN[name]:
            raise ValueError("Changed source sheet")
    result = subprocess.run(
        ["node", "training/focal_pixels.mjs", "check"],
        cwd=root,
        stdout=subprocess.PIPE,
        check=True,
        timeout=150,
    )
    arr = np.frombuffer(result.stdout, dtype=np.uint8).reshape(len(groups) * 9, 32, 32, 4)
    if np.any(arr[:, :, :, 3] != 255):
        raise ValueError("Bad source")
    masks = []
    for name in groups:
        left, right = art.labels(name)
        if len(left) != 9 or len(right) != 9:
            raise ValueError("Missing annotation")
        masks.extend([[art.mark(a), art.mark(b)] for a, b in zip(left, right, strict=True)])
    x = arr[:, :, :, :3].copy()
    all_x = np.concatenate([x, art.load("train")["x"], art.load("dev")["x"]])
    if len(np.unique(all_x, axis=0)) != len(all_x):
        raise ValueError("Repeated tile")
    batch = dict(x=x, group=np.arange(len(x)) // 9, roi=np.asarray(masks))
    return batch, proof


def run(final):
    dest = FINAL if final else DECISION
    if dest.exists():
        raise ValueError("Decision already committed")
    batch, manifest = data.load()
    maps, stamp = fit.prepare(batch["group"], manifest)
    if not SELECTED.exists() and not final:
        base.write(choose(batch, stamp), SELECTED)
    stage = json.loads(SELECTED.read_bytes())
    if stage["signature"] != signature(stamp):
        raise ValueError("Source changed")
    pick = stage["choice"]
    # Preserve the strongest margins selected by the original controls
    # from the original gallery, not this experiment's new art evaluation.
    margins = old.controls(art.load("train"))
    margins["fit"] = pick["margin"]
    if not final:
        refit(batch, maps, stamp, pick)
        gallery = summary("train", art.load("train"), stamp, pick, margins)
        tiles = art.load("dev")
    else:
        tiles, prior = check_batch(stage, stamp)
        gallery = prior["gallery"]
        if margins != prior["margins"]:
            raise ValueError("Comparison changed")
    part = "check" if final else "dev"
    review = summary(part, tiles, stamp, pick, margins)
    tests = decision(stage, review, gallery, final)
    result = dict(
        stage=digest(SELECTED),
        split=part,
        choice=pick,
        margins=margins,
        gallery=gallery,
        input=data.src.sha256(tiles["x"].tobytes() + tiles["roi"].tobytes()).hexdigest(),
        review=review,
        tests=tests,
        eligible=all(tests.values()),
    )
    base.write(result, dest)
    print("review", part, tests)
    for k, s in dict(gallery=gallery, **review["metrics"]).items():
        for label, row in s.items():
            print(
                k,
                label,
                row["images"],
                np.round([row[n] for n in ("center", "mean", "gain", "damaged", "worst")], 5),
            )


if __name__ == "__main__":
    args = argparse.ArgumentParser()
    args.add_argument("--check", action="store_true")
    with base.awake(True), threadpool_limits(limits=2):
        run(args.parse_args().check)
