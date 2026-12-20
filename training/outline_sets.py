"""Learned choice with joint within-request diversity for 3/6/9 inventories.

Inputs at draw time are one embedding or a blank control. All groups share
the same conditional draws. Every selected alternative counts for accuracy;
no best-of-set against the reference. Research only, no API calls or images.
"""

from training import utility_review as prev
from training.utility_review import (
    u,
    base,
    m,
    ar,
    previous,
    first,
    torch,
    np,
    sha256,
    json,
    digest,
    SEEDS,
    group,
    differences,
)
from time import monotonic
from collections import defaultdict
import argparse

ROOT = m.data.ROOT / "multiple-v1"
DEV = ROOT / "dev.json"
HELD = ROOT / "paired.json"
SIZES = (3, 6, 9)
METHODS = ("random", "central", "likely", "varied")
DISTANCE = 0.26
METRICS = previous.NAMES + ("averageDistance", "minimumDistance", "repeat", "radius")
TRIALS = ar.REPEATS


def signature():
    return dict(model=prev.signature(), evidence=digest(prev.DEV), choices=digest(__file__))


def select(bag, score, similarity):
    """Deterministic greedy order, one slot per draw at most."""
    n, k, _ = bag.shape
    row = torch.arange(n, device=bag.device)
    chosen = []
    distance = torch.ones_like(score)
    occupied = torch.zeros_like(score, dtype=torch.bool)
    for _ in range(max(SIZES)):
        pick = (score + DISTANCE * distance).masked_fill(occupied, -torch.inf).argmax(1)
        occupied[row, pick] = True
        distance = distance.minimum(1 - similarity[row, pick])
        chosen.append(pick)
    return torch.stack(chosen, -1)


def options(bag, value):
    pair = u.agreement(bag[:, :, None], bag[:, None])
    pair = (bag[:, :, None] == bag[:, None]).all(-1).float().maximum(pair)
    limit = max(SIZES)
    return torch.stack(
        (
            torch.arange(limit, device=bag.device).expand(len(bag), limit),
            (pair.sum(-1) - 1).argsort(-1, descending=True)[:, :limit],
            value.argsort(-1, descending=True)[:, :limit],
            select(bag, value, pair),
        ),
        dim=1,
    )


