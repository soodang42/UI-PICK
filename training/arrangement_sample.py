"""Build matched numerical alternatives to train an arrangement discriminator.

Each pair has the exact same role inventory. No model reads button labels or
pixels. The generated numerical samples are discarded except for a local cache
of box geometry. This module never renders an interface or invokes an API.
"""

from training import inventory_fit as trainer
from training.inventory_fit import inv, torch, np, OUT, fit, corpus
from safetensors.torch import load_file
from hashlib import sha256
import json

ROOT = OUT / "geometry-v2"
LIMIT = 96
REPLICATES = 8
SEED = 139


def checkpoint(relative, device):
    folder = trainer.folder_for(relative, SEED, 24, 128, 4)
    path = folder / "position.safetensors"
    config = json.loads((folder / "record.json").read_bytes())
    stamp = sha256(path.read_bytes()).hexdigest()
    if config["source"] != fit.signature() or config["weights"] != stamp:
        raise ValueError("Wrong dataset or model")
    net = inv.Planner(**config["setting"]).to(device)
    net.load_state_dict(load_file(str(path)))
    return net.eval(), stamp


def samples(raw, split, limit):
    tokens, off, cond, partition, groups = raw
    n = np.diff(off) - 1
    chosen = np.flatnonzero((partition == split) & (n <= LIMIT))
    rng = np.random.default_rng(713 + split)
    if len(chosen) > limit:
        chosen = rng.choice(chosen, size=limit, replace=False)
    return chosen[np.argsort(n[chosen], kind="stable")]


def locate(split, relative, rep):
    return ROOT / f"candidates-{split}-{int(relative)}-{rep}.npz"


def collect(raw, net, stamp, device, split, relative, rep):
    dest = locate(split, relative, rep)
    if dest.exists():
        return
    ids = samples(raw, split, 6400 if split == 0 else 1232)
    counts = inv.counts(raw)
    n = counts[ids].sum(axis=1)
    flags = raw[2]
    draws = []
    torch.manual_seed(2396 + int(relative) * 426 + rep * 195 + split)
    for i in range(0, len(ids), 128):
        trainer.check_stop()
        ix = ids[i : i + 128]
        c = torch.as_tensor(counts[ix], device=device)
        actions = torch.as_tensor(flags[ix], device=device, dtype=torch.float)
        result, censored = inv.generate(net, actions, c, guard=LIMIT)
        if censored or trainer.count_errors(result, counts[ix]):
            raise ValueError("Missing required element")
        draws.extend(result)
    packed = np.concatenate([np.asarray(z, dtype=np.uint8) for z in draws])
    offsets = np.cumsum(np.r_[0, n])
    if len(packed) != offsets[-1]:
        raise ValueError("Inconsistent number of placements")
    np.savez_compressed(
        dest, positions=packed, offsets=offsets, ids=ids, weights=stamp, source=fit.signature()
    )
    print("train" if split == 0 else "dev", int(relative), rep, len(ids), len(packed), flush=True)


def candidate(raw, split, relative, rep):
    dest = locate(split, relative, rep)
    folder = trainer.folder_for(relative, SEED, 24, 128, 4)
    with np.load(dest, allow_pickle=False) as z:
        if z["weights"].item() != sha256((folder / "position.safetensors").read_bytes()).hexdigest():
            raise ValueError("Changed weights")
        if z["source"].item() != fit.signature():
            raise ValueError("Changed corpus")
        ids = z["ids"]
        if not np.array_equal(ids, samples(raw, split, 6400 if split == 0 else 1232)):
            raise ValueError("Different product split")
        return ids, z["positions"], z["offsets"]


def run():
    device = fit.select_device()
    raw = corpus.read()
    ROOT.mkdir(exist_ok=True)
    for relative in (False, True):
        net, stamp = checkpoint(relative, device)
        collect(raw, net, stamp, device, 0, relative, 0)
    for relative in (False, True):
        net, stamp = checkpoint(relative, device)
        for rep in range(REPLICATES // 2):
            collect(raw, net, stamp, device, 1, relative, rep)


if __name__ == "__main__":
    with fit.awake(True):
        run()
