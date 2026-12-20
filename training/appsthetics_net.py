"""Estimate visual ratings and compare the effect of local layout.

Same global screenshot descriptors across folds. The spatial ablations see
the same 7x7 features either as a bag or a grid. Product code, category,
source group, fold number and metadata are not inputs.
"""

from training import appsthetics_vectors as features
from training.appsthetics_vectors import ds, np
from training.sequence_fit import torch
from torch import nn
from torch.nn import functional as F

MODES = ("global", "bag", "ordered", "both")
BINS = 9
WIDTH = 96


def design(mask):
    source = features.load()
    with np.load(ds.PIXELS, allow_pickle=False) as f:
        dino = f["dino"][mask]
        thumb = f["thumb"][mask].astype(np.float32) / 255.0
    embedding = {k: a[mask].astype(np.float32, copy=False) for k, a in source.items()}
    blocks = [embedding[k] for k in ("pooled", "position", "patch", "local")]
    # Include several scales. The fixed encoders are not updated.
    whole = np.column_stack([dino.reshape(len(dino), -1), *(x.reshape(len(x), -1) for x in blocks)])
    edges = np.concatenate(
        [
            f.reshape(len(f), -1, 3)
            for f in (np.abs(np.diff(thumb, axis=1)), np.abs(np.diff(thumb, axis=2)))
        ],
        1,
    )
    rgb = thumb.reshape(len(thumb), -1, 3)
    stats = [
        x
        for v in (rgb, edges)
        for x in (v.mean(1), v.std(1), np.quantile(v, 0.1, axis=1), np.quantile(v, 0.9, axis=1))
    ]
    simple = np.column_stack(stats)
    return dict(
        globalView=whole,
        grid=embedding["grid"],
        base=embedding["baseline"][:, None],
        simple=simple,
        dino=dino[:, 0],
        pooled=embedding["pooled"],
    )


def normalize(x, indices):
    # Stdev over training observations only. Do not center each test image.
    dims = tuple(range(x.ndim - 1))
    selected = x[indices]
    m = selected.mean(axis=dims, keepdims=True)
    scale = selected.std(axis=dims, keepdims=True).clip(1.0e-6)
    return ((x - m) / scale).clip(-5, 5).astype(np.float32)


def tensors(raw, indices, device):
    return tuple(
        torch.as_tensor(normalize(raw[k], indices), device=device) for k in ("globalView", "grid")
    )


class Appeal(nn.Module):
    def __init__(self, mode, global_width, grid_width, width=WIDTH):
        super().__init__()
        if mode not in MODES:
            raise ValueError("Unknown appearance mode")
        self.mode = mode
        self.global_only = mode == "global"
        self.ordered = mode in ("ordered", "both")
        if mode in ("global", "both"):
            self.summary = nn.Sequential(
                nn.Dropout(0.30), nn.Linear(global_width, width), nn.LayerNorm(width), nn.GELU()
            )
        if not self.global_only:
            self.project = nn.Sequential(
                nn.Dropout(0.18), nn.Linear(grid_width, width), nn.LayerNorm(width), nn.GELU()
            )
            self.attention = nn.Sequential(nn.Linear(width, 32), nn.Tanh(), nn.Linear(32, 1))
            if self.ordered:
                self.position = nn.Parameter(torch.randn(1, 49, width) * 0.04)
                self.vision = nn.Sequential(
                    nn.Conv2d(width, width, 3, padding=1, groups=width),
                    nn.GroupNorm(8, width),
                    nn.GELU(),
                    nn.Conv2d(width, width, 1),
                    nn.Dropout2d(0.1),
                )
            self.mix = nn.Sequential(
                nn.LayerNorm(width),
                nn.Linear(width, width),
                nn.GELU(),
                nn.Dropout(0.15),
                nn.Linear(width, width),
            )
        length = {"global": 1, "bag": 3, "ordered": 3, "both": 4}[mode]
        self.read = nn.Sequential(
            nn.LayerNorm(width * length),
            nn.Dropout(0.18),
            nn.Linear(width * length, width),
            nn.GELU(),
            nn.Linear(width, BINS),
        )

    def forward(self, summary, grid):
        parts = []
        if self.mode in ("global", "both"):
            parts.append(self.summary(summary))
        if not self.global_only:
            if grid.shape[1] != 49:
                raise ValueError("7x7 grid required")
            z = self.project(grid)
            if self.ordered:
                z = z + self.position
                h = self.vision(z.transpose(1, 2).reshape(len(z), -1, 7, 7))
                z = z + h.flatten(2).transpose(1, 2)
            z = z + self.mix(z)
            weight = self.attention(z).softmax(1)
            parts.extend([z.mean(1), z.std(1), (weight * z).sum(1)])
        return self.read(torch.cat(parts, 1))


def estimate(logits):
    levels = torch.linspace(0.0, 1.0, BINS, device=logits.device)
    return logits.softmax(1) @ levels


def loss(logits, marks):
    # CDF loss retains the ordering between rating categories. Pair loss uses
    # non-tied pairs within a batch only and carries no auxiliary labels.
    scaled = (marks * (BINS - 1)).round().long()
    pred = estimate(logits)
    delta = marks[:, None] - marks[None, :]
    pairs = pred[:, None] - pred[None, :]
    w = delta.abs()
    rank = F.softplus(-7.0 * pairs * delta.sign())
    order = (rank * w).sum() / w.sum().clamp_min(1.0)
    mass = (logits.softmax(1) - F.one_hot(scaled, BINS).to(pred.dtype)).cumsum(1)
    return (
        (pred - marks).square().mean()
        + 0.35 * mass.square().mean()
        + 0.08 * order
        + 0.025 * F.cross_entropy(logits, scaled)
    )