@torch.inference_mode()
def propose(models, text, mode, z):
    if text.ndim != 2 or text.shape[1] != m.D or z.shape[0] != len(SEEDS) or z.shape[1] != len(text):
        raise ValueError("Expected one text and three proposal generators")
    if u.CANDIDATES % len(SEEDS) != 0:
        raise ValueError("Split proposals equally")
    out = []
    for i in range(0, len(text), 192):
        m.data.stop()
        x = text[i : i + 192]
        generated = []
        judges = []
        for j, s in enumerate(SEEDS):
            net, judge = models[mode, s]
            noise = z[j, i : i + len(x), : u.CANDIDATES // len(SEEDS)]
            generated.append(u.pool(net, x, noise))
            judges.append(judge)
        bag = torch.stack(generated, 2).flatten(1, 2)
        value = torch.stack([judge.score(x, bag) for judge in judges]).mean(0)
        if not torch.isfinite(value).all():
            raise ValueError("Nonfinite utility")
        indices = options(bag, value)
        row = torch.arange(len(x), device=x.device)
        out.append(bag[row[:, None, None], indices])
    return torch.cat(out)


def metrics(pred, true, size):
    """Evaluate every member. Diversity inside one prompt uses no target."""
    x = pred[:, :, :size]
    quality = m.metrics(x, true[:, None, None, :]).mean(2)
    a, b = torch.triu_indices(size, size, offset=1, device=x.device)
    p, q = x[:, :, a], x[:, :, b]
    d = 1 - u.agreement(p, q)
    same = (p == q).all(-1)
    d = d.masked_fill(same, 0)
    return torch.cat(
        (
            quality,
            d.mean(-1, keepdim=True),
            d.amin(-1, keepdim=True),
            same.any(-1, keepdim=True),
            d.amax(-1, keepdim=True),
        ),
        dim=-1,
    )


def path(part, mode, ctrl, j):
    return ROOT / f"{part}-{mode}-{ctrl}-{j}.npz"


def decide(part):
    if part == "valid":
        return {}
    if part != "test":
        raise ValueError(part)
    from training import outline_review

    dev = json.loads(DEV.read_bytes())
    if not dev["eligible"] or dev["signature"] != signature() or not outline_review.ready():
        raise ValueError("No locked decision")
    return dev


def fetch(models, mode, ctrl, j, text, z, apps, sel, part, stamp):
    dest = path(part, mode, ctrl, j)
    if dest.exists():
        with np.load(dest, allow_pickle=False) as r:
            if (
                r["signature"].item() != stamp
                or not np.array_equal(r["ids"], sel)
                or not np.array_equal(r["apps"], apps)
            ):
                raise ValueError("Invalid subset")
            return torch.tensor(r["y"].astype(np.int64), device=text.device)
    y = propose(models, text, mode, z)
    tmp = dest.with_suffix(".working")
    with tmp.open("wb") as f:
        np.savez_compressed(f, signature=stamp, ids=sel, apps=apps, y=y.cpu().numpy().astype("u1"))
    tmp.replace(dest)
    return y


def evaluate(apps, results, related, nn, ok):
    seen = np.sum(ok, 0)
    mask = seen > 0
    analysis = {}
    for size in SIZES:
        by_mode = {}
        for k, v in results.items():
            if k[2] != size:
                continue
            mean = np.mean(v, axis=0)
            for j, name in enumerate(METHODS):
                by_mode[k[0], k[1], name] = group(apps, mean[:, j])
        details = {}
        for mode in ("whole", "short"):

            def at(name):
                return by_mode[mode, "own", name]

            def within(ctrl):
                rows = np.sum(related[mode, ctrl, size], 0) / np.maximum(1, seen[:, None])
                return group(apps, rows, mask)

            own = at("varied")
            diff = {key: differences(own, at(key), METRICS) for key in METHODS[:-1]}
            diff["blank"] = differences(own, by_mode["blank", "own", "varied"], METRICS)
            diff["foreign"] = differences(own, by_mode[mode, "foreign", "varied"], METRICS)
            diff["sibling"] = differences(within("own"), within("sibling"), METRICS)
            diff["nearest"] = differences(own, group(apps, np.mean(nn[mode], 0)))
            report = {k: dict(zip(METRICS, at(k).mean(0).tolist())) for k in METHODS}
            chosen = report["varied"]
            # Retain the earlier floor. Separately require the closest two
            # layouts to be more distinct than sorting on quality alone.
            gate = bool(
                all(
                    diff[key]["countF1"][1] > 0
                    for key in ("nearest", "random", "blank", "foreign", "sibling")
                )
                and chosen["sizeError"] < report["random"]["sizeError"]
                and chosen["averageDistance"] >= 0.5 * report["random"]["averageDistance"]
                and diff["likely"]["minimumDistance"][1] > 0
            )
            details[mode] = dict(summary=report, checks=diff, eligible=gate)
            print(mode, size, gate, np.round(own.mean(0)[[0, 1, 2, 8, 9]], 4), flush=True)
        analysis[str(size)] = details
    return analysis


@torch.inference_mode()
def run(part):
    start = monotonic()
    dev = decide(part)
    dest = DEV if not dev else HELD
    if dest.exists():
        raise ValueError("Already reviewed")
    ROOT.mkdir(parents=True, exist_ok=True)
    device = base.select_device()
    torch.set_float32_matmul_precision("highest")
    models, weights = prev.load(device)
    if dev and weights != dev["weights"]:
        raise ValueError("Weights changed")
    x, ids, apps, true = first.inputs(part, device)
    prev.reject_overlap(apps, part)
    a, b, _, labels = first.inputs("train", device)
    lens = ar.lengths(part, ids)
    results = defaultdict(list)
    related = defaultdict(list)
    nearest = defaultdict(list)
    validity = []
    files = {}
    src = (signature(), weights, digest(m.data.ROWS / f"{part}.npz"))
    for j in range(TRIALS):
        selected, ok, _ = previous.matched(ids, apps, lens, j)
        validity.append(ok)
        z = prev.seeds(len(ids), j, device)
        for mode in m.INPUTS:
            for ctrl, sel in selected.items():
                if mode == "blank" and ctrl != "own":
                    continue
                text = m.caption(x, sel, mode)
                if mode != "blank" and ctrl == "own":
                    near = previous.neighbor(a, b, labels, text, mode, device)
                    nearest[mode].append(m.metrics(near, true).cpu().numpy())
                stamp = sha256(json.dumps((src, j, mode, ctrl), sort_keys=True).encode()).hexdigest()
                y = fetch(models, mode, ctrl, j, text, z, apps, sel, part, stamp)
                filename = path(part, mode, ctrl, j)
                files[filename.name] = digest(filename)
                for size in SIZES:
                    values = metrics(y, true, size).cpu().numpy()
                    if not np.isfinite(values).all():
                        raise ValueError("Missing measurements")
                    if ctrl != "sibling":
                        results[mode, ctrl, size].append(values)
                    if mode != "blank" and ctrl in ("own", "sibling"):
                        related[mode, ctrl, size].append(
                            values[:, METHODS.index("varied")] * ok[:, None]
                        )
            print(part, j, mode, round(monotonic() - start, 1), flush=True)
    outcome = evaluate(apps, results, related, nearest, validity)
    success = all(info["eligible"] for modes in outcome.values() for info in modes.values())
    base.write(
        dict(
            part=part,
            n=len(apps),
            groups=len(set(apps)),
            signature=signature(),
            weights=weights,
            outputs=files,
            comparisons=outcome,
            eligible=success,
        ),
        dest,
    )
    print("eligible", success)


if __name__ == "__main__":
    cli = argparse.ArgumentParser()
    cli.add_argument("part", choices=("valid", "test"))
    with base.awake(True):
        run(cli.parse_args().part)
