"""Local grouped studies of compatibility between typography, actions and navigation.

All training cases in this experiment are synthetic and come from existing
training-only matrices. Every contrast is a within-product single-field
swap. Scores measure the generation law, not a person's visual preference.
"""

from training import sequence_fit as base, choice_energy as pair, choice_folds as folds
from training.sequence_fit import torch
from training.choice_energy import data, np, night
from training.context_fit import CONTEXT
from torch import nn
from torch.nn import functional as F
from hashlib import sha256
from pathlib import Path
import json
import time
import argparse

OUT = night.OUT / "joint-choice-v1"
FIELDSETS = {"common": CONTEXT, "extended": CONTEXT + "medium shot light hue chroma".split()}
# Only attributes available in the actual profile before LLM synthesis.
FAMILIES = tuple(tuple(v) for v in pair.GROUPS.values())
EPOCHS = (4, 8, 16, 32, 48, 72)
BATCH = 1024
CONFIGS = {
    "shallow": ("common", 96, "relu", 0.28),
    "cross": ("common", 128, "cross", 0.24),
    "wide": ("extended", 128, "cross", 0.24),
    "little": ("common", 64, "cross", 0.36),
    "additive": ("common", 96, "interaction", 0.24),
}
SEEDS = base.SEEDS
VERSION = 1


def stop():
    if (night.OUT / "STOP").exists() or (OUT / "STOP").exists():
        raise InterruptedError("Interrupted")


def dataset():
    rows = []
    hashes = []
    picks = [pair.COLUMNS.index(name) for name in FIELDSETS["extended"]]
    for path in sorted((night.OUT / "matrix").glob("batch-*.bin")):
        buf = path.read_bytes()
        payload = buf[64:]
        if (
            len(payload) != 7272 * len(pair.COLUMNS)
            or buf[:32].hex() != data.BASE
            or sha256(payload).digest() != buf[32:64]
        ):
            raise ValueError("Incompatible features")
        rows.append(pair.unpack(payload, picks))
        hashes.append(buf[32:64].hex())
    if len(hashes) != len(set(hashes)) or len(hashes) != 16:
        raise ValueError("Expected 16 distinct training batches")
    # The first matrix is used for all OOF measurements only. Isolate all
    # profiles trained from the same donor collection across batches.
    return np.stack(rows), folds.partitions(), hashes


def split(rows, groups, held):
    if (
        groups.ndim != 1
        or len(groups) != rows.shape[1]
        or not np.all(np.ptp(groups.reshape(-1, 24), axis=1) == 0)
    ):
        raise ValueError("Product crossed groups")
    if held not in groups:
        raise ValueError("No such group")
    return np.vstack(rows[1:, groups != held]), rows[0, groups == held]


def vocabulary(fields):
    sizes = np.array([len(data.VALUES[k]) for k in fields])
    offsets = np.r_[0, sizes.cumsum()[:-1]]
    return sizes, offsets


def encoded(x, fields, device):
    # The extra last ID embeds both unknown values and masking as exact zero.
    size, offset = vocabulary(fields)
    u = x[:, : len(fields)]
    if np.any(u < 0):
        raise ValueError("Invalid index")
    return torch.as_tensor(np.where(u < size, u + offset, size.sum()), device=device, dtype=torch.long)


def make_pairs(x, rand, seed):
    # Sampling draws all its randomness in a dedicated NumPy generator.
    # 'seed' is the epoch, to balance all four families over training.
    count = len(x)
    tag = (np.arange(count) + seed) % len(FAMILIES)
    col = np.zeros(count, dtype=np.int64)
    for k, attributes in enumerate(FAMILIES):
        active = tag == k
        col[active] = rand.choice(attributes, size=active.sum())
    ix = np.arange(count)
    other = ix // 24 * 24 + (ix % 24 + rand.integers(1, 24, size=count)) % 24
    valid = (
        (x[ix, col] != x[other, col])
        & (x[ix, col] < pair.SIZES[col])
        & (x[other, col] < pair.SIZES[col])
    )
    index = rand.permutation(ix[valid])
    return index, col[index], other[index]


class Energy(nn.Module):
    def __init__(self, mode, width, total):
        super().__init__()
        if mode not in ("relu", "cross", "interaction"):
            raise ValueError("Unknown structure")
        self.mode = mode
        self.width = width
        self.total = int(total)
        self.a = nn.Linear(self.total, width)
        self.read = nn.Linear(width, 1, bias=False)
        if mode != "relu":
            self.b = nn.Linear(self.total, width)
            self.linear = nn.Linear(self.total, 1, bias=False)
            self.mixer = nn.Linear(width, width) if mode == "cross" else None

    def forward(self, x):
        a = self.a(x)
        if self.mode == "relu":
            return self.read(F.relu(a)).squeeze(-1)
        h = a * self.b(x)
        if self.mixer is not None:
            h = F.silu(self.mixer(h) + a)
        return (self.read(h) + self.linear(x)).squeeze(-1)


