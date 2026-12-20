"""Estimate a layout inventory and a separate neural arrangement model offline."""

from training import inventory_model as inv, sequence_fit as fit
from training.inventory_model import torch, nn, np, corpus, m
from training.sequence_data import OUT
from training.sequence_audit import compare_real
from safetensors.torch import save_file, load_file
from hashlib import sha256
import argparse
import time
import json


def check_stop():
    if any((p / "STOP").exists() for p in (corpus.LOCAL, OUT)):
        raise InterruptedError("Stop requested")


def descriptor(net, path):
    save_file({k: v.detach().cpu().contiguous() for k, v in net.state_dict().items()}, str(path))
    return sha256(path.read_bytes()).hexdigest()


def prior(sets, seed, device, folder, epochs=32):
    torch.manual_seed(seed)
    rng = np.random.default_rng(seed)
    counts = torch.as_tensor(inv.counts(sets), device=device)
    flags = torch.as_tensor(sets[2], device=device, dtype=torch.float)
    tr, va = (np.flatnonzero(sets[3] == k) for k in (0, 1))
    net = inv.Prior().to(device)
    opt = torch.optim.AdamW(net.parameters(), lr=0.0025, weight_decay=0.015)
    schedule = torch.optim.lr_scheduler.CosineAnnealingLR(opt, T_max=epochs, eta_min=0.0002)
    best = float("inf")
    loc = folder / "counts.safetensors"
    for j in range(epochs):
        check_stop()
        net.train()
        for rows in np.array_split(rng.permutation(tr), int(np.ceil(len(tr) / 192))):
            signal = flags[rows]
            keep = torch.rand_like(signal[:, 0:1]) > 0.18
            opt.zero_grad(set_to_none=True)
            loss = net(signal * keep, counts[rows]).sum(dim=-1).mean()
            loss.backward()
            nn.utils.clip_grad_norm_(net.parameters(), 1.0)
            opt.step()
        schedule.step()
        net.eval()
        with torch.no_grad():
            nll = net(flags[va], counts[va]).sum(-1).mean().item()
        if not np.isfinite(nll):
            raise ValueError("Invalid count objective")
        if nll < best:
            best = nll
            winner = j + 1
            stamp = descriptor(net, loc)
    net.load_state_dict(load_file(str(loc)))
    with torch.no_grad():
        masked = net(flags[va] * 0, counts[va]).sum(-1).mean().item()
        predicted = net(flags[va])
    observed = counts[va].sum(-1).float()
    gen = predicted.sum(-1).float()
    report = dict(
        epoch=winner,
        seed=seed,
        source=fit.signature(),
        weights=stamp,
        nll=round(best, 5),
        without=round(masked, 5),
        reference=round(observed.mean().item(), 3),
        simulated=round(gen.mean().item(), 3),
        refMedian=observed.median().item(),
        simMedian=gen.median().item(),
        empty=int((gen == 0).sum()),
    )
    fit.write(report, folder / "prior.json")
    print("inventory", report, flush=True)
    return net


@torch.no_grad()
def evaluate(net, data):
    net.eval()
    (x, y, flags, left, total), sizes, idx = data
    rows = np.zeros((len(x), 7))
    for ix, l in m.batches(64, sizes, None):
        z = net.prefix(x[ix, :l], flags[ix], left[ix, :l], total[ix])
        truth = y[ix, :l]
        logits = net.factors_all(z, x[ix, :l], truth, left[ix, :l])
        _, r, c = m.objectives(logits, truth)
        role = truth[..., 0]
        layout = net.predicted(z, x[ix, :l], role.clamp_min(0))
        iou = m.overlaps(layout, truth[..., 1:])
        valid = role > 0
        choice = valid & ((left[ix, :l] > 0).sum(-1) > 1)
        hit = logits[0].argmax(-1) == role
        parts = (
            valid,
            choice,
            c.mean(-1) * valid,
            hit * choice,
            iou * valid,
            valid * (iou >= 0.5),
            r * choice,
        )
        rows[ix] = torch.stack([p.sum(1) for p in parts], dim=1).cpu().numpy()
    ids, order = np.unique(idx, return_inverse=True)
    summary = np.zeros((len(ids), rows.shape[1]))
    np.add.at(summary, order, rows)
    present = summary[:, 1] > 0
    coord = summary[:, 2] / summary[:, 0]
    indices = summary[:, 4] / summary[:, 0]
    half = summary[:, 5] / summary[:, 0]
    role = summary[present, 6] / summary[present, 1]
    tag = summary[present, 3] / summary[present, 1]
    result = dict(
        boxNll=float(coord.mean()),
        roleNll=float(role.mean()),
        boxIoU=float(indices.mean()),
        overHalf=float(half.mean()),
        choiceRate=float(tag.mean()),
    )
    return {k: round(v, 6) for k, v in result.items()}, ids, summary


