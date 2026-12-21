"""Small foreground inference with semantic feature supervision during training.

Aim to recognize content even in a stylized rendering. Predictions are spatial
mass only. No text, image editing, art output, markup or network operations.
"""

from training import subject_model as prior
from training.subject_model import torch, F
from torch import nn

MODES = ("local", "relation", "relief", "context")
SEEDS = (29, 97, 193, 457, 683)
TIMES = (45, 95, 145, 195, 245)
WIDTH = 32
S = 16


class Block(nn.Module):
    def __init__(self, dilation):
        super().__init__()
        self.a = nn.Conv2d(WIDTH, WIDTH, 3, padding=dilation, dilation=dilation, groups=4, bias=False)
        self.b = nn.Conv2d(WIDTH, WIDTH, 1)
        self.norm = nn.GroupNorm(8, WIDTH)

    def forward(self, x):
        return x + 0.55 * self.b(F.silu(self.norm(self.a(x))))


class Net(nn.Module):
    def __init__(self, mode):
        super().__init__()
        if mode not in MODES:
            raise ValueError("Unknown comparison")
        self.mode = mode
        self.stem = nn.Conv2d(prior.fm.INPUT, WIDTH, 1)
        self.layer = nn.Sequential(*[Block(n) for n in (1, 2, 3, 1)])
        self.compress = nn.Conv2d(WIDTH, 12, 1)
        self.add = nn.Conv2d(12, WIDTH, 1)
        self.pass2 = nn.Sequential(Block(2), Block(1))
        self.seg = nn.Conv2d(WIDTH, 1, 1)
        self.imitate = nn.Conv2d(WIDTH, 384, 1, bias=False)

    def forward(self, x):
        z = self.layer(F.silu(self.stem(x)))
        if self.mode == "context":
            # Symmetric feature similarity. No coordinate- or image-index lookup.
            t = self.compress(z).flatten(2)
            p = F.normalize(t, dim=1)
            a = (p.transpose(1, 2) @ p * 4).softmax(-1)
            pooled = (t @ a.transpose(1, 2)).reshape(len(x), 12, S, S)
            z = z + 0.35 * self.add(pooled)
        z = self.pass2(z)
        return self.seg(z).squeeze(1), z


def local_contrast(x):
    residual = x - x.mean((2, 3), keepdim=True)
    return F.normalize(residual.flatten(2), dim=1, eps=1.0e-5)


def mimic(net, h, dino):
    y = local_contrast(dino)
    z = local_contrast(h)

    # Soft local affinity on an 8x8 grid. Reference samples are selected
    # consistently with their transformed teacher coordinates.
    def neighbors(v):
        anchor = v.reshape(len(v), v.shape[1], S, S)[:, :, ::2, ::2].flatten(2)
        return (anchor.transpose(1, 2) @ v) * 5

    target = neighbors(y).softmax(-1)
    rel = F.kl_div(neighbors(z).log_softmax(-1), target, reduction="none").sum(-1).mean()
    response = local_contrast(net.imitate(h))
    point = 1 - (response * y).sum(1).mean()
    return rel + 0.45 * point


def objective(net, features, fg, guide, op):
    scores, h = net(features)
    truth = prior.fm.normalize(fg)
    raw = scores.flatten(1)
    label = truth.flatten(1)
    prob = raw.softmax(1)
    ce = -(label * raw.log_softmax(1)).sum(1).mean()
    cover = F.binary_cross_entropy_with_logits(scores, fg)
    delta = truth - prob.reshape_as(truth)
    marginal = sum(delta.sum(d).cumsum(-1).abs().mean() for d in (1, 2))
    value = ce + 2 * marginal + 0.18 * cover + prior.geometry(prob, label, op)
    if net.mode != "local":
        value = value + 0.38 * mimic(net, h, guide)
    if net.mode in ("relief", "context"):
        # The object should not move merely because the palette changes.
        # Penalize additional loss under a high-confidence proposed shift.
        def fields(v):
            mass = (v @ op).reshape(len(v), -1, 15)
            return mass - mass[:, :, :1]

        truth_gain = fields(label)
        gain = fields(prob)
        over = F.relu(gain - truth_gain).square()
        danger = F.relu(-truth_gain - 0.035)
        risk = (over.mul(1 + 6 * danger) + danger).mul((gain * 22).softmax(-1))
        value = value + 3 * risk.sum(-1).mean()
    return value


def swap_tone(rgb, ratio, rng):
    # Training-only hue/contrast variation using per-channel statistics
    # of another sample in this batch. Never mix across folds or alter y.
    idx = torch.randperm(len(rgb), device=rgb.device, generator=rng)
    mean = rgb.mean((2, 3), keepdim=True)
    std = rgb.var((2, 3), correction=0, keepdim=True).clamp(min=0.0025).sqrt()
    fake = ((rgb - mean) / std * std[idx] + mean[idx]).clamp(0, 1)
    return rgb + (fake - rgb) * ratio


def augment(mode, rgb, fg, patch, rng):
    if mode in ("relief", "context"):
        amount = torch.rand(len(rgb), 1, 1, 1, device=rgb.device, generator=rng)
        rgb = swap_tone(rgb, 0.65 * amount.pow(2), rng)
    return prior.augment(rgb, fg, patch if mode != "local" else None, rng)


@torch.inference_mode()
def predict(net, rgb):
    net.eval()
    a = net(prior.fm.features(rgb))[0]
    b = net(prior.fm.features(rgb.flip(3)))[0].flip(2)
    return ((a + b) * 0.5).flatten(1).softmax(-1)
