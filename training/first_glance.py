"""Learn where web-page appearance predicts mean human appeal.

Training and comparison use the existing Harvard Dataverse web study in
web_appeal. The student sees local summaries of the same 160x100 thumbnails
as the client. Deep features can supply supervision during learning only.
"""

from training import sequence_fit as base, appearance_transfer as ref
from training.sequence_fit import np, torch
from torch import nn
from torch.nn import functional as F
from hashlib import sha256
from pathlib import Path
from sklearn.model_selection import GroupKFold
from sklearn.linear_model import Ridge
from sklearn.preprocessing import StandardScaler
from sklearn.ensemble import GradientBoostingRegressor
import json
from threadpoolctl import threadpool_limits

DATA = ref.web.DATA / "pixels.npz"
OUT = ref.LOCAL / "glance-v1"
MODES = ("direct", "order", "texture", "distill")
SEEDS = (143, 2371, 6193, 8017, 9551)
EPOCHS = (4, 8, 12, 18, 26, 36, 48, 64, 84, 108)
FOLDS = 5


def signature():
    return {
        f.name: sha256(f.read_bytes()).hexdigest()
        for f in (Path(__file__), Path(ref.__file__), Path(ref.web.__file__), DATA, ref.web.OUTPUT)
    }


def regions(pixels):
    """Local tone, saturation and horizontal/vertical structure in 5px cells."""
    if pixels.ndim != 4 or pixels.shape[1:] != (100, 160, 3):
        raise ValueError("Unexpected shape")
    parts = []
    for pos in range(0, len(pixels), 64):
        arr = pixels[pos : pos + 64].astype("f") / 255.0
        lum = arr @ np.array([0.2126, 0.7152, 0.0722], "f")
        hi = arr.max(-1)
        saturation = hi - arr.min(-1)

        def tiles(x):
            return x.reshape(len(x), 20, 5, 32, 5)

        def avg(x):
            return tiles(x).mean((2, 4))

        def std(x):
            return tiles(x).std((2, 4))

        def delta(axis):
            return abs(np.diff(lum, axis=axis, prepend=lum.take([0], axis=axis)))

        dx, dy = delta(2), delta(1)
        strongest = np.maximum(dx, dy)
        raw = [
            *(avg(v) for v in np.moveaxis(arr, 3, 0)),
            avg(lum),
            std(lum),
            avg(saturation),
            std(saturation),
            avg(saturation > 0.35),
            avg(lum > 0.94),
            avg(lum < 0.1),
            avg(dx),
            avg(dy),
            avg(strongest > 0.09),
            avg(strongest > 0.32),
            std(strongest),
            tiles(lum).max((2, 4)) - tiles(lum).min((2, 4)),
            avg(arr[..., 0] - arr[..., 1]),
            avg(arr[..., 2] - arr[..., 1]),
        ]
        parts.append(np.stack(raw, 1).astype("f"))
    return np.vstack(parts)


def held(part="valid"):
    if part not in ("test", "valid"):
        raise ValueError(part)
    with np.load(DATA, allow_pickle=False) as d:
        t, v = d["train"], d[part]
        ids = np.r_[t, v]
        groups = d["groups"][ids]
        y = d["y"][ids].astype("f")
        images = d["images"][ids]
    if set(groups[: len(t)]) & set(groups[len(t) :]):
        raise ValueError("Group overlap")
    key = "development" if part == "valid" else "test"
    hand, deep = ref.cache(images, key)
    return regions(images), y, groups, hand, deep, len(t)


def splits(g):
    splitter = GroupKFold(FOLDS, shuffle=True, random_state=2339)
    return list(splitter.split(np.arange(len(g)), groups=g))


def original(hand, y, train, valid):
    """Refit the active v2 specification when cross-fitting on train."""
    spec = json.loads(ref.web.OUTPUT.read_bytes())
    scaler = StandardScaler().fit(hand[train])
    reg = Ridge(alpha=spec["alpha"]).fit(scaler.transform(hand[train]), y[train])
    z = reg.predict(scaler.transform(hand[valid]))
    tree = GradientBoostingRegressor(
        n_estimators=len(spec["trees"]),
        max_depth=spec["depth"],
        min_samples_leaf=10,
        learning_rate=0.07,
        random_state=ref.web.SEED,
    ).fit(hand[train], y[train])
    return (1 - spec["blend"]) * z + spec["blend"] * tree.predict(hand[valid])


