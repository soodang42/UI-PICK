"""Learn the first-second aggregate viewing distribution of web and mobile UIs.

Models predict an adjustment to a fixed spatial prior. Inputs are measurements
of one screen, not player identities, text, individual traces or other ratings.
"""

from training import gaze_fit as old
from training.sequence_fit import np, torch
from torch import nn
from torch.nn import functional as F
from sklearn.model_selection import GroupKFold
from hashlib import sha256
from pathlib import Path
from threadpoolctl import threadpool_limits
import json

OUT = old.LOCAL / "sight-v1"
KINDS = ("local", "context", "visual", "relation")
EPOCHS = (1, 2, 4, 6, 9, 13, 18, 25, 34, 46, 60, 80)
SEEDS = (101, 217, 397, 619, 997)
CH = 48


def stamp():
    return {
        f.name: sha256(f.read_bytes()).hexdigest()
        for f in (Path(__file__), Path(old.__file__), old.LOCK)
    }


def design(what, hand, deep):
    if what in ("local", "context"):
        return hand
    return np.concatenate((hand, deep), axis=-1)


def center(x):
    return x - x.mean(1, keepdims=True)


def source(domain, final=False):
    names, thumb, mass, smooth, hand, deep = old.read(domain, "Train")
    rows = len(names)
    if final:
        _, u, m, s, h, d = old.read(domain, "Test")
        thumb = np.concatenate((thumb, u))
        mass = np.vstack((mass, m))
        smooth = np.vstack((smooth, s))
        hand = np.vstack((hand, h))
        deep = np.vstack((deep, d))
    groups = old.groups(thumb)
    if final:
        valid = np.arange(rows, len(groups))
        train = np.flatnonzero(~np.isin(groups[:rows], groups[valid]))
        sets = [(train, valid)]
    else:
        split = GroupKFold(5, shuffle=True, random_state=4328)
        sets = list(split.split(thumb, groups=groups))
    for ids, held in sets:
        if set(groups[ids]) & set(groups[held]):
            raise ValueError("Shared visual group")
    rawhash = sha256()
    for v in (mass, smooth, hand, deep, groups):
        rawhash.update(np.ascontiguousarray(v).tobytes())
    return sets, groups, mass, smooth, hand, deep, rawhash.hexdigest()


def ridge(domain, tr, va, smoothed, hand, deep):
    last = json.loads(old.LOCK.read_bytes())[domain]
    method = last["selected"]
    cfg = last["models"][method]
    x = old.design(method, hand, deep)
    with threadpool_limits(limits=2):
        prior, coef = old.estimate(x, smoothed, tr)
    val = x[va] @ coef[:, cfg["penaltyIndex"]]
    return prior, old.prob(cfg["scale"] * val, prior)


def grid(h, w):
    y, x = np.mgrid[:h, :w] + 0.5
    a = x / w - 0.5
    b = y / h - 0.5
    return np.stack(
        (a, b, np.abs(a), np.abs(b), np.hypot(a, b), np.sin(np.pi * a), np.sin(np.pi * b)), 0
    )


def normalize(hand, deep, tr, kind):
    x = design(kind, hand, deep)
    # Keep absolute color, brightness and edge features in addition to local
    # deviations, but center the frozen activation channels within each image.
    x = np.concatenate((hand, center(x)), 2)
    mean = x[tr].mean((0, 1), dtype="d").astype("f")
    scale = x[tr].std((0, 1), dtype="d").clip(min=0.0001).astype("f")
    return ((x - mean) / scale).clip(-5, 5), mean, scale


class Block(nn.Module):
    def __init__(self, width, dilation):
        super().__init__()
        self.proc = nn.Sequential(
            nn.GroupNorm(6, width),
            nn.Conv2d(width, width, 3, padding=dilation, dilation=dilation),
            nn.SiLU(),
            nn.Dropout2d(0.12),
            nn.Conv2d(width, width, 1),
        )

    def forward(self, z):
        return z + self.proc(z)


class Relations(nn.Module):
    def __init__(self, width):
        super().__init__()
        self.mix = nn.Sequential(nn.GroupNorm(6, width), nn.Conv2d(width, 3 * width, 1))
        self.output = nn.Sequential(nn.Conv2d(width, width, 1), nn.Dropout2d(0.1))

    def forward(self, x):
        n, c, h, w = x.shape
        q, k, v = self.mix(x).reshape(n, 3, 4, c // 4, h * w).transpose(3, 4).unbind(1)
        y = F.scaled_dot_product_attention(q.contiguous(), k.contiguous(), v.contiguous())
        return x + self.output(y.transpose(-1, -2).reshape(n, c, h, w))


class Distribution(nn.Module):
    def __init__(self, kind, h, w, channels, prior):
        super().__init__()
        self.kind = kind
        self.register_buffer("prior", torch.as_tensor(np.log(prior), dtype=torch.float32))
        self.register_buffer("position", torch.as_tensor(grid(h, w), dtype=torch.float32)[None])
        self.entry = nn.Sequential(nn.Dropout2d(0.15), nn.Conv2d(channels, CH, 1), nn.SiLU())
        self.contact = nn.Conv2d(CH + 7, CH, 1)
        if kind == "local":
            self.body = nn.Sequential(nn.GroupNorm(6, CH), nn.Conv2d(CH, CH, 1), nn.SiLU())
        else:
            layer = [Block(CH, 1), Block(CH, 2)]
            if kind == "relation":
                layer.extend([Relations(CH), Block(CH, 1)])
            self.body = nn.Sequential(*layer)
        self.head = nn.Sequential(
            nn.GroupNorm(6, CH), nn.Conv2d(CH, 24, 1), nn.SiLU(), nn.Conv2d(24, 1, 1)
        )

    def forward(self, x):
        layer = self.entry(x)
        pos = self.position.expand(len(x), -1, -1, -1)
        z = self.body(self.contact(torch.cat((layer, pos), dim=1)))
        adjustment = self.head(z).flatten(1)
        return self.prior + adjustment.clamp(-5, 5)


def loss(pred, mass, smooth):
    # First-second relative density. Give raw aggregate counts more weight than
    # training-only smoothing. No synthetic positives in empty cells.
    return -(((0.82 * mass + 0.18 * smooth) * F.log_softmax(pred, -1)).sum(-1)).mean()


def stop():
    if (old.LOCAL / "STOP").exists():
        raise SystemExit("Stopped")
