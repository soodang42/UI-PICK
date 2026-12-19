"""Fit a spatial distance on UI annotations. No content or screen templates leave training."""
import csv
import json
import os
import sys
from hashlib import sha256
from pathlib import Path

for name in ("OMP_NUM_THREADS", "OPENBLAS_NUM_THREADS", "MKL_NUM_THREADS"):
    os.environ[name] = "1"
import numpy as np
from sklearn.covariance import LedoitWolf
from sklearn.neighbors import NearestNeighbors

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from learning.layout.train import BOX

ROWS, COLS = 5, 4
GROUPS = ["IMAGE VIDEO MAP", "BUTTON TEXT_INPUT CHECKBOX SWITCH SLIDER RADIO_BUTTON", "TEXT LABEL", "PICTOGRAM"]
KINDS = {kind: i for i, group in enumerate(GROUPS) for kind in group.split()}
SIZE = ROWS * COLS + 3
SEED = 62073


def read(name, ids, geometries):
    path = ROOT / ".local/screenai" / (name + ".csv")
    records = []
    total = usable = distinct = 0
    with path.open(encoding="utf-8-sig", newline="") as f:
        for row in csv.DictReader(f):
            sid = row["screen_id"]
            if not sid or sid in ids:
                raise ValueError("Missing or overlapping screen ID")
            ids.add(sid)
            total += 1
            boxes = set()
            for kind, *pts in BOX.findall(row["screen_annotation"]):
                if kind not in KINDS:
                    continue
                x, r, y, b = map(int, pts)
                if r - x >= 20 and b - y >= 10 and (r - x) * (b - y) <= .90 * 999**2:
                    boxes.add((KINDS[kind], x, r, y, b))
            if len(boxes) < 3:
                continue
            usable += 1
            key = tuple(sorted(boxes))
            if key in geometries:
                continue
            geometries.add(key)
            records.extend((distinct, *box) for box in key)
            distinct += 1
    data = np.array(records)
    return data, dict(total=total, usable=usable, distinct=distinct,
                      sha256=sha256(path.read_bytes()).hexdigest())


def features(data, rng=None):
    """An area-weighted feature per element role. See src/composed/spaceDistance.ts."""
    screen, role, x, r, y, b = data.T
    screen, role = screen.astype(int), role.astype(int)
    n = screen[-1] + 1
    coords = np.array([x, r, y, b], dtype=float) / 999
    if rng is not None:
        # Independent shifts up to ~4px / 6px on a 360 by 560 canvas.
        dx, dy = rng.uniform(-.011, .011, size=(2, len(data)))
        coords += np.array([dx, dx, dy, dy])
        np.clip(coords, 0, 1, out=coords)
    x, r, y, b = coords
    w, h = r - x, b - y
    mass = np.sqrt(w * h)
    mass /= np.bincount(screen, mass)[screen]
    def overlap(a, z, cells):
        # Integrate unit triangular filters to avoid discontinuities at cell boundaries.
        def cdf(q):
            t = (q[:, None] * (cells - 1) - np.arange(cells)).clip(-1, 1)
            return np.where(t < 0, .5 * (1 + t)**2, 1 - .5 * (1 - t)**2)
        return (cdf(z) - cdf(a)) / (cells - 1)
    ox, oy = overlap(x, r, COLS), overlap(y, b, ROWS)
    f = np.empty((len(data), SIZE))
    f[:, :-3] = (oy[:, :, None] * ox[:, None, :]).reshape((len(data), -1)) / (w * h)[:, None]
    f[:, -3:] = np.stack((w, h, 1 - w * h), axis=1) * .45
    out = np.zeros((n, len(GROUPS), SIZE))
    np.add.at(out, (screen, role), f * mass[:, None])
    return out


def metric(train):
    # Share a regularized precision across roles to avoid amplifying rare icons.
    # The isotropic floor protects against variations in annotation granularity.
    covariance = LedoitWolf().fit(train.reshape((-1, SIZE))).covariance_
    floor = np.trace(covariance) / SIZE * .35
    precision = np.linalg.inv(covariance + np.eye(SIZE) * floor)
    precision /= np.trace(precision) / SIZE
    return np.round(np.linalg.cholesky(precision).T, 6)


def distance(a, b, transform):
    scaled = (a - b) @ transform.T
    rms = np.sqrt(np.sum(scaled * scaled, axis=(1, 2)))
    return np.minimum(1., 4. * rms)


def benchmark(data, transform, seed, cutoff=None):
    # Proxy pairs, not human ratings. Pair each geometry with:
    # (a) itself with minor displacements, (b) its nearest different annotation
    # in a role/shape summary, and (c) a random different annotation.
    rng = np.random.default_rng(seed)
    x = features(data)
    pos = features(data, rng)
    summary = x[:, :, -3:].reshape(len(x), -1)
    pairs = NearestNeighbors(n_neighbors=2, algorithm="kd_tree").fit(summary).kneighbors(summary, return_distance=False)
    nearest = np.where(pairs[:, 0] == np.arange(len(x)), pairs[:, 1], pairs[:, 0])
    random = (np.arange(len(x)) + rng.integers(1, len(x), len(x))) % len(x)
    examples = (pos, x[nearest], x[random])
    same, hard, other = [distance(x, sample, transform) for sample in examples]
    if cutoff is None:
        # Only validation decides the threshold. Do not call two screens from the
        # same family duplicates just because they use the same colors or roles.
        cutoff = round(float(min(np.quantile(same, .95), np.quantile(hard, .025), .10)), 6)
    def match(d):
        return dict(n=int(np.sum(d <= cutoff)), fraction=round(float(np.mean(d <= cutoff)), 6),
                    median=round(float(np.median(d)), 6))
    return cutoff, dict(shifted=match(same), near=match(hard), random=match(other))


def main():
    ids, geometries = set(), set()
    train, train_info = read("train", ids, geometries)
    transform = metric(features(train))
    valid, valid_info = read("valid", ids, geometries)
    threshold, valid_info["metrics"] = benchmark(valid, transform, SEED)
    if (valid_info["metrics"]["near"]["fraction"] > .026 or
            valid_info["metrics"]["random"]["fraction"] > .001 or threshold <= 0):
        raise ValueError("Too many ambiguous matches on validation")
    test, test_info = read("test", ids, geometries)
    _, test_info["metrics"] = benchmark(test, transform, SEED + 1, threshold)
    stats = dict(seed=SEED, threshold=threshold, train=train_info, valid=valid_info, test=test_info)
    model = dict(version=1, rows=ROWS, cols=COLS, threshold=threshold, transform=transform.tolist())
    (ROOT / "src/composed/space-model.json").write_text(json.dumps(model, allow_nan=False) + "\n", encoding="utf8")
    (ROOT / "training/space-metrics.json").write_text(json.dumps(stats, indent=2, allow_nan=False) + "\n", encoding="utf8")
    print(json.dumps(stats, indent=2))


if __name__ == "__main__":
    main()
