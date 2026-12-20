"""Offline, grouped experiment learning visual rhythms from human ratings.
Only small grayscale/colour pattern clusters learned on the training fold.
No inference code, manual layouts, external requests, or paid output.
"""

from training.appearance_transfer import LOCAL, np, web, cache, published, evaluate
from sklearn.cluster import MiniBatchKMeans
from sklearn.model_selection import GroupKFold
from scipy.spatial.distance import cdist
from scipy.linalg import eigh
from hashlib import sha256
import json
import argparse

LOCK = LOCAL / "texture-selection.json"
CONFIG = ((5, 4, 1), (10, 8, 2), (20, 16, 4))


def blocks(images, scale):
    # Pooled luminance and opponent hue, with local normalization. Each
    # sample is 5x4 at every scale to keep cross-device cost bounded.
    h, w, q = CONFIG[scale]
    n = len(images)
    r, g, b = images.astype(np.float32).transpose(3, 0, 1, 2) / 255.0
    luminance = 0.299 * r + 0.587 * g + 0.114 * b
    channels = np.stack([luminance, 0.45 * (r - g), 0.45 * (b - 0.5 * (r + g))], axis=-1)
    if q > 1:
        channels = channels.reshape(n, 100 // q, q, 160 // q, q, 3).mean((2, 4))
    patches = (
        channels.reshape(n, 100 // h, 5, 160 // w, 4, 3)
        .transpose(0, 1, 3, 2, 4, 5)
        .reshape(n, 100 // h, 160 // w, 20, 3)
    )
    centered = patches - patches.mean(axis=-2, keepdims=True)
    close = centered.reshape(n, -1, 60)
    magnitude = np.sqrt(np.sum(close * close, axis=2, keepdims=True) + 0.0225)
    return close / magnitude


def dictionary(images, scale, seed):
    rng = np.random.default_rng(seed)
    corpus = []
    for start in range(0, len(images), 24):
        x = blocks(images[start : start + 24], scale)
        for tile in x:
            pick = rng.choice(len(tile), min(128, len(tile)), replace=False)
            corpus.append(tile[pick])
    z = np.concatenate(corpus)
    centers = MiniBatchKMeans(
        n_clusters=32,
        random_state=seed,
        n_init=5,
        max_iter=100,
        batch_size=1024,
        reassignment_ratio=0.005,
    ).fit(z[rng.permutation(len(z))])
    return centers.cluster_centers_


def statistics(images, scale, centers):
    h, w, _ = CONFIG[scale]
    n = len(images)
    z = blocks(images, scale)
    # Compare each patch with a codebook instead of screen-level examples.
    distance = cdist(z.reshape(-1, 60), centers, metric="euclidean").reshape(n, 100 // h, 160 // w, -1)
    delta = np.maximum(distance.mean(3, keepdims=True) - distance, 0.0)
    stats = [
        delta.mean((1, 2)),
        delta.std((1, 2)),
        delta.max((1, 2)),
        np.abs(np.diff(delta, axis=1)).mean((1, 2)),
        np.abs(np.diff(delta, axis=2)).mean((1, 2)),
    ]
    for zone in np.array_split(delta, 3, axis=1):
        stats.append(zone.mean((1, 2)))
    for zone in np.array_split(delta, 2, axis=2):
        stats.append(zone.mean((1, 2)))
    return np.column_stack(stats)


def materialize(images, train, tag):
    features = []
    for scale in range(len(CONFIG)):
        seed = 3001 + scale
        digest = sha256(images.tobytes() + np.asarray(train, dtype=np.int64).tobytes()).hexdigest()
        dest = LOCAL / f"rhythm-{tag}-{scale}.npz"
        if dest.exists():
            with np.load(dest, allow_pickle=False) as d:
                if d["hash"].item() != digest:
                    raise ValueError("Changed screen identity")
                data = d["data"]
        else:
            centers = dictionary(images[train], scale, seed)
            data = np.vstack(
                [statistics(images[i : i + 30], scale, centers) for i in range(0, len(images), 30)]
            )
            if not np.isfinite(data).all():
                raise ValueError("Bad response")
            np.savez_compressed(dest, data=data, centers=centers, hash=digest)
            print("sampled", scale, data.shape, flush=True)
        features.append(data)
    return features


def gram(z, train):
    t = z[train]
    norms = np.clip((z - t.mean(0)) / np.maximum(t.std(0), 1e-6), -3, 3)
    return norms @ norms.T / norms.shape[1]


def regression(views, train, val, y):
    h, r0, r1, r2 = map(lambda z: gram(z, train), views)
    rhythm = (r0 + r1 + r2) / 3.0
    truth = y[train]
    output = []
    for k in (rhythm, 0.5 * h + 0.5 * rhythm, 0.25 * h + 0.75 * rhythm):
        d, q = eigh(k[np.ix_(train, train)], check_finite=True)
        raw = q.T @ (truth - truth.mean())
        w = q @ (raw[:, None] / (d.clip(0)[:, None] + [0.25, 1.0, 3.0, 8.0]))
        output.append(truth.mean() + k[np.ix_(val, train)] @ w)
    return np.hstack(output)


def fit(x, y, train, groups):
    # Codebooks see all train pixels but no validation/test examples. The inner
    # folds only choose regularization. They are not a reported quality estimate.
    values = np.empty((len(train), 12))
    for a, b in GroupKFold(5, shuffle=True, random_state=9873).split(train, groups=groups[train]):
        values[b] = regression(x, train[a], train[b], y)
    return int(np.mean((values - y[train, None]) ** 2, axis=0).argmin())


def run(test=False):
    tag = "test" if test else "dev"
    if test:
        frozen = json.loads(LOCK.read_bytes())
        if not frozen["eligible"]:
            raise ValueError("Rejected at development")
    with np.load(web.DATA / "pixels.npz", allow_pickle=False) as d:
        tr = d["train"]
        ids = np.r_[tr, d["test" if test else "valid"]]
        y, images, groups = d["y"][ids], d["images"][ids], d["groups"][ids]
    train, val = np.arange(len(tr)), np.arange(len(tr), len(y))
    assert set(groups[train]).isdisjoint(groups[val])
    hand, _ = cache(images, "test" if test else "development")
    features = [hand] + materialize(images, train, tag)
    j = frozen["j"] if test else fit(features, y, train, groups)
    proposed = regression(features, train, val, y)[:, j]
    anchor = published(hand[val])
    blend = 0.5 * (anchor + proposed)
    data = dict(
        anchor=evaluate(y[val], anchor),
        texture=evaluate(y[val], proposed),
        blend=evaluate(y[val], blend),
        j=j,
    )
    data["eligible"] = (
        data["blend"]["rmse"] < data["anchor"]["rmse"]
        and data["blend"]["spearman"] > data["anchor"]["spearman"]
        and data["blend"]["ordered"] > data["anchor"]["ordered"]
    )
    print(json.dumps(data), flush=True)
    dest = LOCAL / "texture-test.json" if test else LOCK
    if dest.exists() and json.loads(dest.read_bytes()) != data:
        raise ValueError("Locked evaluation changed")
    dest.write_text(json.dumps(data), encoding="utf8")


if __name__ == "__main__":
    cli = argparse.ArgumentParser()
    cli.add_argument("--test", action="store_true")
    run(cli.parse_args().test)
