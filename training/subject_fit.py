"""Learn mobile-compatible foreground maps with and without transfer."""

from training import subject_teacher as mentor, subject_model as m
from training.subject_teacher import data, digest, json, base, stop, torch, np, K, ROOT
from time import monotonic

OUT = ROOT / "student"


def identity(teacher, teachers):
    return dict(
        teacher=teacher,
        maps=teachers,
        model=digest(m.__file__),
        features=digest(m.fm.__file__),
        fit=digest(__file__),
        geometry=digest(data.metric.__file__),
    )


def prepare(groups, manifest):
    teacher = mentor.signature(manifest)
    validated = [mentor.nested(groups, i, teacher) for i in range(K + 1)]
    return np.stack([x for x, _ in validated]), identity(teacher, [v for _, v in validated])


def folder(i, kind, seed):
    return OUT / f"{i}-{kind}-{seed}"


def checkpoint(i, kind, seed, epoch):
    return folder(i, kind, seed) / f"{epoch}.safetensors"


def verify(i, kind, seed, stamp, epoch=None):
    dest = folder(i, kind, seed)
    doc = json.loads((dest / "record.json").read_bytes())
    if (
        doc["identity"] != stamp
        or doc["config"] != [i, kind, seed]
        or doc["prediction"] != digest(dest / "held.npz")
    ):
        raise ValueError("Wrong evidence")
    if epoch is not None:
        f = checkpoint(i, kind, seed, epoch)
        if digest(f) != doc["fitted"][str(epoch)]:
            raise ValueError("Weights changed")
    return doc


def restore(i, kind, seed, stamp, epoch):
    verify(i, kind, seed, stamp, epoch)
    net = m.model(kind)
    net.load_state_dict(base.load_file(str(checkpoint(i, kind, seed, epoch))))
    return net.eval()


def train(data_pack, maps, operator, stamp, i, kind, seed):
    stop()
    dest = folder(i, kind, seed)
    if (dest / "record.json").is_file():
        verify(i, kind, seed, stamp, m.EPOCHS[-1])
        return
    dest.mkdir(parents=True, exist_ok=True)
    start = monotonic()
    x, y, h, g = data_pack
    device = x.device
    tr, te = data.folds(g, (i,))
    rng = torch.Generator(device=device).manual_seed(seed + 1184)
    torch.manual_seed(seed)
    fg = m.distill(y, maps[i], kind)
    net = m.model(kind).to(device=device, memory_format=torch.channels_last)
    p = torch.tensor(tr, device=device)
    val = m.fm.features(x[te]) if len(te) else None
    steps = (len(p) + 47) // 48
    opt = torch.optim.AdamW(net.parameters(), lr=0.004, weight_decay=0.075, fused=device.type == "cuda")
    ramp = torch.optim.lr_scheduler.OneCycleLR(
        opt, 0.004, pct_start=0.068, div_factor=8, epochs=m.EPOCHS[-1], steps_per_epoch=steps
    )
    hist, weights, outputs = [], {}, []
    for epoch in range(1, m.EPOCHS[-1] + 1):
        stop()
        net.train()
        running = 0
        order = torch.randperm(len(p), device=device, generator=rng)
        for batch in p[order].split(48):
            deep = h[batch] if kind == "latent" else None
            q, t, hidden = m.augment(x[batch], fg[batch], deep, rng)
            opt.zero_grad(set_to_none=True)
            value = m.loss(
                kind, net, q.contiguous(memory_format=torch.channels_last), t, hidden, operator
            )
            value.backward()
            torch.nn.utils.clip_grad_norm_(net.parameters(), 1.0)
            opt.step()
            ramp.step()
            running += value.detach() / steps
        if epoch not in m.EPOCHS:
            continue
        net.eval()
        hist.append([epoch, float(running)])
        f = checkpoint(i, kind, seed, epoch)
        base.save_file({k: v.contiguous() for k, v in net.state_dict().items()}, str(f))
        weights[str(epoch)] = digest(f)
        if val is not None:
            with torch.inference_mode():
                prob = m.fm.score(net, val).cpu().numpy()
                if not np.isfinite(prob).all():
                    raise ValueError("Non-finite output")
                outputs.append(prob)
    elapsed = round(monotonic() - start, 1)
    np.savez_compressed(dest / "held.npz", ids=te, prob=np.asarray(outputs))
    base.write(
        dict(
            identity=stamp,
            config=[i, kind, seed],
            steps=steps * m.EPOCHS[-1],
            curve=hist,
            fitted=weights,
            seconds=elapsed,
            prediction=digest(dest / "held.npz"),
        ),
        dest / "record.json",
    )
    print(
        i,
        kind,
        seed,
        "n",
        len(tr),
        "updates",
        steps * m.EPOCHS[-1],
        "s",
        elapsed,
        "training loss",
        round(hist[-1][1], 5),
        flush=True,
    )


def run():
    device = base.select_device()
    batch, manifest = data.load()
    maps, stamp = prepare(batch["group"], manifest)
    pack = data.tensors(batch, device)
    aux = torch.tensor(maps, device=device)
    operator = torch.tensor(data.operator().reshape(-1, 256).T, dtype=torch.float32, device=device)
    print(
        device,
        "validated data",
        manifest,
        "total",
        len(m.SEEDS) * K * len(m.METHODS),
        "fits",
        flush=True,
    )
    # No final refit until one model has been selected by family hold-out.
    for seed in m.SEEDS:
        for kind in m.METHODS:
            for i in range(K):
                train(pack, aux, operator, stamp, i, kind, seed)


if __name__ == "__main__":
    with base.awake(True):
        run()
