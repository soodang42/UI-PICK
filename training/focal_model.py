"""Distill subject maps from marked foreground regions. No photograph output.

The deployed candidate sees only low-resolution numerical RGB. The training
labels and optional frozen DINOv2 appearance features never enter inference.
"""

from training import focal_data as data
from training.sequence_fit import torch
from torch import nn
from torch.nn import functional as F

S = 16
HIDDEN = 16
INPUT = 17
TYPES = ("point", "local", "shape", "mentor")
WARM = (8, 16, 32, 48, 72, 100, 140, 190, 240, 300)
SEEDS = (271, 349, 643, 997, 1327)
DEPTH = dict(point=0, local=1, shape=3, mentor=3)


def features(rgb):
    """32x32 RGB [0,1]. All distances measured in sRGB, no per-tile z score."""
    p = F.avg_pool2d(rgb, 2)
    lum = rgb[:, 0:1] * 0.2126 + rgb[:, 1:2] * 0.7152 + rgb[:, 2:3] * 0.0722
    light = F.avg_pool2d(lum, 2)
    span = p.amax(1, keepdim=True) - p.amin(1, keepdim=True)
    high = F.max_pool2d(lum, 2) + F.max_pool2d(-lum, 2)
    band = torch.arange(S, device=p.device, dtype=p.dtype).add(0.5).div(S).mul(2).sub(1).abs()
    x = band[None, None, None, :].expand_as(light)
    y = x.transpose(2, 3)
    rim = torch.maximum(x, y) > 0.84
    frame = (p * rim).sum((2, 3), keepdim=True) / rim.sum((2, 3), keepdim=True)
    overall = p.mean((2, 3), keepdim=True)
    change = p - frame

    def diff(a, b):
        return (a - b).abs().mean(1, keepdim=True)

    def neighborhood(n):
        return F.avg_pool2d(p, n, stride=1, padding=n // 2, count_include_pad=False)

    low = neighborhood(3)
    wide = neighborhood(7)
    terms = [
        (p - 0.5) * 2,
        (light - 0.5) * 2,
        span,
        high * 3,
        change * 2,
        diff(p, frame) * 2,
        diff(p, overall) * 2,
        diff(p, low) * 4,
        diff(p, wide) * 3,
        diff(low, wide) * 4,
        x,
        y,
        x * x + y * y,
    ]
    z = torch.cat(terms, dim=1)
    if z.shape[1] != INPUT:
        raise ValueError("Channel mismatch")
    return z


class Layer(nn.Module):
    def __init__(self, dilation):
        super().__init__()
        self.field = nn.Conv2d(HIDDEN, HIDDEN, 3, padding=dilation, dilation=dilation, groups=HIDDEN)
        self.mix = nn.Conv2d(HIDDEN, HIDDEN, 1)

    def forward(self, x):
        return x + torch.tanh(self.mix(self.field(x))) * 0.7


class Map(nn.Module):
    def __init__(self, kind):
        super().__init__()
        self.kind = kind
        self.start = nn.Conv2d(INPUT, HIDDEN, 1)
        self.blocks = nn.Sequential(*[Layer(step) for step in (1, 2, 1)[: DEPTH[kind]]])
        self.end = nn.Conv2d(HIDDEN, 1, 1)
        if kind == "mentor":
            self.transfer = nn.Conv2d(HIDDEN, 384, 1)

    def forward(self, x):
        z = self.blocks(torch.tanh(self.start(x)))
        return self.end(z).squeeze(1), z


def coarse(raw):
    # Use conditional spatial mass, so small and big subjects have equal
    # influence per artwork. No losses are calculated on unmarked canvases.
    a = raw.float()
    m = F.avg_pool2d(a, data.TARGET // S)
    return m.mean(1)


def normalize(x):
    return x / x.sum((1, 2), keepdim=True).clamp_min(1e-7)


def objective(net, inputs, target, teacher):
    z, h = net(inputs)
    a = normalize(target)
    nll = -(F.log_softmax(z.flatten(1), dim=1) * a.flatten(1)).sum(1)
    # Per-axis mass targets mirror unavoidable horizontal or vertical
    # cropping, without imposing a universal preferred frame.
    prob = z.flatten(1).softmax(1).reshape_as(a)
    axis = sum((a.sum(d) - prob.sum(d)).cumsum(1).abs().mean(1) for d in (1, 2))
    obj = (
        nll
        + 2.0 * axis
        + 0.20 * F.binary_cross_entropy_with_logits(z, target, reduction="none").mean((1, 2))
    )
    if net.kind == "mentor":
        image = net.transfer(h)

        def residual(v):
            return F.normalize(v - v.mean((2, 3), keepdim=True), dim=1)

        corr = (residual(image) * residual(teacher)).sum(1)
        obj = obj + 0.7 * (1 - corr.mean((1, 2)))
    return obj.mean()


def augment(rgb, mask, teacher, rng):
    """Joint transformations on training tensors only. No files are created."""
    n = len(rgb)
    device = rgb.device

    def random(*shape):
        return torch.rand(n, *shape, generator=rng, device=device)

    # Reflect a minority of training examples to model off-centre subjects
    # without inventing copies or using a validation scene for context.
    scale = 0.8 + random(1, 1) * 0.35
    flip = (random(1, 1) > 0.5).float() * 2 - 1
    dy = (random(1, 1) - 0.5) * 0.46
    dx = (random(1, 1) - 0.5) * 0.46
    active = (random(1, 1) > 0.26).float()

    def grid(size):
        p = (torch.arange(size, device=device) + 0.5) * (2 / size) - 1
        y, x = torch.meshgrid(p, p, indexing="ij")
        xx = x[None] * flip
        return torch.stack(
            [xx + active * ((scale - 1) * xx + dx), y + active * ((scale - 1) * y + dy)], dim=-1
        )

    def sample(t, g):
        return F.grid_sample(t, g, mode="bilinear", padding_mode="border", align_corners=False)

    small = grid(S)
    pic = sample(rgb, grid(2 * S))
    truth = sample(mask[:, None], small).squeeze(1)
    # Do not train a sample that loses the entire subject.
    invalid = truth.sum((1, 2)) < 0.35 * mask.sum((1, 2))
    truth[invalid] = mask[invalid]
    pic[invalid] = rgb[invalid]
    hidden = sample(teacher, small)
    hidden[invalid] = teacher[invalid]
    brightness = (random(1, 1, 1) - 0.5) * 0.18
    contrast = 0.83 + random(1, 1, 1) * 0.34
    white = (random(3, 1, 1) - 0.5) * 0.1
    pic = ((pic - 0.5) * contrast + 0.5 + brightness + white).clamp(0, 1)
    return features(pic), truth, hidden


def score(net, f):
    return net(f)[0].flatten(1).softmax(1).view(-1, S, S)


def weights(net):
    def numbers(v):
        return v.detach().cpu().numpy().round(7).flatten().astype("d").round(7).tolist()

    def params(layer):
        return [numbers(layer.weight), numbers(layer.bias)]

    return dict(
        start=params(net.start),
        blocks=[[params(m.field), params(m.mix)] for m in net.blocks],
        end=params(net.end),
    )
