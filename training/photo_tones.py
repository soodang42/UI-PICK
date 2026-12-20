"""Topic-held-out study of colour roles from three projectPalette centres.

Read local earlier proof sheets. No external requests, raw images or model
changes. Run python -B -m training.photo_tones from the repository root.
"""
from pathlib import Path
import json

import numpy as np
from PIL import Image
from sklearn.linear_model import LogisticRegression, Ridge


ROOT = Path(__file__).resolve().parents[1]
ROLES = ("bg", "ink", "accent")
Y = np.array([.2126, .7152, .0722])


def palette(tile):
    # Match the seeding, ties, iterations and rounding in Commission.ts.
    # The browser's own 30px downsampling may differ slightly from Pillow.
    px = np.array(tile.resize((30, 30), Image.Resampling.BILINEAR), float).reshape(-1, 3)
    px = px[np.argsort(px @ Y, kind="stable")]
    chroma = np.ptp(px, axis=1)
    vivid = np.flatnonzero(chroma == chroma.max())[-1]
    centers = px[[50, 850, vivid]]
    for _ in range(6):
        group = np.argmin(((px[:, None] - centers) ** 2).sum(axis=-1), axis=1)
        for i in range(3):
            if (group == i).any():
                centers[i] = px[group == i].mean(axis=0)
    return np.floor(centers + .5) / 255


def examples():
    rows = []
    for topic, data in (("sea", "editorial-sea"), ("sport", "editorial-match")):
        source = ROOT / ".local/glass" / data / "result.json"
        image = Image.open(ROOT / "src/media" / (topic + ".webp")).convert("RGB")
        assert image.width == image.height and image.width % 3 == 0
        size = image.width // 3
        seen = set()
        for v in json.loads(source.read_text(encoding="utf8"))["variants"]:
            planes = [b["plane"] for b in v["pages"][0]["blocks"]]
            pictures = [p for p in planes if p.get("photo")]
            if not pictures:
                continue
            photo = max(pictures, key=lambda p: p["w"] * p["h"])["photo"]
            assert photo.startswith(topic) and photo not in seen
            seen.add(photo)
            index = int(photo[len(topic):]) - 1
            x, y = size * (index % 3), size * (index // 3)
            colors = palette(image.crop((x, y, x + size, y + size)))
            target = np.array([list(bytes.fromhex(v[r][1:])) for r in ROLES]) / 255
            rows.append((colors, target, topic))
    return tuple(map(np.array, zip(*rows)))


def linear(rgb):
    return np.where(rgb <= .04045, rgb / 12.92, ((rgb + .055) / 1.055) ** 2.4)


def oklab(rgb):
    lms = linear(rgb) @ np.array([[.4122214708, .5363325363, .0514459929],
                                  [.2119034982, .6806995451, .1073969566],
                                  [.0883024619, .2817188376, .6299787005]]).T
    return np.cbrt(lms) @ np.array([[.2104542553, .793617785, -.0040720468],
                                    [1.9779984951, -2.428592205, .4505937099],
                                    [.0259040371, .7827717662, -.808675766]]).T


def fit(x, y, query):
    # Derive light vs. dark mode from the order of the paired colours.
    dark = (y[:, 0] - y[:, 1]) @ Y < 0
    features = lambda a: np.c_[a @ Y, a.mean(axis=1), np.ptp(a, axis=2)]
    u, v = features(x), features(query)
    center, spread = u.mean(axis=0), u.std(axis=0).clip(.05)
    u, v = (u - center) / spread, (v - center) / spread
    predicted = LogisticRegression(alpha=3.).fit(u, dark).predict(v)
    # Use partial pooling across modes for colour residuals, not a dedicated
    # regressor per mode with only two or three dark training examples.
    means = np.stack([y[dark == d].mean(axis=0) for d in (False, True)])
    residual = (y - means[dark.astype(int)]).reshape(len(x), -1)
    delta = Ridge(alpha=12.).fit(u, residual).predict(v).reshape(-1, 3, 3)
    return (means[predicted.astype(int)] + delta).clip(0, 1)


def measure(rgb, gold):
    err = np.linalg.norm(oklab(rgb) - oklab(gold), axis=2) * 100
    luma = linear(rgb[:, :2]) @ Y + .05
    contrast = np.max(luma, axis=1) / np.min(luma, axis=1)
    matched = ((rgb[:, 0] - rgb[:, 1]) @ Y < 0) == ((gold[:, 0] - gold[:, 1]) @ Y < 0)
    return np.r_[err.mean(axis=0), err.mean(), matched.sum(), (contrast >= 4.5).sum()]


def main():
    x, y, topic = examples()
    assert x.shape == y.shape == (15, 3, 3)
    accepted = True
    for label in sorted(set(topic)):
        test = topic == label
        train = ~test
        gold = y[test]
        majority = ((y[train, 0] - y[train, 1]) @ Y < 0).mean() > .5
        modes = ((y[train, 0] - y[train, 1]) @ Y < 0) == majority
        typical = np.median(y[train][modes], axis=0)
        baseline = {
            "mean": np.broadcast_to(y[train].mean(axis=0), gold.shape),
            "majority": np.broadcast_to(typical, gold.shape),
            "direct": x[test][:, [1, 0, 2]],
        }
        candidate = fit(x[train], y[train], x[test])
        stats = {k: measure(z, gold) for k, z in baseline.items()}
        metrics = measure(candidate, gold)
        # All roles jointly and the accent alone must improve over every
        # baseline on each topic. Do not sacrifice text/background contrast.
        passed = all(metrics[3] < b[3] and metrics[2] < b[2] for b in stats.values())
        accepted &= passed and metrics[5] == len(gold)
        print("held out", label, len(gold), "bg ink accent overall mode contrast")
        for key, values in dict(stats, learned=metrics).items():
            print(key, values.round(3))
    print("passes gate", bool(accepted))


if __name__ == "__main__":
    main()