def folder_for(relative, seed, epochs, width, layers):
    return OUT / f"arrangement-{int(relative)}-{seed}-{epochs}-{width}-{layers}"


def arrange(net, train, dev, seed, epochs, folder):
    torch.manual_seed(seed)
    rng = np.random.default_rng(seed)
    (x, y, flags, left, total), sizes, _ = train
    opt = torch.optim.AdamW(net.parameters(), lr=0.0006, betas=(0.9, 0.985), weight_decay=0.025)
    steps = (len(sizes) + 79) // 80
    sched = torch.optim.lr_scheduler.OneCycleLR(
        opt, max_lr=0.00085, total_steps=steps * epochs, pct_start=0.1
    )
    checkpoints = []
    path = folder / "position.safetensors"
    best = float("inf")
    for epoch in range(1, epochs + 1):
        t = time.monotonic()
        net.train()
        for step, (ix, count) in enumerate(m.batches(80, sizes, rng)):
            if step % 15 == 0:
                check_stop()
            signals = flags[ix]
            passed = (torch.rand_like(signals) > 0.12) & (torch.rand_like(signals[:, :1]) > 0.18)
            hidden = net.prefix(x[ix, :count], signals * passed, left[ix, :count], total[ix])
            target = y[ix, :count]
            heads = net.factors_all(hidden, x[ix, :count], target, left[ix, :count])
            loss, *_ = m.objectives(heads, target)
            opt.zero_grad(set_to_none=True)
            loss.backward()
            nn.utils.clip_grad_norm_(net.parameters(), 1.0)
            opt.step()
            sched.step()
        scores, ids, metrics = evaluate(net, dev)
        val = scores["boxNll"] + scores["roleNll"]
        if not np.isfinite(val):
            raise ValueError("Nonfinite evaluation")
        if val < best:
            best = val
            chosen = epoch
            fingerprint = descriptor(net, path)
            np.savez_compressed(folder / "development.npz", ids=ids, values=metrics)
        checkpoints.append(scores)
        fit.write(checkpoints, folder / "epochs.json")
        if epoch in (1, epochs) or epoch % 4 == 0:
            print(folder.name, epoch, scores, round(time.monotonic() - t, 1), "s", flush=True)
    net.load_state_dict(load_file(str(path)))
    net.eval()
    return dict(epoch=chosen, weights=fingerprint, metrics=checkpoints[chosen - 1])


def count_errors(rows, required):
    discrepancies = 0
    for screen, expected in zip(rows, required):
        count = np.bincount([r[0] for r in screen], minlength=m.DIM)
        discrepancies += int(np.any(expected != count))
    return discrepancies


