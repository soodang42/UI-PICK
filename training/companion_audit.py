"""Paired generation from role counts, not a human preference or aesthetic test.

Give each eligible target one other page from its app and one page with as
many elements from another app. Hold this pair fixed across four independent
draws, training seeds and networks. Score every draw. Blank has no context,
but is scored for copying against the same-app page as a chance comparison.

The default command only opens development data. Freeze requires all seeds
and evidence on both whole-page and target-body IoU. Confirmation only runs
the chosen challenger and the no-reference baseline.
"""

import argparse
from pathlib import Path
from scipy.optimize import linear_sum_assignment

from training import companion_flow as model, arrangement_quality as relation
from training.companion_flow import (
    base,
    corpus,
    data,
    flow,
    inv,
    json,
    np,
    sha256,
    threadpool_limits,
    torch,
)
from training.sequence_audit import appraisal

OUT = model.ROOT / "numeric-v1"
LOCK = OUT / "frozen.json"
FINAL = OUT / "confirmation.json"
STEPS, DRAWS = 24, 4
FIELDS = (
    "iou",
    "body",
    "novelBody",
    "duplicate",
    "partial",
    "aligned",
    "alignmentError",
    "exactTruth",
    "exactReference",
    "truthFraction",
    "referenceFraction",
    "outside",
)


def partners(apps, sizes, seed):
    """Select on package and item count only. Drop unsupported targets in all arms."""
    rng = np.random.default_rng(seed)
    by_size = {size: np.flatnonzero(sizes == size) for size in np.unique(sizes)}
    supported = np.isin(sizes, [k for k, ix in by_size.items() if len(set(apps[ix])) > 1])
    triples = []
    for group in data.bags(apps)[1]:
        pool = group[supported[group]]
        for i in group:
            allowed = pool[pool != i]
            if len(allowed):
                a = rng.choice(allowed)
                other = by_size[sizes[a]]
                b = rng.choice(other[apps[other] != apps[i]])
                triples.append((i, a, b))
    if not triples:
        raise ValueError("No equally sized control pages")
    i, a, b = np.array(triples).T
    if np.any((i == a) | (apps[a] != apps[i]) | (apps[b] == apps[i]) | (sizes[a] != sizes[b])):
        raise ValueError("Invalid context pair")
    return i, a, b


def stimulus(roles, seed):
    """Discard spatial traversal order before shuffling. No box is an input."""
    rng = np.random.default_rng(seed)
    tags = np.zeros_like(roles, dtype=np.int64)
    for out, row in zip(tags, roles, strict=True):
        bag = np.sort(row[row > 0])
        out[: len(bag)] = rng.permutation(bag)
    return tags, rng.standard_normal((*tags.shape, 4), dtype=np.float32)


@torch.inference_mode()
def generate(net, tags, noise, reference, device):
    sizes = (tags != 0).sum(1)
    output = np.empty((*tags.shape, 5), dtype=np.int64)
    outside = np.empty(len(tags))
    if reference is not None:
        lengths = (reference[..., 0] > 0).sum(1)
    for ix, _ in flow.batch(96, sizes, None):
        inv.check_stop()
        n = sizes[ix].max()
        roles = torch.as_tensor(tags[ix, :n], device=device)
        start = torch.as_tensor(noise[ix, :n], device=device)
        context = None
        if reference is not None:
            context = torch.as_tensor(
                reference[ix, : lengths[ix].max()], device=device, dtype=torch.long
            )
        zero = torch.zeros((len(ix), len(corpus.CONTROL)), device=device)
        with torch.autocast(device.type, dtype=torch.bfloat16, enabled=bf16(device)):
            y, over = flow.generate(
                net.condition_on(context),
                roles,
                zero,
                torch.zeros_like(roles, dtype=torch.bool),
                None,
                STEPS,
                initial=start,
            )
        output[ix, :n] = y.cpu().numpy()
        outside[ix] = over.cpu().numpy()
    return output, outside


def identity(x):
    # Collision-free keys for role and all four quantized boundaries.
    return x.astype(np.int64) @ ((corpus.QUANTA + 1) ** np.arange(4, -1, -1))


