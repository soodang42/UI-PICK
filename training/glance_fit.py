"""Foreground training of compact web appearance students, 5 grouped folds."""

from training import first_glance as m
from training.first_glance import base, nn, torch, np, sha256, json, Path, OUT
from training.night_train import OUT as LOCAL
from time import monotonic
import argparse


def check():
    if (LOCAL / "STOP").exists():
        raise SystemExit("Stopped")


def stamp():
    return {**m.signature(), "trainer": sha256(Path(__file__).read_bytes()).hexdigest()}


def root(fold, mode, seed, steps):
    return OUT / f"fold-{fold}-{mode}-{seed}-{steps}"


def optimize(arrays, meta, fold, mode, seed, epochs, version):
    dest = root(fold, mode, seed, epochs)
    final = dest / "record.json"
    if final.exists():
        if json.loads(final.read_bytes())["signature"] != version:
            raise ValueError("Check earlier measurements")
        return
    dest.mkdir(parents=True, exist_ok=True)
    start = monotonic()
    x, y, proxy, sim, valid = arrays
    device = x.device
    torch.manual_seed(seed)
    rng = torch.Generator(device=device).manual_seed(seed + 11)
    model = m.Conv().to(device, memory_format=torch.channels_last)
    optim = torch.optim.AdamW(
        model.parameters(), lr=0.0018, weight_decay=0.035, fused=device.type == "cuda"
    )
    # Same objective horizon in cross-fit and refit. Do not compress the
    # schedule when exporting an earlier selected checkpoint.
    steps = (len(x) + 55) // 56
    decay = torch.optim.lr_scheduler.OneCycleLR(
        optim,
        max_lr=0.0018,
        epochs=max(m.EPOCHS),
        steps_per_epoch=steps,
        pct_start=0.065,
        div_factor=8.0,
        final_div_factor=60.0,
    )
    x = x.contiguous(memory_format=torch.channels_last)
    valid = valid.contiguous(memory_format=torch.channels_last)
    pred = []
    for epoch in range(1, epochs + 1):
        check()
        model.train()
        total = 0
        idx = torch.randperm(len(x), generator=rng, device=device)
        for ids in idx.tensor_split(steps):
            images = x[ids].contiguous(memory_format=torch.channels_last)
            optim.zero_grad(set_to_none=True)
            score, latent = model(images)
            loss = m.objective(score, latent, y[ids], proxy[ids], sim[ids[:, None], ids], mode)
            loss.backward()
            nn.utils.clip_grad_norm_(model.parameters(), 2.0)
            optim.step()
            decay.step()
            total += loss.detach() * len(ids)
        if epoch in m.EPOCHS:
            model.eval()
            with torch.inference_mode():
                z = torch.cat([model(b)[0] for b in valid.split(96)])
            if not torch.isfinite(z).all():
                raise FloatingPointError()
            estimate = meta["scores"][0] + z.double().cpu().numpy() * meta["scores"][1]
            pred.append(dict(epoch=epoch, fitLoss=float(total / len(x)), scores=estimate.tolist()))
    if fold == m.FOLDS:
        weights = dest / "state.safetensors"
        base.save_file({k: v.contiguous() for k, v in model.state_dict().items()}, str(weights))
        digest = sha256(weights.read_bytes()).hexdigest()
    else:
        digest = None
    seconds = round(monotonic() - start, 1)
    base.write(
        dict(
            signature=version,
            fold=fold,
            method=mode,
            seed=seed,
            epochs=epochs,
            meta=meta,
            forecasts=pred,
            weights=digest,
            seconds=seconds,
        ),
        final,
    )
    print("glance", fold, mode, seed, epochs, seconds, flush=True)


def main(args):
    version = stamp()
    device = base.select_device()
    data = m.held()
    print("study", data[-1], device, flush=True)
    if args.action == "train":
        for fold in range(m.FOLDS):
            check()
            arrays, meta = m.training_arrays(data, fold, device)
            for seed in m.SEEDS:
                for mode in m.MODES:
                    optimize(arrays, meta, fold, mode, seed, max(m.EPOCHS), version)
    else:
        spec = json.loads((OUT / "selection.json").read_bytes())
        if spec["signature"] != version:
            raise ValueError("Invalid selection")
        arrays, meta = m.training_arrays(data, m.FOLDS, device)
        mode, epoch = spec["chosen"]
        for seed in m.SEEDS:
            optimize(arrays, meta, m.FOLDS, mode, seed, epoch, version)


if __name__ == "__main__":
    p = argparse.ArgumentParser()
    p.add_argument("action", choices=("train", "refit"))
    with base.awake(True):
        main(p.parse_args())
