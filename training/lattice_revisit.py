"""Redraw one conflicting element at a time with a frozen placement generator.

Every proposed coordinate comes from that network, including in the control.
Never use correctness labels, the target geometry or a template at inference.
"""

from training import lattice_rank as ranking, lattice_sample as draw, lattice_rhythm as rhythm
from training.lattice_rank import torch, np, base, data, brief, digest, json, d, SEEDS
from training.lattice_sample import fit, metrics, group, TRIALS
from time import monotonic

OUT = d.OUT / "revision"
RULES = ("likelihood", "learned")
MAX_STEPS = 28
PROPOSALS = 24
BATCH = 192
ALL_METRICS = metrics.COLUMNS + rhythm.COLUMNS


def risk(role, other, box, ref):
    """Severity against each neighbor. Same kind plus identical coordinates
    is a hard conflict. Distinguish intersections of thin foreground pieces
    from containment in a card. Intentionally nested objects are ambiguous.
    """
    v = box.float()
    z = ref.float()
    same = role == other
    exact = same & (v == z).all(-1)
    width = (v[..., 1::2].minimum(z[..., 1::2]) - v[..., ::2].maximum(z[..., ::2])).clamp_min(0)
    area = width.prod(-1)
    m1 = (v[..., 1::2] - v[..., ::2]).prod(-1)
    m2 = (z[..., 1::2] - z[..., ::2]).prod(-1)
    small = m1.minimum(m2)

    def atom(x):
        return (x == 1) | (x == 2) | ((x >= 6) & (x <= 10))

    partial = (area * 4 > small) & (area * 20 < small * 19)
    narrow = atom(role) & atom(other) & partial
    nested = atom(role) & same & (area * 20 >= small * 19)
    both = (role > 0) & (other > 0)
    return torch.stack([exact & both, narrow & both, nested & both], dim=-1).long()


def select_conflict(tags, rect, rng):
    # First compare counts of exact conflicts, then of partial overlaps.
    # Shuffle ties deterministically without using an input screen ID.
    r = risk(tags[:, :, None], tags[:, None, :], rect[:, :, None, :], rect[:, None, :, :])
    eye = torch.eye(tags.shape[1], device=tags.device, dtype=torch.bool)
    r = r.masked_fill(eye[None, :, :, None], 0)
    cost = r.sum(2)
    severe = cost[:, :, 0] * (tags.size(1) + 1) + cost[:, :, 1]
    offset = torch.rand(severe.shape, device=tags.device, generator=rng)
    ix = (severe + offset).argmax(1)
    return ix, severe.amax(1) > 0


def choose(new, old, scores):
    # The current box is admissible by default. Changing it must strictly
    # reduce conflict counts, without manufacturing extra full containment.
    improve = (new[:, :, 0] < old[:, 0, None]) | (
        (new[:, :, 0] == old[:, 0, None]) & (new[:, :, 1] < old[:, 1, None])
    )
    valid = improve & (new[:, :, 1] <= old[:, 1, None]) & (new[:, :, 2] <= old[:, 2, None])
    left = new[:, :, 0].masked_fill(~valid, torch.iinfo(new.dtype).max)
    valid = valid & (left == left.amin(1, keepdim=True))
    mid = new[:, :, 1].masked_fill(~valid, torch.iinfo(new.dtype).max)
    valid = valid & (mid == mid.amin(1, keepdim=True))
    pick = scores.masked_fill(~valid, -torch.inf).argmax(1)
    return pick, valid.any(1)


@torch.inference_mode()
def revise(net, scorer, words, counts, raw, seed):
    n, width = raw.shape[:2]
    if net.training or (scorer is not None and scorer.training):
        raise ValueError("Unfrozen model")
    if not width:
        return raw.clone()
    tags, ordinal = d.geom.slots.describe(counts, width)
    if not torch.equal(tags, raw[:, :, 0]):
        raise ValueError("Role ordering changed")
    device = tags.device
    rows = torch.arange(n, device=device)
    rng = torch.Generator(device=device).manual_seed(seed)
    rect = raw[:, :, 1:].clone()
    for _ in range(MAX_STEPS):
        tag = tags[rows]
        body = rect[rows]
        index, required = select_conflict(tag, body, rng)
        rows = rows[required]
        if not len(rows):
            break
        index = index[required]
        tag = tag[required]
        body = body[required]
        kind = tags[rows, index]
        live = (tag > 0) & (torch.arange(width, device=device) != index[:, None])
        with torch.autocast("cuda", enabled=device.type == "cuda", dtype=torch.bfloat16):
            h = d.hidden(net, words[rows], counts[rows], tag, ordinal[rows], body, live, index)
            pool, logp = d.propose(net, h, rng, PROPOSALS, temp=1.06)
            score = logp if scorer is None else scorer(words[rows], kind, tag, body, live, pool)

        def compare(candidate):
            z = risk(kind[:, None, None], tag[:, None, :], candidate[:, :, None], body[:, None])
            return (z * live[:, None, :, None]).sum(2)

        current = compare(rect[rows, index][:, None])[:, 0]
        plan = compare(pool)
        best, take = choose(plan, current, score)
        result = pool[torch.arange(len(rows), device=device), best]
        rect[rows[take], index[take]] = result[take]
    return torch.cat([tags[..., None], rect], dim=-1)


