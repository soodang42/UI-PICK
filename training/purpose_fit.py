"""Local paired experiment. Learn to synthesize numeric UI from a short description.

A screen has one vote across all chunks and all references per epoch. No GUI
shape, screenshot, inventory or application ID is passed to the text encoder.
This is a probe on English descriptions of existing mobile screenshots.
"""

from training import sequence_fit as base, purpose_data as data
from training.sequence_fit import torch, np, m, sha256, save_file, load_file, awake
from torch import nn
import argparse
import time
import json

OUT = data.ROOT / "ar-v1"
METHODS = ("blank", "short", "whole")
FIXED = 31415
D = 384


def caption(ids, seed):
    valid = (ids >= 0).all(2)
    if np.any((ids >= 0).any(2) != valid) or np.any(~valid.any(1)):
        raise ValueError("Incomplete description pairs")
    choice = (np.random.default_rng(seed).random(valid.shape) * valid - (~valid)).argmax(1)
    return ids[np.arange(len(ids)), choice].astype(np.int64)


def batches(raw, device):
    text, ids, app, rect = raw
    if not (len(rect) == len(ids) == len(app)) or np.any(ids >= len(text)):
        raise ValueError("Invalid description mapping")
    parts = []
    # Pad with one EOS; the final EOS is supervised exactly once.
    sizes = (rect[..., 0] > 0).sum(1)
    if np.any(sizes < 1) or not np.array_equal(
        np.arange(rect.shape[1])[None] < sizes[:, None], rect[..., 0] > 0
    ):
        raise ValueError("Non-contiguous inventory")
    ends = np.r_[0, (sizes + 1).cumsum()]
    events = np.zeros((ends[-1], 5), np.int64)
    for i, k in enumerate(sizes):
        events[ends[i] : ends[i] + k] = rect[i, :k]
    scratch = np.zeros((len(rect), 1), np.float32)
    (x, y, _), lengths, index = m.dataset((events, ends, scratch, scratch[:, 0], app), 0, device)
    for a in (text, index, sizes):
        parts.append(torch.as_tensor(a, device=device))
    return (x, y, lengths, ids, app, rect, *parts)


def center(text, ids, method):
    if method == "blank":
        return torch.zeros((1, text.shape[-1]), device=text.device)
    k = int(method == "short")
    ix = ids[:, :, k]
    # Use one occurrence of each training phrase to estimate the center.
    return text[np.unique(ix[ix >= 0])].mean(0, keepdim=True)


def signal(text, selected, method, mean):
    if method not in METHODS:
        raise ValueError("Unknown method")
    if method == "blank":
        return torch.zeros((len(selected), text.shape[-1]), device=text.device)
    target = selected[:, int(method == "short")]
    if np.min(target) < 0 or np.max(target) >= len(text):
        raise ValueError("Missing paired caption")
    return text[target] - mean


def model(width, layers):
    net = m.Decoder(width=width, layers=layers, drop=0.14)
    net.action = nn.Sequential(
        nn.LayerNorm(D), nn.Dropout(0.15), nn.Linear(D, width), nn.GELU(), nn.Linear(width, width)
    )
    net.register_buffer("center", torch.zeros(1, D))
    return net


def condition(group, method, net, seed):
    x, y, lengths, ids, apps, rect, text, index, sizes = group
    flags = signal(text, caption(ids, seed), method, net.center)
    return ((x, y, flags[index]), lengths, index.cpu().numpy())


def aggregate(metrics, app):
    unique, ix = np.unique(app, return_inverse=True)
    result = np.zeros((len(unique), metrics.shape[-1]))
    np.add.at(result, ix, metrics)
    return result / np.bincount(ix)[:, None]


def score(net, held, method):
    _, values, idx = m.evaluate(net, condition(held, method, net, FIXED))
    if not np.array_equal(idx, np.arange(len(held[4]))) or not np.isfinite(values).all():
        raise ValueError("Missing validation measurements")
    return aggregate(values, held[4]).mean(0)


def location(method, width, layers, epochs, seed):
    return OUT / f"{method}-{width}-{layers}-{epochs}-{seed}"


def fingerprint():
    return sha256((data.identity() + str((FIXED, D, m.WINDOW, data.CAP))).encode()).hexdigest()


