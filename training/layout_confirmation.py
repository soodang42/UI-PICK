"""Separate confirmation after policy selection.

Screen annotations are not app briefs. Scores use a causal prefix, and matching
an inventory takes the required types as given. No art or rating is implied.
"""

from training import geometry_check as check, arrangement_sample as sample
from training import sequence_audit as evaluation, inventory_fit as inv, inventory_model
from training.sequence_fit import m, corpus, torch, np, OUT, SEEDS, MODELS
from training import sequence_fit as fit
from threadpoolctl import threadpool_limits
from hashlib import sha256
import json
import argparse

LOCK = OUT / "review-locked.json"
RESULT = OUT / "review-final.json"


def models():
    stores = {}
    for seed in SEEDS:
        for name in MODELS:
            folder = fit.experiment(fit.parameters(name), seed, 24)
            config = json.loads((folder / "summary.json").read_bytes())
            if config["source"] != fit.signature():
                raise ValueError("Changed partition")
            stores[folder.name] = config["weights"]
    for key in (False, True):
        folder = inv.folder_for(key, 139, 24, 128, 4)
        config = json.loads((folder / "record.json").read_bytes())
        if config["source"] != fit.signature():
            raise ValueError("Changed layout subset")
        stores[folder.name] = config["weights"]
    return stores


def policy():
    draw = sample.ROOT / "guard-study.json"
    report = json.loads(draw.read_bytes())["8"]
    if report["eligible"] / report["n"] < 0.95 or report["partialGain95"][0] <= 0:
        raise ValueError("No verified arrangement policy")
    return dict(
        weights=models(),
        source=fit.signature(),
        candidates=8,
        width=128,
        layers=4,
        epochs=24,
        seeds=SEEDS,
        cap=sample.LIMIT,
        evalGroupOnly=2,
        temperature=1,
        policyHash=sha256(draw.read_bytes()).hexdigest(),
        reference="average",
        selected="sequence",
        drawSeed=31059,
        relationData=sha256((sample.ROOT / "relations-v1-train.npz").read_bytes()).hexdigest(),
    )


def freeze():
    cfg = policy()
    if RESULT.exists() or LOCK.exists():
        raise ValueError("Already frozen")
    with LOCK.open("x", encoding="utf8") as f:
        json.dump(cfg, f, sort_keys=True)
    print("sealed", len(cfg["weights"]), "independent model checkpoints and the relation data")


def confirm_prediction(raw, dev):
    ids = np.flatnonzero(raw[3] == 2)
    groups = raw[4][ids]
    validation = m.dataset(raw, 2, dev)
    reported = {}
    pooled = {}
    for name in MODELS:
        scores = []
        hidden = []
        for seed in SEEDS:
            inv.check_stop()
            folder = fit.experiment(fit.parameters(name), seed, 24)
            net, _ = fit.load(folder, dev)
            full, metrics, order = m.evaluate(net, validation)
            _, no, other = m.evaluate(net, validation, True)
            if not np.array_equal(ids, order) or not np.array_equal(order, other):
                raise ValueError("Altered test membership")
            scores.append(metrics)
            hidden.append(no)
        vals = np.mean(scores, axis=0)
        empty = np.mean(hidden, axis=0)
        pooled[name] = vals
        report = dict(
            average=vals.mean(0).round(6).tolist(),
            withoutCues=empty.mean(0).round(6).tolist(),
            cueGain95=evaluation.appraisal((empty[:, :2] - vals[:, :2]).sum(1), groups),
            bySeed=np.asarray(scores).mean(1).round(6).tolist(),
        )
        print(name, len(ids), report["average"], flush=True)
        reported[name] = report
    delta = pooled["sequence"] - pooled["average"]
    stats = [evaluation.appraisal(q, groups) for q in delta.T]
    return dict(
        screens=len(ids),
        groups=len(set(groups)),
        scores=reported,
        delta95=stats,
        conditionalEvidence=bool(
            stats[0][1] < 0 and stats[1][1] < 0 and stats[2][0] > 0 and stats[3][0] > 0
        ),
    )


def confirm_arrangement(raw, dev):
    train, x, _ = check.relation.matrix(raw, 0)
    with threadpool_limits(limits=2):
        score = check.ranker(x)
    t, o, flags, split, groups = raw
    tests = np.flatnonzero(split == 2)
    eligible = tests[np.diff(o)[tests] - 1 <= sample.LIMIT]
    ids = eligible[np.argsort(np.diff(o)[eligible], kind="stable")]
    assert not set(groups[train]) & set(groups[ids])
    counts = inventory_model.counts(raw)

    def inspect(rectangles):
        rows = [check.relation.geometry(r) for r in rectangles]
        return np.stack([r[0] for r in rows]), np.stack([r[1] for r in rows])

    ref = [t[o[i] : o[i + 1] - 1] for i in ids]
    development = {
        tuple(map(tuple, t[o[i] : o[i + 1] - 1].tolist())) for i in np.flatnonzero(split == 0)
    }
    values = [inspect(ref)]
    copied = 0
    exact_ten = 0
    total = 0
    for relative in (False, True):
        net, _ = sample.checkpoint(relative, dev)
        for seed in range(4):
            torch.manual_seed(31059 + seed + int(relative) * 4)
            arrays = []
            for j in range(0, len(ids), 128):
                inv.check_stop()
                q = ids[j : j + 128]
                a = torch.as_tensor(flags[q], device=dev, dtype=torch.float)
                c = torch.as_tensor(counts[q], device=dev)
                rows, failure = inventory_model.generate(net, a, c, guard=sample.LIMIT)
                if failure or inv.count_errors(rows, counts[q]):
                    raise ValueError("Lost an item in a required set")
                arrays.extend(rows)
            copied += sum(r in development for r in arrays)
            exact_ten += sum(len(r) >= 10 and r in development for r in arrays)
            total += len(arrays)
            values.append(inspect(arrays))
            print("confirm", relative, seed, len(arrays), flush=True)
    stats, measures = [np.stack(arrays, axis=1) for arrays in zip(*values)]
    with threadpool_limits(limits=2):
        scores = score(stats[:, 1:, :])
    details = check.compare(measures, scores, groups[ids])
    return dict(
        screens=len(ids),
        allHeld=len(tests),
        probes=total,
        seenGeometry=copied,
        seenTen=exact_ten,
        groups=len(set(groups[ids])),
        metrics=details,
        inventoryLoss=0,
        relationGain=bool(details["partialGain95"][0] > 0 and details["eligible"] / len(ids) > 0.95),
    )


def run():
    if RESULT.exists():
        print("Evaluation already complete")
        return
    record = json.loads(LOCK.read_bytes())
    if json.dumps(record, sort_keys=True) != json.dumps(policy(), sort_keys=True):
        raise ValueError("Frozen settings changed")
    dev = fit.select_device()
    raw = corpus.read()
    first = OUT / "review-prediction.json"
    if first.exists():
        report = json.loads(first.read_bytes())
        if report["lock"] != sha256(LOCK.read_bytes()).hexdigest():
            raise ValueError("Old sealed report")
    else:
        report = dict(
            lock=sha256(LOCK.read_bytes()).hexdigest(), prediction=confirm_prediction(raw, dev)
        )
        fit.write(report, first)
    report["arrangement"] = confirm_arrangement(raw, dev)
    fit.write(report, RESULT)
    print(json.dumps(report["arrangement"]))


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("step", choices=("seal", "evaluate"))
    args = parser.parse_args()
    with fit.awake(True):
        freeze() if args.step == "seal" else run()
