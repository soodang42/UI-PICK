"""Fit role marginals for expected multiset overlap; no target in scoring."""

from training import outline_utility as u
from training.outline_utility import first, base, m, torch, np, nn, Path, sha256, ROOT
import argparse
import json
import time

STEPS = 48
SIZE = 224


def stamp():
    return sha256(Path(__file__).read_bytes() + u.signature().encode()).hexdigest()


def folder(mode, seed):
    if mode not in m.INPUTS or seed not in base.SEEDS:
        raise ValueError("Unknown configuration")
    return ROOT / f"{mode}-{seed}"


def read(mode, seed, device):
    root = folder(mode, seed)
    config = json.loads((root / "record.json").read_bytes())
    f = root / "weights.safetensors"
    if (
        config["signature"] != stamp()
        or config["config"] != [mode, seed]
        or config["hash"] != sha256(f.read_bytes()).hexdigest()
    ):
        raise ValueError("Weights changed")
    net = u.Utility()
    net.load_state_dict(base.load_file(str(f)))
    return net.to(device).eval(), config


@torch.inference_mode()
def assess(net, words, gold, groups):
    net.eval()
    totals = []
    for text in words:
        totals.append(
            torch.cat([net.loss(x, y) for x, y in zip(text.split(SIZE), gold.split(SIZE), strict=True)])
        )
    losses = torch.stack(totals).mean(0).cpu().numpy()
    if not np.isfinite(losses).all():
        raise ValueError("Non-finite loss")
    return float(m.previous.aggregate(losses[:, None], groups).mean())


def train(mode, seed, training, dev):
    begin = time.monotonic()
    root = folder(mode, seed)
    root.mkdir(parents=True, exist_ok=True)
    x, ids, _, y = training
    v, keys, apps, gold = dev
    if (root / "record.json").exists():
        read(mode, seed, x.device)
        return
    torch.manual_seed(seed)
    gen = torch.Generator(device=x.device).manual_seed(seed + 29)
    net = u.Utility().to(x.device)
    net.prepare(x, ids, mode, y)
    optimizer = torch.optim.AdamW(
        net.parameters(), lr=0.00165, weight_decay=0.075, fused=x.device.type == "cuda"
    )
    schedule = torch.optim.lr_scheduler.OneCycleLR(
        optimizer,
        0.00165,
        epochs=STEPS,
        steps_per_epoch=(len(ids) + SIZE - 1) // SIZE,
        div_factor=8,
        pct_start=0.1,
    )
    best = float("inf")
    chosen = 0
    f = root / "weights.safetensors"
    track = []
    dev_text = [
        m.caption(v, m.previous.caption(keys, m.previous.FIXED + j * 3307), mode) for j in range(4)
    ]
    for epoch in range(1, STEPS + 1):
        m.data.stop()
        net.train()
        text = m.caption(x, m.previous.caption(ids, seed * 7 + epoch * 77), mode)
        total = 0
        for batch in torch.randperm(len(y), device=x.device, generator=gen).split(SIZE):
            optimizer.zero_grad(set_to_none=True)
            loss = net.loss(text[batch], y[batch]).mean()
            loss.backward()
            nn.utils.clip_grad_norm_(net.parameters(), 1.0)
            optimizer.step()
            schedule.step()
            total += loss.detach() * len(batch)
        if epoch == 1 or epoch % 2 == 0:
            score = assess(net, dev_text, gold, apps)
            track.append([epoch, float(total) / len(y), score])
            if score < best:
                best = score
                chosen = epoch
                base.save_file(net.state_dict(), str(f))
    seconds = round(time.monotonic() - begin, 1)
    base.write(
        dict(
            signature=stamp(),
            config=[mode, seed],
            hash=sha256(f.read_bytes()).hexdigest(),
            epoch=chosen,
            best=best,
            history=track,
            seconds=seconds,
        ),
        root / "record.json",
    )
    print(mode, seed, round(best, 6), chosen, seconds, flush=True)


def run():
    device = base.select_device()
    training, dev = [first.inputs(part, device) for part in ("train", "valid")]
    if set(training[2]) & set(dev[2]):
        raise ValueError("Training split error")
    for seed in base.SEEDS:
        for mode in m.INPUTS:
            train(mode, seed, training, dev)


if __name__ == "__main__":
    argparse.ArgumentParser().parse_args()
    with base.awake(True):
        run()
