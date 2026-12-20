"""Fit language-conditioned rectified flows. The development loss is only
a denoising diagnostic. Complete generation is evaluated separately, using
sampled counts, without reveal of any held-out layout.
"""

from training import outline_model as m, brief_fit as inventory
from training.outline_model import torch, nn, np, Path, base, brief, sha256, ROOT
from time import monotonic
from dataclasses import dataclass
import argparse
import json
import copy

data = brief.data
SEEDS = base.SEEDS
EPOCHS = 112
BATCH = 176
ASSESS = 4
PATIENCE = 8
MODES = brief.INPUTS


def code():
    return sha256((m.identity() + inventory.stamp()).encode() + Path(__file__).read_bytes()).hexdigest()


def path(mode, seed):
    if mode not in MODES or seed not in SEEDS:
        raise ValueError("Unknown experiment")
    return ROOT / f"{mode}-{seed}"


def read(mode, seed, device):
    dest = path(mode, seed)
    saved = json.loads((dest / "record.json").read_bytes())
    weights = dest / "model.safetensors"
    if (
        saved["stamp"] != code()
        or saved["hash"] != sha256(weights.read_bytes()).hexdigest()
        or saved["config"] != [mode, seed]
    ):
        raise ValueError("Incompatible model")
    net = m.Field()
    net.load_state_dict(base.load_file(str(weights)))
    return net.to(device).eval(), saved


@dataclass
class Samples:
    text: torch.Tensor
    ids: np.ndarray
    apps: np.ndarray
    labels: torch.Tensor
    lengths: np.ndarray
    tags: torch.Tensor
    ordinal: torch.Tensor
    areas: torch.Tensor

    def features(self, mode, seed):
        selected = brief.previous.caption(self.ids, seed)
        return brief.caption(self.text, selected, mode)

    def batch(self, mode_text, index, w):
        return (
            self.labels[index],
            mode_text[index],
            self.tags[index, :w],
            self.ordinal[index, :w],
            self.areas[index, :w],
        )


def source(part, device):
    if part not in ("train", "valid"):
        raise ValueError("No final data in training")
    x, ids, apps, rect = data.load(part)
    targets = m.order_targets(rect)
    labels = brief.inventory(rect)
    y = torch.tensor(labels, device=device)
    tags, ordinal = m.describe(y, rect.shape[1])
    if not np.array_equal(tags.cpu().numpy(), targets[:, :, 0]):
        raise ValueError("Role aliasing")
    return Samples(
        torch.tensor(x, device=device, dtype=torch.float32),
        ids,
        apps,
        y,
        labels.sum(1),
        tags,
        ordinal,
        torch.tensor(targets[:, :, 1:], dtype=torch.float32, device=device),
    )


@torch.inference_mode()
def assess(net, dev, captions):
    net.eval()
    device = dev.text.device
    gen = torch.Generator(device=device).manual_seed(74399)
    scores = torch.zeros(len(dev.ids), device=device)
    for words in captions:
        noise = torch.randn(dev.areas.shape, device=device, generator=gen)
        stage = torch.rand(len(scores), 1, device=device, generator=gen)
        for ix, w in base.m.batches(224, dev.lengths, None):
            scores[ix] += m.objective(
                net, *dev.batch(words, ix, w), noise[ix, :w], stage[ix], relations=False
            )
    out = brief.previous.aggregate(scores.cpu().numpy()[:, None] / len(captions), dev.apps).mean()
    if not np.isfinite(out):
        raise FloatingPointError("Invalid development score")
    return float(out)


def train(group, dev, mode, seed):
    root = path(mode, seed)
    root.mkdir(parents=True, exist_ok=True)
    device = group.text.device
    if (root / "record.json").exists():
        read(mode, seed, device)
        return
    begin = monotonic()
    torch.manual_seed(seed)
    rng = np.random.default_rng(1733 + seed)
    model = m.Field().to(device)
    model.mean.copy_(brief.previous.center(group.text, group.ids, mode))
    ema = copy.deepcopy(model).requires_grad_(False)
    old, online = list(ema.parameters()), list(model.parameters())
    opt = torch.optim.AdamW(
        model.parameters(), lr=0.0008, weight_decay=0.035, fused=device.type == "cuda"
    )
    n_steps = (len(group.ids) + BATCH - 1) // BATCH
    plan = torch.optim.lr_scheduler.OneCycleLR(
        opt, 0.0008, epochs=EPOCHS, steps_per_epoch=n_steps, pct_start=0.065, div_factor=9
    )
    captions = [dev.features(mode, brief.previous.FIXED + j * 3307) for j in range(4)]
    history = []
    best = float("inf")
    chosen = step = 0
    f = root / "model.safetensors"
    for epoch in range(1, EPOCHS + 1):
        data.stop()
        model.train()
        words = group.features(mode, seed * 4177 + epoch * 13)
        total = 0
        for ix, w in base.m.batches(BATCH, group.lengths, rng):
            w = ((w + 7) // 8) * 8
            local = group.batch(words, ix, w)
            noise = torch.randn_like(local[-1])
            t = torch.rand(len(ix), 1, device=device)
            opt.zero_grad(set_to_none=True)
            with torch.autocast("cuda", enabled=device.type == "cuda", dtype=torch.bfloat16):
                loss = m.objective(model, *local, noise, t).mean()
            loss.backward()
            nn.utils.clip_grad_norm_(model.parameters(), 1.0)
            opt.step()
            plan.step()
            total += loss.detach() * len(ix)
            step += 1
            with torch.no_grad():
                torch._foreach_lerp_(old, online, max(0.006, 2.0 / (step + 2)))
        if epoch == 1 or epoch % ASSESS == 0:
            data.stop()
            err = assess(ema, dev, captions)
            elapsed = round(monotonic() - begin, 1)
            history.append([epoch, float(total) / len(words), err, elapsed])
            if err < best:
                best, chosen = err, epoch
                tmp = f.with_suffix(".tmp")
                base.save_file(ema.state_dict(), str(tmp))
                tmp.replace(f)
            print(mode, seed, epoch, round(err, 6), "best", chosen, elapsed, flush=True)
            base.write(history, root / "curve.json")
            if epoch >= 48 and epoch - chosen >= PATIENCE * ASSESS:
                break
    base.write(
        dict(
            stamp=code(),
            hash=sha256(f.read_bytes()).hexdigest(),
            config=[mode, seed],
            epochs=epoch,
            chosen=chosen,
            best=best,
            curve=history,
            parameters=sum(w.numel() for w in online),
            screens=len(group.ids),
            groups=len(set(group.apps)),
        ),
        root / "record.json",
    )


def main():
    device = base.select_device()
    tr = source("train", device)
    dev = source("valid", device)
    if set(tr.apps) & set(dev.apps):
        raise ValueError("App overlap")
    print(device, len(tr.ids), len(dev.ids), code(), flush=True)
    for seed in SEEDS:
        for mode in ("whole", "short", "blank"):
            train(tr, dev, mode, seed)


if __name__ == "__main__":
    argparse.ArgumentParser().parse_args()
    with base.awake(True):
        main()
