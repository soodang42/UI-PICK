"""Leave one source sheet out. Fit foreground probabilities without layouts."""

from training import focal_model as m, sequence_fit as base
from training.focal_data import ROOT, digest, stop
from training.sequence_fit import np, torch
from time import monotonic
import argparse
import json

OUT = ROOT / "fits"


def identity():
    return dict(
        model=digest(m.__file__),
        trainer=digest(__file__),
        data=m.data.signature("train"),
        inputs=digest(m.data.path("train")),
    )


def folder(fold, kind, seed):
    return OUT / f"{fold}-{kind}-{seed}"


def source(device):
    batch = m.data.load("train")
    x = torch.tensor(batch["x"], device=device, dtype=torch.float32).permute(0, 3, 1, 2) / 255
    roi = torch.tensor(batch["roi"], device=device, dtype=torch.float32)
    y = m.coarse(roi)
    deep = torch.tensor(batch["tokens"], device=device, dtype=torch.float32).permute(0, 3, 1, 2)
    if y.amin() < 0 or y.amax() > 1 or not (y.sum((1, 2)) > 0).all() or not torch.isfinite(deep).all():
        raise ValueError("Invalid supervision")
    return x, y, deep, batch["group"]


def checkpoint(fold, kind, seed, epoch):
    return folder(fold, kind, seed) / f"{epoch}.safetensors"


def read(fold, kind, seed, epoch, device):
    f = checkpoint(fold, kind, seed, epoch)
    d = json.loads((f.parent / "train.json").read_bytes())
    if (
        d["stamp"] != identity()
        or d["config"] != [fold, kind, seed]
        or digest(f) != d["weights"][str(epoch)]
    ):
        raise ValueError("Wrong checkpoint")
    model = m.Map(kind)
    model.load_state_dict(base.load_file(str(f)))
    return model.to(device).eval()


def train(all_data, fold, kind, seed):
    x, y, t, g = all_data
    device = x.device
    dest = folder(fold, kind, seed)
    dest.mkdir(exist_ok=True, parents=True)
    if (dest / "train.json").exists():
        read(fold, kind, seed, max(m.WARM), device)
        return
    stop()
    tm = monotonic()
    rng = torch.Generator(device=device).manual_seed(seed + 8223)
    torch.manual_seed(seed)
    net = m.Map(kind).to(device=device, memory_format=torch.channels_last)
    hold = np.flatnonzero(g == fold)
    tr = np.flatnonzero(g != fold)
    if (fold == 3) != (len(hold) == 0) or set(g[tr]) & set(g[hold]):
        raise ValueError("Incorrect sheet assignment")
    num = 6
    per_epoch = torch.tensor(np.tile(tr, 2), device=device)
    opt = torch.optim.AdamW(net.parameters(), lr=0.005, weight_decay=0.06, fused=device.type == "cuda")
    decay = torch.optim.lr_scheduler.OneCycleLR(
        opt, 0.005, epochs=max(m.WARM), steps_per_epoch=num, pct_start=0.05, div_factor=6
    )
    history = []
    hashes = {}
    predictions = []
    for epoch in range(1, max(m.WARM) + 1):
        if epoch % 8 == 1:
            stop()
        net.train()
        avg = 0
        for j in range(num):
            xin, yin, h = m.augment(x[per_epoch], y[per_epoch], t[per_epoch], rng)
            opt.zero_grad(set_to_none=True)
            loss = m.objective(net, xin.contiguous(memory_format=torch.channels_last), yin, h)
            loss.backward()
            torch.nn.utils.clip_grad_norm_(net.parameters(), 1.0)
            opt.step()
            decay.step()
            avg += loss.detach() / num
        if epoch in m.WARM:
            net.eval()
            history.append([epoch, float(avg)])
            f = checkpoint(fold, kind, seed, epoch)
            base.save_file({k: v.contiguous() for k, v in net.state_dict().items()}, str(f))
            hashes[str(epoch)] = digest(f)
            if len(hold):
                with torch.inference_mode():
                    pred = m.score(net, m.features(x[hold])).cpu().numpy()
                    if not np.isfinite(pred).all():
                        raise ValueError("Invalid scores")
                    predictions.append(pred)
    elapsed = round(monotonic() - tm, 1)
    predictions_file = dest / "prediction.npz"
    np.savez_compressed(predictions_file, held=hold, p=np.asarray(predictions))
    config = dict(
        config=[fold, kind, seed],
        weights=hashes,
        curve=history,
        stamp=identity(),
        seconds=elapsed,
        prediction=digest(predictions_file),
    )
    base.write(config, dest / "train.json")
    print(fold, kind, seed, len(tr), elapsed, history[-1][-1], flush=True)


def run():
    device = base.select_device()
    batch = source(device)
    print(device, batch[0].shape, flush=True)
    for seed in m.SEEDS:
        for k in m.TYPES:
            for fold in range(4):
                train(batch, fold, k, seed)


if __name__ == "__main__":
    argparse.ArgumentParser().parse_args()
    with base.awake(True):
        run()
