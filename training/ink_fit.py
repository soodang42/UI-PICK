"""Study a conditional high quantile of required caption opacity.

Fit data are numeric only. Aim to retain the useful artwork while keeping the
ink readable at its actual fitted size. No palette, label or position choices.
"""

from training import ink_fields as fields
from training import sequence_fit as base
from training.sequence_fit import torch
from torch import nn
import numpy as np
import json
from pathlib import Path
import argparse

CACHE = fields.CACHE
SEEDS = (105, 311, 617)
QUANTILES = (0.95, 0.975, 0.99)
RADII = np.array(fields.RANGES)
CONFIGS = ("linear", "small", "deep")


def data(part):
    with np.load(fields.cache(part), allow_pickle=False) as f:
        if json.loads(str(f["sources"])) != fields.provenance():
            raise ValueError("Recreate data after source changes")
        return f["x"], f["targets"], f["info"]


def predict(model, x):
    z = (x - model["center"]) / model["scale"]
    for i, (weight, bias) in enumerate(model["layers"]):
        z = z @ np.transpose(weight) + bias
        if i + 1 < len(model["layers"]):
            z = np.maximum(z, 0)
    return x[:, 16, None] + z * 0.05


def train(x, y, arch, q, seed, device, epochs=64):
    torch.manual_seed(seed)
    rng = np.random.default_rng(seed)
    center, scale = x.mean(0), np.maximum(x.std(0), 0.05)
    z = torch.tensor((x - center) / scale, device=device)
    labels = torch.tensor((y[:, :, 0] - x[:, 16, None]) / 0.05, device=device)
    layers = []
    dim = z.shape[1]
    for n in {"linear": [], "small": [24], "deep": [48, 24]}[arch]:
        layers.extend((nn.Linear(dim, n), nn.ReLU()))
        dim = n
    layers.append(nn.Linear(dim, len(RADII)))
    net = nn.Sequential(*layers).to(device)
    opt = torch.optim.AdamW(net.parameters(), lr=0.004, weight_decay=0.03)
    decay = torch.optim.lr_scheduler.CosineAnnealingLR(opt, epochs, eta_min=0.00005)
    for epoch in range(epochs):
        if (fields.OUT / "STOP").exists():
            raise InterruptedError()
        order = torch.tensor(rng.permutation(len(x)), device=device)
        for batch in order.split(768):
            delta = labels[batch] - net(z[batch])
            loss = (torch.relu(delta) * q + torch.relu(-delta) * (1 - q)).mean()
            opt.zero_grad(set_to_none=True)
            loss.backward()
            opt.step()
        decay.step()
    model = dict(
        center=center.tolist(),
        scale=scale.tolist(),
        layers=[
            [layer.weight.detach().cpu().tolist(), layer.bias.detach().cpu().tolist()]
            for layer in net
            if isinstance(layer, nn.Linear)
        ],
    )
    out = net(z).detach().cpu().numpy() * 0.05 + x[:, 16, None]
    if np.max(abs(out - predict(model, x))) > 0.0008:
        raise ValueError("Export mismatch")
    return model


def fit(arch, q):
    return CACHE / f"q{int(q * 1000)}-{arch}.json"


def run():
    x, y, _ = data("learn")
    device = base.select_device()
    torch.set_float32_matmul_precision("highest")
    print("ink", device, len(x), flush=True)
    for q in QUANTILES:
        for arch in CONFIGS:
            dest = fit(arch, q)
            if dest.exists():
                raise ValueError("Do not overwrite compared runs")
            record = dict(
                source=fields.hash_data(fields.cache("learn")),
                arch=arch,
                q=q,
                epochs=64,
                seeds=SEEDS,
                script=fields.hash_data(Path(__file__)),
            )
            record["models"] = [train(x, y, arch, q, seed, device) for seed in SEEDS]
            base.write(record, dest)
            print(arch, q, flush=True)


