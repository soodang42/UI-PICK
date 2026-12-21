"""Train in-context placement preferences. Never use a generated screen as truth."""

from training import lattice_fit as fit, lattice_duels as d
from training.lattice_fit import torch, nn, np, base, brief, prior, SEEDS, data, json, digest
from time import monotonic
import copy

EPOCHS = 88
BATCH = 144
MODES = ("whole", "short", "blank")


def signature(parent):
    return dict(draw=fit.stamp(), parent=parent["sha"], model=digest(d.__file__), fit=digest(__file__))


def location(mode, seed):
    if seed not in SEEDS or mode not in MODES:
        raise ValueError("Invalid configuration")
    return d.OUT / f"{mode}-{seed}"


def read(parent, mode, seed, device):
    folder = location(mode, seed)
    record = json.loads((folder / "record.json").read_bytes())
    f = folder / "best.safetensors"
    if (
        record["source"] != signature(parent)
        or record["sha"] != digest(f)
        or record["config"] != [mode, seed]
    ):
        raise ValueError("Changed scorer")
    net = d.Scorer()
    net.load_state_dict(base.load_file(str(f)))
    return net.to(device).eval(), record


@torch.inference_mode()
def assess(net, decoder, dev, examples):
    net.eval()
    device = dev.areas.device
    rng = torch.Generator(device=device).manual_seed(100843)
    table = torch.zeros(len(dev.ids), 5, device=device)
    for text in examples:
        for ix, w in base.m.batches(BATCH, dev.lengths, None):
            arg = dev.batch(text, ix, w)
            with torch.autocast("cuda", enabled=device.type == "cuda", dtype=torch.bfloat16):
                fields, visible, _ = d.supervised(decoder, arg, rng)
                scores = net(*fields)
                qual = d.quality(scores, visible)
                present = qual[:, 2] > 0
                table[ix, :4] += qual * present[:, None]
                table[ix, 4] += present
    arrays = table.cpu().numpy()
    sel = arrays[:, 4] > 0
    val = brief.previous.aggregate(arrays[sel, :4] / arrays[sel, 4:5], dev.apps[sel]).mean(0)
    if not np.isfinite(val).all():
        raise ValueError("Non-finite evaluation")
    return val.tolist(), int(sel.sum())


def fit_one(mode, seed, train, dev):
    data.stop()
    device = train.areas.device
    dest = location(mode, seed)
    dest.mkdir(exist_ok=True, parents=True)
    decoder, parent = fit.read("masked", mode, seed, device)
    decoder.requires_grad_(False)
    if (dest / "record.json").is_file():
        read(parent, mode, seed, device)
        return
    start = monotonic()
    torch.manual_seed(seed)
    gen = torch.Generator(device=device).manual_seed(seed * 127)
    rng = np.random.default_rng(seed + 3307)
    net = d.Scorer().to(device)
    shadow = copy.deepcopy(net).requires_grad_(False)
    old = list(shadow.parameters())
    current = list(net.parameters())
    opt = torch.optim.AdamW(net.parameters(), lr=0.0018, weight_decay=0.075, fused=device.type == "cuda")
    ramp = torch.optim.lr_scheduler.OneCycleLR(
        opt,
        0.0018,
        epochs=EPOCHS,
        steps_per_epoch=(len(train.ids) + BATCH - 1) // BATCH,
        pct_start=0.09,
        div_factor=6,
    )
    checks = [dev.features(mode, brief.previous.FIXED + 3307 * i) for i in range(4)]
    best = float("inf")
    curve = []
    tick = chosen = 0
    output = dest / "best.safetensors"
    for epoch in range(1, EPOCHS + 1):
        data.stop()
        net.train()
        words = train.features(mode, seed * 5189 + epoch * 19)
        total = 0.0
        for ix, w in base.m.batches(BATCH, train.lengths, rng):
            arg = train.batch(words, ix, w)
            opt.zero_grad(set_to_none=True)
            with torch.autocast("cuda", enabled=device.type == "cuda", dtype=torch.bfloat16):
                fields, keep, _ = d.supervised(decoder, arg, gen)
                scores = net(*fields)
                loss = d.objective(scores, keep).mean()
            loss.backward()
            nn.utils.clip_grad_norm_(current, 1.0)
            opt.step()
            ramp.step()
            total += loss.detach() * len(ix)
            tick += 1
            with torch.no_grad():
                torch._foreach_lerp_(old, current, max(0.009, 2.0 / (tick + 2)))
        if epoch == 1 or epoch % 4 == 0:
            results, covered = assess(shadow, decoder, dev, checks)
            elapsed = round(monotonic() - start, 1)
            curve.append([epoch, float(total) / len(train.ids), results, elapsed])
            if results[-1] < best:
                best = results[-1]
                chosen = epoch
                tmp = output.with_suffix(".tmp")
                base.save_file(shadow.state_dict(), str(tmp))
                tmp.replace(output)
            print(
                mode,
                seed,
                epoch,
                "win / first / choices / loss",
                np.round(results, 4),
                chosen,
                "sec",
                elapsed,
                flush=True,
            )
            base.write(curve, dest / "curve.json")
            if epoch >= 28 and epoch - chosen >= 20:
                break
    base.write(
        dict(
            source=signature(parent),
            config=[mode, seed],
            curve=curve,
            covered=covered,
            steps=tick,
            chosen=chosen,
            sha=digest(output),
        ),
        dest / "record.json",
    )


def run():
    device = base.select_device()
    train = prior.source("train", device)
    dev = prior.source("valid", device)
    if set(train.apps) & set(dev.apps):
        raise ValueError("Shared applications")
    for seed in SEEDS:
        for mode in MODES:
            fit_one(mode, seed, train, dev)


if __name__ == "__main__":
    with base.awake(True):
        run()
