"""Fit image-statistic regressors, including same-panel and visual transfer goals."""

from training import taste_core as core, taste_data as data
from training.taste_data import ROOT, K, SEED, torch, np, digest, stop, base, json
from dataclasses import dataclass
from time import monotonic
from pathlib import Path
from threadpoolctl import threadpool_limits
import argparse

BATCH = 64
LR = 0.00135
WEIGHT_DECAY = 0.055


@dataclass
class Batch:
    train: np.ndarray
    valid: np.ndarray
    hand: torch.Tensor
    grid: torch.Tensor
    mean: float
    scale: float
    target: torch.Tensor
    hist: torch.Tensor
    wins: torch.Tensor
    reference: torch.Tensor


def stamp(frame):
    return dict(
        data=frame.version,
        builder=digest(data.__file__),
        learning=digest(__file__),
        architecture=digest(core.__file__),
        protocol=digest(Path(__file__).with_name("taste_protocol.md")),
        base=data.BASE,
        seeds=list(core.SEEDS),
        steps=list(core.TIMES),
    )


def normalize(x, stats):
    mean, sd = stats
    return np.clip((x - mean) / sd, -4, 4).astype("f")


def prepare(frame, k, device):
    a, b = data.split(frame.groups, k)
    scale = float(frame.target[a].std())
    center = float(frame.target[a].mean())

    def tensor(v):
        return torch.as_tensor(v, dtype=torch.float32, device=device)

    def create(values):
        # Pull only this fold and its own evaluation rows. No validation data
        # informs the features or any auxiliary target during the fit.
        return tensor(normalize(values[np.r_[a, b]], data.standard(values[a])))

    return Batch(
        a,
        b,
        create(frame.hand),
        create(frame.tiles),
        center,
        scale,
        tensor((frame.target[a] - center) / scale),
        tensor(data.dist(frame.scores[a])),
        tensor(data.pairs(frame.scores[a], frame.groups[a], frame.source[a])),
        tensor(data.similarity(frame.deep[a])),
    )


def folder(fold, mode, seed):
    return ROOT / f"fold-{fold}" / f"{mode}-{seed}"


def validate(k, mode, seed, signature):
    path = folder(k, mode, seed)
    r = json.loads((path / "record.json").read_bytes())
    if r["source"] != signature or (k, mode, seed) != (r["fold"], r["mode"], r["seed"]):
        raise ValueError("Attempt to mix experiments")
    if digest(path / "valid.npz") != r["forecasts"]:
        raise ValueError("Invalid validation file")
    for t, value in r["weights"].items():
        if digest(path / f"{t}.safetensors") != value:
            raise ValueError("Invalid model")
    return r


def fit(batch, k, mode, seed, signature):
    stop()
    place = folder(k, mode, seed)
    place.mkdir(parents=True, exist_ok=True)
    if (place / "record.json").exists():
        return validate(k, mode, seed, signature)
    start = monotonic()
    state = seed + SEED * (k + 1)
    torch.manual_seed(state)
    device = batch.hand.device
    shuffler = torch.Generator(device=device).manual_seed(state + 41)
    model = core.Critic(mode).to(device)
    solver = torch.optim.AdamW(
        model.parameters(), lr=LR, weight_decay=WEIGHT_DECAY, fused=device.type == "cuda"
    )
    n = len(batch.train)
    same = batch.reference
    if mode == "sham":
        order = np.random.default_rng(state + 57).permutation(n)
        same = same[order][:, order]
    steps = (n + BATCH - 1) // BATCH
    horizon = max(core.TIMES)
    schedule = torch.optim.lr_scheduler.OneCycleLR(
        solver, LR, total_steps=steps * horizon, pct_start=0.08, div_factor=4, final_div_factor=16
    )
    forecasts = []
    weights = {}
    progress = []
    for epoch in range(1, horizon + 1):
        stop()
        model.train()
        log = 0.0
        for ix in torch.randperm(n, generator=shuffler, device=device).tensor_split(steps):
            solver.zero_grad(set_to_none=True)
            result = model(batch.hand[ix], batch.grid[ix])
            loss = core.loss(
                result,
                batch.target[ix],
                batch.hist[ix],
                same[ix[:, None], ix[None, :]],
                batch.wins[ix[:, None], ix[None, :]],
                mode,
            )
            loss.backward()
            torch.nn.utils.clip_grad_norm_(model.parameters(), 1.0)
            solver.step()
            schedule.step()
            log = log + loss.detach()
        if epoch in core.TIMES:
            model.eval()
            with torch.inference_mode():
                y = model(batch.hand[n:], batch.grid[n:])[0].cpu().numpy()
            if not np.isfinite(y).all():
                raise RuntimeError("Nonfinite output")
            p = place / f"{epoch}.safetensors"
            base.save_file({k: v.detach().cpu() for k, v in model.state_dict().items()}, str(p))
            weights[str(epoch)] = digest(p)
            forecasts.append(y * batch.scale + batch.mean)
            progress.append([epoch, round(float(log) / steps, 6)])
    save = place / "valid.npz"
    np.savez(save, preds=np.stack(forecasts), held=batch.valid)
    elapsed = round(monotonic() - start, 1)
    info = dict(
        source=signature,
        fold=k,
        mode=mode,
        seed=seed,
        weights=weights,
        forecasts=digest(save),
        seconds=elapsed,
        history=progress,
        training=n,
        validation=len(batch.valid),
        updates=horizon * steps,
    )
    stop()
    base.write(info, place / "record.json")
    print(
        "fold",
        k,
        mode,
        seed,
        n,
        "train",
        len(batch.valid),
        "valid",
        info["updates"],
        "updates",
        elapsed,
        "s",
        flush=True,
    )
    return info


def train(pilot=False):
    frame = data.collect()
    signature = stamp(frame)
    device = base.select_device()
    print("device", device, "foreground", len(core.MODES) * len(core.SEEDS) * K, flush=True)
    if pilot:
        k = 0
        fit(prepare(frame, k, device), k, "transfer", core.SEEDS[0], signature)
        return
    for k in range(K):
        batch = prepare(frame, k, device)
        for seed in core.SEEDS:
            for mode in core.MODES:
                fit(batch, k, mode, seed, signature)


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--pilot", action="store_true")
    with base.awake(True), threadpool_limits(limits=2):
        train(parser.parse_args().pilot)
