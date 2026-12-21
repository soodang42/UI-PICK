"""Fit public subject predictors on foreground supervision, never on UI PICK.

Train an additional patch-relational objective on the training partition only.
Checkpoints and probabilities are local. No UI PICK design or artwork output.
"""

from training import subject_fit as prior, framing_model as net
from training.subject_fit import data, base, stop, digest, json, np, torch, K
from time import monotonic
import argparse

OUT = data.ROOT.parent / "framing-v1"
BATCH = 64


def source(batch, manifest):
    masks, stamp = prior.prepare(batch["group"], manifest)
    provenance = dict(
        previous=stamp,
        features=digest(net.__file__),
        learning=digest(__file__),
        corpus=digest(data.__file__),
        epochs=list(net.TIMES),
        seeds=list(net.SEEDS),
    )
    return masks, provenance


def folder(i, method, seed):
    if i not in range(K + 1) or method not in net.MODES or seed not in net.SEEDS:
        raise ValueError("Unknown condition")
    return OUT / f"f{i}-{method}-{seed}"


def check(i, method, seed, stamp, weights=True):
    f = folder(i, method, seed)
    rec = json.loads((f / "record.json").read_bytes())
    if (
        rec["config"] != [i, method, seed]
        or rec["source"] != stamp
        or rec["prob"] != digest(f / "valid.npz")
    ):
        raise ValueError("Stale result")
    if weights and any(digest(f / f"{ep}.safetensors") != rec["weights"][str(ep)] for ep in net.TIMES):
        raise ValueError("Checkpoint changed")
    return rec


def restore(i, method, seed, stamp, epoch):
    record = check(i, method, seed, stamp, False)
    p = folder(i, method, seed) / f"{epoch}.safetensors"
    if record["weights"][str(epoch)] != digest(p):
        raise ValueError("Different selected model")
    obj = net.Net(method)
    obj.load_state_dict(base.load_file(str(p)))
    return obj.eval()


def fit(inputs, teacher, mat, stamp, i, method, seed):
    stop()
    f = folder(i, method, seed)
    f.mkdir(exist_ok=True, parents=True)
    if (f / "record.json").is_file():
        check(i, method, seed, stamp)
        return
    start = monotonic()
    x, y, deep, groups = inputs
    device = x.device
    rng = torch.Generator(device=device).manual_seed(seed + 1291)
    torch.manual_seed(seed)
    tr, va = data.folds(groups, (i,))
    if teacher[i, va].count_nonzero().item() != 0:
        raise ValueError("Validation family has training guidance")
    idx = torch.as_tensor(tr, device=device)
    targets = net.prior.distill(y, teacher[i], "contour")
    nn = net.Net(method).to(device=device, memory_format=torch.channels_last)
    opt = torch.optim.AdamW(nn.parameters(), lr=0.0022, weight_decay=0.055, fused=device.type == "cuda")
    steps = (len(tr) + BATCH - 1) // BATCH
    lr = torch.optim.lr_scheduler.OneCycleLR(
        opt, 0.0022, epochs=net.TIMES[-1], steps_per_epoch=steps, pct_start=0.08, div_factor=10
    )
    history, outputs, weights = [], [], {}
    for epoch in range(1, net.TIMES[-1] + 1):
        stop()
        nn.train()
        order = idx[torch.randperm(len(tr), generator=rng, device=device)]
        running = 0
        for cur in order.split(BATCH):
            hidden = deep[cur] if method != "local" else None
            z, mask, ref = net.augment(method, x[cur], targets[cur], hidden, rng)
            opt.zero_grad(set_to_none=True)
            loss = net.objective(nn, z.contiguous(memory_format=torch.channels_last), mask, ref, mat)
            loss.backward()
            torch.nn.utils.clip_grad_norm_(nn.parameters(), 1.0)
            opt.step()
            lr.step()
            running += loss.detach() / steps
        if epoch in net.TIMES:
            stop()
            nn.eval()
            history.append([epoch, float(running)])
            if not np.isfinite(history[-1][1]):
                raise ValueError("Training failed")
            p = f / f"{epoch}.safetensors"
            base.save_file({k: v.contiguous() for k, v in nn.state_dict().items()}, str(p))
            weights[str(epoch)] = digest(p)
            if len(va):
                val = torch.cat(
                    [net.predict(nn, x[at]) for at in np.array_split(va, (len(va) + 63) // 64)]
                )
                if not torch.isfinite(val).all():
                    raise ValueError("Bad prediction")
                outputs.append(val.cpu().numpy())
    stop()
    np.savez_compressed(f / "valid.npz", ids=va, outputs=np.asarray(outputs))
    elapsed = round(monotonic() - start, 1)
    record = dict(
        source=stamp,
        config=[i, method, seed],
        steps=steps * net.TIMES[-1],
        elapsed=elapsed,
        prob=digest(f / "valid.npz"),
        loss=history,
        weights=weights,
    )
    base.write(record, f / "record.json")
    print(
        i,
        method,
        seed,
        len(tr),
        "training",
        len(va),
        "validation",
        record["steps"],
        "updates",
        elapsed,
        "sec",
        round(history[-1][1], 5),
        flush=True,
    )


def inputs(batch, masks, device):
    order = data.tensors(batch, device)
    op = torch.as_tensor(data.operator().reshape(-1, 256).T, device=device, dtype=torch.float32)
    teacher = torch.as_tensor(masks, device=device, dtype=torch.float32)
    return order, teacher, op


def run(pilot):
    stop()
    device = base.select_device()
    batch, manifest = data.load()
    masks, stamp = source(batch, manifest)
    args = inputs(batch, masks, device)
    print(device, manifest["folds"], "foreground", flush=True)
    if pilot:
        fit(*args, stamp, 0, "context", net.SEEDS[0])
        return
    for seed in net.SEEDS:
        for i in range(K):
            for method in net.MODES:
                fit(*args, stamp, i, method, seed)


if __name__ == "__main__":
    cli = argparse.ArgumentParser()
    cli.add_argument("--pilot", action="store_true")
    with base.awake(True):
        run(cli.parse_args().pilot)
