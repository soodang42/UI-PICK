"""Evaluate if learned layout similarity transfers to new apps.

The query is a full screen. Retrieve another screen belonging to its package
among *all* other candidates. This is a diagnostic of recurring layout cues,
not a measurement of screen attractiveness, content relevance or user taste.
"""

from training import family_fit as train
from training.family_fit import data, torch, base, model, np, json, inv, threadpool_limits
from training.sequence_audit import appraisal
from scipy.sparse import csr_matrix
import argparse

FREEZE = data.OUT / "freeze.json"
REPORT = data.OUT / "companion-test.json"


def exact(rows):
    valid = rows[:, :, 0] > 0
    keys, columns = np.unique(rows[valid], axis=0, return_inverse=True)
    indices = np.arange(len(rows)).repeat(valid.sum(1))
    binary = csr_matrix((np.ones(len(columns)), (indices, columns)), shape=(len(rows), len(keys)))
    length = np.sqrt(binary.multiply(binary).sum(1).A1)
    matrix = binary.multiply(1.0 / np.maximum(1.0, length)[:, None])
    return (matrix @ matrix.T).toarray().round(9)


def projected(rows):
    tag = rows[:, :, 0]
    low = rows[:, :, 1::2].astype(float)
    high = rows[:, :, 2::2].astype(float)
    mask = tag > 0
    centers = np.minimum(5, ((low + high) / 16).astype(int))
    sizes = (np.log2(np.maximum(1, high - low))).astype(int)
    res = []
    for grid in (centers, sizes):
        rep = np.zeros((len(rows), 14, 6, 6), dtype=np.float32)
        i = np.broadcast_to(np.arange(len(rows))[:, None], mask.shape)[mask]
        np.add.at(rep, (i, tag[mask], *grid[mask].T), 1.0)
        desc = np.sqrt(rep.reshape(len(rows), -1))
        res.append(desc / np.linalg.norm(desc, axis=1, keepdims=True).clip(1e-8))
    return np.concatenate(res, 1) * (0.5**0.5)


def calculate(y, app):
    return model.score(y, app)


def keys(args):
    return dict(width=args.width, layers=args.layers, epochs=args.epochs, seeds=base.SEEDS[: args.seeds])


def run(args):
    if args.confirm:
        decision = json.loads(FREEZE.read_bytes())
        if REPORT.exists() or decision["config"] != json.loads(json.dumps(keys(args))):
            raise ValueError("Unexpected settings or repeated evaluation")
    elif FREEZE.exists():
        raise ValueError("Selection closed")
    device = base.select_device()
    torch.set_float32_matmul_precision("highest")
    batches = {}
    digests = {}
    for kind in model.ARCHS:
        batches[kind] = []
        digests[kind] = []
        for seed in keys(args)["seeds"]:
            m, config = train.load(
                train.run_id(kind, args.width, args.layers, args.epochs, seed), device
            )
            batches[kind].append(m)
            digests[kind].append(config["weights"])
    if args.confirm and digests != decision["weights"]:
        raise ValueError("Models changed")
    part = "test" if args.confirm else "valid"
    X, groups = data.read(part)
    library = set(groups)
    for prev in ("train", "valid") if args.confirm else ("train",):
        if set(data.read(prev, metadata_only=True)) & library:
            raise ValueError("Cross-split application")
    results = {}
    for key, rows in (("all", X), ("content", without_chrome(X))):
        valid = np.sum(rows[:, :, 0] != 0, axis=1) >= 2
        _, k, c = np.unique(groups[valid], return_inverse=True, return_counts=True)
        users = groups[valid][c[k] >= 2]
        inputs = rows[valid][c[k] >= 2]
        z = torch.as_tensor(inputs, device=device)
        stats = {
            "literal": model.score_table(exact(inputs), users),
            "coarse": calculate(projected(inputs), users),
        }
        for arch, ensemble in batches.items():
            inv.check_stop()
            f = np.column_stack([model.features(m, z) for m in ensemble]) / len(ensemble) ** 0.5
            stats[arch] = calculate(f, users)
        if key == "all":
            if args.confirm:
                challenger = decision["challenger"]
                benchmark = decision["benchmark"]
            else:
                challenger = max(("mean", "set", "mixed"), key=lambda a: stats[a][:, 1].mean())
                benchmark = max(("literal", "bag", "coarse"), key=lambda a: stats[a][:, 1].mean())
        avg = {name: value.mean(0).round(7).tolist() for name, value in stats.items()}
        pair = (stats[challenger] - stats[benchmark]).T
        results[key] = dict(
            screens=len(users),
            apps=len(set(users)),
            averages=avg,
            gain95=[appraisal(v, np.arange(len(v))) for v in pair],
        )
        print(part, key, avg, challenger, benchmark, results[key]["gain95"], flush=True)
    record = dict(
        config=keys(args),
        source=train.checksum(part),
        weights=digests,
        part=part,
        challenger=challenger,
        benchmark=benchmark,
        result=results,
    )
    if args.confirm:
        dest = REPORT
    elif args.lock:
        if args.seeds != len(base.SEEDS):
            raise ValueError("Incomplete experiment")
        dest = FREEZE
    else:
        return
    with dest.open("x", encoding="utf-8") as f:
        json.dump(record, f, sort_keys=True, allow_nan=False)


def without_chrome(x):
    # Remove outer bands and role-tagged toolbars. Keep the same coordinates.
    center = x[:, :, 3].astype(int) + x[:, :, 4].astype(int)
    body = (center >= 15) & (center <= 81) & (x[:, :, 0] != 13)
    return x * body[:, :, None]


if __name__ == "__main__":
    p = argparse.ArgumentParser()
    p.add_argument("--width", type=int, default=128)
    p.add_argument("--layers", type=int, default=3)
    p.add_argument("--epochs", type=int, default=100)
    p.add_argument("--seeds", type=int, choices=range(1, 4), default=3)
    mode = p.add_mutually_exclusive_group()
    mode.add_argument("--lock", action="store_true")
    mode.add_argument("--confirm", action="store_true")
    with base.awake(True), threadpool_limits(limits=2):
        run(p.parse_args())