def match_scores(prediction, target, own_keys):
    """Maximize same-role IoU independently for each subset of target rows.

    Body follows family_check's central band. Novel body excludes exact
    role-box pairs present in the same-app partner, even in the control arms.
    All generated boxes are available to each assignment. Empty subsets have
    no score, and never dilute a mean by contributing a zero.
    """
    if not np.array_equal(np.sort(prediction[:, 0]), np.sort(target[:, 0])):
        raise ValueError("Changed role inventory")
    a, b = target.astype(float), prediction.astype(float)
    l, r = a[:, None, 1::2], a[:, None, 2::2]
    x, y = b[None, :, 1::2], b[None, :, 2::2]
    intersection = (np.minimum(r, y) - np.maximum(l, x)).clip(min=0).prod(-1)
    union = (r - l).prod(-1) + (y - x).prod(-1) - intersection
    iou = np.where(a[:, None, 0] == b[None, :, 0], intersection / union, -np.inf)

    def best(matrix):
        if not len(matrix):
            return np.nan
        return matrix[linear_sum_assignment(matrix, maximize=True)].mean()

    center = a[:, 3] + a[:, 4]
    body = (center >= 15) & (center <= 81) & (a[:, 0] != 13)
    novel = body & ~np.isin(identity(target), own_keys)
    return best(iou), best(iou[body]), best(iou[novel])


def metrics(pred, truth, own, context, aligned, outside):
    scores = match_scores(pred, truth, identity(own))
    duplicate, partial, fraction = relation.geometry(pred)[1]
    keys = identity(pred)
    hits = [len(np.intersect1d(keys, identity(q))) for q in (truth, context)]
    return (
        *scores,
        duplicate,
        partial,
        fraction,
        abs(fraction - aligned),
        hits[0] == len(pred) == len(truth),
        hits[1] == len(pred) == len(context),
        hits[0] / len(pred),
        hits[1] / len(pred),
        outside,
    )


def study(part):
    rows, apps = data.read(part)
    for split in ("train", "valid") if part == "test" else ("train",):
        if set(apps) & set(data.read(split, metadata_only=True)):
            raise ValueError("Cross-partition package")
    sizes = (rows[..., 0] > 0).sum(1)
    ids, own, foreign = partners(apps, sizes, 671681)
    summary = dict(
        screens=len(rows),
        apps=len(set(apps)),
        matched=len(ids),
        excluded=len(rows) - len(ids),
        matchedApps=len(set(apps[ids])),
        drawsPerSeed=len(ids) * DRAWS,
    )
    alignment = []
    for j, i in enumerate(ids):
        if j % 128 == 0:
            inv.check_stop()
        alignment.append(relation.geometry(rows[i, : sizes[i]])[1][2])
    return (rows, sizes, ids, own, foreign, np.asarray(alignment), apps[ids]), summary


def compute(net, sample, device, part):
    rows, sizes, ids, own, foreign, aligned, apps = sample
    conditions = [own] if net.kind == "blank" else [own, foreign]
    values = np.empty((len(conditions), DRAWS, len(ids), len(FIELDS)))
    for draw in range(DRAWS):
        tags, noise = stimulus(rows[ids, :, 0], 871911 + draw + 200 * (part == "test"))
        for mode, refs in enumerate(conditions):
            context = None if net.kind == "blank" else rows[refs]
            pred, outside = generate(net, tags, noise, context, device)
            for j, (i, a, b) in enumerate(zip(ids, own, refs, strict=True)):
                if j % 96 == 0:
                    inv.check_stop()
                values[mode, draw, j] = metrics(
                    pred[j, : sizes[i]],
                    rows[i, : sizes[i]],
                    rows[a, : sizes[a]],
                    rows[b, : sizes[b]],
                    aligned[j],
                    outside[j],
                )
    if not np.isfinite(values[..., [0, *range(3, len(FIELDS))]]).all():
        raise ValueError("Nonfinite scores")
    # Fixed pair per target. Reduce draws then screens so each app has one vote.
    scores = values.mean(axis=1)
    reduced = []
    for group in data.bags(apps)[1]:
        z = scores[:, group]
        count = np.isfinite(z).sum(1)
        reduced.append(
            np.divide(np.nansum(z, 1), count, out=np.full(count.shape, np.nan), where=count > 0)
        )
    copies = values[..., 7:9].sum((1, 2)).astype(int)
    return np.stack(reduced, axis=1), copies


