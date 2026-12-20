"""One-thread, local research model for accent colors given a 30x30 tile.

Select penalty on training groups only. The primary study trains on buttons.
The mixed-role study is separate; neither passes UI metadata to the model.
No final data or rendering. Run python -B -m training.chroma_fit.
"""

import os

for key in ("OPENBLAS_NUM_THREADS", "OMP_NUM_THREADS", "MKL_NUM_THREADS", "BLIS_NUM_THREADS"):
    os.environ[key] = "1"

from dataclasses import dataclass
from hashlib import sha256
import json
from pathlib import Path

import numpy as np
from threadpoolctl import threadpool_limits

from training import chroma_source as src
from training.role_layers import lab


OUT = src.OUT
PLAN = OUT / "fit-v1.json"
STUDIES = ("buttons", "mixed")
PENALTIES = (3.0, 0.3, 0.03, 0.003)
CHANNELS = ("color", "light")
SEED = 98231
N_FOLDS = 5
HUES = np.arange(24) * np.pi / 12
AXES = np.stack((np.cos(HUES), np.sin(HUES)), axis=1)


def digest(path):
    return sha256(Path(path).read_bytes()).hexdigest()


def signature():
    return dict(fit=digest(__file__), source=digest(src.__file__),
                lab=digest(src.layers.__file__), train=digest(OUT / "train.npz"))


def archive(path, obj):
    text = json.dumps(obj, ensure_ascii=False, sort_keys=True, indent=2, allow_nan=False)
    if path.exists():
        if json.loads(path.read_bytes()) != obj:
            raise ValueError("Existing experiment differs")
    else:
        with path.open("x", encoding="utf-8") as f:
            f.write(text)


def read(part):
    if part not in ("train", "dev"):
        raise ValueError("Reserved partition")
    with np.load(OUT / f"{part}.npz", allow_pickle=False) as z:
        batch = dict(z)
    n = len(batch["target"])
    if (set(batch) != {"target", "group", "surface", "role", "rgb"}
            or batch["rgb"].shape != (n, 30, 30, 3) or batch["rgb"].dtype != np.uint8
            or batch["target"].shape != (n, 3) or not np.isfinite(batch["target"]).all()
            or (np.linalg.norm(batch["target"][:, 1:], axis=1) < src.MIN_CHROMA).any()
            or any(batch[k].shape != (n,) for k in ("group", "surface", "role"))):
        raise ValueError("Corrupted accent source")
    return batch


def sample(batch, study):
    if study not in STUDIES:
        raise ValueError("Unknown cohort")
    select = batch["role"] == src.BUTTON if study == "buttons" else slice(None)
    return tuple(batch[k][select] for k in ("rgb", "target", "group"))


def distance(a, b):
    """Pairwise angular hue distance in degrees and Euclidean OKLab distance."""
    a, b = a.astype(float), b.astype(float)
    alpha = np.arctan2(a[:, 2], a[:, 1])
    beta = np.arctan2(b[:, 2], b[:, 1])
    delta = np.abs((np.degrees(alpha[:, None] - beta) + 180) % 360 - 180)
    return delta, np.linalg.norm(a[:, None] - b, axis=-1)


def loss(a, b):
    angle, delta = distance(a, b)
    return angle / 90.0 + delta / 0.2


def mass(group):
    _, inv, size = np.unique(group, return_inverse=True, return_counts=True)
    return 1.0 / (size[inv] * len(size))


def folds(group):
    keys, inv = np.unique(group, return_inverse=True)
    if len(keys) < N_FOLDS:
        raise ValueError("Insufficient groups")
    return (np.random.default_rng(SEED).permutation(len(keys)) % N_FOLDS)[inv]


