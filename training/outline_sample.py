"""End-to-end numerical predictions. Draw w/o target count, role or rectangle."""

from training import outline_fit as fit, outline_sets as policy, outline_metrics as metrics
from training.outline_fit import data, brief, m, base, torch, np, json, sha256, SEEDS, ROOT
from training.utility_review import previous, ar, group, digest
from time import monotonic
import argparse

SCHEMES = ("own", "foreign", "place-foreign", "sibling", "random", "likely")
CAPTION = 0
NSLOTS = max(policy.SIZES)
PER = NSLOTS // len(SEEDS)
STEPS = 24
BATCH = 192
OUT = ROOT / "draws-v2"
HELD = OUT / "decision.json"


def methods(mode):
    return SCHEMES if mode != "blank" else ("own",)


def signature():
    return dict(
        fit=fit.code(),
        policy=policy.signature(),
        sampling=digest(__file__),
        metrics=digest(metrics.__file__),
        dev=digest(policy.DEV),
        ar=digest(ar.__file__),
    )


def decision(part):
    dev = json.loads(policy.DEV.read_bytes())
    if dev["signature"] != policy.signature():
        raise ValueError("Policy study changed")
    if part == "valid":
        return dev
    if part != "test":
        raise ValueError(part)
    from training import outline_review

    if not outline_review.ready():
        raise ValueError("No locked test")
    record = json.loads(policy.HELD.read_bytes())
    if record["signature"] != dev["signature"] or record["weights"] != dev["weights"]:
        raise ValueError("Policy changed")
    return record


def chosen(part, mode, j, ctrl, index, plans):
    path = policy.path(part, mode, ctrl, j)
    if digest(path) != plans["outputs"][path.name]:
        raise ValueError("Data changed")
    with np.load(path, allow_pickle=False) as z:
        return z["ids"], z["apps"], z["y"][:, :, index :: len(SEEDS)].astype(np.int64)


def valid_counts(counts):
    if counts.ndim != 2 or counts.shape[1] != brief.LABELS or counts.dtype.kind not in "iu":
        raise ValueError("Counts are integers")
    if np.any(counts < 0) or np.any(counts > data.CAP):
        raise ValueError("Count outside decoder vocabulary")


def seeds(j, index):
    return 819431 + index * 10091 + 141 * j


def noise(seed, n, w, device):
    # Make the initial 96 noise slots invariant to the maximum generated
    # length elsewhere in this batch, even when adding more columns.
    rng = torch.Generator(device=device).manual_seed(seed)
    z = torch.randn(n, data.CAP, 4, generator=rng, device=device)
    if w <= data.CAP:
        return z[:, :w]
    return torch.cat((z, torch.randn(n, w - data.CAP, 4, generator=rng, device=device)), dim=1)


@torch.inference_mode()
def synthesize(model, text, counts, seed):
    valid_counts(counts)
    if text.shape != (len(counts), brief.D) or not torch.isfinite(text).all():
        raise ValueError("Caption mismatch")
    lens = counts.sum(1)
    n, w = len(counts), int(lens.max())
    device = text.device
    random = noise(seed, n, w, device)
    out = np.zeros((n, w, 5), dtype=np.uint8)
    y = torch.as_tensor(counts, dtype=torch.long, device=device)
    # Bucketing uses only predicted lengths. Each sequence has exactly its
    # sampled inventory; no correction, deduplication or geometry lookup.
    for ix, width in base.m.batches(BATCH, lens, None):
        data.stop()
        if width:
            guess = m.draw(model, y[ix], text[ix], random[ix, :width], STEPS)
            out[ix, :width] = guess.cpu().numpy().astype(np.uint8)
    if w and not np.array_equal(brief.inventory(out), counts):
        raise ValueError("An element was lost")
    return out


def cache(part, mode, seed, scheme):
    return OUT / f"{part}-{mode}-{seed}-{scheme}.npz"


