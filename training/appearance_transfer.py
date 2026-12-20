"""Check visual transfer on preexisting web ratings. Training uses no test labels."""

from training.visual_encoder import LOCAL, encode_batch, engine, np, Image
from training import web_appeal as web
from hashlib import sha256
import argparse
import json
from scipy.stats import spearmanr
from sklearn.model_selection import GroupKFold


def raw_features(images):
    return np.stack([np.r_[web.features(img), web.details(img)] for img in images])


def cache(images, tag):
    path = LOCAL / f"web-frozen-{tag}.npz"
    digest = sha256(images.tobytes()).hexdigest()
    if path.exists():
        with np.load(path, allow_pickle=False) as d:
            if d["hash"].item() != digest:
                raise ValueError("Input changed")
            return d["hand"], d["embedding"].astype(float)
    session = engine()
    parts = []
    for i in range(0, len(images), 8):
        batch = [Image.fromarray(img) for img in images[i : i + 8]]
        parts.append(encode_batch(session, batch, size=(280, 168)))
        if i % 240 == 0:
            print("analyzed", i, flush=True)
    deep = np.concatenate(parts)
    hand = raw_features(images)
    np.savez_compressed(path, hash=digest, embedding=deep, hand=hand)
    return hand, deep.astype(float)


def published(x):
    original = json.loads(web.OUTPUT.read_bytes())
    z = original["bias"] + x @ original["weights"]

    def tree_score(t, j, index):
        if len(index) == 0:
            return
        row = t[j]
        if row[0] == -1:
            z[index] += row[1]
            return
        mask = single[index, row[0]] <= row[1]
        tree_score(t, row[2], index[mask])
        tree_score(t, row[3], index[~mask])

    single = x.astype(np.float32).astype(float)
    for tree in original["trees"]:
        tree_score(tree, 0, np.arange(len(z)))
    return z


def normalize(x, train):
    centered = x - x[train].mean(axis=0)
    return centered / np.maximum(1.0e-7, np.linalg.norm(centered, axis=1, keepdims=True))


def views(hand, deep, train):
    def gram(x):
        z = normalize(x, train)
        return z @ z.T

    h = gram(np.clip((hand - hand[train].mean(0)) / np.maximum(hand[train].std(0), 1.0e-5), -3, 3))
    cls, avg, texture, vertical, horizontal = [gram(deep[:, j]) for j in range(5)]
    scene = 0.45 * cls + 0.4 * avg + 0.15 * texture
    appearance = 0.4 * texture + 0.2 * vertical + 0.2 * horizontal + 0.2 * avg
    return np.stack([h, scene, appearance])


def predict(train, test, hand, deep, y):
    kernels = views(hand, deep, train)
    target = y[train]
    center = target.mean()
    columns = []
    for mix in ((1, 0, 0), (0, 1, 0), (0, 0, 1), (0.33, 0.33, 0.34), (0.5, 0.35, 0.15)):
        kernel = np.einsum("i,ijk->jk", mix, kernels, optimize=True)
        stack = kernel[np.ix_(train, train)]
        val, vec = np.linalg.eigh(stack)
        coef = vec @ (
            (vec.T @ (target - center))[:, None] / (np.maximum(0, val)[:, None] + [0.2, 1.0, 4.0, 16.0])
        )
        columns.append(center + kernel[np.ix_(test, train)] @ coef)
    return np.column_stack(columns)


def evaluate(y, z):
    i, j = np.triu_indices(len(y), 1)

    def agreement(a, b):
        if not len(a):
            return None
        return float(np.where(b == 0, 0.5, a * b > 0).mean())

    signs = y[i] - y[j]
    p = z[i] - z[j]
    strong = abs(signs) >= 1.0
    return {
        k: round(float(v), 6)
        for k, v in {
            "spearman": spearmanr(y, z).statistic if z.std() > 1e-8 else 0.0,
            "rmse": np.mean((y - z) ** 2) ** 0.5,
            "mae": abs(y - z).mean(),
            "ordered": agreement(signs[signs != 0], p[signs != 0]),
            "largeMargin": agreement(signs[strong], p[strong]),
        }.items()
    }


def select(hand, deep, y, groups, tr):
    out = np.zeros((len(tr), 20))
    for a, b in GroupKFold(5, shuffle=True, random_state=3181).split(tr, groups=groups[tr]):
        assert not set(groups[tr[a]]) & set(groups[tr[b]])
        out[b] = predict(tr[a], tr[b], hand, deep, y)
    return int(((out - y[tr, None]) ** 2).mean(0).argmin())


def run(test=False):
    lock = LOCAL / "web-config.json"
    with np.load(web.DATA / "pixels.npz", allow_pickle=False) as d:
        tr, va, te = [d[k] for k in ("train", "valid", "test")]
        ids = np.r_[tr, va] if not test else np.r_[tr, te]
        images = d["images"][ids]
        y = d["y"][ids]
        groups = d["groups"][ids]
    train, held = np.arange(len(tr)), np.arange(len(tr), len(y))
    assert not set(groups[train]) & set(groups[held])
    if test:
        config = json.loads(lock.read_bytes())
        if not config["allowed"]:
            raise ValueError("Stopped at validation")
        j = config["model"]
    hand, emb = cache(images, "test" if test else "development")
    if not test:
        j = select(hand, emb, y, groups, train)
    pred = predict(train, held, hand, emb, y)[:, j]
    old = published(hand[held])
    # Fixed 50/50 blend. Do not select its weight using validation.
    current = 0.5 * pred + 0.5 * old
    result = {
        title: evaluate(y[held], v) for title, v in (("baseline", old), ("deep", pred), ("new", current))
    }
    gains = (
        result["new"]["rmse"] < result["baseline"]["rmse"]
        and result["new"]["spearman"] > result["baseline"]["spearman"]
    )
    result.update(model=j, allowed=gains, n=len(held))
    print(json.dumps(result))
    path = LOCAL / "web-test.json" if test else lock
    if not path.exists():
        path.write_text(json.dumps(result), encoding="utf8")
    elif json.loads(path.read_bytes()) != result:
        raise ValueError("Existing results differ")


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--test", action="store_true")
    run(parser.parse_args().test)