def load(path, device):
    summary = json.loads((path / "summary.json").read_bytes())
    weights = path / "best.safetensors"
    if (
        summary["source"] != fingerprint()
        or sha256(weights.read_bytes()).hexdigest() != summary["weights"]
    ):
        raise ValueError("Incompatible weights")
    net = model(summary["width"], summary["layers"]).to(device)
    net.load_state_dict(load_file(str(weights)), strict=True)
    return net.eval(), summary


def train(trainset, held, options, method, seed, device):
    width, layers, epochs = options.width, options.layers, options.epochs
    folder = location(method, width, layers, epochs, seed)
    folder.mkdir(parents=True, exist_ok=True)
    if (folder / "summary.json").exists():
        _, s = load(folder, device)
        print("reused", folder.name, s["best"], flush=True)
        return
    path = folder / "best.safetensors"
    torch.manual_seed(seed)
    rng = np.random.default_rng(seed)
    net = model(width, layers).to(device)
    x, y, lengths, ids, apps, rect, text, index, sizes = trainset
    net.center.copy_(center(text, ids, method))
    print(
        folder.name, "parameters", sum(p.numel() for p in net.parameters()), "device", device, flush=True
    )
    optim = torch.optim.AdamW(net.parameters(), lr=0.0006, betas=(0.9, 0.985), weight_decay=0.03)
    batch = 96
    n = (len(x) + batch - 1) // batch
    sched = torch.optim.lr_scheduler.OneCycleLR(
        optim, max_lr=0.0009, total_steps=n * epochs, pct_start=0.09
    )
    selected = float("inf")
    history = []
    t = time.monotonic()
    for ep in range(1, epochs + 1):
        net.train()
        flags = signal(text, caption(ids, seed + 1009 * ep), method, net.center)
        for step, (ix, stop) in enumerate(m.batches(batch, lengths, rng)):
            if step % 25 == 0:
                data.stop()
            labels = index[ix]
            target = y[ix, :stop]
            hidden = net.context(x[ix, :stop], flags[labels])
            logits = net.factors(hidden, target)
            _, role, shape = m.objectives(logits, target)
            active = target[..., 0] > 0
            nitems = sizes[labels]
            terms = role.sum(1) / (nitems + 1) + (shape.mean(-1) * active).sum(1) / nitems
            loss = terms.sum() / batch
            optim.zero_grad(set_to_none=True)
            loss.backward()
            torch.nn.utils.clip_grad_norm_(net.parameters(), 1.0)
            optim.step()
            sched.step()
        values = score(net, held, method)
        row = dict(epoch=ep, metrics=values.round(7).tolist(), seconds=round(time.monotonic() - t, 2))
        history.append(row)
        if values[:2].sum() < selected:
            best = row
            selected = values[:2].sum()
            save_file({k: v.detach().cpu().contiguous() for k, v in net.state_dict().items()}, str(path))
        base.write(dict(best=best, history=history), folder / "progress.json")
        if ep in (1, epochs) or ep % 6 == 0:
            print(method, ep, row["seconds"], row["metrics"], best["epoch"], flush=True)
    base.write(
        dict(
            source=fingerprint(),
            weights=sha256(path.read_bytes()).hexdigest(),
            method=method,
            seed=seed,
            width=width,
            layers=layers,
            epochs=epochs,
            best=best,
        ),
        folder / "summary.json",
    )


def run(opts):
    device = base.select_device()
    trainset = batches(data.load("train"), device)
    held = batches(data.load("valid"), device)
    if np.intersect1d(trainset[4], held[4]).size:
        raise ValueError("Repeated application")
    for seed in base.SEEDS[: opts.seeds]:
        for method in METHODS:
            data.stop()
            train(trainset, held, opts, method, seed, device)


if __name__ == "__main__":
    p = argparse.ArgumentParser()
    p.add_argument("--width", choices=(128, 192, 256), type=int, default=192)
    p.add_argument("--layers", choices=(4, 6), type=int, default=4)
    p.add_argument("--epochs", choices=(16, 30, 48), type=int, default=30)
    p.add_argument("--seeds", choices=(1, 2, 3), type=int, default=3)
    with awake(True):
        run(p.parse_args())
