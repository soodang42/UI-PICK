"""Reproduce the web teacher, quantify uncertainty, test HCB out of domain."""

from training.appearance_transfer import LOCAL, web, np, cache, published, evaluate, Image, json
from pathlib import Path
from scipy.stats import rankdata
import sys


def fit(emb, truth):
    # Fixed selection j=5 from web training folds. Produce a small local score head.
    center = emb[:, :3].mean(axis=0)
    z = emb[:, :3] - center
    z /= np.maximum(1e-7, np.linalg.norm(z, axis=-1, keepdims=True))
    factors = np.sqrt([0.45, 0.40, 0.15])[None, :, None]
    x = (z * factors).reshape(len(z), -1)
    mean = truth.mean()
    parameters = x.T @ np.linalg.solve(x @ x.T + np.eye(len(z)), truth - mean)
    return dict(w=parameters.reshape(3, -1) * factors[0], c=center, bias=mean)


def utility(emb, m):
    z = emb[:, :3] - m["c"]
    z /= np.maximum(1e-7, np.linalg.norm(z, axis=-1, keepdims=True))
    return np.sum(z * m["w"], axis=(1, 2)) + m["bias"]


def interval(delta):
    return np.quantile(delta, [0.025, 0.975]).round(5).tolist()


def bootstrap(y, ref, new, g):
    _, labels = np.unique(g, return_inverse=True)
    n = labels.max() + 1
    rng = np.random.default_rng(7380)
    gain = []
    samples = [np.flatnonzero(labels == j) for j in range(n)]
    for _ in range(2000):
        ix = np.concatenate([samples[j] for j in rng.integers(0, n, n)])

        def compute(z):
            return np.mean((z[ix] - y[ix]) ** 2) ** 0.5, np.corrcoef(rankdata(z[ix]), rankdata(y[ix]))[
                0, 1
            ]

        a, b = compute(ref), compute(new)
        gain.append((a[0] - b[0], b[1] - a[1]))
    return np.quantile(gain, [0.025, 0.975], axis=0).round(5).tolist()


def transfer(params):
    sys.path.insert(0, str(Path(__file__).resolve().parent))
    import designer as d

    items = d.designs()
    labels, _, ratings, _ = d.collect(items)
    keys = sorted(d.measured(items))
    ix = {v: i for i, v in enumerate(keys)}
    images = []
    for key in keys:
        with Image.open(d.LOCAL / "frames" / (key + ".png")) as im:
            images.append(np.asarray(im.convert("RGB").resize((160, 100), Image.Resampling.LANCZOS)))
    hand, deep = cache(np.array(images), "designer")
    original = published(hand)
    new = 0.5 * original + 0.5 * utility(deep, params)
    data = []
    for (person, a, b), choices in sorted(labels.items()):
        if a not in ix or b not in ix or len(set(choices)) != 1:
            continue
        assert d.service(items[a]) == d.service(items[b])
        data.append(
            (
                ix[a],
                ix[b],
                np.sign(ratings[a][person] - ratings[b][person]),
                2 * choices[0] - 1,
                d.service(items[a]),
            )
        )
    i, j, appeal, choice, groups = map(np.array, zip(*data))
    result = {}
    for name, target in (("visual", appeal), ("overall", choice)):
        mask = target != 0

        def get(x):
            pair = np.sign(x[i] - x[j]) * target * 0.5 + 0.5
            return np.array([pair[(groups == g) & mask].mean() for g in np.unique(groups[mask])])

        a, b = get(original), get(new)
        boot = np.random.default_rng(5248).choice(b - a, (10000, len(b)), replace=True).mean(1)
        result[name] = dict(
            n=int(sum(mask)),
            tasks=len(a),
            original=round(float(a.mean()), 5),
            proposed=round(float(b.mean()), 5),
            gain95=interval(boot),
        )
    return result


def main():
    results = {}
    for suffix, file in (("development", "web-config"), ("test", "web-test")):
        locked = json.loads((LOCAL / (file + ".json")).read_bytes())
        if locked["model"] != 5 or not locked["allowed"]:
            raise ValueError("Frozen selection changed")
        with np.load(web.DATA / "pixels.npz", allow_pickle=False) as d:
            a, b = d["train"], d["valid" if suffix == "development" else "test"]
            ids = np.r_[a, b]
            y = d["y"][ids]
            images = d["images"][ids]
            groups = d["groups"][b]
        hand, deep = cache(images, suffix)
        params = fit(deep[: len(a)], y[: len(a)])
        teacher = utility(deep[len(a) :], params)
        ref = published(hand[len(a) :])
        new = 0.5 * teacher + 0.5 * ref
        assert evaluate(y[len(a) :], new) == locked["new"]
        results[suffix] = dict(**locked, delta95=bootstrap(y[len(a) :], ref, new, groups))
    results["differentDomain"] = transfer(params)
    np.savez_compressed(LOCAL / "web-head.npz", **params)
    (LOCAL / "web-summary.json").write_text(json.dumps(results), encoding="utf8")
    print("web gains, RMSE / correlation", results["test"]["delta95"])
    print("transfer", results["differentDomain"])


if __name__ == "__main__":
    main()
