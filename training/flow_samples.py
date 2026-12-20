"""Matched samples of generative layouts for offline ranking and diversity.

No images, labels, text, user input or service requests. Only numerical box
coordinates for a given multiset of element types are generated. Restrict the
study to train/development because the sequence study has used the old test.
"""

from training import flow_audit as audit, arrangement_sample as old
from training.flow_audit import np, corpus, inv, base, flow, ROOT, threadpool_limits
from hashlib import sha256
import argparse
import time

STORE = ROOT / "candidates-v2"
PREFIX = "structural-288-8-180-"
STEPS = 24


def phase(raw, k):
    if k not in (0, 1):
        raise ValueError("Test partition not in this study")
    ids = old.samples(raw, k, [6400, 1232][k])
    return ids, np.diff(raw[1])[ids] - 1


def path(k, seed, trial):
    return STORE / f"flow-{k}-{seed}-{trial}-{STEPS}.npz"


def folder(seed):
    return ROOT / (PREFIX + str(seed))


def load(raw, k, seed, trial):
    ids, counts = phase(raw, k)
    stamp = sha256((folder(seed) / "best.safetensors").read_bytes()).hexdigest()
    with np.load(path(k, seed, trial), allow_pickle=False) as z:
        if (
            z["source"].item() != base.signature()
            or z["model"].item() != stamp
            or not np.array_equal(z["ids"], ids)
            or not np.array_equal(z["n"], counts)
        ):
            raise ValueError("State mismatch")
        y = z["tokens"]
    if y.shape != (counts.sum(), 5) or y.min() < 0 or y.max() > 48 or np.any(y[:, 1::2] >= y[:, 2::2]):
        raise ValueError("Invalid proposal")
    return y


def preserve(raw, k, seed, trial, net, setting, device):
    dest = path(k, seed, trial)
    if dest.exists():
        load(raw, k, seed, trial)
        return
    ids, counts = phase(raw, k)
    # Never share a random stream between two checkpoints or splits.
    noise = seed * 100 + trial + 50 * k
    start = time.monotonic()
    rows, excess, _ = audit.sample(net, device, raw, ids, STEPS, 0.0, noise)
    inventory = old.inv.counts(raw)[ids]
    for candidate, n, ref in zip(rows, counts, inventory, strict=True):
        if n != len(candidate) or not np.array_equal(
            np.bincount(candidate[:, 0], minlength=len(ref)), ref
        ):
            raise ValueError("Changed set of requested elements")
    tmp = dest.with_suffix(".tmp")
    with tmp.open("wb") as f:
        np.savez_compressed(
            f,
            tokens=np.concatenate(rows).astype(np.uint8),
            ids=ids,
            n=counts,
            model=setting["weights"],
            source=base.signature(),
            spill=excess,
        )
    tmp.replace(dest)
    load(raw, k, seed, trial)
    print(k, seed, trial, len(rows), sum(counts), round(time.monotonic() - start, 2), flush=True)


def run(seeds):
    device = base.select_device()
    STORE.mkdir(exist_ok=True, parents=True)
    raw = corpus.read()
    if set(raw[4][phase(raw, 0)[0]]) & set(raw[4][phase(raw, 1)[0]]):
        raise ValueError("Repeated groups")
    for seed in seeds:
        inv.check_stop()
        model, settings = flow.load(folder(seed), device)
        for split, trials in [(0, 2), (1, 6)]:
            for trial in range(trials):
                inv.check_stop()
                preserve(raw, split, seed, trial, model, settings, device)


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("seeds", nargs="+", type=int, choices=base.SEEDS)
    with base.awake(True), threadpool_limits(limits=2):
        run(parser.parse_args().seeds)
