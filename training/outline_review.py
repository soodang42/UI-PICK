"""Evaluate all nine generated numerical layouts rather than their best member.

Score only after prediction. Compare against copying the layout of the
closest training caption, the earlier sequential model, and text controls.
Raw layouts and all individual predictions stay in private research caches.
"""

from training import outline_sample as draw
from training.outline_sample import (
    fit,
    policy,
    base,
    data,
    torch,
    np,
    metrics,
    json,
    digest,
    ar,
    group,
    previous,
    SEEDS,
)
import argparse

NAMES = metrics.COLUMNS
PAIR = ("meanAreaDistance", "minimumAreaDistance", "minimumCountDistance", "exactPair")
FINAL = draw.OUT / "paired.json"


def source_lock():
    return dict(draw=draw.signature(), evaluation=digest(__file__))


def ready():
    if not draw.HELD.is_file():
        return False
    record = json.loads(draw.HELD.read_bytes())
    if not record["eligible"] or record["signature"] != source_lock():
        return False
    for seed in SEEDS:
        for mode in fit.MODES:
            file = fit.path(mode, seed) / "model.safetensors"
            if record["weights"].get(f"{mode}-{seed}") != digest(file):
                return False
    return True


def earlier(mode, part, source, device):
    rows = []
    for seed in SEEDS:
        name = previous.previous.location(mode, 192, 4, 30, seed).name
        if not (ar.OUT / f"{part}-{name}-own.npz").is_file():
            raise FileNotFoundError("Missing AR baseline")
        values, _ = ar.trial(mode, seed, part, source, device)
        rows.append(values[:, draw.CAPTION])
    return np.mean(rows, 0)


@torch.inference_mode()
def nearest(mode, source, device):
    _, ids, _, rect, text, _, known = source
    x, idx, _, boxes = data.load("train")
    j = int(mode == "short")
    bank = idx[:, :, j]
    where = np.broadcast_to(np.arange(len(idx))[:, None], bank.shape)
    ids0, at = np.unique(bank[bank >= 0], return_index=True)
    rows = where[bank >= 0][at]
    reference = torch.as_tensor(x[ids0], device=device, dtype=torch.float32)
    words = previous.previous.caption(ids, ar.seedset(draw.CAPTION)[0])
    query = text[words[:, j]].float()
    chosen = []
    for batch in query.split(128):
        data.stop()
        chosen.append((batch @ reference.T).argmax(1).cpu().numpy())
    matched = boxes[rows[np.concatenate(chosen)]]
    return metrics.evaluate(matched, rect, known)


def spread(pred, other):
    # A pair of empty proposals has zero diversity. With just one empty
    # proposal, spatial similarity is zero. Empty rates are always reported.
    p = pred[:, :, 0].any(1)
    q = other[:, :, 0].any(1)
    overlap = np.zeros((len(p), 2))
    overlap[~(p | q)] = 1.0
    eq = np.all(pred == other, axis=(1, 2))
    on = p & q
    if on.any():
        result = metrics.evaluate(pred[on], other[on], set())
        overlap[on] = result[:, [0, 2]]
        eq[on] = result[:, 11].astype(bool)
    return 1 - overlap[:, 0], 1 - overlap[:, 1], eq


def distances(raw):
    d = []
    out = {}
    for stop in range(1, draw.NSLOTS):
        for other in range(stop):
            data.stop()
            d.append(spread(raw[:, other], raw[:, stop]))
        if stop + 1 in policy.SIZES:
            count, area, exact = np.stack(d).transpose(1, 0, 2)
            out[stop + 1] = np.stack([area.mean(0), area.min(0), count.min(0), exact.max(0)], axis=1)
    return out


def values(apps, part, mode, scheme, fixed, weights, mask):
    rows, layouts = [], []
    for seed in SEEDS:
        file = draw.cache(part, mode, seed, scheme)
        token = draw.fingerprint(fixed, (mode, seed, scheme), weights[f"{mode}-{seed}"])
        measures, valid, pred = draw.read(file, token, apps)
        if not np.array_equal(mask, valid) or pred.shape[:2] != (len(apps), draw.PER):
            raise ValueError("Screens changed")
        rows.append(measures)
        layouts.append(pred)
    scores = np.stack(rows, 2).reshape(len(apps), draw.NSLOTS, len(NAMES))
    sets = {}
    if scheme in ("own", "likely", "random"):
        w = max(a.shape[2] for a in layouts)
        padded = [np.pad(p, ((0, 0), (0, 0), (0, w - p.shape[2]), (0, 0))) for p in layouts]
        output = np.stack(padded, 2).reshape(len(apps), draw.NSLOTS, w, 5)
        sets = distances(output)
    return scores, sets


