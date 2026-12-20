"""Grouped validation experiments for aggregate viewing maps; GPU or CPU."""

from training import sight_model as m, sequence_fit as base
from training.sight_model import np, torch, nn, json, sha256, Path, old, OUT
from time import monotonic
import argparse


def signature():
    return {**m.stamp(), "trainer": sha256(Path(__file__).read_bytes()).hexdigest()}


def folder(name, i):
    return OUT / name / ("test" if i == 5 else str(i))


def experiment(name, i, kind, seed):
    return folder(name, i) / f"{kind}-{seed}.npz"


def batch(data, tr, kind, shape, device):
    arrays = m.normalize(data[4], data[5], tr, kind)
    z, mean, scale = arrays
    h, w = shape
    z = z.reshape(len(z), h, w, -1).transpose(0, 3, 1, 2)
    return torch.as_tensor(z, device=device).contiguous(memory_format=torch.channels_last), mean, scale


def train_one(domain, i, tr, va, kind, seed, tensors, meta, digest, prior, epochs):
    path = experiment(domain, i, kind, seed)
    if path.exists():
        with np.load(path, allow_pickle=False) as row:
            if str(row["digest"]) != digest or int(row["epochs"]) != epochs:
                raise ValueError("Stale predictions")
        return
    start = monotonic()
    torch.manual_seed(seed)
    x, mass, target = tensors
    device = x.device
    rng = torch.Generator(device=device).manual_seed(seed + 31)
    n, c, h, w = x.shape
    net = m.Distribution(kind, h, w, c, prior).to(device=device, memory_format=torch.channels_last)
    optim = torch.optim.AdamW(
        net.parameters(), lr=0.00135, weight_decay=0.035, fused=device.type == "cuda"
    )
    count = (len(tr) + 23) // 24
    sched = torch.optim.lr_scheduler.OneCycleLR(
        optim, max_lr=0.00135, epochs=max(m.EPOCHS), steps_per_epoch=count, pct_start=0.1, div_factor=5.0
    )
    preds = []
    for epoch in range(1, epochs + 1):
        m.stop()
        net.train()
        index = tr[torch.randperm(len(tr), generator=rng, device=device)]
        for ids in index.tensor_split(count):
            optim.zero_grad(set_to_none=True)
            loss = m.loss(net(x[ids]), mass[ids], target[ids])
            loss.backward()
            nn.utils.clip_grad_norm_(net.parameters(), 1.0)
            optim.step()
            sched.step()
        if epoch in m.EPOCHS:
            net.eval()
            with torch.inference_mode():
                batch_preds = torch.cat([net(x[t]) for t in va.split(24)])
                if not torch.isfinite(batch_preds).all():
                    raise ValueError("Non-finite score")
                preds.append(batch_preds.softmax(1).cpu().numpy())
    tmp = path.with_suffix(".working")
    with tmp.open("wb") as fp:
        np.savez_compressed(
            fp, epochs=epochs, digest=digest, index=va.cpu().numpy(), predictions=np.stack(preds)
        )
    if i == 5:
        # Retain trained models of the research candidate locally, even when
        # confirmation is inconclusive. Never export eye data or participant IDs.
        params = {k: v.detach().contiguous() for k, v in net.state_dict().items()}
        params.update({k: torch.tensor(t) for k, t in zip(("channel_mean", "channel_scale"), meta)})
        base.save_file(params, str(path.with_suffix(".safetensors")))
    tmp.replace(path)
    print(domain, i, kind, seed, epochs, round(monotonic() - start, 1), flush=True)


def prepare(domain, final, device):
    data = m.source(domain, final)
    sets, groups, mass, smooth, hand, deep, source = data
    w, h = old.DIMENSIONS[domain]
    tag = sha256((json.dumps(signature(), sort_keys=True) + source).encode()).hexdigest()
    print(domain, "stimuli", len(mass), "groups", len(set(groups)), "signature", tag[:12], flush=True)
    for fold, (tr, va) in enumerate(sets):
        i = 5 if final else fold
        dest = folder(domain, i)
        dest.mkdir(parents=True, exist_ok=True)
        prior, baseline = m.ridge(domain, tr, va, smooth, hand, deep)
        control = dest / "control.npz"
        if not control.exists():
            with control.open("xb") as f:
                np.savez_compressed(
                    f, index=va, prior=prior, baseline=baseline, digest=tag, train=len(tr)
                )
        else:
            with np.load(control, allow_pickle=False) as r:
                if str(r["digest"]) != tag:
                    raise ValueError("Inconsistent fold")
        if final:
            record = json.loads((OUT / domain / "dev.json").read_bytes())
            if not record["eligible"] or record["signature"] != signature():
                raise ValueError("Did not improve validation")
            kinds = [record["choice"]["kind"]]
            epochs = record["choice"]["epoch"]
        else:
            kinds, epochs = m.KINDS, max(m.EPOCHS)
        train, valid = [torch.tensor(a, device=device) for a in (tr, va)]
        labels = [torch.tensor(a, device=device) for a in (mass, smooth)]
        for kind in kinds:
            if all(experiment(domain, i, kind, s).exists() for s in m.SEEDS):
                continue
            x, mean, scale = batch(data, tr, kind, (h, w), device)
            for seed in m.SEEDS:
                train_one(
                    domain, i, train, valid, kind, seed, (x, *labels), (mean, scale), tag, prior, epochs
                )
            del x


def main(args):
    device = base.select_device()
    for domain in args.domains:
        if args.test:
            cfg = json.loads((OUT / domain / "dev.json").read_bytes())
            if not cfg["eligible"] or cfg["signature"] != signature():
                raise ValueError("Gate failed")
        prepare(domain, args.test, device)


if __name__ == "__main__":
    p = argparse.ArgumentParser()
    p.add_argument("domains", nargs="+", choices=tuple(old.DIMENSIONS))
    p.add_argument("--test", action="store_true")
    with base.awake(True):
        main(p.parse_args())
