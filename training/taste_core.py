"""A compact web critic. Inference needs screen statistics only."""

from training.sequence_fit import torch
from torch import nn
import torch.nn.functional as F

MODES = ("global", "patch", "joint", "human", "transfer", "sham")
TIMES = (20, 40, 70, 110, 160)
SEEDS = (179, 419, 541, 929, 1367)
WIDTH = 24


class Field(nn.Module):
    """Shared local filters and two receptive fields, without fixed UI roles."""

    def __init__(self):
        super().__init__()
        self.dense = nn.Conv2d(16, WIDTH, 1)
        self.blur = nn.Sequential(
            nn.Conv2d(WIDTH, WIDTH, 3, padding=1, groups=WIDTH), nn.Conv2d(WIDTH, WIDTH, 1), nn.SiLU()
        )
        self.broad = nn.Sequential(
            nn.Conv2d(WIDTH, WIDTH, 3, padding=1, groups=WIDTH), nn.Conv2d(WIDTH, WIDTH, 1), nn.SiLU()
        )
        self.focus = nn.Conv2d(WIDTH, 1, 1)
        self.proj = nn.Sequential(nn.Linear(WIDTH * 6, 64), nn.LayerNorm(64), nn.SiLU())

    def forward(self, x):
        small = F.silu(self.dense(x.permute(0, 3, 1, 2)))
        near = small + self.blur(small)
        far = F.avg_pool2d(near, 2, 2)
        response = far + self.broad(far)
        att = self.focus(response).flatten(2).softmax(-1)
        grid = response.flatten(2)
        left = response[:, :, :, :4].mean((2, 3))
        right = response[:, :, :, 4:].mean((2, 3))
        top = response[:, :, :2, :].mean((2, 3))
        bottom = response[:, :, -2:, :].mean((2, 3))
        # Shared evidence with separate global, strongest and spatial views.
        z = torch.cat(
            [
                (att * grid).sum(2),
                grid.mean(2),
                grid.amax(2),
                near.mean((2, 3)),
                left - right,
                top - bottom,
            ],
            dim=1,
        )
        return self.proj(z)


class Critic(nn.Module):
    def __init__(self, mode):
        super().__init__()
        if mode not in MODES:
            raise ValueError(mode)
        self.mode = mode
        self.global_view = (
            nn.Sequential(nn.Dropout(0.1), nn.Linear(175, 64), nn.LayerNorm(64), nn.SiLU())
            if mode != "patch"
            else None
        )
        self.grid = Field() if mode != "global" else None
        self.union = nn.Sequential(
            nn.Dropout(0.18),
            nn.Linear(64 if mode in ("patch", "global") else 128, 48),
            nn.LayerNorm(48),
            nn.SiLU(),
        )
        self.output = nn.Sequential(nn.Dropout(0.18), nn.Linear(48, 1))
        self.ladder = nn.Linear(48, 7)
        self.project = nn.Linear(48, 64, bias=False)

    def forward(self, g, x):
        parts = []
        if self.global_view is not None:
            parts.append(self.global_view(g))
        if self.grid is not None:
            parts.append(self.grid(x))
        features = self.union(torch.cat(parts, 1))
        return self.output(features).flatten(), self.ladder(features), self.project(features)


def relational(feature, target):
    # Off-diagonal affinity between two pages is a training target. The
    # deployment path does not compare users, retrieve pages or load DINO.
    centered = F.normalize(feature - feature.mean(0, keepdim=True), dim=1)
    gram = centered @ centered.T
    off = ~torch.eye(len(gram), dtype=torch.bool, device=gram.device)
    return (((gram - target) ** 2) * off).sum() / (len(gram) * max(len(gram) - 1, 1))


def loss(output, y, hist, similarity, preference, mode):
    mean, bins, pair = output
    error = ((mean - y) ** 2).mean()
    if mode in ("human", "transfer", "sham"):
        # One person, same source, different screen groups, rating order.
        # Normalise across recorded wins; missing comparisons carry no vote.
        logloss = F.softplus(mean[None, :] - mean[:, None])
        order = (logloss * preference).sum() / preference.sum().clamp_min(1)
        # Earth mover distance squared on the 7 original probability bins.
        ordinal = (bins.softmax(1) - hist).cumsum(1)[:, :-1].square().sum(1).mean()
        error = error + 0.38 * order + 0.50 * ordinal
    if mode in ("transfer", "sham"):
        error = error + 2.5 * relational(pair, similarity)
    return error