def bf16(device):
    return device.type == "cuda" and torch.cuda.is_bf16_supported()


def digest(file):
    return sha256(file.read_bytes()).hexdigest()


def describe(args, device):
    plan = dict(
        source=model.fingerprint(),
        stamp=data.stamp(),
        steps=STEPS,
        draws=DRAWS,
        width=args.width,
        layers=args.layers,
        epochs=args.epochs,
        seeds=list(base.SEEDS[: args.seeds]),
        fields=list(FIELDS),
        device=device.type,
        bf16=bf16(device),
        torch=str(torch.__version__),
        code=[digest(Path(f)) for f in (__file__, model.__file__, flow.__file__, relation.__file__)],
    )
    files = {}
    for seed in plan["seeds"]:
        for kind in model.KINDS:
            path = model.folder(kind, args.width, args.layers, args.epochs, seed)
            if not (path / "completed.json").exists():
                continue
            cfg = json.loads((path / "completed.json").read_bytes())
            params = dict(kind=kind, width=args.width, layers=args.layers)
            if (
                cfg["params"] != params
                or cfg["source"] != plan["source"]
                or cfg["seed"] != seed
                or cfg["weights"] != digest(path / "best.safetensors")
                or cfg["history"][-1]["epoch"] != args.epochs
            ):
                raise ValueError("Unexpected model state")
            files[kind, seed] = (path, cfg["weights"])
    if not files:
        raise ValueError("No completed checkpoints")
    return plan, files


def cached(sample, device, part, stamp, plan, kind, seed, checkpoint):
    path, weights = checkpoint
    record = dict(
        plan={k: v for k, v in plan.items() if k != "seeds"},
        kind=kind,
        seed=seed,
        part=part,
        population=stamp,
        weights=weights,
    )
    key = sha256(json.dumps(record, sort_keys=True).encode()).hexdigest()
    dest = OUT / f"{part}-{kind}-{seed}-{key}.npz"
    if dest.exists():
        with np.load(dest, allow_pickle=False) as archive:
            if archive["stamp"].item() != key:
                raise ValueError("Invalid cache")
            scores, copies = archive["scores"], archive["copies"]
    else:
        net, cfg = model.load(path, device)
        if cfg["weights"] != weights:
            raise ValueError("Checkpoint changed")
        scores, copies = compute(net, sample, device, part)
        inv.check_stop()
        temp = dest.with_suffix(".partial")
        with temp.open("wb") as f:
            np.savez_compressed(f, stamp=key, scores=scores, copies=copies)
        temp.replace(dest)
    arms = 1 if kind == "blank" else 2
    if scores.shape != (arms, len(set(sample[-1])), len(FIELDS)) or copies.shape != (arms, 2):
        raise ValueError("Invalid cached dimensions")
    return scores, copies, key


def average(z):
    return {
        k: round(float(col[np.isfinite(col)].mean()), 7) if np.isfinite(col).any() else None
        for k, col in zip(FIELDS, z.T, strict=True)
    }


def contrast(first, second):
    seeds = sorted(set(first) & set(second))
    if not seeds:
        return None
    d = np.mean([second[s] - first[s] for s in seeds], axis=0)
    results = dict(seeds=seeds)
    for key, col in zip(FIELDS, d.T, strict=True):
        inv.check_stop()
        delta = col[np.isfinite(col)]
        if len(delta):
            results[key] = [round(float(delta.mean()), 7), *appraisal(delta, np.arange(len(delta)))]
    return results


