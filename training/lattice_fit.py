"""Fit discrete geometric generators on mobile descriptions and training boxes."""

from training import lattice_model as m
from training.lattice_model import base, torch, np, nn, prior, brief, data, ROOT
from training.focal_data import digest
from time import monotonic
import argparse
import json
import copy

SEEDS = prior.SEEDS
MODES = ("whole", "short", "blank")
SCHEDULE = 112
BATCH = 144


def stamp():
    return dict(previous=prior.code(), model=digest(m.__file__), fit=digest(__file__))


def location(method, mode, seed):
    if method not in m.KINDS or mode not in MODES or seed not in SEEDS:
        raise ValueError("Invalid training conditions")
    return ROOT / f"{method}-{mode}-{seed}"


def read(method, mode, seed, device):
    loc = location(method, mode, seed)
    f = loc / "best.safetensors"
    doc = json.loads((loc / "record.json").read_bytes())
    if doc["config"] != [method, mode, seed] or digest(f) != doc["sha"] or doc["stamp"] != stamp():
        raise ValueError("Wrong data or experiment")
    net = m.Net(method)
    net.load_state_dict(base.load_file(str(f)))
    return net.to(device).eval(), doc


@torch.inference_mode()
def assess(net, dev, examples):
    net.eval()
    device = dev.areas.device
    rng = torch.Generator(device=device).manual_seed(89371)
    scores = torch.zeros(len(dev.ids), device=device)
    for j, words in enumerate(examples):
        for ix, w in base.m.batches(BATCH, dev.lengths, None):
            arg = dev.batch(words, ix, w)
            shown = m.mask(arg[2], rng)
            if j % 2 == 0:
                shown.zero_()
            with torch.autocast("cuda", enabled=device.type == "cuda", dtype=torch.bfloat16):
                scores[ix] += m.objective(net, *arg, shown)
    value = brief.previous.aggregate(scores.cpu().numpy()[:, None] / len(examples), dev.apps).mean()
    if not np.isfinite(value):
        raise FloatingPointError("Non-finite development loss")
    return float(value)


def one(train, dev, method, mode, seed):
    data.stop()
    loc = location(method, mode, seed)
    loc.mkdir(exist_ok=True, parents=True)
    device = train.areas.device
    if (loc / "record.json").exists():
        read(method, mode, seed, device)
        return
    start = monotonic()
    torch.manual_seed(seed)
    rng = np.random.default_rng(575 + seed)
    net = m.Net(method).to(device)
    net.mean.copy_(brief.previous.center(train.text, train.ids, mode))
    ema = copy.deepcopy(net).requires_grad_(False)
    current = list(net.parameters())
    old = list(ema.parameters())
    batches = (len(train.ids) + BATCH - 1) // BATCH
    opt = torch.optim.AdamW(
        current, lr=0.00063, weight_decay=0.05, betas=(0.9, 0.97), fused=device.type == "cuda"
    )
    plan = torch.optim.lr_scheduler.OneCycleLR(
        opt, 0.00063, epochs=SCHEDULE, steps_per_epoch=batches, pct_start=0.08, div_factor=8
    )
    examples = [dev.features(mode, brief.previous.FIXED + 3307 * j) for j in range(4)]
    f = loc / "best.safetensors"
    score = float("inf")
    tick = picked = 0
    curve = []
    for epoch in range(1, SCHEDULE + 1):
        data.stop()
        net.train()
        words = train.features(mode, seed * 5101 + epoch * 11)
        total = 0
        for ix, w in base.m.batches(BATCH, train.lengths, rng):
            width = ((w + 7) // 8) * 8
            args = train.batch(words, ix, width)
            mask = m.mask(args[2])
            opt.zero_grad(set_to_none=True)
            with torch.autocast("cuda", enabled=device.type == "cuda", dtype=torch.bfloat16):
                loss = m.objective(net, *args, mask).mean()
            loss.backward()
            nn.utils.clip_grad_norm_(current, 1.0)
            opt.step()
            plan.step()
            total += loss.detach() * len(ix)
            tick += 1
            with torch.no_grad():
                torch._foreach_lerp_(old, current, max(0.005, 2.0 / (tick + 2)))
        if epoch == 1 or epoch % 4 == 0:
            data.stop()
            val = assess(ema, dev, examples)
            elapsed = round(monotonic() - start, 1)
            curve.append([epoch, float(total) / len(train.ids), val, elapsed])
            if val < score:
                score = val
                picked = epoch
                tmp = f.with_suffix(".tmp")
                base.save_file(ema.state_dict(), str(tmp))
                tmp.replace(f)
            base.write(curve, loc / "curve.json")
            print(
                method,
                mode,
                seed,
                "epoch",
                epoch,
                "dev",
                round(val, 5),
                "best",
                picked,
                "s",
                elapsed,
                flush=True,
            )
            if epoch >= 40 and epoch - picked >= 24:
                break
    doc = dict(
        config=[method, mode, seed],
        sha=digest(f),
        stamp=stamp(),
        picked=picked,
        best=score,
        curve=curve,
        screens=len(train.ids),
        apps=len(np.unique(train.apps)),
        steps=tick,
        parameters=sum(w.numel() for w in current),
    )
    base.write(doc, loc / "record.json")


def run(first):
    device = base.select_device()
    train = prior.source("train", device)
    valid = prior.source("valid", device)
    if set(train.apps) & set(valid.apps):
        raise ValueError("Shared application")
    print(device, "train", len(train.ids), "dev", len(valid.ids), flush=True)
    for seed in SEEDS[:1] if first else SEEDS:
        for mode in MODES:
            for method in m.KINDS:
                one(train, valid, method, mode, seed)


if __name__ == "__main__":
    cli = argparse.ArgumentParser()
    cli.add_argument("--pilot", action="store_true")
    with base.awake(True):
        run(cli.parse_args().pilot)