def apply(net, scorer, words, y, before, seed):
    sizes = y.sum(1)
    out = before.copy()
    device = words.device
    for j, (ix, w) in enumerate(base.m.batches(BATCH, sizes, None)):
        data.stop()
        if not w:
            continue
        raw = torch.tensor(before[ix, :w], device=device, dtype=torch.long)
        labels = torch.tensor(y[ix], device=device, dtype=torch.long)
        z = revise(net, scorer, words[ix], labels, raw, seed * 1397 + j)
        out[ix, :w] = z.cpu().numpy()
    if not np.array_equal(brief.inventory(out), y):
        raise ValueError("Repair deleted elements")
    return out


def schemes(mode):
    if mode == "blank":
        return ("own",)
    return ("own", "fixed", "wrong-place", "likely", "sibling", "foreign")


def path(mode, seed, scheme, rule):
    return OUT / f"{mode}-{seed}-{scheme}-{rule}.npz"


def signature():
    return dict(
        sample=draw.signature(),
        fit=digest(ranking.__file__),
        rank=digest(d.__file__),
        replacement=digest(__file__),
        repetition=digest(rhythm.__file__),
    )


def measure(after, gold, known):
    return np.concatenate([metrics.evaluate(after, gold, known), rhythm.evaluate(after)], 1)


def read(file, stamp, groups):
    with np.load(file, allow_pickle=False) as z:
        if z["stamp"].item() != stamp or not np.array_equal(groups, z["groups"]):
            raise ValueError("Changed result")
        table = z["scores"]
        pred = z["pred"]
        if (
            table.shape != (len(groups), TRIALS, len(ALL_METRICS))
            or not np.isfinite(table).all()
            or pred.shape[:2] != (len(groups), TRIALS)
        ):
            raise ValueError("Bad sample")
        return table, pred


def token(mode, seed, scheme, rule, parent, critic, plans):
    return draw.prev.fingerprint(
        signature(), [mode, seed, scheme, rule, parent["sha"], critic["sha"]], plans["outputs"]
    )


def run():
    OUT.mkdir(parents=True, exist_ok=True)
    device = base.select_device()
    plans, source, selected, valid = draw.context(device)
    _, _, apps, gold, _, _, known = source
    truth = np.repeat(gold, TRIALS, axis=0)
    for seed in SEEDS:
        for mode in fit.MODES:
            net, parent = fit.read("masked", mode, seed, device)
            evaluator, record = ranking.read(parent, mode, seed, device)
            for scheme in schemes(mode):
                data.stop()
                labels, words = draw.plan(plans, source, selected, scheme, mode, seed)
                if scheme in draw.experiments(mode, "masked"):
                    f = draw.dest("masked", mode, seed, scheme)
                    stamp = draw.manifest("masked", mode, seed, scheme, parent, plans)
                    _, cached = draw.read(f, stamp, apps)
                    before = cached.reshape(len(labels), cached.shape[2], 5)
                else:
                    before = draw.predict(net, words, labels, SEEDS.index(seed))
                for rule in RULES if scheme == "own" else ("learned",):
                    dest = path(mode, seed, scheme, rule)
                    stamp = token(mode, seed, scheme, rule, parent, record, plans)
                    if dest.exists():
                        read(dest, stamp, apps)
                        continue
                    start = monotonic()
                    out = apply(
                        net, evaluator if rule == "learned" else None, words, labels, before, seed
                    )
                    table = measure(out, truth, known).reshape(len(apps), TRIALS, -1)
                    tmp = dest.with_suffix(".tmp")
                    with tmp.open("wb") as f:
                        np.savez_compressed(
                            f,
                            scores=table,
                            groups=apps,
                            stamp=stamp,
                            pred=out.reshape(len(apps), TRIALS, out.shape[1], 5),
                        )
                    tmp.replace(dest)
                    mean = group(apps, table.mean(1), valid if scheme == "sibling" else None).mean(0)
                    print(
                        mode,
                        seed,
                        scheme,
                        rule,
                        "IoU,partial,duplicate,aligned",
                        np.round(mean[[2, 5, 6, 7]], 6),
                        "sec",
                        round(monotonic() - start, 1),
                        flush=True,
                    )


if __name__ == "__main__":
    with base.awake(True):
        run()