def fingerprint(fixed, config, stamp):
    return sha256(json.dumps([fixed, config, stamp], sort_keys=True).encode()).hexdigest()


def context(part, plans):
    return dict(
        run=signature(), part=part, rows=digest(data.ROWS / f"{part}.npz"), predictions=plans["outputs"]
    )


def read(file, token, groups):
    with np.load(file, allow_pickle=False) as saved:
        if saved["token"].item() != token or not np.array_equal(groups, saved["groups"]):
            raise ValueError("Source changed")
        score = saved["score"]
        if score.shape != (len(groups), PER, len(metrics.COLUMNS)) or not np.isfinite(score).all():
            raise ValueError("Missing metrics")
        return score, saved["valid"], saved["prediction"]


def trial(part, mode, seed, model, stamp, source, plans, fixed, selected, valid):
    begin = monotonic()
    _, ids, apps, gold, text, lens, known = source
    index = SEEDS.index(seed)
    for scheme in methods(mode):
        name = cache(part, mode, seed, scheme)
        token = fingerprint(fixed, (mode, seed, scheme), stamp)
        if name.exists():
            read(name, token, apps)
            continue
        data.stop()
        ctrl = scheme if scheme in ("foreign", "sibling") else "own"
        chosen_ids, groups, counts = chosen(part, mode, CAPTION, ctrl, index, plans)
        if not np.array_equal(chosen_ids, selected[ctrl]) or not np.array_equal(groups, apps):
            raise ValueError("Input mismatch")
        # Reuse exactly the same counts and random numbers to measure
        # the incremental effect of wording only on placement.
        which = selected["foreign"] if scheme == "place-foreign" else chosen_ids
        words = brief.caption(text, which, mode).repeat_interleave(PER, dim=0)
        policy_idx = policy.METHODS.index(scheme if scheme in ("random", "likely") else "varied")
        desired = counts[:, policy_idx].reshape(-1, brief.LABELS)
        pred = synthesize(model, words, desired, seeds(CAPTION, index))
        scores = metrics.evaluate(pred, np.repeat(gold, PER, axis=0), known)
        tmp = name.with_suffix(".tmp")
        rows = scores.reshape(len(apps), PER, -1)
        with tmp.open("wb") as f:
            np.savez_compressed(
                f,
                score=rows,
                groups=apps,
                token=token,
                valid=valid,
                prediction=pred.reshape(len(apps), PER, pred.shape[1], 5),
            )
        tmp.replace(name)
        print(
            mode,
            seed,
            scheme,
            group(apps, rows.mean(1)[:, :4]).mean(0).round(4).tolist(),
            round(monotonic() - begin, 1),
            flush=True,
        )


def run(part, n):
    plans = decision(part)
    if part == "test" and n != len(SEEDS):
        raise ValueError("Must include all models")
    OUT.mkdir(parents=True, exist_ok=True)
    device = base.select_device()
    torch.set_float32_matmul_precision("high")
    source = ar.inputs(part, device)
    policy.prev.reject_overlap(source[2], part)
    fixed = context(part, plans)
    selected, valid, _ = previous.matched(source[1], source[2], source[5], CAPTION)
    for seed in SEEDS[:n]:
        for mode in fit.MODES:
            data.stop()
            net, record = fit.read(mode, seed, device)
            if (
                part == "test"
                and record["hash"] != json.loads(HELD.read_bytes())["weights"][f"{mode}-{seed}"]
            ):
                raise ValueError("Weights changed after development")
            trial(part, mode, seed, net, record["hash"], source, plans, fixed, selected, valid)


if __name__ == "__main__":
    p = argparse.ArgumentParser()
    p.add_argument("part", choices=("valid", "test"))
    p.add_argument("--seeds", type=int, choices=(1, 2, 3), default=3)
    a = p.parse_args()
    with base.awake(True):
        run(a.part, a.seeds)
