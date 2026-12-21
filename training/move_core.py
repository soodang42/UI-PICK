"""Decision model for a proposed change to the image viewport."""

from training.sequence_fit import torch
from torch import nn
import torch.nn.functional as F

SEEDS = (7, 93, 223, 509, 821)
MODES = ("art", "photo", "mix", "adapt", "mean", "sham")
EPOCHS = (8, 16, 32, 52)
TOTAL = 52
WARM = 20
DAMPING = (0.0, 0.4, 1.0)
MARGINS = (0.006, 0.015, 0.03)


class Cost(nn.Module):
    def __init__(self):
        super().__init__()
        self.hidden = nn.Sequential(nn.Linear(24, 48), nn.SiLU(), nn.Linear(48, 32), nn.SiLU())
        self.layers = nn.Sequential(nn.Linear(64, 32), nn.SiLU(), nn.Dropout(0.08), nn.Linear(32, 3))

    def forward(self, x):
        latent = self.hidden(x)
        context = latent.mean(1, keepdim=True).expand_as(latent)
        y = self.layers(torch.cat((latent, context), -1))
        return torch.stack((0.1 * y[:, :, 0], 0.04 * F.softplus(y[:, :, 1]), y[:, :, 2] - 3.0), dim=-1)


def target_loss(est, actual, mode):
    diff = actual[:, 1:] - actual[:, :1]
    pred = est[:, 1:]
    value = ((pred[..., 0] - diff) * 10).square().mean()
    if mode == "mean":
        return value
    costs = ((-diff).clamp_min(0.0) - pred[..., 1]).square().mean() * 100
    harm = F.binary_cross_entropy_with_logits(pred[..., 2], (diff < -0.10).float())
    return value + 0.7 * costs + 0.45 * harm


def position(raw, damping, margin):
    # Raw output's last channel is a probability after averaging learned models.
    value = raw[..., 0] - damping * (raw[..., 1] + 0.1 * raw[..., 2])
    score = value.copy()
    score[..., 0] = margin
    return score.argmax(-1)
