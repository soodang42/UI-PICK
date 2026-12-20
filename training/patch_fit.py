"""Train neural maps of human critique marks. All model selection is exploratory.

A mark is a place a reviewer mentioned, not proof of a defect. Models trained on
the grouped development population never inspect held-out expert pairs.
"""

from training import critique_patches as source, critique_topics as topic
from training.visual_encoder import np, LOCAL
from training.gaze_fit import score
from training.night_train import awake
from scipy.ndimage import gaussian_filter
import argparse
import json
import os
import time

OUT = LOCAL / "regional"
os.environ.setdefault("CUBLAS_WORKSPACE_CONFIG", ":4096:8")
import torch
import torch.nn as nn
import torch.nn.functional as F

K = len(source.KINDS)
H, W = source.H, source.W
SCALES = ("local", "context", "scene")
CYCLES = (4, 10, 20)
STEPS = 32
SEED = (2831, 7837, 9631)
CHANNELS = 40


def grid():
    y, x = np.mgrid[:H, :W]
    y = (y + 0.5) / H
    x = (x + 0.5) / W
    return np.stack(
        [x - 0.5, y - 0.5, np.abs(x - 0.5), np.abs(y - 0.5), np.sin(np.pi * x), np.sin(np.pi * y)],
        axis=0,
    ).astype("f")


class Predictor(nn.Module):
    def __init__(self, mode, n_inputs):
        super().__init__()
        hidden = CHANNELS
        self.first = nn.Sequential(
            nn.Dropout2d(0.08), nn.Conv2d(n_inputs, hidden, 1), nn.GroupNorm(5, hidden), nn.GELU()
        )
        self.path = (
            nn.Identity()
            if mode == "local"
            else nn.Sequential(
                nn.Conv2d(hidden, hidden, 3, padding=1),
                nn.GroupNorm(5, hidden),
                nn.GELU(),
                nn.Dropout2d(0.15),
                nn.Conv2d(hidden, hidden, 3, padding=2, dilation=2),
                nn.GroupNorm(5, hidden),
                nn.GELU(),
            )
        )
        self.final = nn.Conv2d(hidden, K, 1)
        self.with_context = mode != "local"

    def forward(self, z):
        h = self.first(z)
        if self.with_context:
            h = h + self.path(h)
        return self.final(h)


def center(tr, features, device):
    mean = torch.zeros(features.shape[-1], device=device)
    square = torch.zeros_like(mean)
    for j in range(0, len(tr), 50):
        raw = features[tr[j : j + 50]].float()
        mean += raw.sum((0, 1, 2))
        square += raw.square().sum((0, 1, 2))
    n = len(tr) * H * W
    mean /= n
    return mean, (square / n - mean.square()).clip(min=1e-7).sqrt()


def marginal(y, tr):
    # Average maps are estimated only inside the training partition.
    summed = y[tr].sum(axis=0)
    numerator = gaussian_filter(summed, (0, 0.6, 0.6))
    base = numerator / numerator.sum(axis=(1, 2), keepdims=True).clip(0.001)
    prior = (base + 0.05 / (H * W)) / 1.05
    if not np.allclose(prior.sum(axis=(1, 2)), 1, atol=1e-4):
        raise ValueError("No positive training maps for a head")
    return prior


def train(mode, seed, train_id, held_id, y, prior, buffers, epochs=CYCLES, *, freeze_at=None):
    device = buffers[0].device
    torch.manual_seed(seed)
    rng = np.random.default_rng(seed)
    data = buffers if mode == "scene" else buffers[:1]
    stats = [center(train_id, m, device) for m in data]
    space = torch.as_tensor(grid(), device=device)
    offset = torch.as_tensor(np.log(prior), device=device)
    truth = torch.as_tensor(y, device=device)
    present = truth[train_id].sum((0, 2, 3))
    task = (present.mean() / present).sqrt().clip(0.55, 2.2)
    target = Predictor(mode, sum(a.shape[-1] for a in data) + space.shape[0]).to(device)
    opt = torch.optim.AdamW(target.parameters(), lr=0.0012, weight_decay=0.035)
    batches = (len(train_id) + STEPS - 1) // STEPS
    lr = torch.optim.lr_scheduler.CosineAnnealingLR(opt, batches * max(epochs), eta_min=0.00010)

    def predict(ids):
        layers = [
            ((raw[ids].float() - mean) / sigma).clamp(-4, 4).permute(0, 3, 1, 2)
            for raw, (mean, sigma) in zip(data, stats)
        ]
        layers.append(space[None].expand(len(ids), -1, -1, -1))
        return target(torch.cat(layers, dim=1)) + offset[None]

    scores = []
    for epoch in range(1, 1 + max(epochs)):
        if (LOCAL / "STOP").exists() or (OUT / "STOP").exists():
            raise InterruptedError("Stopped before next epoch")
        target.train()
        shuffled = rng.permutation(train_id)
        for start in range(0, len(shuffled), STEPS):
            ids = shuffled[start : start + STEPS]
            logits = predict(ids).flatten(2)
            logp = F.log_softmax(logits, dim=-1)
            mass = truth[ids].flatten(2)
            loss = -((logp * mass).sum(dim=2) * task).sum() / (mass.sum(dim=2) * task).sum().clip(
                min=1.0
            )
            opt.zero_grad(set_to_none=True)
            loss.backward()
            nn.utils.clip_grad_norm_(target.parameters(), 1.0)
            opt.step()
            lr.step()
        if freeze_at == epoch:
            saved = {
                name: value.detach().cpu().contiguous() for name, value in target.state_dict().items()
            }
            for i, (mean, sigma) in enumerate(stats):
                saved["mean" + str(i)] = mean.cpu()
                saved["scale" + str(i)] = sigma.cpu()
            saved["offset"] = offset.detach().cpu()
            return saved
        if held_id is not None and epoch in epochs:
            target.eval()
            with torch.no_grad():
                z = [
                    predict(held_id[i : i + STEPS]).flatten(2).softmax(dim=-1).cpu().numpy()
                    for i in range(0, len(held_id), STEPS)
                ]
            scores.append(np.concatenate(z))
    return np.stack(scores)


