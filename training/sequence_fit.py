"""Foreground-only training of screen sequences. Saves numbers, never a rendered screen."""

from training import sequence_model as m
from training.sequence_model import np, torch, corpus
from training.sequence_data import OUT
from training.night_train import awake
from safetensors.torch import save_file, load_file
import json
import argparse
import time
from hashlib import sha256

SEEDS = (139, 221, 653)
MODELS = ("one", "average", "sequence")


def parameters(arch, width=128, layers=4, conditional=True):
    return dict(arch=arch, width=width, layers=layers, drop=0.12, condition=conditional)


def experiment(cfg, seed, epochs):
    return OUT / (
        ".".join(
            [
                cfg["arch"],
                str(cfg["width"]),
                str(cfg["layers"]),
                "intent" if cfg["condition"] else "plain",
                str(epochs),
                str(seed),
            ]
        )
    )


def select_device():
    torch.set_num_threads(3)
    torch.set_float32_matmul_precision("high")
    return torch.device("cuda" if torch.cuda.is_available() else "cpu")


def signature():
    return sha256(corpus.CACHE.read_bytes()).hexdigest()


def load(folder, device):
    config = json.loads((folder / "summary.json").read_bytes())
    weights = folder / "best.safetensors"
    if config["source"] != signature() or config["weights"] != sha256(weights.read_bytes()).hexdigest():
        raise ValueError("Incompatible checkpoint")
    net = m.Decoder(**config["parameters"]).to(device)
    net.load_state_dict(load_file(str(weights)), strict=True)
    return net.eval(), config


def write(data, dest):
    tmp = dest.with_suffix(".working")
    tmp.write_text(json.dumps(data, sort_keys=True, allow_nan=False), encoding="utf-8")
    tmp.replace(dest)


def train(device, training, validation, params, seed, epochs, batch_size):
    folder = experiment(params, seed, epochs)
    folder.mkdir(parents=True, exist_ok=True)
    if (folder / "summary.json").exists():
        _, record = load(folder, device)
        print("existing", folder.name, record["selected"], flush=True)
        return
    torch.manual_seed(seed)
    rng = np.random.default_rng(seed)
    net = m.Decoder(**params).to(device)
    print(folder.name, "weights", sum(w.numel() for w in net.parameters()), "on", device, flush=True)
    opt = torch.optim.AdamW(net.parameters(), lr=0.0006, betas=(0.9, 0.985), weight_decay=0.025)
    (x, y, act), lengths, _ = training
    nsteps = (len(lengths) + batch_size - 1) // batch_size
    schedule = torch.optim.lr_scheduler.OneCycleLR(
        opt, max_lr=0.0009, total_steps=nsteps * epochs, pct_start=0.09
    )
    best = float("inf")
    history = []
    path = folder / "best.safetensors"
    for epoch in range(1, epochs + 1):
        clock = time.monotonic()
        net.train()
        for step, (ix, stop) in enumerate(m.batches(batch_size, lengths, rng)):
            if step % 25 == 0 and ((corpus.LOCAL / "STOP").exists() or (OUT / "STOP").exists()):
                raise InterruptedError("User stopped study")
            flags = act[ix]
            # Some screens carry no clues about the product. Randomly dropping
            # all or a part of the action signal teaches the same model both cases.
            passed = (torch.rand_like(flags) > 0.12) & (torch.rand_like(flags[:, :1]) > 0.18)
            target = y[ix, :stop]
            hidden = net.context(x[ix, :stop], flags * passed)
            logits = net.factors(hidden, target)
            loss, *_ = m.objectives(logits, target)
            opt.zero_grad(set_to_none=True)
            loss.backward()
            torch.nn.utils.clip_grad_norm_(net.parameters(), 1.0)
            opt.step()
            schedule.step()
        report, values, indices = m.evaluate(net, validation)
        if not np.isfinite(values).all():
            raise ValueError("Nonfinite validation measurements")
        selected = report["roleNll"] + report["boxNll"]
        if selected < best:
            best = selected
            selected_at = epoch
            save_file({k: v.detach().cpu().contiguous() for k, v in net.state_dict().items()}, str(path))
        history.append(report)
        write(history, folder / "epochs.json")
        if epoch in (1, epochs) or epoch % 4 == 0:
            print(epoch, report, round(time.monotonic() - clock, 2), "s", flush=True)
    net.load_state_dict(load_file(str(path)), strict=True)
    full, measure, indices = m.evaluate(net, validation)
    hidden, without, other = m.evaluate(net, validation, True)
    assert np.array_equal(indices, other)
    np.savez_compressed(folder / "development.npz", ids=indices, measured=measure, without=without)
    payload = dict(
        source=signature(),
        parameters=params,
        seed=seed,
        epochs=epochs,
        batch=batch_size,
        selected=selected_at,
        conditioned=full,
        masked=hidden,
        weights=sha256(path.read_bytes()).hexdigest(),
    )
    write(payload, folder / "summary.json")


def run(opt):
    dev = select_device()
    raw = corpus.read()
    train_data = m.dataset(raw, 0, dev)
    validation = m.dataset(raw, 1, dev)
    methods = MODELS if opt.arch == "all" else [opt.arch]
    for seed in SEEDS[: opt.seeds]:
        for arch in methods:
            cfg = parameters(arch, opt.width, opt.layers, not opt.plain)
            train(dev, train_data, validation, cfg, seed, opt.epochs, opt.batch)


if __name__ == "__main__":
    p = argparse.ArgumentParser()
    p.add_argument("--arch", choices=(*MODELS, "all"), default="all")
    p.add_argument("--epochs", type=int, default=24)
    p.add_argument("--batch", type=int, default=80)
    p.add_argument("--seeds", type=int, choices=(1, 2, 3), default=1)
    p.add_argument("--width", type=int, choices=(96, 128, 192, 256), default=128)
    p.add_argument("--layers", type=int, choices=(2, 4, 6), default=4)
    p.add_argument("--plain", action="store_true")
    opt = p.parse_args()
    if not 3 <= opt.epochs <= 100 or not 8 <= opt.batch <= 256:
        raise ValueError("Bounded training parameters required")
    with awake(True):
        run(opt)