def teacher(deep, y, g, train):
    # Deep model #5 in appearance_transfer, chosen using the training split in
    # that study. Every teacher target excludes its own visual group. The outer
    # validation rows are never used to construct supervision.
    a = deep[train].astype(float)
    out = np.zeros(len(train))
    for ti, vi in splits(g[train]):
        parts = [ref.normalize(a[:, j], ti) for j in range(3)]
        gram = sum(k * (x @ x.T) for k, x in zip((0.45, 0.4, 0.15), parts))
        yt = y[train[ti]].astype(float)
        z = np.linalg.solve(gram[np.ix_(ti, ti)] + np.eye(len(ti)), yt - yt.mean())
        out[vi] = yt.mean() + gram[np.ix_(vi, ti)] @ z
    # Target similarities among examples. Use visual features only.
    aligned = [ref.normalize(a[:, j], np.arange(len(train))) for j in range(5)]
    sim = sum(w * (q @ q.T) for q, w in zip(aligned, (0.27, 0.31, 0.21, 0.105, 0.105)))
    return out, sim


class Conv(nn.Module):
    """Small enough to measure locally, including the whole image at once."""

    def __init__(self):
        super().__init__()
        self.local = nn.Sequential(
            nn.Conv2d(18, 24, 1, bias=False),
            nn.BatchNorm2d(24),
            nn.SiLU(),
            nn.Conv2d(24, 24, 3, padding=1, bias=False),
            nn.BatchNorm2d(24),
            nn.SiLU(),
        )
        self.middle = nn.Sequential(
            nn.Conv2d(24, 36, 3, padding=1, stride=2, bias=False),
            nn.BatchNorm2d(36),
            nn.SiLU(),
            nn.Conv2d(36, 36, 3, padding=1, bias=False),
            nn.BatchNorm2d(36),
            nn.SiLU(),
        )
        self.whole = nn.Sequential(
            nn.Conv2d(36, 48, 3, padding=1, stride=2, bias=False), nn.BatchNorm2d(48), nn.SiLU()
        )
        self.mix = nn.Sequential(nn.Linear(2 * (24 + 36 + 48) + 48 * 4, 96), nn.LayerNorm(96), nn.SiLU())
        self.score = nn.Sequential(nn.Dropout(0.22), nn.Linear(96, 1))

    def forward(self, x):
        def moments(z):
            avg = z.mean((2, 3))
            std = (z.square().mean((2, 3)) - avg.square()).clamp(min=0.00001).sqrt()
            return torch.cat([avg, std], -1)

        a = self.local(x)
        b = self.middle(a)
        c = self.whole(b)
        zones = F.avg_pool2d(c, (3, 4), stride=(2, 4)).flatten(1)
        h = self.mix(torch.cat((moments(a), moments(b), moments(c), zones), 1))
        return self.score(h).squeeze(-1), h


def objective(estimate, h, y, proxy, target, mode):
    if mode == "direct":
        return (estimate - y).square().mean()
    # Equal weight per image, soften close ratings. Training pairs are induced
    # from mean ratings; they are not fresh individual preference labels.
    gap = estimate[:, None] - estimate
    truths = y[:, None] - y
    order = F.binary_cross_entropy_with_logits(gap * 2.5, torch.sigmoid(truths * 2.5))
    mix = 0.62 * y + 0.38 * proxy if mode == "distill" else y
    loss = (estimate - mix).square().mean() + 0.45 * order
    if mode in ("texture", "distill"):
        z = F.normalize(h - h.mean(0, keepdim=True), dim=-1)
        discrepancy = (z @ z.T - target).square().mean()
        loss = loss + 1.25 * discrepancy
    return loss


def training_arrays(all_data, fold, device):
    x, y, g, hand, deep, n = all_data
    train, valid = splits(g[:n])[fold] if fold < FOLDS else (np.arange(n), np.arange(n, len(y)))
    with threadpool_limits(limits=2):
        proxy, sim = teacher(deep, y, g, train)
        prior = original(hand, y, train, valid) if fold < FOLDS else ref.published(hand[valid])
    # Per-channel scaling uses training examples only.
    mean = x[train].mean((0, 2, 3), dtype=float).astype("f")
    scale = x[train].std((0, 2, 3), dtype=float).clip(min=0.02).astype("f")
    z = ((x - mean[:, None, None]) / scale[:, None, None]).clip(-5, 5)
    center, unit = float(y[train].mean()), float(y[train].std())
    norm = lambda t: (t - center) / unit
    raw = (z[train], norm(y[train]), norm(proxy), sim, z[valid])
    arrays = [torch.tensor(a, dtype=torch.float32, device=device) for a in raw]
    record = dict(
        train=len(train),
        index=valid.tolist(),
        channels=[mean.tolist(), scale.tolist()],
        scores=[center, unit],
        prior=prior.tolist(),
    )
    return arrays, record
