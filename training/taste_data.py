"""Grouped web ratings and visual descriptors, local-only and without user data."""

from training import sequence_fit as base, web_appeal as web, web_preference as prior
from training.focal_data import stop, digest, encoder
from training.sequence_fit import np, torch
from hashlib import sha256
from sklearn.model_selection import GroupKFold
from sklearn.preprocessing import StandardScaler
from sklearn.ensemble import GradientBoostingRegressor
from sklearn.linear_model import Ridge
from scipy.stats import spearmanr
from dataclasses import dataclass
import json
import csv

ROOT = encoder.LOCAL / "taste-transfer-v1"
N = 955
K = 5
SEED = 40491
BASE = prior.REFERENCE


@dataclass(frozen=True)
class Frame:
    tiles: np.ndarray
    hand: np.ndarray
    deep: np.ndarray
    target: np.ndarray
    scores: np.ndarray
    source: np.ndarray
    groups: np.ndarray
    version: str


def tiles(rgb):
    """10x16 cells, described without reading any text or category."""
    if rgb.ndim != 4 or rgb.shape[1:] != (100, 160, 3) or rgb.dtype != np.uint8:
        raise ValueError("Invalid screenshot form")
    z = rgb.astype("f") / 255
    light = z[:, :, :, 0] * 0.2126 + z[:, :, :, 1] * 0.7152 + z[:, :, :, 2] * 0.0722
    dx = np.diff(light, axis=2, prepend=light[:, :, :1])
    dy = np.diff(light, axis=1, prepend=light[:, :1, :])

    def avg(a):
        return a.reshape(len(a), 10, 10, 16, 10).mean((2, 4), dtype=np.float64)

    def std(a):
        return a.reshape(len(a), 10, 10, 16, 10).std((2, 4), dtype=np.float64)

    color = z.max(-1) - z.min(-1)
    edges = np.abs(dx) + np.abs(dy)
    xx = np.arange(160) % 10 < 5
    yy = np.arange(100) % 10 < 5
    features = [
        *[avg(z[..., j]) for j in range(3)],
        avg(color),
        std(color),
        std(light),
        avg(np.abs(dx)),
        avg(np.abs(dy)),
        avg(edges > 0.12),
        avg(edges > 0.045),
        avg(edges < 0.008),
        avg(light > 0.9),
        avg(light < 0.12),
        avg(light * np.where(xx, 1.0, -1.0)),
        avg(light * np.where(yy[:, None], 1.0, -1.0)),
        avg(color * edges),
    ]
    return np.stack(features, axis=-1).astype("f")


def pixels(inputs):
    return np.concatenate([tiles(inputs[k : k + 32]) for k in range(0, len(inputs), 32)])


def collect():
    stop()
    labels = web.DATA / "labels.csv"
    if (
        digest(web.OUTPUT) != BASE
        or digest(labels) != json.loads(web.OUTPUT.read_bytes())["report"]["labels"]
    ):
        raise ValueError("Unexpected reference")
    with labels.open(encoding="utf8") as f:
        names = sorted(v["id"] for v in csv.DictReader(f))
    site = np.unique(["_".join(s.split("_")[:2]) for s in names], return_inverse=True)[1]
    with np.load(web.DATA / "pixels.npz", allow_pickle=False) as f:
        ids = np.r_[f["train"], f["valid"]]
        rgb = f["images"][ids]
        y = f["y"][ids]
        group = f["groups"][ids]
    if len(ids) != 1193 or len(np.unique(ids)) != len(ids) or set(group[:N]) & set(group[N:]):
        raise ValueError("Split check")
    panel = prior.ratings()[ids]
    if (
        not np.allclose(np.nanmean(panel, axis=1), y, atol=0.00005)
        or np.nanmin(panel) < 1
        or np.nanmax(panel) > 7
    ):
        raise ValueError("Unexpected label alignment")
    raw = sha256(rgb.tobytes()).hexdigest()
    cached = encoder.LOCAL / "web-frozen-development.npz"
    with np.load(cached, allow_pickle=False) as f:
        if (
            f["hash"].item() != raw
            or f["hand"].shape != (len(ids), 175)
            or f["embedding"].shape != (len(ids), 5, 384)
        ):
            raise ValueError("Mixed visual cache")
        x = f["hand"].copy()
        deep = f["embedding"].astype("f")
    h = sha256()
    for a in (ids, group, x, deep, y, panel, site[ids]):
        h.update(a.tobytes())
    h.update(raw.encode())
    return Frame(pixels(rgb), x, deep, y, panel, site[ids], group, h.hexdigest())