def onehot(x, total):
    return torch.zeros(len(x), total + 1, device=x.device).scatter_(1, x, 1.0)[:, :-1]


def jitter(first, second, unknown, p):
    both = torch.rand(first.shape, device=first.device) < p
    remove = both & (first == second)
    return first.masked_fill(remove, unknown), second.masked_fill(remove, unknown)


def task_keys():
    return [Path(__file__), Path(pair.__file__), Path(folds.__file__)]


def config(hashes):
    return dict(
        version=VERSION,
        hashes=hashes,
        base=data.BASE,
        code={f.name: sha256(f.read_bytes()).hexdigest() for f in task_keys()},
        settings={k: list(v) for k, v in CONFIGS.items()},
        fields=FIELDSETS,
        batch=BATCH,
        epochs=list(EPOCHS),
        seeds=list(SEEDS),
    )


def digest(cfg):
    return sha256(json.dumps(cfg, sort_keys=True).encode()).hexdigest()


def make(name, device):
    which, width, mode, p = CONFIGS[name]
    sizes, _ = vocabulary(FIELDSETS[which])
    return Energy(mode, width, sizes.sum()).to(device), FIELDSETS[which], p


@torch.inference_mode()
def differences(net, first, second):
    net.eval()
    rows = []
    for lo in range(0, len(first), 2048):
        x = torch.cat((first[lo : lo + 2048], second[lo : lo + 2048]), dim=0)
        a, b = net(onehot(x, net.total)).chunk(2)
        rows.append((a - b).cpu().numpy())
    value = np.concatenate(rows)
    if not np.isfinite(value).all():
        raise ValueError("Invalid score")
    return value


def train(training, seed, name, device, max_epoch, assess=None):
    stop()
    torch.manual_seed(seed)
    rng = np.random.default_rng(seed)
    net, fields, drop = make(name, device)
    features = encoded(training, fields, device)
    optim = torch.optim.AdamW(net.parameters(), lr=0.004, weight_decay=0.035)
    schedule = torch.optim.lr_scheduler.CosineAnnealingLR(optim, T_max=max(EPOCHS), eta_min=0.00024)
    seen = 0
    for epoch in range(1, max_epoch + 1):
        stop()
        ids, cols, donors = make_pairs(training, rng, epoch)
        triplets = torch.as_tensor(np.stack([ids, cols, donors]), device=device)
        net.train()
        for chunk in triplets.split(BATCH, dim=1):
            i, j, d = chunk
            a = features[i]
            b = a.clone()
            b[torch.arange(len(i), device=device), j] = features[d, j]
            left, right = jitter(a, b, net.total, drop)
            td = onehot(torch.cat([left, right]), net.total)
            u, v = net(td).chunk(2)
            loss = F.softplus(v - u).mean()
            optim.zero_grad(set_to_none=True)
            loss.backward()
            torch.nn.utils.clip_grad_norm_(net.parameters(), 1.0)
            optim.step()
            seen += len(i)
        schedule.step()
        if epoch in EPOCHS and assess:
            assess(net, epoch, seen)
    return net, seen


def holdout(held, group):
    return pair.pairs(held, np.random.default_rng(932104 + group), times=18)


def file(name, group, seed):
    return OUT / f"held-{group}-{name}-{seed}.npz"


def run(opts):
    OUT.mkdir(exist_ok=True, parents=True)
    device = base.select_device()
    rows, groups, signatures = dataset()
    stamp = digest(config(signatures))
    start = time.monotonic()
    for group in sorted(np.unique(groups))[: opts.groups]:
        training, held = split(rows, groups, group)
        first, second, kind = holdout(held, int(group))
        print("source", int(group), len(training), len(held), len(kind), device, flush=True)
        for name, (which, width, mode, drop) in CONFIGS.items():
            fields = FIELDSETS[which]
            x, y = [encoded(r, fields, device) for r in (first, second)]
            for seed in SEEDS[: opts.seeds]:
                dest = file(name, group, seed)
                if dest.exists():
                    with np.load(dest, allow_pickle=False) as f:
                        if f["version"].item() != stamp or not np.array_equal(f["kind"], kind):
                            raise ValueError("Study changed")
                    continue
                values = []
                lengths = []

                def check(net, epoch, count):
                    stop()
                    values.append(differences(net, x, y))
                    lengths.append(count)

                model, num = train(training, seed, name, device, max(EPOCHS), check)
                temp = dest.with_suffix(".tmp")
                with temp.open("wb") as f:
                    np.savez_compressed(f, version=stamp, kind=kind, gaps=np.stack(values), seen=lengths)
                temp.replace(dest)
                print(
                    int(group),
                    name,
                    seed,
                    num,
                    pair.evaluate(values[-1], kind)["all"],
                    round(time.monotonic() - start, 1),
                    flush=True,
                )


if __name__ == "__main__":
    p = argparse.ArgumentParser()
    p.add_argument("--groups", type=int, default=8, choices=range(1, 9))
    p.add_argument("--seeds", type=int, default=3, choices=range(1, 4))
    with base.awake(True):
        run(p.parse_args())
