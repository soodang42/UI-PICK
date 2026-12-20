"""Train screen-relatedness models; hold out the full official test partition."""

from training import family_data as data, family_net as model
from training.family_net import torch, np, nn
from training.layout_flow import inv, base, sha256, json, time, math
from threadpoolctl import threadpool_limits
import argparse


def run_id(arch, width, layers, epochs, seed):
    return data.OUT / f"{arch}-{width}-{layers}-{epochs}-{seed}"


def save(path, net):
    file = path.with_suffix(".part")
    base.save_file({k: t.detach().cpu().contiguous() for k, t in net.state_dict().items()}, str(file))
    file.replace(path)
    return sha256(path.read_bytes()).hexdigest()


def checksum(key):
    return sha256((data.OUT / (key + ".npz")).read_bytes()).hexdigest()


def stamps():
    return [checksum(k) for k in ("train", "valid")]


def load(folder, device):
    cfg = json.loads((folder / "fitted.json").read_bytes())
    file = folder / "net.safetensors"
    if cfg["split"] != stamps() or sha256(file.read_bytes()).hexdigest() != cfg["weights"]:
        raise ValueError("Unexpected estimator weights")
    net = model.Look(**cfg["params"])
    net.load_state_dict(base.load_file(str(file)), strict=True)
    return net.to(device).eval(), cfg


def assess(net, x, ids):
    emb = model.features(net, x)
    return model.score(emb, ids).mean(0).round(7).tolist()


def experiment(a, b, dev, arch, seed, opt):
    folder = run_id(arch, opt.width, opt.layers, opt.epochs, seed)
    folder.mkdir(exist_ok=True, parents=True)
    if (folder / "fitted.json").exists():
        _, report = load(folder, dev)
        if report["batch"] != opt.batch:
            raise ValueError("New batch size requires separate output directory")
        print("existing", folder.name, report["best"], flush=True)
        return
    x, labels = a
    xf, groups = b
    counts = (x[:, :, 0] > 0).sum(1).cpu().numpy()
    torch.manual_seed(seed)
    params = dict(arch=arch, width=opt.width, layers=opt.layers)
    net = model.Look(**params).to(dev)
    tag = stamps()
    optimizer = torch.optim.AdamW(net.parameters(), lr=0.00048, weight_decay=0.013)
    best = None
    history = []
    ready = dev.type == "cuda" and torch.cuda.is_bf16_supported()
    start = time.monotonic()
    print(
        "starting", folder.name, round(sum(p.numel() for p in net.parameters()) / 1e3), "k", flush=True
    )
    for epoch in range(1, opt.epochs + 1):
        inv.check_stop()
        net.train()
        losses = []
        for group in optimizer.param_groups:
            group["lr"] = 0.00048 * min(
                epoch / 4, 0.08 + 0.92 * (0.5 + 0.5 * math.cos(math.pi * epoch / opt.epochs))
            )
        for j, ix in enumerate(data.batches(labels, seed + epoch * 47, opt.batch)):
            if not j % 8:
                inv.check_stop()
            flat = ix.ravel()
            n = int((counts[flat].max() + 7) // 8 * 8)
            batch = x[flat, :n]
            optimizer.zero_grad(set_to_none=True)
            with torch.autocast(dev.type, dtype=torch.bfloat16, enabled=ready):
                loss = model.criterion(net, batch)
            loss.backward()
            nn.utils.clip_grad_norm_(net.parameters(), 1.0)
            optimizer.step()
            losses.append(loss.detach())
        if epoch % 4 and epoch not in (1, opt.epochs):
            continue
        net.eval()
        metrics = assess(net, xf, groups)
        info = dict(
            epoch=epoch,
            loss=round(float(torch.stack(losses).mean()), 6),
            metrics=metrics,
            seconds=round(time.monotonic() - start, 1),
        )
        if not np.isfinite([*metrics, info["loss"]]).all():
            raise ValueError("Nonfinite")
        history.append(info)
        if best is None or metrics[1] > best["metrics"][1]:
            best = info
            digest = save(folder / "net.safetensors", net)
        record = dict(
            split=tag,
            params=params,
            seed=seed,
            batch=opt.batch,
            history=history,
            best=best,
            weights=digest,
        )
        base.write(record, folder / "progress.json")
        if epoch in (1, opt.epochs) or epoch % 20 == 0:
            print(arch, epoch, info["seconds"], metrics, best["epoch"], flush=True)
    base.write(record, folder / "fitted.json")


def build(args):
    dev = base.select_device()

    def source(k):
        x, y = data.read(k)
        return torch.as_tensor(x, device=dev), y

    tr, va = source("train"), source("valid")
    if set(tr[1]) & set(va[1]):
        raise ValueError("Unexpected package overlap")
    for seed in base.SEEDS[: args.seeds]:
        for arch in model.ARCHS if args.arch == "all" else [args.arch]:
            experiment(tr, va, dev, arch, seed, args)


if __name__ == "__main__":
    p = argparse.ArgumentParser()
    p.add_argument("--width", type=int, default=128)
    p.add_argument("--layers", type=int, default=3)
    p.add_argument("--epochs", type=int, default=100)
    p.add_argument("--batch", type=int, default=144)
    p.add_argument("--seeds", type=int, choices=range(1, 4), default=1)
    p.add_argument("--arch", choices=(*model.ARCHS, "all"), default="all")
    with base.awake(True), threadpool_limits(limits=2):
        build(p.parse_args())
