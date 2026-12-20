"""Does a fresh description actually change free generation in the right direction?

Choose nothing on the test set. Check an input substitution, not just an
unconditional model, and keep distance to the training captions separate.
"""

from training import purpose_sample as s
from training.purpose_sample import data, fit, base, np, torch, threadpool_limits, sha256
from training.sequence_audit import appraisal
from pathlib import Path
import json
import argparse

LOCK = data.ROOT / "frozen.json"
FINAL = data.ROOT / "unseen-apps.json"
DISTANCE = s.OUT / "caption-distance-v1"
KEYS = ("blank", "whole", "whole-other", "short", "short-other")


def order(apps, x):
    if len(x) != len(apps):
        raise ValueError("Missing rows")
    return fit.aggregate(x, apps)


def pair(a, b):
    diff = a - b
    ids = np.arange(len(a))
    return dict(delta=diff.mean(0).round(7).tolist(), intervals=[appraisal(d, ids) for d in diff.T])


def report(rows, apps, want):
    if not np.any(want):
        return None
    ids = apps[want]
    measured = {k: order(ids, r[want]) for k, r in rows.items()}
    comparison = {}
    for method in ("short", "whole"):
        for ref in ("blank", method + "-other"):
            comparison[f"{method}/{ref}"] = pair(measured[method], measured[ref])
    comparison["whole/short"] = pair(measured["whole"], measured["short"])
    return dict(
        apps=len(np.unique(ids)),
        screens=len(ids),
        mean={k: v.mean(0).round(7).tolist() for k, v in measured.items()},
        differences=comparison,
    )


@torch.inference_mode()
def novelty(raw, device):
    """Closest cosine between any masked reference and any train masked phrase."""
    x, ids, _, _, _, _, _ = raw
    tr, ti, _, _ = data.load("train")
    index = ti[:, :, 1]
    vocab = tr[np.unique(index[index >= 0])]
    target = ids[:, :, 1]
    which = np.unique(target[target >= 0])
    result = np.zeros(len(x), np.float32)
    # Compare in FP32 rather than reduced precision, with bounded device memory.
    mode = torch.get_float32_matmul_precision()
    try:
        torch.set_float32_matmul_precision("highest")
        train = torch.as_tensor(vocab, device=device)
        for pos in range(0, len(which), 256):
            data.stop()
            subset = which[pos : pos + 256]
            point = torch.as_tensor(x[subset], device=device)
            result[subset] = (point @ train.T).amax(1).cpu().numpy()
    finally:
        torch.set_float32_matmul_precision(mode)
    return np.where(target >= 0, result[target.clip(0)], -np.inf).max(axis=1)


def config():
    models = {}
    for method in fit.METHODS:
        for seed in base.SEEDS:
            folder = fit.location(method, 192, 4, 30, seed)
            weights = folder / "best.safetensors"
            rec = json.loads((folder / "summary.json").read_bytes())
            digest = sha256(weights.read_bytes()).hexdigest()
            if (
                digest != rec["weights"]
                or rec["source"] != fit.fingerprint()
                or rec["method"] != method
                or rec["seed"] != seed
            ):
                raise ValueError("Unverified generator")
            models[folder.name] = digest
    scripts = [Path(mod.__file__) for mod in (data, fit, fit.m, s)] + [Path(__file__)]
    return dict(
        sources={p.name: sha256(p.read_bytes()).hexdigest() for p in scripts},
        scores=list(s.COLUMNS),
        trials=s.REPEATS,
        models=models,
        data={
            p: sha256((data.ROWS / f"{p}.npz").read_bytes()).hexdigest()
            for p in ("train", "valid", "test")
        },
    )


def check(part):
    if part == "test":
        if FINAL.exists():
            raise ValueError("Already checked")
        plan = json.loads(LOCK.read_bytes())
        if plan["config"] != config() or not plan["advance"]:
            raise ValueError("Check development gate")
    elif LOCK.exists():
        raise ValueError("Already frozen")
    info = config()
    device = base.select_device()
    s.OUT.mkdir(exist_ok=True, parents=True)
    raw = s.inputs(part, device)
    apps = raw[2]
    for prev in ("train", "valid") if part == "test" else ("train",):
        if np.intersect1d(apps, data.load(prev)[2]).size:
            raise ValueError("Shared app")
    nearest = novelty(raw, device)
    cut = float(np.quantile(nearest, 0.25)) if part == "valid" else plan["threshold"]
    rows = {}
    for name in KEYS:
        method = name.split("-")[0]
        other = name.endswith("-other")
        runs = [s.trial(method, seed, part, raw, device, other)[0] for seed in base.SEEDS]
        rows[name] = np.stack(runs).mean((0, 2))
    overall = report(rows, apps, np.ones(len(apps), bool))
    rare = report(rows, apps, nearest <= cut)
    # Only go forward when the masked model beats both controls in F1.
    # Load all three conditions together regardless of which metric looks best.
    advance = all(
        overall["differences"][f"short/{ref}"]["intervals"][0][0] > 0 for ref in ("blank", "short-other")
    )
    record = dict(config=info, threshold=cut, overall=overall, far=rare, advance=advance)
    target = FINAL if part == "test" else LOCK
    with target.open("x", encoding="utf-8") as f:
        json.dump(record, f, sort_keys=True, allow_nan=False)
    for title, r in (("overall", overall), ("far", rare)):
        if r:
            print(
                part,
                title,
                r["apps"],
                r["screens"],
                {k: v[:4] for k, v in r["mean"].items()},
                r["differences"]["short/short-other"]["intervals"][:4],
                flush=True,
            )
    print("advance", advance, flush=True)


if __name__ == "__main__":
    p = argparse.ArgumentParser()
    p.add_argument("action", choices=("freeze", "confirm"))
    with fit.awake(True), threadpool_limits(limits=2):
        check("valid" if p.parse_args().action == "freeze" else "test")
