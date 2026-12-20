"""Numeric caption-only layout synthesis and paired comparisons.

At inference time the models receive a single embedding or zeros. Neither
the number, position nor type of the elements is known. Missing roles and
unexpected extra roles count against precision/recall and matched overlap.
"""

from training import purpose_fit as fit, sequence_audit
from training.purpose_fit import m, np, torch, data, base, sha256
from pathlib import Path
from scipy.optimize import linear_sum_assignment
from threadpoolctl import threadpool_limits
import argparse

REPEATS = 4
TEMP = 1.0
GUARD = data.CAP + 1
COLUMNS = (
    "inventoryF1",
    "categoryF1",
    "areaIoUF1",
    "overlap50F1",
    "absoluteCountError",
    "partial",
    "duplicate",
    "aligned",
    "tooFew",
    "censored",
    "copyTrain",
    "copyTarget",
)
OUT = fit.OUT / "generation-v1"


def fingerprint(rects):
    live = np.asarray(rects)[np.asarray(rects)[:, 0] > 0]
    if not len(live):
        return b""
    return np.asarray(sorted(map(tuple, live)), dtype="u1").tobytes()


def distance(first, second):
    """One-to-one, same-label partial match. Unmatched roles contribute zero."""
    u = np.asarray(first, dtype=np.float64)
    v = np.asarray(second, dtype=np.float64)
    if not len(v):
        raise ValueError("Need a valid reference")
    if not len(u):
        return (0.0, 0.0, 0.0, 0.0)
    a = np.bincount(u[:, 0].astype(int), minlength=m.DIM)
    b = np.bincount(v[:, 0].astype(int), minlength=m.DIM)
    factor = 2 / (len(u) + len(v))
    f = factor * np.minimum(a, b).sum()
    g = 2 * ((a > 0) & (b > 0)).sum() / ((a > 0).sum() + (b > 0).sum())
    low = u[:, None, 1::2]
    high = u[:, None, 2::2]
    l = v[None, :, 1::2]
    h = v[None, :, 2::2]
    common = (np.minimum(high, h) - np.maximum(low, l)).clip(min=0).prod(-1)
    union = (high - low).prod(-1) + (h - l).prod(-1) - common
    if not (np.all(high > low) and np.all(h > l)):
        raise ValueError("Degenerate numeric layout")
    matrix = np.where(u[:, None, 0] == v[None, :, 0], common / union, 0.0)
    i, j = linear_sum_assignment(matrix, maximize=True)
    threshold = (matrix >= 0.5).astype(float)
    ii, jj = linear_sum_assignment(threshold, maximize=True)
    return f, g, matrix[i, j].sum() * factor, threshold[ii, jj].sum() * factor


def evaluate(output, gold, known):
    result = []
    for generated, reference in zip(output, gold, strict=True):
        limited = generated[-1, 0] != 0
        pred = generated[generated[:, 0] > 0]
        truth = reference[reference[:, 0] > 0]
        stats = sequence_audit.summarize([tuple(int(v) for v in x) for x in pred])
        key = fingerprint(pred)
        result.append(
            (
                *distance(pred, truth),
                abs(len(pred) - len(truth)),
                stats[3],
                stats[2] > 0,
                stats[4],
                len(pred) < 3,
                limited,
                key in known,
                key == fingerprint(truth),
            )
        )
    values = np.asarray(result, dtype=np.float64)
    if values.shape != (len(gold), len(COLUMNS)) or not np.isfinite(values).all():
        raise ValueError("Incomplete measurement")
    return values


def lengths(part, ids):
    # Reconstruct descriptor lengths locally without serializing the text.
    linked, words = data.records()
    idx = np.full(ids.shape, -1, np.int64)
    for j, (_, _, keys) in enumerate(linked[part]):
        idx[j, : len(keys)] = keys
    valid = idx >= 0
    if not np.array_equal(valid, ids >= 0):
        raise ValueError("Mapping changed")
    all_keys, back = np.unique(idx[valid], return_inverse=True)
    if not np.array_equal(back, ids[valid]):
        raise ValueError("Caption identifiers changed")
    return np.asarray([len(words[i]) for i in all_keys])


def controls(selected, apps, sizes, seed):
    """A different short summary from another app, matched on both text lengths.

    Match with replacement. Never use geometry, element counts or their text.
    """
    rng = np.random.default_rng(seed)
    lens = sizes[selected]
    out = []
    for i, row in enumerate(lens):
        cost = np.abs(lens - row).sum(1)
        allowed = (apps != apps[i]) & (selected != selected[i]).all(1)
        if not np.any(allowed):
            raise ValueError("Need more applications and distinct captions")
        best = allowed & (cost == cost[allowed].min())
        out.append(rng.choice(np.flatnonzero(best)))
    return np.asarray(out)