def path(mode, digit, seed):
    return OUT / f"dev-v1-{mode}-{digit}-{seed}.npz"


def fit_all(device, attempts, modes, fold=None):
    ids, groups, y, counts, hand, deep = source.read()
    buffers = [torch.as_tensor(mat, device=device) for mat in (hand, deep)]
    print(device, "screens", len(ids), "regions", counts["marked"]["all"], flush=True)
    for digit, (tr, va) in enumerate(topic.folds(groups)):
        if fold is not None and digit != fold:
            continue
        if set(groups[tr]) & set(groups[va]):
            raise ValueError("Data leakage")
        pos = marginal(y, tr)
        for seed in SEED[:attempts]:
            for mode in modes:
                save = path(mode, digit, seed)
                if save.exists():
                    continue
                start = time.monotonic()
                out = train(mode, seed + digit * 73, tr, va, y, pos, buffers)
                if not np.all(np.isfinite(out)) or not np.allclose(out.sum(axis=3), 1.0, atol=1e-4):
                    raise ValueError("Invalid spatial scores")
                np.savez_compressed(save, held=ids[va], epochs=CYCLES, dist=out.astype("f2"))
                print(
                    "group",
                    digit,
                    "seed",
                    seed,
                    mode,
                    round(time.monotonic() - start, 1),
                    "s",
                    flush=True,
                )


def assess(method, prediction, observed, baseline, groups):
    rows = {}
    for j, k in enumerate(source.KINDS):
        keep = observed[:, j].sum(axis=1) > 0
        labels = observed[keep, j]
        p = prediction[keep, j].astype("f")
        p /= p.sum(axis=1, keepdims=True)
        x = score(p, labels)
        ref = score(baseline[keep, j], labels)
        result = {field: round(float(t.mean()), 6) for field, t in x.items()}
        result["n"] = len(labels)
        if method != "prior":
            change = np.column_stack([ref["bits"] - x["bits"], x["top20"] - ref["top20"]])
            result["gain95"] = topic.intervals(groups[keep], change, 2000)
        rows[k] = result
    return rows


def review(attempts):
    ids, groups = topic.inp.split()
    y, count = source.marked(ids)
    n = len(ids)
    folds = topic.folds(groups)
    prior = np.zeros((n, K, H * W), dtype="f")
    for tr, va in folds:
        prior[va] = marginal(y, tr).reshape(1, K, H * W)
    target = y.reshape(n, K, H * W)
    table = {"prior": assess("prior", prior, target, prior, groups)}
    pred = {}
    for mode in SCALES:
        estimates = np.zeros((len(CYCLES), n, K, H * W), dtype="f")
        for digit, (_, va) in enumerate(folds):
            for seed in SEED[:attempts]:
                with np.load(path(mode, digit, seed), allow_pickle=False) as row:
                    if not np.array_equal(row["held"], ids[va]) or row["epochs"].tolist() != list(
                        CYCLES
                    ):
                        raise ValueError("Held stimuli differ")
                    estimates[:, va] += row["dist"].astype("f") / attempts
        for i, epoch in enumerate(CYCLES):
            key = mode + "-" + str(epoch)
            table[key] = assess(key, estimates[i], target, prior, groups)
            if epoch == 10:
                pred[mode] = estimates[i].copy()
    pairs = {}
    for before, after in (("local", "context"), ("context", "scene")):
        pairs[after] = assess(after, pred[after], target, pred[before], groups)
    result = dict(
        eligibleScreens=n,
        groups=int(len(set(groups))),
        attempts=attempts,
        reports=count,
        summary=table,
        againstSimplerAtTen=pairs,
    )
    for name, values in table.items():
        print(name, values["all"]["bits"], values["all"]["top20"])
    path_summary = OUT / f"summary-{attempts}.json"
    payload = json.dumps(result, sort_keys=True, allow_nan=False)
    if path_summary.exists() and path_summary.read_text(encoding="utf8") != payload:
        raise ValueError("Changed result")
    path_summary.write_text(payload, encoding="utf8")


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("mode", choices=("train", "review"))
    parser.add_argument("--seeds", type=int, choices=(1, 2, 3), default=1)
    parser.add_argument("--fold", type=int, choices=range(5))
    parser.add_argument("--family", choices=SCALES)
    args = parser.parse_args()
    OUT.mkdir(exist_ok=True)
    if args.mode == "review":
        review(args.seeds)
    else:
        torch.set_num_threads(3)
        torch.use_deterministic_algorithms(True)
        device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
        with awake(True):
            fit_all(device, args.seeds, [args.family] if args.family else SCALES, args.fold)
