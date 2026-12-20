"""Directly supervised fitting for the joint-appearance research model."""

from training import style_bridge as m
from training.style_bridge import base, stop, np, torch, nn
from training.role_fit import source
from hashlib import sha256
from pathlib import Path
from time import monotonic
import json
import argparse


def version():
    return {
        **source(3176),
        **{p.name: sha256(p.read_bytes()).hexdigest() for p in (Path(__file__), Path(m.__file__))},
    }


def dataset(part, device):
    batch, groups = m.pack(part, device)
    print(
        part,
        "screens",
        len(groups),
        "elements",
        int(batch[3].sum()),
        "groups",
        len(np.unique(groups)),
        flush=True,
    )
    return batch, groups


def subsets(data, order, size):
    for take in order.split(size):
        batch = tuple(a.index_select(0, take) for a in data)
        yield batch


def signals(batch, rng):
    rows, cols = batch[0].shape
    device = batch[0].device

    def uni(*shape):
        return torch.rand(*shape, generator=rng, device=device)

    u = uni(rows, cols)
    frac = uni(rows, 1)
    # From no anchors to half a screen, no preference for specific positions.
    a = torch.where(frac < 0.25, 0.0, torch.where(frac < 0.5, 0.001, (frac - 0.5) * 1.3))
    t = uni(rows, 1)
    eps = torch.randn(rows, cols, 10, generator=rng, device=device)
    return u, a, t, eps


@torch.inference_mode()
def valid(model, data, n=4):
    device = data[0].device
    rng = torch.Generator(device=device).manual_seed(909)
    order = torch.arange(len(data[0]), device=device)
    score = 0
    model.eval()
    for _ in range(n):
        for batch in subsets(data, order, 64):
            score += m.noise_mix(model, batch, *signals(batch, rng)) * len(batch[0])
    return float(score) / (n * len(order))


def config(arch, seed, epochs, repeats):
    return dict(arch=arch, seed=seed, epochs=epochs, repeats=repeats, width=m.WIDTH, depth=m.DEPTH)


def folder(c):
    return m.OUT / "-".join(str(x) for x in c.values())


def load(c, device, code):
    root = folder(c)
    info = json.loads((root / "record.json").read_bytes())
    weight = root / "model.safetensors"
    if (
        info["version"] != code
        or info["config"] != c
        or sha256(weight.read_bytes()).hexdigest() != info["sha256"]
    ):
        raise ValueError("Unrecognized model record")
    model = m.Bridge(c["arch"], c["width"], c["depth"]).to(device)
    model.load_state_dict(base.load_file(str(weight)), strict=True)
    return model.eval(), info


def train(train_set, dev, c, device, code):
    dest = folder(c)
    dest.mkdir(parents=True, exist_ok=True)
    if (dest / "record.json").exists():
        load(c, device, code)
        print("Verified existing", dest.name, flush=True)
        return
    start = monotonic()
    weight = dest / "model.safetensors"
    torch.manual_seed(c["seed"])
    n = len(train_set[0])
    epochs, steps = c["epochs"], c["repeats"]
    net = m.Bridge(c["arch"]).to(device)
    print("fit", dest.name, sum(p.numel() for p in net.parameters()), device, flush=True)
    optim = torch.optim.AdamW(
        net.parameters(), lr=0.0007, weight_decay=0.025, fused=device.type == "cuda"
    )
    sched = torch.optim.lr_scheduler.OneCycleLR(
        optim,
        max_lr=0.0007,
        epochs=epochs,
        steps_per_epoch=steps * ((n + 63) // 64),
        pct_start=0.075,
        div_factor=12.0,
    )
    rng = torch.Generator(device=device).manual_seed(c["seed"] + 43)
    best = 1e6
    history = []
    chosen = None
    for epoch in range(1, epochs + 1):
        sum_loss = 0
        for _ in range(steps):
            stop()
            net.train()
            order = torch.randperm(n, device=device, generator=rng)
            for batch in subsets(train_set, order, 64):
                optim.zero_grad(set_to_none=True)
                loss = m.noise_mix(net, batch, *signals(batch, rng))
                loss.backward()
                nn.utils.clip_grad_norm_(net.parameters(), 1.5)
                optim.step()
                sched.step()
                sum_loss += loss.detach() * len(batch[0])
        if epoch == 1 or epoch % 4 == 0 or epoch == epochs:
            score = valid(net, dev)
            if not np.isfinite(score):
                raise FloatingPointError()
            if score < best:
                best = score
                chosen = epoch
                base.save_file(net.state_dict(), str(weight))
            seconds = round(monotonic() - start, 2)
            history.append([epoch, float(sum_loss) / (n * steps), score, seconds])
            if epoch == 1 or epoch % 16 == 0 or epoch == epochs:
                print(
                    dest.name, epoch, "validation", round(score, 5), "best", chosen, seconds, flush=True
                )
    base.write(
        dict(
            config=c,
            version=code,
            sha256=sha256(weight.read_bytes()).hexdigest(),
            best=chosen,
            history=history,
            screens=n,
            count=n * steps * epochs,
        ),
        dest / "record.json",
    )


def main(args):
    code = version()
    device = base.select_device()
    a, x = dataset("train", device)
    b, y = dataset("dev", device)
    if set(x) & set(y):
        raise ValueError("Groups not disjoint")
    for seed in base.SEEDS[: args.seeds]:
        for arch in m.ARCHS:
            train(a, b, config(arch, seed, args.epochs, args.repeats), device, code)


if __name__ == "__main__":
    p = argparse.ArgumentParser()
    p.add_argument("--seeds", type=int, choices=(1, 2, 3), default=3)
    p.add_argument("--epochs", type=int, default=112)
    p.add_argument("--repeats", type=int, default=4)
    with base.awake(True):
        main(p.parse_args())