def report(matrix, labels=NAMES):
    return dict(zip(labels, matrix.mean(0).tolist()))


def run(part):
    final = part == "test"
    dest = FINAL if final else draw.HELD
    if dest.exists():
        raise ValueError("Already reviewed")
    plans = draw.decision(part)
    fixed = draw.context(part, plans)
    device = base.select_device()
    torch.set_float32_matmul_precision("highest")
    source = ar.inputs(part, device)
    _, ids, apps, _, _, lens, _ = source
    policy.prev.reject_overlap(apps, part)
    _, valid, _ = previous.matched(ids, apps, lens, draw.CAPTION)
    weights = {}
    for seed in SEEDS:
        for mode in fit.MODES:
            _, config = fit.read(mode, seed, "cpu")
            weights[f"{mode}-{seed}"] = config["hash"]
    summary = {}
    pairwise = {}
    gate = {}
    blank, _ = values(apps, part, "blank", "own", fixed, weights, valid)
    for mode in ("whole", "short"):
        z = {}
        dis = {}
        for scheme in draw.methods(mode):
            z[scheme], dis[scheme] = values(apps, part, mode, scheme, fixed, weights, valid)
            print(mode, scheme, group(apps, z[scheme].mean(1)).mean(0)[:7].round(5), flush=True)
        alt = nearest(mode, source, device)
        past = earlier(mode, part, source, device)
        for size in policy.SIZES:

            def avg(v, mask=None):
                return group(apps, v[:, :size].mean(1), mask)

            key = f"{mode}-{size}"
            main = avg(z["own"])
            refs = {k: avg(v) for k, v in z.items() if k not in ("own", "sibling")}
            refs.update(blank=avg(blank), nearest=group(apps, alt))
            delta = {k: previous.differences(main, v, NAMES) for k, v in refs.items()}
            delta["sequential"] = previous.differences(main, group(apps, past), NAMES[:5])
            delta["sibling"] = previous.differences(
                avg(z["own"], valid), avg(z["sibling"], valid), NAMES
            )
            detail = {k: group(apps, d[size]) for k, d in dis.items() if d}
            comp = {
                k: previous.differences(detail["own"], v, PAIR) for k, v in detail.items() if k != "own"
            }
            summary[key] = dict(
                own=report(main),
                refs={k: report(zs) for k, zs in refs.items()},
                previous=report(group(apps, past), NAMES[:5]),
                differences=delta,
            )
            pairwise[key] = dict(
                absolute={k: report(v, PAIR) for k, v in detail.items()}, differences=comp
            )
            # Research confirmation only. A copied proposal is not a valid
            # deployable baseline, but its proximity sets a demanding target.
            gate[key] = bool(
                all(
                    delta[k]["areaIoUF1"][1] > 0
                    for k in ("foreign", "blank", "sequential", "sibling", "nearest", "random")
                )
                and delta["sequential"]["overlap50F1"][1] > 0
                and delta["place-foreign"]["areaIoUF1"][1] > 0
                and comp["likely"]["minimumAreaDistance"][1] > 0
            )
            print(
                key,
                np.round(main.mean(0)[:4], 5),
                np.round(refs["nearest"].mean(0)[:4], 5),
                np.round(detail["own"].mean(0), 5),
                gate[key],
                flush=True,
            )
    eligible = bool(all(gate.values()) and plans["eligible"])
    base.write(
        dict(
            part=part,
            n=len(apps),
            groups=len(set(apps)),
            sibling=int(valid.sum()),
            eligible=eligible,
            weights=weights,
            signature=source_lock(),
            checks=gate,
            results=summary,
            pairs=pairwise,
        ),
        dest,
    )
    print("eligible", eligible, flush=True)


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("part", choices=("valid", "test"))
    with base.awake(True):
        run(parser.parse_args().part)