@torch.inference_mode()
def synthesize(net, flags, seed):
    # Same exponential noise for each screen, position and field across all
    # conditions, including when the compared sequences end at different steps.
    rng = torch.Generator(device=flags.device).manual_seed(seed)
    outputs = []
    for start in range(0, len(flags), 256):
        data.stop()
        signal = flags[start : start + 256]
        n = len(signal)
        values = torch.zeros((n, GUARD + 1, 5), device=flags.device, dtype=torch.long)
        values[:, 0, 0] = m.BLANK
        noise = (
            torch.empty((GUARD, n, sum(m.VOCAB)), device=flags.device).exponential_(generator=rng).log_()
        )
        active = torch.arange(n, device=flags.device)
        for step in range(GUARD):
            if not len(active):
                break
            x = values[active, m.window_start(step) : step + 1]
            z = net.context(x, signal[active])[:, -1]
            tokens = []
            for k, (head, obs) in enumerate(zip(net.readout, noise[step, active].split(m.VOCAB, dim=1))):
                logits = head(z) / TEMP - obs
                if k in (1, 3):
                    logits[:, -1] = -torch.inf
                elif k in (2, 4):
                    mask = (
                        torch.arange(logits.shape[-1], device=flags.device)[None] <= tokens[-1][:, None]
                    )
                    logits = logits.masked_fill(mask, -torch.inf)
                j = logits.argmax(-1)
                tokens.append(j)
                if k < 4:
                    z = z + net.next[k](j)
            emitted = torch.stack(tokens, 1)
            values[active, step + 1] = emitted * (emitted[:, 0:1] != 0)
            active = active[emitted[:, 0] != 0]
        outputs.append(values[:, 1:].cpu().numpy().astype(np.uint8))
    return np.concatenate(outputs)


def seedset(j):
    return fit.FIXED + 3307 * j, 62879 + 177 * j, 690149 + j


def trial(method, seed, part, source, device, foreign=False):
    (_, ids, apps, rect, text, lens, known) = source
    loc = fit.location(method, 192, 4, 30, seed)
    net, rec = fit.load(loc, device)
    stamp = sha256(
        str(
            (
                rec["weights"],
                fit.fingerprint(),
                COLUMNS,
                TEMP,
                GUARD,
                REPEATS,
                foreign,
                [seedset(j) for j in range(REPEATS)],
                part,
            )
        ).encode()
    ).hexdigest()
    signature = sha256(stamp.encode())
    for value in (source[0], ids, apps, rect, lens):
        signature.update(str((value.shape, value.dtype)).encode())
        signature.update(np.ascontiguousarray(value).tobytes())
    for geometry in sorted(known):
        signature.update(len(geometry).to_bytes(4, "big"))
        signature.update(geometry)
    for module in (data, fit, m, sequence_audit):
        signature.update(Path(module.__file__).read_bytes())
    signature.update(Path(__file__).read_bytes())
    stamp = signature.hexdigest()
    path = OUT / f"{part}-{loc.name}-{'other' if foreign else 'own'}.npz"
    if path.exists():
        with np.load(path, allow_pickle=False) as saved:
            if saved["source"].item() != stamp or not np.array_equal(saved["apps"], apps):
                raise ValueError("Rebuild incompatible trial")
            return saved["metrics"], stamp
    rows = []
    for j in range(REPEATS):
        data.stop()
        select, perturb, sampler = seedset(j)
        picked = fit.caption(ids, select)
        if foreign:
            picked = picked[controls(picked, apps, lens, perturb)]
        flags = fit.signal(text, picked, method, net.center)
        generated = synthesize(net, flags, sampler)
        scores = evaluate(generated, rect, known)
        rows.append(scores)
        print(
            method,
            seed,
            part,
            "other" if foreign else "own",
            j + 1,
            fit.aggregate(scores, apps).mean(0).round(4)[:5].tolist(),
            flush=True,
        )
    metrics = np.stack(rows, axis=1)
    tmp = path.with_suffix(".tmp")
    with tmp.open("wb") as f:
        np.savez_compressed(f, source=stamp, metrics=metrics, apps=apps)
    tmp.replace(path)
    return metrics, stamp


def inputs(part, device):
    x, ids, apps, rect = data.load(part)
    lens = lengths(part, ids)
    learn = data.load("train")
    known = {fingerprint(v) for v in learn[-1]}
    if len(known) != len(learn[-1]) or any(fingerprint(z) in known for z in rect):
        raise ValueError("Repeated screen")
    return x, ids, apps, rect, torch.as_tensor(x, device=device), lens, known


def run(count):
    device = base.select_device()
    OUT.mkdir(exist_ok=True, parents=True)
    raw = inputs("valid", device)
    for seed in base.SEEDS[:count]:
        for method in fit.METHODS:
            for foreign in (False, True) if method != "blank" else (False,):
                trial(method, seed, "valid", raw, device, foreign)


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--seeds", choices=(1, 2, 3), type=int, default=3)
    with fit.awake(True), threadpool_limits(limits=2):
        run(parser.parse_args().seeds)