def ensemble(x, arch, q):
    obj = json.loads(fit(arch, q).read_bytes())
    if obj["source"] != fields.hash_data(fields.cache("learn")) or obj["script"] != fields.hash_data(
        Path(__file__)
    ):
        raise ValueError("Inconsistent source")
    return np.mean([predict(m, x) for m in obj["models"]], axis=0)


def choose(pred, adaptive):
    # With unit opacity, a smaller radius would mean a sharper edge. Restrict
    # reductions to weak shades. The unmodified radius is always available.
    alpha = np.clip(np.ceil(pred * 255), 4, 204) / 255
    if not adaptive:
        return alpha[:, 0], np.zeros(len(alpha), int)
    allowed = alpha <= 0.58 * RADII[None, :]
    allowed[:, 0] = True
    # Avoid paying a visibly darker central tone for a slightly shorter edge.
    allowed &= alpha <= alpha[:, 0, None] + 0.018
    idx = np.max(np.where(allowed, np.arange(len(RADII)), 0), axis=1)
    return alpha[np.arange(len(idx)), idx], idx


def compare(part, raw):
    x, y, c = raw
    if part == "learn":
        raise ValueError("Selection needs an independent set")

    def tally(alpha, idx):
        case = np.arange(len(idx))
        index = np.clip(np.rint(alpha * 255).astype(int), 0, 255)
        miss = y[case, idx, 2 + index]
        actual = index / 255
        return np.stack(
            (miss <= 0.02, actual * y[case, idx, 1], miss, actual / RADII[idx], actual), axis=1
        )

    old = x[:, 16]
    basecase = np.repeat(old[:, None], len(RADII), axis=1)
    yield "existing", tally(old, np.zeros(len(x), int))
    # Same radius choices available to the deterministic controls.
    strict = old + np.maximum(0, x[:, 17] - x[:, 3])
    for name, p in (
        ("existingAdaptive", basecase),
        ("strictAdaptive", np.repeat(strict[:, None], 3, 1)),
        ("expandedAdaptive", np.repeat((old + np.maximum(0, x[:, 19] - x[:, 3]))[:, None], 3, 1)),
    ):
        yield name, tally(*choose(p, True))


def report(metrics, c):
    answer = {}
    for name, mask in (
        ("overall", np.ones(len(c), bool)),
        ("compact", (c[:, 4] >= 24) & (c[:, 5] < 24)),
        ("wrapped", c[:, 6] > 1),
        ("small", c[:, 4] < 24),
        ("untouched", (c[:, 4] == c[:, 5]) & (c[:, 6] == 1)),
    ):
        if mask.sum():
            rows = metrics[mask]
            answer[name] = dict(
                n=len(rows), summary=rows.mean(0).tolist(), peak95=float(np.quantile(rows[:, 3], 0.95))
            )
    return answer


def investigate():
    X = data("dev")
    x, y, c = X
    for name, metric in compare("dev", X):
        print(name, np.round(metric.mean(0), 5), np.round(report(metric, c)["compact"]["summary"][0], 4))
    for q in QUANTILES:
        for arch in CONFIGS:
            pred = ensemble(x, arch, q)
            for bias in (0, 0.004, 0.008, 0.012):
                alpha, i = choose(pred + bias, True)
                j = np.arange(len(i))
                miss = y[j, i, 2 + np.rint(255 * alpha).astype(int)]
                ok = miss <= 0.02
                compact = (c[:, 4] >= 24) & (c[:, 5] < 24)
                print(
                    q,
                    arch,
                    bias,
                    np.round(
                        [
                            ok.mean(),
                            (alpha * y[j, i, 1]).mean(),
                            miss.mean(),
                            ok[compact].mean(),
                            ok[c[:, 6] > 1].mean(),
                            (alpha / RADII[i]).mean(),
                        ],
                        5,
                    ),
                )


if __name__ == "__main__":
    p = argparse.ArgumentParser()
    p.add_argument("action", choices=("train", "dev"))
    with fields.awake(True):
        (run if p.parse_args().action == "train" else investigate)()