@torch.no_grad()
def probe(raw, net, prior, device, seed):
    t, o, f, split, g = raw
    idx = np.random.default_rng(711).choice(np.flatnonzero(split == 1), size=768, replace=False)
    counts = inv.counts(raw)

    def record(i):
        return tuple(map(tuple, t[o[i] : o[i + 1] - 1].tolist()))

    seen = {record(i) for i in np.flatnonzero(split == 0)}
    ref = [record(i) for i in idx]
    out = {}
    for supplied in (True, False):
        torch.manual_seed(seed + 689)
        rows = []
        required = []
        clipped = 0
        for block in np.array_split(idx, 6):
            check_stop()
            flags = torch.as_tensor(f[block], device=device, dtype=torch.float)
            if supplied:
                inputs = torch.as_tensor(counts[block], device=device)
            else:
                inputs = prior(flags)
            layout, n = inv.generate(net, flags, inputs)
            rows.extend(layout)
            required.extend(inputs.cpu().numpy())
            clipped += n
        tag = "required" if supplied else "learned"
        stats = compare_real(rows, ref)
        error = count_errors(rows, required)
        if error != clipped:
            raise ValueError("An inventory was not preserved")
        stats.update(
            discrepancies=error,
            censored=clipped,
            identical=sum(r in seen for r in rows),
            exactTen=sum(len(r) >= 10 and r in seen for r in rows),
        )
        out[tag] = stats
        print(tag, stats["average"], stats["quantileLengths"], stats["identical"], error, flush=True)
    return out


def run(args):
    dev = fit.select_device()
    raw = corpus.read()
    train_data = inv.batchset(raw, 0, dev)
    valid_data = inv.batchset(raw, 1, dev)
    prior_dir = OUT / "inventory-v2"
    prior_dir.mkdir(exist_ok=True)
    for seed in fit.SEEDS[: args.seeds]:
        prior_folder = prior_dir / str(seed)
        prior_folder.mkdir(exist_ok=True)
        if (prior_folder / "prior.json").exists():
            verified = json.loads((prior_folder / "prior.json").read_bytes())
            path = prior_folder / "counts.safetensors"
            if (
                sha256(path.read_bytes()).hexdigest() != verified["weights"]
                or verified["seed"] != seed
                or verified["source"] != fit.signature()
            ):
                raise ValueError("Mismatched inventory prior")
            inventory = inv.Prior().to(dev)
            inventory.load_state_dict(load_file(str(path)))
            inventory.eval()
        else:
            inventory = prior(raw, seed, dev, prior_folder)
        methods = [False, True] if args.mode == "both" else [args.mode == "relative"]
        for relative in methods:
            folder = folder_for(relative, seed, args.epochs, args.width, args.layers)
            folder.mkdir(exist_ok=True)
            cfg = dict(width=args.width, layers=args.layers, relative=relative)
            torch.manual_seed(seed)
            net = inv.Planner(**cfg).to(dev)
            baseline = folder / "record.json"
            revised = folder / "window-v2.json"
            if baseline.exists():
                result = json.loads(baseline.read_bytes())
                pos = folder / "position.safetensors"
                if (
                    result["setting"] != cfg
                    or result["source"] != fit.signature()
                    or result["seed"] != seed
                    or sha256(pos.read_bytes()).hexdigest() != result["weights"]
                ):
                    raise ValueError("Stale layout checkpoint")
                net.load_state_dict(load_file(str(pos)))
                net.eval()
            else:
                result = arrange(net, train_data, valid_data, seed, args.epochs, folder)
                result.update(setting=cfg, seed=seed, source=fit.signature())
                fit.write(result, baseline)
            count_id = sha256((prior_folder / "counts.safetensors").read_bytes()).hexdigest()
            if revised.exists():
                cached = json.loads(revised.read_bytes())
                if cached["weights"] != result["weights"] or cached["inventory"] != count_id:
                    raise ValueError("Stale free-generation probe")
                continue
            result["inventory"] = count_id
            result["numeric"] = probe(raw, net, inventory, dev, seed)
            fit.write(result, revised)


if __name__ == "__main__":
    cli = argparse.ArgumentParser()
    cli.add_argument("--mode", choices=("absolute", "relative", "both"), default="both")
    cli.add_argument("--seeds", type=int, choices=(1, 2, 3), default=1)
    cli.add_argument("--epochs", type=int, choices=(4, 16, 24, 36, 48), default=24)
    cli.add_argument("--width", type=int, choices=(96, 128, 192), default=128)
    cli.add_argument("--layers", type=int, choices=(2, 4, 6), default=4)
    args = cli.parse_args()
    with fit.awake(True):
        run(args)
