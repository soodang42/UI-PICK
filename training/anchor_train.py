"""Conditional point and distribution prediction for title width and action.

Only the picture rectangle, title origin and approximate type size are known.
No screen identifier, observed control, text or app name enters inference.
"""

from training import anchor_data as a
from training.anchor_data import np, mathpack as portable, stop, digest, OUT
from training.sequence_fit import torch
from training.sequence_fit import write, awake
from torch import nn
from threadpoolctl import threadpool_limits
from time import monotonic
import json

MODES = ("point", "energy", "robust")
EPOCHS = (12, 24, 40, 64, 96, 144, 192)
SEEDS = (4421, 4537, 4567)
FOLDS = 5
OUTCOME = OUT / "trained.json"


def fingerprint():
    return {
        p.relative_to(a.HOME).as_posix(): digest(p)
        for p in map(
            a.archive.Path,
            (
                __file__,
                a.__file__,
                portable.__file__,
                a.archive.__file__,
                a.legacy.__file__,
                a.scene.__file__,
                a.scene.placement_signals.__file__,
                a.HOME / "server/scene_relation.json",
                a.HOME / "server/scene_rank.json",
                a.HOME / "server/placement_signals.json",
            ),
        )
    }


def encode(t):
    left, top, width, height, tx, ty, font = t.unbind(1)
    l, b, w, h, u, v, f = (t / t.new_tensor([360, 540, 360, 540, 360, 540, 540])).unbind(1)
    return torch.stack(
        [
            l,
            b,
            w,
            h,
            u,
            v,
            f,
            1 - l - w,
            1 - b - h,
            u - l,
            v - b,
            l + w - u,
            b + h - v - f,
            l + w * 0.5 - u,
            b + h * 0.5 - v,
            ((left <= tx) & (tx <= left + width) & (top <= ty) & (ty <= top + height)).float(),
            (ty + font <= top).float(),
            (ty >= top + height).float(),
            (tx <= left).float(),
            (u - l).abs(),
            (v - b).abs(),
        ],
        1,
    )


class Cloud(nn.Module):
    def __init__(self, mode):
        super().__init__()
        if mode not in MODES:
            raise ValueError("Unknown loss")
        self.body = nn.Sequential(
            nn.Linear(21, 32),
            nn.Tanh(),
            nn.Linear(32, 24),
            nn.Tanh(),
            nn.Linear(24, 4 if mode == "point" else 32),
        )

    def forward(self, z):
        return self.body(z).sigmoid().reshape(len(z), -1, 4)


def energy(cloud, truth):
    # Energy score of a finite conditional distribution. A spread term
    # counteracts collapse of plausible placements into a single mean.
    target = torch.linalg.vector_norm(cloud - truth[:, None], dim=-1).mean(1)
    diversity = torch.cdist(cloud, cloud).mean((1, 2))
    return target - 0.5 * diversity


def folds(data):
    ids = np.unique(data.group)
    rng = np.random.default_rng(7171)
    groups = rng.permutation(ids)
    held = np.zeros(len(data.group), int)
    for n, group in enumerate(np.array_split(groups, FOLDS)):
        held[np.isin(data.group, group)] = n
    return held


def vectorize(p):
    def pack(v):
        return v.detach().numpy().astype("d").round(7).tolist()

    return [[pack(layer.weight), pack(layer.bias)] for layer in p.body if isinstance(layer, nn.Linear)]