def split(group, fold):
    tr = np.arange(N)
    if fold == K:
        a, b = tr, np.arange(N, len(group))
    else:
        if not 0 <= fold < K:
            raise ValueError("No other split permitted")
        a, b = list(GroupKFold(K, shuffle=True, random_state=SEED).split(tr, groups=group[tr]))[fold]
    if set(group[a]) & set(group[b]) or np.any(a >= N):
        raise ValueError("Overlapping groups")
    return a, b


def reference(frame, tr, va):
    """The released architecture, refit in each fold to avoid in-sample scores."""
    x, y = frame.hand, frame.target
    scaler = StandardScaler().fit(x[tr])
    reg = Ridge(alpha=500).fit(scaler.transform(x[tr]), y[tr])
    boost = GradientBoostingRegressor(
        n_estimators=120, max_depth=2, learning_rate=0.07, min_samples_leaf=10, random_state=web.SEED
    ).fit(x[tr], y[tr])
    value = 0.25 * reg.predict(scaler.transform(x[va])) + 0.75 * boost.predict(x[va])
    if len(tr) == N:
        test = prior.score(json.loads(web.OUTPUT.read_bytes()), x[va])
        if not np.allclose(value, test, atol=1.0e-7, rtol=0):
            raise ValueError("Reference discrepancy")
    return value


def pairs(person, groups, sources):
    w = prior.comparisons(person, groups)
    return (w * (sources[:, None] == sources[None, :])).astype("f")


def similarity(raw):
    """Frozen DINOv2 features are target relations, never required in a client."""
    y = raw[:, :3].astype(float)
    y -= y.mean(0, keepdims=True)
    y /= np.maximum(1.0e-8, np.linalg.norm(y, axis=2, keepdims=True))
    return sum(
        (z @ z.T) * weight for z, weight in zip(y.transpose(1, 0, 2), (0.45, 0.40, 0.15), strict=True)
    ).astype("f")


def dist(r):
    bins = np.stack([(r == v).sum(1) for v in range(1, 8)], axis=1)
    if np.any(bins.sum(1) == 0):
        raise ValueError("Missing ratings")
    return (bins / bins.sum(1, keepdims=True)).astype("f")


def standard(x):
    dims = tuple(range(x.ndim - 1))
    return x.mean(dims, dtype=float), np.maximum(x.std(dims, dtype=float), 1.0e-6)


def evaluate(y, p, group, source):
    if not np.isfinite(p).all():
        raise ValueError("Divergent score")
    i, j = np.triu_indices(len(y), k=1)
    valid = (group[i] != group[j]) & (y[i] != y[j])
    same = valid & (source[i] == source[j])
    diff = (p[i] - p[j]) * (y[i] - y[j])
    vote = 0.5 + 0.5 * np.sign(diff)
    return dict(
        rmse=float(np.sqrt(np.mean((p - y) ** 2))),
        mae=float(np.mean(abs(p - y))),
        rho=float(spearmanr(y, p).statistic) if p.std() > 1.0e-8 else 0.0,
        pairs=int(valid.sum()),
        accuracy=float(vote[valid].mean()),
        within=int(same.sum()),
        same=float(vote[same].mean()),
    )


if __name__ == "__main__":
    f = collect()
    print(f.hand.shape, f.tiles.shape, len(np.unique(f.groups[:N])), len(np.unique(f.source)))
    a, b = split(f.groups, K)
    print("training same-source wins", int(pairs(f.scores[a], f.groups[a], f.source[a]).sum()))
    print("published baseline matched", reference(f, a, b).shape)