def describe(rgb):
    """No cross-image fitting. Return hue/lightness descriptors and photo cue."""
    if rgb.ndim != 4 or rgb.shape[1:] != (30, 30, 3) or rgb.dtype != np.uint8:
        raise ValueError("Expected uint8 sRGB images")
    colors = lab(rgb).reshape(len(rgb), 900, 3).astype(float)
    level = colors[:, :, 0]
    pixel = colors[:, :, 1:]
    chroma = np.linalg.norm(pixel, axis=-1)
    # Nonlearned cue: the most saturated *mass*, averaged within a soft hue bin.
    cosine = (pixel / chroma.clip(min=1e-8)[..., None]) @ AXES.T
    bins = np.exp(16 * (cosine - 1))
    bins /= bins.sum(2, keepdims=True)
    strong = (chroma >= 0.035) * chroma**2
    bins *= strong[..., None]
    winner = bins.sum(1).argmax(1)
    weights = np.take_along_axis(bins, winner[:, None, None], axis=2)
    cue = (colors * weights).sum(1) / weights.sum(1).clip(min=1e-9)
    shade = np.eye(8)[np.clip((level * 8).astype(int), 0, 7)]
    light = np.sqrt(shade.mean(1))
    # L bands preserve dark/light distinctions in the hue histogram. Absolute
    # mass keeps an almost achromatic tile distinct from a saturated tile.
    bands = np.eye(3)[np.clip((level * 3).astype(int), 0, 2)]
    hist = bands.transpose(0, 2, 1) @ bins
    tone = np.sqrt(hist.reshape(len(rgb), -1) / 900) * 10.0
    return dict(color=np.column_stack([tone, light * 0.35]), light=light), cue


@dataclass
class Ridge:
    palette: np.ndarray
    origin: np.ndarray
    intercept: np.ndarray
    slopes: np.ndarray

    def predict(self, x):
        expected = (x - self.origin) @ self.slopes + self.intercept
        return self.palette[expected.argmin(axis=1)]

    def prior(self, n):
        return np.repeat(self.palette[self.intercept.argmin()][None], n, axis=0)


def fit(x, target, group, penalty):
    """Learn expected loss of each training accent, one unit of mass per group."""
    weights = mass(group)
    origin = weights @ x
    u = x - origin
    labels = loss(target, target)
    intercept = weights @ labels
    lhs = u.T * weights
    xx = lhs @ u
    # Penalties relative to total train variance. No held-out standardization.
    reg = max(1e-10, penalty * np.trace(xx))
    slopes = np.linalg.solve(xx + reg * np.eye(len(xx)), lhs @ (labels - intercept))
    return Ridge(target.copy(), origin, intercept, slopes)


def assess(z, y, groups):
    angle, delta = (np.diag(d) for d in distance(z, y))
    w = mass(groups)
    return dict(angle=float(w @ angle), oklab=float(w @ delta),
                loss=float(w @ (angle / 90 + delta / 0.2)))


def tune(x, y, group):
    ids = folds(group)
    history = []
    for penalty in PENALTIES:
        z = np.empty_like(y)
        for ix in range(N_FOLDS):
            known = ids != ix
            model = fit(x[known], y[known], group[known], penalty)
            z[~known] = model.predict(x[~known])
        history.append(dict(penalty=penalty, **assess(z, y, group)))
    choice = min(history, key=lambda v: v["loss"])
    return fit(x, y, group, choice["penalty"]), dict(cv=history, penalty=choice["penalty"])


def photo(cue, prior):
    valid = np.linalg.norm(cue[:, 1:], axis=1) >= 0.035
    return np.where(valid[:, None], cue, prior)


def study(data, name):
    rgb, target, group = sample(data, name)
    descriptors, cue = describe(rgb)
    ids = folds(group)
    prior = np.empty_like(target)
    for ix in range(N_FOLDS):
        keep = ids != ix
        train = target[keep]
        prior[~keep] = train[(mass(group[keep]) @ loss(train, train)).argmin()]
    summary = dict(screens=len(group), groups=len(np.unique(group)),
                   foldCounts=np.bincount(ids).tolist(),
                   prior=assess(prior, target, group),
                   photo=assess(photo(cue, prior), target, group))
    for mode in CHANNELS:
        src.check_stop()
        model, info = tune(descriptors[mode], target, group)
        dest = OUT / f"{name}-{mode}-v1.npz"
        if dest.exists():
            with np.load(dest, allow_pickle=False) as z:
                if set(z.files) != set(vars(model)) or not all(
                    np.array_equal(z[k], v) for k, v in vars(model).items()
                ):
                    raise ValueError("Fitted model differs from previous run")
        else:
            with dest.open("xb") as f:
                np.savez_compressed(f, **vars(model))
        summary[mode] = dict(**info, digest=digest(dest))
    return summary


def main():
    src.check_stop()
    config = signature()
    if PLAN.exists():
        if json.loads(PLAN.read_bytes())["signature"] != config:
            raise ValueError("Changed training source")
        print("Training plan already frozen")
        return
    training = read("train")
    report = {name: study(training, name) for name in STUDIES}
    archive(PLAN, dict(signature=config, studies=report))
    print(json.dumps(report, indent=2))


if __name__ == "__main__":
    with threadpool_limits(1):
        main()
