"""Train on public screen descriptions, comparing three joint count families."""

from training import brief_model as m, sequence_fit as base
from training.brief_model import np, torch, nn, data, OUT, sha256, Path, previous
from time import monotonic
import json
import argparse

STEPS = 56


def path(mode, kind, seed):
    return OUT / f"{mode}-{kind}-{seed}"


def stamp():
    return sha256((m.signature() + sha256(Path(__file__).read_bytes()).hexdigest()).encode()).hexdigest()


def inputs(part, device):
    x, ids, apps, rect = data.load(part)
    return (
        torch.tensor(x, dtype=torch.float32, device=device),
        ids,
        apps,
        torch.tensor(m.inventory(rect), device=device),
    )


def read(mode, kind, seed, device):
    root = path(mode, kind, seed)
    f = root / "weights.safetensors"
    doc = json.loads((root / "record.json").read_bytes())
    if (
        doc["signature"] != stamp()
        or doc["config"] != [mode, kind, seed, STEPS]
        or sha256(f.read_bytes()).hexdigest() != doc["hash"]
    ):
        raise ValueError("Training changed")
    net = m.Model(kind).to(device)
    net.load_state_dict(base.load_file(str(f)))
    return net.eval(), doc


def train(train_data, dev_data, mode, kind, seed):
    folder = path(mode, kind, seed)
    folder.mkdir(parents=True, exist_ok=True)
    x, ids, apps, y = train_data
    d, did, dapps, dy = dev_data
    device = x.device
    if (folder / "record.json").exists():
        read(mode, kind, seed, device)
        return
    start = monotonic()
    torch.manual_seed(seed)
    generator = torch.Generator(device=device).manual_seed(seed + 24)
    net = m.Model(kind).to(device)
    net.prepare(x, ids, mode, y)
    valid = [m.caption(d, previous.caption(did, previous.FIXED + k * 3307), mode) for k in range(3)]
    opt = torch.optim.AdamW(net.parameters(), lr=0.0015, weight_decay=0.07, fused=device.type == "cuda")
    size = 192
    schedule = torch.optim.lr_scheduler.OneCycleLR(
        opt,
        max_lr=0.0015,
        epochs=STEPS,
        steps_per_epoch=(len(ids) + size - 1) // size,
        pct_start=0.075,
        div_factor=7.0,
    )
    best = 1e6
    chosen = 0
    history = []
    weight = folder / "weights.safetensors"
    for epoch in range(1, STEPS + 1):
        data.stop()
        net.train()
        text = m.caption(x, previous.caption(ids, 4477 + epoch * 27 + seed), mode)
        order = torch.randperm(len(ids), device=device, generator=generator)
        error = 0
        for subset in order.split(size):
            opt.zero_grad(set_to_none=True)
            loss = net.loss(text[subset], y[subset]).mean()
            loss.backward()
            nn.utils.clip_grad_norm_(net.parameters(), 1.0)
            opt.step()
            schedule.step()
            error += loss.detach() * len(subset)
        if epoch == 1 or epoch % 2 == 0:
            net.eval()
            with torch.inference_mode():
                scores = (
                    torch.stack(
                        [
                            torch.cat([net.loss(t, g) for t, g in zip(block.split(256), dy.split(256))])
                            for block in valid
                        ]
                    )
                    .mean(0)
                    .cpu()
                    .numpy()
                )
            if not np.isfinite(scores).all():
                raise FloatingPointError()
            labels = np.unique(dapps, return_inverse=True)[1].ravel()
            metric = float((np.bincount(labels, weights=scores) / np.bincount(labels)).mean())
            if metric < best:
                best = metric
                chosen = epoch
                base.save_file(net.state_dict(), str(weight))
            history.append([epoch, float(error) / len(order), metric])
    duration = round(monotonic() - start, 1)
    base.write(
        dict(
            config=[mode, kind, seed, STEPS],
            signature=stamp(),
            hash=sha256(weight.read_bytes()).hexdigest(),
            best=best,
            epoch=chosen,
            history=history,
            seconds=duration,
        ),
        folder / "record.json",
    )
    print(mode, kind, seed, round(best, 5), chosen, duration, flush=True)


def main(args):
    device = base.select_device()
    copy = inputs("train", device)
    dev = inputs("valid", device)
    if set(copy[2]) & set(dev[2]):
        raise ValueError("Apps overlap")
    print(device, len(copy[1]), len(dev[1]), flush=True)
    for seed in base.SEEDS:
        for mode in m.INPUTS:
            for kind in m.KINDS:
                train(copy, dev, mode, kind, seed)


if __name__ == "__main__":
    p = argparse.ArgumentParser()
    with base.awake(True):
        main(p.parse_args())