def aggregate(arms):
    averages = {name: average(np.mean(list(values.values()), 0)) for name, values in arms.items()}
    paired = {}
    passes = []
    for kind in ("pool", "reference"):
        if kind not in arms:
            continue
        controls = []
        for name in ("blank", kind + "-other"):
            result = contrast(arms.get(name, {}), arms[kind])
            if result:
                paired[f"{kind} minus {name}"] = result
                controls.append(result)
        if len(controls) == 2 and all(
            len(c["seeds"]) == 3 and all(k in c and c[k][1] > 0 for k in ("iou", "body"))
            for c in controls
        ):
            passes.append(kind)
    if "reference" in arms and "pool" in arms:
        paired["reference minus pool"] = contrast(arms["pool"], arms["reference"])
    return dict(means=averages, paired=paired, passes=passes)


def run(args):
    inv.check_stop()
    if FINAL.exists() or LOCK.exists() and not args.confirm:
        raise ValueError("Selection closed")
    device = base.select_device()
    plan, files = describe(args, device)
    cfg = dict(plan=plan, weights={p.name: w for p, w in files.values()})
    complete = len(files) == len(model.KINDS) * len(base.SEEDS)
    if (args.freeze or args.confirm) and not complete:
        raise ValueError("All three seeds and architectures are required")
    dev = OUT / f"development-{args.width}-{args.layers}-{args.epochs}-{args.seeds}.json"
    part = "test" if args.confirm else "valid"
    winner = None
    if args.confirm:
        frozen = json.loads(LOCK.read_bytes())
        if cfg != frozen["config"] or digest(dev) != frozen["development"]:
            raise ValueError("Frozen experiment changed")
        winner = frozen["winner"]
        if winner not in json.loads(dev.read_bytes())["passes"]:
            raise ValueError("No eligible development winner")
    OUT.mkdir(parents=True, exist_ok=True)
    sample, population = study(part)
    stamp = digest(data.OUT / f"{part}.npz")
    arms, records = {}, {}
    for (kind, seed), checkpoint in files.items():
        if winner and kind not in ("blank", winner):
            continue
        inv.check_stop()
        scores, copies, key = cached(sample, device, part, stamp, plan, kind, seed, checkpoint)
        for j, z in enumerate(scores):
            name = kind if j == 0 else kind + "-other"
            arms.setdefault(name, {})[seed] = z
            means = average(z)
            records[f"{name}-{seed}"] = dict(
                cache=key, means=means, truthCopies=int(copies[j, 0]), referenceCopies=int(copies[j, 1])
            )
            print(part, name, seed, means["iou"], means["body"], flush=True)
    first = next(iter(next(iter(arms.values())).values()))
    population["bodyApps"] = int(np.isfinite(first[:, 1]).sum())
    population["novelBodyApps"] = int(np.isfinite(first[:, 2]).sum())
    report = dict(
        config=cfg,
        part=part,
        population=population,
        sample=stamp,
        records=records,
        difference="arm minus control [mean, paired app bootstrap 95% low, high]",
        **aggregate(arms),
    )
    inv.check_stop()
    if winner:
        report.update(frozen=digest(LOCK), winner=winner, confirmed=winner in report["passes"])
        with FINAL.open("x", encoding="utf8") as f:
            json.dump(report, f, sort_keys=True, allow_nan=False)
    else:
        base.write(report, dev)
    print(part, population, "eligible", report["passes"], flush=True)
    if args.freeze:
        if not report["passes"]:
            raise ValueError("No paired whole-page and body gain over both controls")
        winner = max(report["passes"], key=lambda k: report["means"][k]["body"])
        with LOCK.open("x", encoding="utf8") as f:
            json.dump(dict(config=cfg, winner=winner, development=digest(dev)), f, sort_keys=True)
        print("frozen", winner)


if __name__ == "__main__":
    p = argparse.ArgumentParser()
    p.add_argument("--width", type=int, default=256)
    p.add_argument("--layers", type=int, default=8)
    p.add_argument("--epochs", type=int, default=180)
    p.add_argument("--seeds", type=int, choices=(1, 2, 3), default=1)
    mode = p.add_mutually_exclusive_group()
    mode.add_argument("--freeze", action="store_true")
    mode.add_argument("--confirm", action="store_true")
    with base.awake(True), threadpool_limits(limits=2):
        run(p.parse_args())
