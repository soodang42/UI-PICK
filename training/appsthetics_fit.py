"""Paired grouped out-of-fold studies of ordinal visual assessment."""

from training import appsthetics_net as net, sequence_fit as base
from training.appsthetics_net import ds, np, features, torch
from pathlib import Path
from threadpoolctl import threadpool_limits
from hashlib import sha256
import json
import time
import argparse

FOLDER = ds.ROOT / "fit-v1"
STEPS = (4, 8, 12, 18, 27, 40, 60, 90)
SEEDS = base.SEEDS


def provenance():
    return dict(
        input=ds.digest(ds.INPUT),
        descriptors=ds.digest(features.STORE),
        archive=ds.DIGEST,
        scripts={
            p.name: ds.digest(p)
            for p in (Path(ds.__file__), Path(features.__file__), Path(net.__file__), Path(__file__))
        },
        epochs=list(STEPS),
        seeds=list(SEEDS),
    )


def setup(held=False):
    if held and not ds.LOCK.exists():
        raise ValueError("Need frozen plan")
    parts, folds, groups, strata = ds.release(ds.INPUT)
    learn = folds >= 0
    score = parts == 1 if held else learn
    if held and np.intersect1d(groups[learn], groups[score]).size:
        raise ValueError("Cases cross boundary")
    raw = net.design(learn | score)
    # Preserve explicit train-then-test order, independent of the source CSV.
    ix = np.argsort((~learn[learn | score]).astype(int), kind="stable")
    raw = {k: v[ix] for k, v in raw.items()}
    target = ds.labels()
    if not np.allclose(np.round(target * 8), target * 8):
        raise ValueError("Scale changed")
    return raw, target, folds[learn], groups[score], strata[score]


def fit(tensors, marks, active, hold, method, seed, steps, device):
    torch.manual_seed(seed)
    rng = np.random.default_rng(seed)
    u, v = tensors
    model = net.Appeal(method, u.shape[-1], v.shape[-1]).to(device)
    opt = torch.optim.AdamW(model.parameters(), lr=0.0005, weight_decay=0.08)
    sched = torch.optim.lr_scheduler.CosineAnnealingLR(opt, T_max=max(STEPS), eta_min=0.00003)
    captured = []
    for epoch in range(1, max(steps) + 1):
        ds.check_stop()
        model.train()
        order = rng.permutation(active)
        for batch in np.array_split(order, int(np.ceil(len(order) / 48))):
            predicted = model(u[batch], v[batch])
            error = net.loss(predicted, marks[batch])
            opt.zero_grad(set_to_none=True)
            error.backward()
            torch.nn.utils.clip_grad_norm_(model.parameters(), 1.0)
            opt.step()
        sched.step()
        if epoch in steps:
            model.eval()
            with torch.no_grad():
                values = net.estimate(model(u[hold], v[hold])).cpu().numpy()
            if not np.isfinite(values).all():
                raise ValueError("Prediction is not finite")
            captured.append(values)
    return np.stack(captured)


def stamp(config):
    return sha256(json.dumps(config, sort_keys=True).encode()).hexdigest()


def folder(seed, fold, method):
    return FOLDER / f"{method}-{fold}-{seed}.npz"


def development(device):
    if ds.LOCK.exists():
        raise ValueError("Completed and frozen")
    FOLDER.mkdir(exist_ok=True, parents=True)
    config = provenance()
    ident = stamp(config)
    raw, target, fold, groups, strata = setup()
    marks = torch.as_tensor(target, device=device, dtype=torch.float32)
    start = time.monotonic()
    for j in range(5):
        active = np.flatnonzero(fold != j)
        held = np.flatnonzero(fold == j)
        if len(np.intersect1d(groups[held], groups[active])):
            raise ValueError("Non-independent grouping")
        tensors = net.tensors(raw, active, device)
        for seed in SEEDS:
            for mode in net.MODES:
                ds.check_stop()
                dest = folder(seed, j, mode)
                if dest.exists():
                    with np.load(dest, allow_pickle=False) as old:
                        if old["source"].item() != ident:
                            raise ValueError("Wrong run")
                    continue
                result = fit(tensors, marks, active, held, mode, seed, STEPS, device)
                ds.save(dest, source=ident, index=held, pred=result)
                print(j, seed, mode, len(held), round(time.monotonic() - start, 1), flush=True)
    print("OOF ready", device, len(target), len(np.unique(groups)), flush=True)


def device(gpu):
    if gpu:
        return base.select_device()
    torch.set_num_threads(2)
    torch.set_num_interop_threads(1)
    return torch.device("cpu")


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--gpu", action="store_true")
    with ds.awake(True), threadpool_limits(limits=2):
        development(device(parser.parse_args().gpu))
