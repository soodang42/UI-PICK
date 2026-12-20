"""Small browser-scale student. Predict visible subject mass, not a photo."""

from training.subject_data import torch
from training import focal_model as fm
from torch.nn import functional as F

# Each successive variant isolates a different loss or input to supervision.
METHODS = ("boxes", "utility", "transfer", "contour", "latent")
EPOCHS = (5, 10, 20, 35, 55, 75, 100, 125, 150, 175)
SEEDS = (101, 179, 223, 281, 457)


def model(method):
    if method not in METHODS:
        raise ValueError("Unknown loss")
    return fm.Map("mentor" if method == "latent" else "shape")


def distill(mask, teacher, method):
    if method in ("transfer", "latent"):
        return 0.58 * mask + 0.42 * teacher
    if method == "contour":
        # Ask the cross-fitted teacher to identify more informative fragments
        # inside each actual object's extent without inventing a second object.
        return mask * (0.20 + 0.80 * teacher)
    return mask


def augment(rgb, mask, deep, rng):
    # Sample all supervision at matched locations. Dropout and texture
    # variation are limited to training features.
    n = len(rgb)
    device = rgb.device

    def rand(*shape):
        return torch.rand(n, *shape, device=device, generator=rng)

    # Independent axis scaling models the distortion in square features.
    scale = rand(1, 1, 2) * 0.39 + 0.77
    flip = torch.cat([torch.sign(rand(1, 1, 1) - 0.5), torch.ones_like(scale[..., :1])], -1)
    offset = (rand(1, 1, 2) - 0.5) * 0.54
    enabled = (rand(1, 1, 1) > 0.25).float()

    def coords(size):
        z = (torch.arange(size, device=device) + 0.5) * (2 / size) - 1
        y, x = torch.meshgrid(z, z, indexing="ij")
        grid = torch.stack([x, y], -1)[None] * flip
        return grid + enabled * ((scale - 1) * grid + offset)

    def sample(x, g, pad):
        return F.grid_sample(x, g, mode="bilinear", padding_mode=pad, align_corners=False)

    space = coords(16)
    distorted = sample(rgb, coords(32), "reflection")
    fg = sample(mask[:, None], space, "zeros")[:, 0]
    # Ignore geometric transformations with substantial subject loss.
    use = (fg.sum((1, 2)) > 0.55 * mask.sum((1, 2)))[:, None, None]
    target = torch.where(use, fg, mask)
    pic = torch.where(use[:, None], distorted, rgb)
    if deep is not None:
        deep = torch.where(use[:, None], sample(deep, space, "reflection"), deep)
    gain = rand(1, 1, 1) * 0.36 + 0.82
    sat = rand(1, 1, 1) * 0.72 + 0.53
    bias = (rand(1, 1, 1) - 0.5) * 0.18 + (rand(3, 1, 1) - 0.5) * 0.09
    inp = pic * sat + pic.mean(1, keepdim=True) * (1 - sat)
    color = ((inp - 0.5) * gain + 0.5 + bias).clamp(0, 1)
    return fm.features(color), target, deep


def geometry(prob, y, operator):
    # Distribution over *all* candidate offsets for each obstruction and
    # viewport. Regret is measured against the same truth used for learning.
    # Only the evaluation code sees the independent gallery measurements.
    f = (prob @ operator).reshape(len(prob), -1, 15)
    t = (y @ operator).reshape_as(f)
    gain = f - f[:, :, :1]
    ref = t - t[:, :, :1]
    joint = F.smooth_l1_loss(gain, ref, beta=0.06)
    policy = F.softmax(gain * 16, dim=-1)
    regret = ref.amax(2) - (policy * (ref - 0.8 * F.relu(-ref - 0.035))).sum(-1)
    return 3.5 * joint + 4 * regret.mean()


def loss(method, net, features, mask, hidden, operator):
    if method == "boxes":
        return fm.objective(net, features, mask, None)
    z, h = net(features)
    target = fm.normalize(mask)
    y = target.flatten(1)
    logits = z.flatten(1)
    prob = logits.softmax(1)
    ce = -(F.log_softmax(logits, dim=1) * y).sum(1).mean()
    diff = target - prob.view_as(target)
    axis = sum(diff.sum(d).cumsum(-1).abs().mean() for d in (1, 2))
    err = ce + axis * 2 + 0.2 * F.binary_cross_entropy_with_logits(z, mask) + geometry(prob, y, operator)
    if method == "latent":

        def residual(x):
            return F.normalize(x - x.mean((2, 3), keepdim=True), dim=1)

        err = err + 0.7 * (1.0 - (residual(net.transfer(h)) * residual(hidden)).sum(1).mean())
    return err
