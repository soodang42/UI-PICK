"""Learn risk by screen-disjoint training with a public source and small art target."""

from training import move_core as core, move_data as data
from training.move_data import base, stop, digest, torch, np, json, ROOT
from time import monotonic
from threadpoolctl import threadpool_limits
import argparse

FOLDS = 3
SIZE = 256
STEPS = 20


def source(stamp):
    return dict(input=stamp, fit=digest(__file__), core=digest(core.__file__))


def split(batch, held):
    if held not in (0, 1, 2, 3):
        raise ValueError("Unknown sheet")
    return np.flatnonzero(batch.active & (batch.group != held)), np.flatnonzero(
        batch.active & (batch.group == held)
    )


def normal(x):
    return x.mean((0, 1, 2), dtype=float), np.maximum(0.0002, x.std((0, 1, 2), dtype=float))


def to_device(x, stats, device):
    m, s = stats
    return torch.as_tensor(((x - m) / s).clip(-5, 5), dtype=torch.float32, device=device)


def sample(g, order, stats, device):
    x = to_device(g.features[order], stats, device)
    y = torch.as_tensor(g.truth[order], dtype=torch.float32, device=device)
    return (x.flatten(0, 1), y.flatten(0, 1))


def folder(k, mode, seed):
    return ROOT / f"fold-{k}" / f"{mode}-{seed}"


def verify(k, mode, seed, sig):
    path = folder(k, mode, seed)
    report = json.loads((path / "record.json").read_bytes())
    if report["source"] != sig or (report["k"], report["mode"], report["seed"]) != (k, mode, seed):
        raise ValueError("Teacher revision or fold changed")
    for name, fingerprint in report["files"].items():
        if digest(path / name) != fingerprint:
            raise ValueError("Invalid checkpoint")
    return report


def set_data(a, b, k, device):
    tr, va = split(b, k)
    if not len(tr) or (not len(va) and k != FOLDS):
        raise ValueError("Empty split")
    stats = normal(a.features)
    public = sample(a, np.flatnonzero(a.active), stats, device)
    gallery = sample(b, tr, stats, device)
    held = sample(b, va, stats, device)
    return public, gallery, held, va, len(tr)


def inputs(photo, art, mode, epoch, count, g):
    def subset(bundle, n):
        x, y = bundle
        ix = torch.randint(len(x), size=(n,), device=x.device, generator=g)
        return x[ix], y[ix]

    if mode == "photo" or mode == "adapt" and epoch <= core.WARM:
        return subset(photo, count)
    if mode == "art" or mode == "adapt":
        return subset(art, count)
    a, b = subset(photo, count // 2)
    x, y = subset(art, count - count // 2)
    return torch.cat((a, x)), torch.cat((b, y))


def step(batch, k, mode, seed, sig):
    stop()
    dest = folder(k, mode, seed)
    if (dest / "record.json").exists():
        return verify(k, mode, seed, sig)
    dest.mkdir(exist_ok=True, parents=True)
    photo, art, held, ids, n = batch
    start = monotonic()
    key = 859 + n * 1000 + seed
    torch.manual_seed(key)
    device = photo[0].device
    if mode == "sham":
        # Permute whole image assignments; every viewport remains comparable.
        sh = 1 + (seed % (n - 1))
        art = art[0], torch.roll(art[1], shifts=sh * (len(art[1]) // n), dims=0)
    g = torch.Generator(device=device).manual_seed(key + 32)
    critic = core.Cost().to(device)
    optim = torch.optim.AdamW(
        critic.parameters(), lr=0.0014, weight_decay=0.04, fused=device.type == "cuda"
    )
    anneal = torch.optim.lr_scheduler.CosineAnnealingLR(optim, T_max=core.TOTAL, eta_min=0.00010)
    forecasts = []
    hashes = {}
    history = []
    for epoch in range(1, core.TOTAL + 1):
        stop()
        critic.train()
        running = 0.0
        for _ in range(STEPS):
            x, y = inputs(photo, art, mode, epoch, SIZE, g)
            optim.zero_grad(set_to_none=True)
            loss = core.target_loss(critic(x), y, mode)
            loss.backward()
            torch.nn.utils.clip_grad_norm_(critic.parameters(), 1.0)
            optim.step()
            running = running + loss.detach()
        anneal.step()
        if epoch in core.EPOCHS:
            critic.eval()
            with torch.inference_mode():
                pred = critic(held[0])
                forecasts.append(torch.cat((pred[..., :2], pred[..., 2:].sigmoid()), -1).cpu().numpy())
            history.append([epoch, float(running) / STEPS])
            p = dest / f"{epoch}.safetensors"
            base.save_file({k: v.detach().cpu() for k, v in critic.state_dict().items()}, str(p))
            hashes[p.name] = digest(p)
    f = dest / "held.npz"
    np.savez(f, p=np.stack(forecasts), ids=ids)
    hashes[f.name] = digest(f)
    seconds = round(monotonic() - start, 2)
    report = dict(
        k=k,
        mode=mode,
        seed=seed,
        source=sig,
        files=hashes,
        seconds=seconds,
        history=history,
        training=n,
        held=len(ids),
        updates=STEPS * core.TOTAL,
    )
    stop()
    base.write(report, dest / "record.json")
    print("sheet", k, mode, seed, n, len(ids), report["updates"], "updates", seconds, "s", flush=True)
    return report


def train(pilot):
    device = base.select_device()
    a, b, stamp = data.development()
    for k in range(FOLDS):
        batch = set_data(a, b, k, device)
        for seed in core.SEEDS:
            for mode in core.MODES:
                step(batch, k, mode, seed, source(stamp))
                if pilot:
                    return


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--pilot", action="store_true")
    with base.awake(True), threadpool_limits(limits=2):
        train(parser.parse_args().pilot)
