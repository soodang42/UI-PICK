"""Matched trials against existing autoregressive generators on development groups.

The same required roles are provided, in randomized order. No reference
coordinates are used as input unless the separate pinning trial is requested.
The third score is an alignment rate on the same 48x48 grid, not pixel QA.
"""

from training import layout_flow as flow, arrangement_quality as relation
from training.layout_flow import torch, base, np, corpus, inv, ROOT
from training.sequence_audit import appraisal
from scipy.optimize import linear_sum_assignment
from threadpoolctl import threadpool_limits
import argparse
import json


def matches(first, second):
    """Maximum average IoU among same-type objects, without greedy order effects."""
    u = np.asarray(first, dtype=float)
    v = np.asarray(second, dtype=float)
    if sorted(u[:, 0]) != sorted(v[:, 0]):
        raise ValueError("Role inventory changed")
    low = u[:, None, 1::2]
    high = u[:, None, 2::2]
    l = v[None, :, 1::2]
    h = v[None, :, 2::2]
    common = (np.minimum(high, h) - np.maximum(low, l)).clip(min=0).prod(-1)
    union = (high - low).prod(-1) + (h - l).prod(-1) - common
    matrix = np.where(u[:, None, 0] == v[None, :, 0], common / union, -2.0)
    i, j = linear_sum_assignment(matrix, maximize=True)
    if matrix[i, j].min() < 0:
        raise ValueError("A role has no counterpart")
    return matrix[i, j].mean()


def ref_boxes(raw, ids):
    tokens, offsets = raw[:2]
    return [tokens[offsets[i] : offsets[i + 1] - 1] for i in ids]


def measure(group, reference, previous):
    features = []
    metrics = []
    for i, row in enumerate(group):
        z, g = relation.geometry(row)
        features.append(z)
        metrics.append([*g, matches(row, reference[i]), matches(row, previous[i]) if previous else 0.0])
    return np.stack(features), np.array(metrics)


