"""Fit conditional distributions of unobserved title and action coordinates.

Train on the public training subset only. Pre-select epochs with disjoint
applications. This study estimates all marginals, not just their medians.
"""

from training import anchor_train as original
from training.anchor_train import (
    np,
    torch,
    nn,
    a,
    stop,
    digest,
    write,
    awake,
    threadpool_limits,
    json,
    OUT,
    SEEDS,
    FOLDS,
)
from time import monotonic

BINS = 32
EPOCHS = (8, 16, 24, 36, 48, 72, 96, 132)
DEST = OUT / "cdf-v1"
WEIGHTS = DEST / "field.json"
TRAIN = DEST / "selected.json"


def signature():
    return dict(original=original.fingerprint(), recipe=digest(__file__))


class Net(nn.Module):
    def __init__(self):
        super().__init__()
        self.body = nn.Sequential(
            nn.Linear(21, 40), nn.Tanh(), nn.Linear(40, 24), nn.Tanh(), nn.Linear(24, 4 * BINS)
        )

    def forward(self, x):
        return self.body(x).unflatten(-1, (4, BINS))


def label(y):
    centers = torch.arange(BINS, device=y.device, dtype=y.dtype)
    z = y.clamp(0, 1)[..., None] * (BINS - 1)
    return (1.0 - (centers - z).abs()).clamp_min(0)


def loss(logits, target):
    # Negative log likelihood for local modes, CRPS for ordinal calibration.
    logp = logits.log_softmax(-1)
    ce = -(target * logp).sum(-1)
    err = (logp.exp() - target).cumsum(-1).square().mean(-1)
    return (0.15 * ce + 6 * err).mean(-1)


def train(tr, val, seed):
    stop()
    torch.manual_seed(seed)
    model = Net()
    x = torch.tensor(tr.x, dtype=torch.float32)
    y = label(torch.tensor(tr.y, dtype=torch.float32))
    values = original.encode(x)
    mean = values.mean(0)
    scale = values.std(0, unbiased=False).clamp_min(0.02)

    def encode(rows):
        return ((original.encode(rows) - mean) / scale).clamp(-4, 4)

    if val:
        inputs = [encode(torch.tensor(val.draw(713 + z, z != 0), dtype=torch.float32)) for z in range(3)]
    opt = torch.optim.AdamW(model.parameters(), lr=0.005, weight_decay=0.10)
    ticks = (len(tr.group) + 127) // 128
    decay = torch.optim.lr_scheduler.OneCycleLR(
        opt, 0.005, epochs=EPOCHS[-1], steps_per_epoch=ticks, pct_start=0.09
    )
    groups = np.unique(tr.group, return_inverse=True)[1]
    w = torch.tensor(np.bincount(groups)[groups] ** -0.5, dtype=torch.float32)
    w /= w.mean()
    records = []
    for epoch in range(1, EPOCHS[-1] + 1):
        if epoch % 8 == 1:
            stop()
        jitter = torch.randn_like(x) * x.new_tensor([12.0, 18.0, 20.0, 24.0, 13.0, 18.0, 3.0])
        features = encode(torch.where(torch.rand(len(x), 1) > 0.5, (x + jitter).clamp_min(0), x))
        for ix in torch.randperm(len(x)).split(128):
            opt.zero_grad(set_to_none=True)
            z = model(features[ix])
            objective = (loss(z, y[ix]) * w[ix]).mean()
            objective.backward()
            torch.nn.utils.clip_grad_norm_(model.parameters(), 1.0)
            opt.step()
            decay.step()
        if epoch in EPOCHS:
            with torch.inference_mode():
                if val is None:
                    records.append(original.vectorize(model))
                else:
                    records.append(torch.stack([model(inp).softmax(-1) for inp in inputs]).numpy())
    return records, mean.tolist(), scale.tolist()


def choose(dataset):
    # Selection and coverage diagnostics stay within the train partition.
    allocation = original.folds(dataset)
    trial = np.empty((len(EPOCHS), 3, len(allocation), 4, BINS))
    start = monotonic()
    for fold in range(FOLDS):
        stop()
        mask = allocation == fold

        def part(ix):
            return a.Batch(dataset.group[ix], dataset.x[ix], dataset.y[ix])

        tr = part(~mask)
        va = part(mask)
        trial[:, :, mask] = np.mean([train(tr, va, seed)[0] for seed in SEEDS], axis=0)
        print("split", fold, "n", int(mask.sum()), "seconds", round(monotonic() - start, 1), flush=True)
    truth = label(torch.tensor(dataset.y)).numpy()
    crps = np.square(np.cumsum(trial - truth, axis=-1)).mean((1, 3, 4))
    mean = np.average(crps, axis=1, weights=1.0 / np.bincount(dataset.group)[dataset.group])
    j = int(np.argmin(mean))
    return j, mean.tolist()


def run():
    stop()
    DEST.mkdir(parents=True, exist_ok=True)
    if TRAIN.exists():
        record = json.loads(TRAIN.read_bytes())
        if record["code"] != signature() or record["weights"] != digest(WEIGHTS):
            raise ValueError("Changed experiment")
        return
    torch.set_num_threads(1)
    dataset = a.load("train")
    index, values = choose(dataset)
    runs = []
    for seed in SEEDS:
        history, mean, sd = train(dataset, None, seed)
        runs.append(history[index])
    write(dict(runs=runs, mean=mean, sd=sd, bins=BINS), WEIGHTS)
    write(dict(epoch=EPOCHS[index], code=signature(), scores=values, weights=digest(WEIGHTS)), TRAIN)
    print("picked", EPOCHS[index], "OOF CRPS", values[index], flush=True)


if __name__ == "__main__":
    with awake(True), threadpool_limits(limits=1):
        run()
