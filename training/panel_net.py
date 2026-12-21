"""Joint supervision from human rating means and locations of design comments.

At inference only screen features are visible. Development study, no APIs.
Inputs use NHWC during preprocessing and NCHW within the encoder.
"""

import torch
from torch import nn
import torch.nn.functional as F

MODES = ("edges", "vision", "joint", "local", "free", "misplaced", "panel")
WIDTH = 48
RATINGS = 3


class Critic(nn.Module):
    def __init__(self, mode, channels, prior, occurrence):
        super().__init__()
        if mode not in MODES:
            raise ValueError("Unknown study")
        self.mode = mode
        self.k = len(prior)
        if prior.ndim != 3 or occurrence.shape != (self.k,):
            raise ValueError("Inconsistent annotation shape")
        if prior.min() <= 0 or not torch.allclose(
            prior.sum((1, 2)), torch.ones_like(occurrence), atol=1.0e-4
        ):
            raise ValueError("Invalid spatial prior")
        self.register_buffer("offset", prior.flatten(1).log())
        self.register_buffer("frequency", torch.logit(occurrence.clamp(0.03, 0.97)))
        self.stem = nn.Sequential(
            nn.Dropout2d(0.14), nn.Conv2d(channels, WIDTH, 1), nn.GroupNorm(6, WIDTH), nn.GELU()
        )
        self.context = nn.Sequential(
            nn.Conv2d(WIDTH, WIDTH, (3, 3), padding=1, groups=6),
            nn.GroupNorm(6, WIDTH),
            nn.GELU(),
            nn.Dropout2d(0.14),
            nn.Conv2d(WIDTH, WIDTH, 1),
            nn.GroupNorm(6, WIDTH),
            nn.GELU(),
        )
        self.distribution = nn.Conv2d(WIDTH, self.k, 1)
        self.mention = nn.Sequential(
            nn.LayerNorm(WIDTH * 2), nn.Dropout(0.14), nn.Linear(WIDTH * 2, self.k)
        )
        self.compress = nn.Conv2d(WIDTH, 12, 1, bias=False)
        self.detail = nn.Sequential(nn.Linear(12 * self.k, WIDTH, bias=False), nn.GELU())
        # The summary branch is identical in the ablations.
        self.summary = nn.Sequential(nn.LayerNorm(2 * WIDTH), nn.Linear(2 * WIDTH, WIDTH), nn.GELU())
        self.rating = nn.Sequential(nn.Dropout(0.25), nn.Linear(WIDTH, RATINGS))

    def forward(self, x):
        if x.ndim != 4 or x.shape[-1] * x.shape[-2] != self.offset.shape[-1]:
            raise ValueError("Invalid features")
        z = self.stem(x)
        z = z + self.context(z)
        vec = z.flatten(2)
        mean = vec.mean(2)
        sd = (vec.var(dim=2, correction=0) + 1.0e-5).sqrt()
        both = torch.cat([mean, sd], 1)
        occ = self.mention(both) + self.frequency
        log_weights = F.log_softmax(self.distribution(z).flatten(2) + self.offset, dim=2)
        embed = self.summary(both)
        if self.mode in ("panel", "free", "misplaced"):
            # The contrast of attended patches vs the screen as a whole.
            # Absent topics have little influence even with a peaked map.
            value = self.compress(z).flatten(2)
            contrast = torch.bmm(log_weights.exp(), value.transpose(1, 2)) - value.mean(2)[:, None, :]
            detail = (occ.sigmoid()[:, :, None] * contrast).flatten(1)
            embed = embed + self.detail(detail)
        return self.rating(embed), occ, log_weights


def ranking(pred, y):
    """Emphasize rating differences on a continuum. Never count a tie as a win."""
    diff = y[:, None] - y[None, :]
    gap = pred[:, None] - pred[None, :]
    w = diff.abs().clamp(max=2.0)
    cost = F.softplus(-gap * diff.sign()) * w
    return cost.sum() / w.sum().clamp(min=1.0e-5)


def loss(mode, out, ratings, marks):
    means, occ, logw = out
    terms = F.smooth_l1_loss(means, ratings, reduction="none", beta=1.0).mean(0)
    result = terms[0] + 0.10 * ranking(means[:, 0], ratings[:, 0])
    if mode in ("edges", "vision"):
        return result
    result = result + 0.20 * terms[1] + 0.12 * terms[2]
    if mode not in ("local", "misplaced", "panel"):
        return result
    y = marks.flatten(2)
    observed = (y.sum(2) > 0.5).float()
    event = F.binary_cross_entropy_with_logits(occ, observed)
    nll = -(logw * y).sum() / observed.sum().clamp(min=1.0)
    return result + 0.24 * event + 0.22 * nll