def legacy(raw, ids, reps, reference, dest):
    if dest.exists():
        with np.load(dest, allow_pickle=False) as z:
            if not np.array_equal(ids, z["ids"]) or z["source"].item() != base.signature():
                raise ValueError("Mismatched recordings")
            return z["features"], z["metrics"]
    features = []
    metrics = []
    previous = None
    for i in range(reps):
        selected, tokens, offsets = relation.src.candidate(raw, 1, bool(i % 2), i // 2)
        if not np.array_equal(ids, selected[: len(ids)]):
            raise ValueError("Different experimental geometry")
        batch = [tokens[a:b] for a, b in zip(offsets[: len(ids)], offsets[1 : len(ids) + 1])]
        z, v = measure(batch, reference, previous)
        previous = batch
        features.append(z)
        metrics.append(v)
    f = np.stack(features, 1)
    m = np.stack(metrics, 1)
    np.savez_compressed(dest, features=f, metrics=m, ids=ids, source=base.signature())
    return f, m


@torch.inference_mode()
def sample(model, device, raw, ids, steps, pin, trial):
    inventory = relation.src.inv.counts(raw)[ids]
    rng = np.random.default_rng(49208 + trial)
    torch.manual_seed(528401 + trial)
    sizes = inventory.sum(1)
    groups = []
    outside = []
    pinned = 0
    for ix in range(0, len(ids), 96):
        inv.check_stop()
        ixend = min(len(ids), ix + 96)
        block = ids[ix:ixend]
        n = int(sizes[ix:ixend].max())
        tags = np.zeros((len(block), n), dtype=np.int64)
        locked = np.zeros_like(tags, dtype=bool)
        observed = np.zeros((len(block), n, 4), np.int64) if pin else None
        for j, k in enumerate(block):
            count = sizes[ix + j]
            if pin:
                row = raw[0][raw[1][k] : raw[1][k + 1] - 1].copy()
                rng.shuffle(row)
                keep = max(1, int(count * pin))
                locked[j, :keep] = True
                observed[j, :keep] = row[:keep, 1:]
                pinned += int(keep)
                tags[j, :count] = row[:, 0]
            else:
                bag = np.repeat(np.arange(inventory.shape[1]), inventory[ix + j])
                tags[j, :count] = rng.permutation(bag)
        tensor = lambda v: torch.as_tensor(v, device=device)
        actions = tensor(raw[2][block]).float()
        with torch.autocast(
            device.type,
            dtype=torch.bfloat16,
            enabled=device.type == "cuda" and torch.cuda.is_bf16_supported(),
        ):
            sample, over = flow.generate(
                model,
                tensor(tags),
                actions,
                tensor(locked),
                None if observed is None else tensor(observed),
                steps,
            )
        outside.extend(over.cpu().tolist())
        groups.extend(one[:s] for one, s in zip(sample.cpu().numpy(), sizes[ix:ixend]))
    return groups, np.asarray(outside), pinned


def summarize(g):
    z = g.mean(axis=(0, 1))
    z[4] = g[:, 1:, 4].mean()
    return dict(zip(("duplicate", "partial", "aligned", "match", "similar"), z.round(6).tolist()))


def run(folder, steps, reps, pin, limit):
    name = f"trial-{steps}-{reps}-{round(pin * 100)}-{limit}"
    dest = folder / f"{name}.json"
    if dest.exists():
        print("Recorded", folder.name, name)
        return
    dev = base.select_device()
    net, settings = flow.load(folder, dev)
    raw = corpus.read()
    ids = relation.src.samples(raw, 1, 1232)
    if len(ids) != 1232 or limit > len(ids):
        raise ValueError("Incorrect population")
    if limit != 1232:
        # Keep a broad range of screen sizes when testing a subset.
        ids = ids[np.linspace(0, len(ids) - 1, limit).astype(int)]
    groups = raw[4][ids]
    ref = ref_boxes(raw, ids)
    features = []
    measurements = []
    outside = []
    previous = None
    for i in range(reps):
        rows, o, p = sample(net, dev, raw, ids, steps, pin, i)
        desc, score = measure(rows, ref, previous)
        previous = rows
        features.append(desc)
        measurements.append(score)
        outside.append(o)
        print("generated measurements", i + 1, pin, "screens", len(rows), flush=True)
    z = np.stack(features, 1)
    m = np.stack(measurements, 1)
    observed = np.array([relation.geometry(q)[1] for q in ref])
    report = dict(
        weights=settings["weights"],
        screens=len(ids),
        groups=len(set(groups)),
        draws=reps,
        pinsEach=p,
        steps=steps,
        method=settings["method"],
        real=observed.mean(0).round(6).tolist(),
        outsideBeforeProjection=float(np.mean(outside)),
        new=summarize(m),
    )
    if not pin and limit == 1232:
        old, original = legacy(raw, ids, reps, ref, ROOT / f"legacy-{reps}.npz")
        report["baseline"] = summarize(original)
        report["gain95"] = {
            k: appraisal(delta, groups)
            for k, delta in {
                "partial": (original[:, :, 1] - m[:, :, 1]).mean(1),
                "duplicate": (original[:, :, 0] - m[:, :, 0]).mean(1),
                "alignment": (
                    abs(original[:, :, 2] - observed[:, None, 2])
                    - abs(m[:, :, 2] - observed[:, None, 2])
                ).mean(1),
                "match": (m[:, :, 3] - original[:, :, 3]).mean(1),
                "variety": (original[:, 1:, 4] - m[:, 1:, 4]).mean(1),
            }.items()
        }
    np.savez_compressed(folder / f"{name}.npz", features=z, metrics=m, ids=ids, over=np.array(outside))
    base.write(report, dest)
    print(json.dumps(report), flush=True)


if __name__ == "__main__":
    cmd = argparse.ArgumentParser()
    cmd.add_argument("folder")
    cmd.add_argument("--steps", type=int, default=24)
    cmd.add_argument("--draws", type=int, default=4, choices=(2, 4, 6, 8))
    cmd.add_argument("--lock", type=float, choices=(0.0, 0.25, 0.5), default=0.0)
    cmd.add_argument("--limit", type=int, default=1232)
    args = cmd.parse_args()
    if not 1 <= args.steps <= 128 or not 1 <= args.limit <= 1232:
        raise ValueError("Invalid probe")
    with base.awake(True), threadpool_limits(limits=2):
        run(ROOT / args.folder, args.steps, args.draws, args.lock, args.limit)