def fit(tr, valid, mode, seed):
    torch.manual_seed(seed)
    p = Cloud(mode)
    q = torch.tensor(tr.x, dtype=torch.float32)
    y = torch.tensor(tr.y, dtype=torch.float32)
    x = encode(q)
    mean = x.mean(0)
    sd = x.std(0, unbiased=False).clamp_min(0.02)
    groups = np.unique(tr.group, return_inverse=True)[1]
    scale = torch.tensor(np.bincount(groups)[groups] ** -0.5, dtype=torch.float32)
    scale /= scale.mean()

    def normalized(inputs):
        return ((encode(inputs) - mean) / sd).clamp(-4.0, 4.0)

    opt = torch.optim.AdamW(p.parameters(), lr=0.004, weight_decay=0.09)
    ticks = (len(x) + 127) // 128
    schedule = torch.optim.lr_scheduler.OneCycleLR(
        opt, 0.004, epochs=max(EPOCHS), steps_per_epoch=ticks, pct_start=0.08
    )
    checkpoints = []
    if valid is not None:
        xval = [
            normalized(torch.tensor(valid.draw(71233, b), dtype=torch.float32)) for b in (False, True)
        ]
    for epoch in range(1, max(EPOCHS) + 1):
        if epoch % 8 == 1:
            stop()
        inp = x
        if mode == "robust":
            shift = torch.randn_like(q) * q.new_tensor([12.0, 18.0, 20.0, 24.0, 13.0, 18.0, 3.0])
            aug = (q + shift).clamp_min(0)
            inp = normalized(torch.where(torch.rand(len(q), 1) > 0.45, aug, q))
        else:
            inp = ((inp - mean) / sd).clamp(-4.0, 4.0)
        for ix in torch.randperm(len(inp)).split(128):
            value = p(inp[ix])
            objective = energy(value, y[ix])
            loss = (objective * scale[ix]).mean()
            opt.zero_grad(set_to_none=True)
            loss.backward()
            nn.utils.clip_grad_norm_(p.parameters(), 1.0)
            opt.step()
            schedule.step()
        if epoch in EPOCHS:
            with torch.inference_mode():
                if valid is None:
                    checkpoints.append(vectorize(p))
                else:
                    checkpoints.append(torch.stack([p(v) for v in xval]).numpy())
    return checkpoints, mean.tolist(), sd.tolist()


def selection(data):
    held = folds(data)
    dims = len(EPOCHS)
    grid = []
    scores = []
    for mode in MODES:
        stop()
        start = monotonic()
        measures = np.zeros((dims, 2, len(data.group), 3))
        for fold in range(FOLDS):
            mask = held == fold

            def subset(m):
                return a.Batch(data.group[m], data.x[m], data.y[m])

            tr = subset(~mask)
            val = subset(mask)
            if set(tr.group) & set(val.group):
                raise ValueError("Mixed apps")
            z = np.concatenate([np.asarray(fit(tr, val, mode, seed)[0]) for seed in SEEDS], axis=3)
            for j in range(dims):
                for i in range(2):
                    u = torch.tensor(z[j, i])
                    e = energy(u, torch.tensor(val.y)).numpy()
                    error = abs(np.median(z[j, i], 1) - val.y)
                    measures[j, i, mask] = np.stack([e, error[:, 0], error[:, 1:].mean(1)], 1)
        w = 1.0 / np.bincount(data.group)[data.group]
        agg = np.average(measures, axis=2, weights=w)
        for epoch, pair in zip(EPOCHS, agg, strict=True):
            energy_score, title, action = pair.mean(0)
            score = 0.4 * energy_score + 0.15 * title + 0.45 * action
            grid.append(dict(mode=mode, epoch=epoch, stats=pair.tolist(), score=float(score)))
            scores.append(score)
        print(
            mode,
            "best score",
            round(min(scores[-dims:]), 6),
            "sec",
            round(monotonic() - start, 1),
            flush=True,
        )
    return grid, int(np.argmin(scores))


def run():
    stop()
    OUT.mkdir(parents=True, exist_ok=True)
    if OUTCOME.exists():
        doc = json.loads(OUTCOME.read_bytes())
        if doc["code"] != fingerprint() or doc["weights"] != digest(a.WEIGHTS):
            raise ValueError("Different experiment")
        return
    torch.set_num_threads(1)
    train = a.load("train")
    print("train", len(train.group), len(np.unique(train.group)), flush=True)
    grid, index = selection(train)
    pick = grid[index]
    params = []
    for seed in SEEDS:
        checkpoints, mean, sd = fit(train, None, pick["mode"], seed)
        params.append(checkpoints[EPOCHS.index(pick["epoch"])])
    payload = dict(mean=mean, sd=sd, runs=params)
    write(payload, a.WEIGHTS)
    write(
        dict(
            choices=grid,
            selected=pick,
            code=fingerprint(),
            weights=digest(a.WEIGHTS),
            screens=len(train.group),
            apps=len(np.unique(train.group)),
        ),
        OUTCOME,
    )
    print("selected", pick, flush=True)


if __name__ == "__main__":
    with awake(True), threadpool_limits(limits=1):
        run()
