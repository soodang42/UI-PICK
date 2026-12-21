"""End-to-end app-separated development test. Plans are predicted, not known.

Cache only numerical research measurements. Fixed deadlines, no network, no
private app inputs. No final evaluation and no UI artifacts are produced.
"""

from training import lattice_fit as fit, outline_sample as prev, outline_review as old
from training.lattice_fit import torch, np, m, base, brief, data, SEEDS, ROOT, digest, json
from training.outline_sample import previous, metrics, ar, policy, group
from time import monotonic
import argparse

PART = "valid"
OUT = ROOT / "study"
BATCH = 144
TRIALS = 3
STEPS = 12
TEMP = 0.86


def signature():
    return dict(
        fitting=fit.stamp(),
        draw=digest(__file__),
        baseline=prev.signature(),
        geometry=digest(old.__file__),
    )


def experiments(mode, kind):
    if mode == "blank":
        return ("own",)
    if kind == "masked":
        return ("own", "fixed")
    return ("own", "fixed", "wrong-place", "likely", "sibling", "foreign")


def context(device):
    plans = prev.decision(PART)
    source = ar.inputs(PART, device)
    policy.prev.reject_overlap(source[2], PART)
    selected, valid, _ = previous.matched(source[1], source[2], source[5], prev.CAPTION)
    return plans, source, selected, valid


def plan(plans, source, selected, scheme, mode, seed):
    index = SEEDS.index(seed)
    ctrl = scheme if scheme in ("foreign", "sibling") else "own"
    ids, apps, counts = prev.chosen(PART, mode, prev.CAPTION, ctrl, index, plans)
    if not np.array_equal(ids, selected[ctrl]) or not np.array_equal(apps, source[2]):
        raise ValueError("Caption row changed")
    position = policy.METHODS.index("likely" if scheme == "likely" else "varied")
    if scheme == "fixed":
        # All nine draws have the exact same predicted count vector, including
        # across training seeds. No real rectangle or label count is used.
        _, _, first = prev.chosen(PART, mode, prev.CAPTION, ctrl, 0, plans)
        rows = np.repeat(first[:, position, :1, :], TRIALS, axis=1)
    else:
        rows = counts[:, position]
    labels = rows.reshape(len(ids) * TRIALS, brief.LABELS)
    prev.valid_counts(labels)
    caption = selected["foreign"] if scheme == "wrong-place" else ids
    words = brief.caption(source[4], caption, mode).repeat_interleave(TRIALS, dim=0)
    return labels, words


@torch.inference_mode()
def predict(net, words, labels, index, temp=TEMP):
    prev.valid_counts(labels)
    if words.shape != (len(labels), brief.D) or not torch.isfinite(words).all():
        raise ValueError("Bad caption")
    sizes = labels.sum(1)
    out = np.zeros((len(words), int(sizes.max()), 5), dtype=np.uint8)
    y = torch.tensor(labels, dtype=torch.long, device=words.device)
    for j, (ix, w) in enumerate(base.m.batches(BATCH, sizes, None)):
        data.stop()
        if not w:
            continue
        # Width and random numbers depend solely on the sampled roles.
        # Matching role counts use identical noise under changed text.
        rng = 524287 + 39971 * index + 31 * j
        with torch.autocast("cuda", enabled=words.device.type == "cuda", dtype=torch.bfloat16):
            sample = m.draw(net, y[ix], words[ix], w, rng, steps=STEPS, temp=temp)
        out[ix, :w] = sample.cpu().numpy()
    if out.shape[1] and not np.array_equal(brief.inventory(out), labels):
        raise ValueError("Altered role counts")
    return out


def dest(kind, mode, seed, scheme):
    return OUT / f"{kind}-{mode}-{seed}-{scheme}.npz"


def manifest(kind, mode, seed, scheme, doc, plans):
    return prev.fingerprint(signature(), [kind, mode, seed, scheme, doc["sha"]], plans["outputs"])


def read(file, stamp, groups):
    with np.load(file, allow_pickle=False) as z:
        if z["stamp"].item() != stamp or not np.array_equal(groups, z["groups"]):
            raise ValueError("Changed measurements")
        scores = z["scores"]
        pred = z["pred"]
        if (
            scores.shape != (len(groups), TRIALS, len(metrics.COLUMNS))
            or pred.shape[:2] != (len(groups), TRIALS)
            or not np.isfinite(scores).all()
        ):
            raise ValueError("Bad measurement")
        return scores, pred


def run(pilot):
    OUT.mkdir(exist_ok=True, parents=True)
    device = base.select_device()
    plans, source, selected, valid = context(device)
    _, _, apps, gold, _, _, known = source
    for seed in SEEDS[:1] if pilot else SEEDS:
        for mode in fit.MODES:
            for kind in m.KINDS:
                data.stop()
                net, doc = fit.read(kind, mode, seed, device)
                for scheme in experiments(mode, kind):
                    if pilot and scheme not in ("own", "fixed"):
                        continue
                    f = dest(kind, mode, seed, scheme)
                    token = manifest(kind, mode, seed, scheme, doc, plans)
                    if f.exists():
                        read(f, token, apps)
                        continue
                    start = monotonic()
                    y, words = plan(plans, source, selected, scheme, mode, seed)
                    output = predict(net, words, y, SEEDS.index(seed))
                    # Labels enter only here, after all positions were drawn.
                    stats = metrics.evaluate(output, np.repeat(gold, TRIALS, axis=0), known)
                    scores = stats.reshape(len(apps), TRIALS, -1)
                    pred = output.reshape(len(apps), TRIALS, output.shape[1], 5)
                    temp = f.with_suffix(".tmp")
                    with temp.open("wb") as file:
                        np.savez_compressed(file, groups=apps, pred=pred, scores=scores, stamp=token)
                    temp.replace(f)
                    mean = group(apps, scores.mean(1), valid if scheme == "sibling" else None).mean(0)
                    print(
                        kind,
                        mode,
                        seed,
                        scheme,
                        "area / partial / duplicate / aligned",
                        np.round(mean[[2, 5, 6, 7]], 5),
                        "sec",
                        round(monotonic() - start, 1),
                        flush=True,
                    )


if __name__ == "__main__":
    cli = argparse.ArgumentParser()
    cli.add_argument("--pilot", action="store_true")
    with base.awake(True):
        run(cli.parse_args().pilot)
