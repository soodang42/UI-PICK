"""Development-only, group-held-out analysis of mobile aesthetics.

Fit the complete network five times per configuration and initialization.
No gradient or normalization information crosses an evaluation fold. No
artwork, comments, participant or app names enter the numerical outputs.
"""

import os

os.environ.setdefault("CUBLAS_WORKSPACE_CONFIG", ":4096:8")
from pathlib import Path
from hashlib import sha256
from time import monotonic
import argparse

from training import patch_fit as patch, panel_net as net, panel_data as data
from training.patch_fit import LOCAL, torch, np, awake

DIR = LOCAL / "mobile-panel-v1"
STEPS = (12, 20, 28)
BATCH = 40
SEEDS = (241, 773, 1553, 2357, 3989)


def stop():
    if (LOCAL / "STOP").is_file() or (DIR / "STOP").is_file():
        raise SystemExit("Stopped by user")


def token(s):
    h = sha256()
    for f in (__file__, data.__file__, net.__file__, patch.__file__):
        h.update(Path(f).read_bytes())
    for x in (s.ids, s.folds, s.ratings, s.marks, *s.features):
        if x.dtype.hasobject:
            raise ValueError("Unsafe stimulus index")
        h.update(np.ascontiguousarray(x).view(np.uint8))
    return h.hexdigest()


def split(s, fold):
    tr, va = [np.flatnonzero(keep) for keep in (s.folds != fold, s.folds == fold)]
    if not len(va) or not len(tr):
        raise ValueError("Empty fold")
    for ids in (s.groups, s.ids, s.apps):
        if np.intersect1d(ids[tr], ids[va]).size:
            raise ValueError("Screen family crosses folds")
    return tr, va


def file(fold, seed, mode):
    return DIR / f"f{fold}-{seed}-{mode}.npz"


def key(stamp, fold, seed, mode):
    return f"{stamp}-{fold}-{seed}-{mode}"


def save(dest, stamp, va, x):
    if x.shape != (len(STEPS), len(va), 3) or not np.isfinite(x).all():
        raise ValueError("Invalid estimates")
    part = dest.with_suffix(".part")
    with part.open("wb") as f:
        np.savez(f, stamp=stamp, index=va, scores=x)
    stop()
    part.replace(dest)


def read(dest, stamp, va):
    with np.load(dest, allow_pickle=False) as f:
        if f["stamp"].item() != stamp or not np.array_equal(f["index"], va):
            raise ValueError("Inputs changed")
        values = f["scores"]
        if values.shape != (len(STEPS), len(va), 3) or not np.isfinite(values).all():
            raise ValueError("Invalid estimates")
        return values


def prepare(s, tr, device):
    # Precompute standardised cells in bounded batches using training statistics.
    raw = [torch.as_tensor(m, device=device) for m in s.features]
    maps = torch.as_tensor(s.marks, device=device)
    priors = torch.as_tensor(patch.marginal(s.marks, tr), dtype=torch.float32, device=device)
    freq = maps[tr].sum((2, 3)).mean(0)
    y = torch.as_tensor(s.ratings, dtype=torch.float32, device=device)
    mu = y[tr].mean(0)
    sd = y[tr].std(0, correction=0).clamp(min=0.05)
    target = (y - mu) / sd
    grid = torch.as_tensor(patch.grid(), device=device)
    layers = []
    for x in raw:
        mean, scale = patch.center(tr, x, device)
        all_rows = torch.empty_like(x, dtype=torch.float16)
        for k in range(0, len(x), 48):
            all_rows[k : k + 48] = ((x[k : k + 48].float() - mean) / scale).clamp(-4, 4).half()
        layers.append(all_rows)
    return (layers, grid, maps, priors, freq, target, mu, sd)


def fit(mode, which, tr, va, values):
    layers, grid, maps, prior, freq, y, mu, sd = values
    device = maps.device
    torch.manual_seed(which)
    rng = np.random.default_rng(which)
    # The shuffle control must never replace a training target with an evaluation mark.
    if mode == "misplaced":
        order = np.arange(len(maps))
        perm = np.random.default_rng(which + 16597).permutation(tr)
        order[perm] = np.roll(perm, 1)
        maps = maps[order]
    features = layers[:1] if mode == "edges" else layers
    n = sum(t.shape[-1] for t in features) + grid.shape[0]
    model = net.Critic(mode, n, prior, freq).to(device)
    optimizer = torch.optim.AdamW(model.parameters(), lr=0.0014, weight_decay=0.05)
    scheduler = torch.optim.lr_scheduler.CosineAnnealingLR(
        optimizer, max(STEPS) * ((len(tr) + BATCH - 1) // BATCH), eta_min=0.000075
    )

    def predict(rows):
        tile = [x[rows].float().permute(0, 3, 1, 2) for x in features]
        return model(torch.cat(tile + [grid[None].expand(len(rows), -1, -1, -1)], 1))

    scores = []
    for epoch in range(1, max(STEPS) + 1):
        stop()
        model.train()
        perm = rng.permutation(tr)
        for k in range(0, len(tr), BATCH):
            at = perm[k : k + BATCH]
            out = predict(at)
            loss = net.loss(mode, out, y[at], maps[at])
            optimizer.zero_grad(set_to_none=True)
            loss.backward()
            torch.nn.utils.clip_grad_norm_(model.parameters(), 1.0)
            optimizer.step()
            scheduler.step()
        if epoch in STEPS:
            model.eval()
            with torch.no_grad():
                p = torch.cat([predict(va[k : k + BATCH])[0] for k in range(0, len(va), BATCH)])
                scores.append((p * sd + mu).cpu().numpy())
    return np.stack(scores)


def run(pilot=False):
    stop()
    DIR.mkdir(exist_ok=True)
    torch.set_num_threads(3)
    torch.use_deterministic_algorithms(True)
    device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
    s = data.load()
    stamp = token(s)
    print(device, len(s.ids), len(set(s.groups)), stamp[:12], flush=True)
    for fold in range(1 if pilot else 5):
        tr, va = split(s, fold)
        values = None
        for seed in SEEDS[:1] if pilot else SEEDS:
            for mode in ("panel",) if pilot else net.MODES:
                stop()
                dest = file(fold, seed, mode)
                tag = key(stamp, fold, seed, mode)
                if dest.exists():
                    read(dest, tag, va)
                    continue
                start = monotonic()
                if values is None:
                    values = prepare(s, tr, device)
                out = fit(mode, seed + fold * 1009, tr, va, values)
                save(dest, tag, va, out)
                print("fold", fold, seed, mode, "fit", round(monotonic() - start, 2), "s", flush=True)
        del values


if __name__ == "__main__":
    cli = argparse.ArgumentParser()
    cli.add_argument("--pilot", action="store_true")
    with awake(True):
        run(cli.parse_args().pilot)
