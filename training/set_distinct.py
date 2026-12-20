"""Offline UI PICK archive diagnostic. Only whitelisted training PNGs are read.
No automatic filtering, real user data, paid requests or image export.
"""

from hashlib import sha256
from itertools import combinations
import os

for name in (
    "OMP_NUM_THREADS",
    "OPENBLAS_NUM_THREADS",
    "MKL_NUM_THREADS",
    "BLIS_NUM_THREADS",
    "VECLIB_MAXIMUM_THREADS",
    "NUMEXPR_NUM_THREADS",
):
    os.environ[name] = "1"

from training import visual_encoder as ve
from training.visual_encoder import np, Image
from scipy import ndimage as ndi
from scipy.stats import spearmanr
from sklearn.linear_model import Ridge
from sklearn.preprocessing import StandardScaler

# Complete nine-way projects only, within the *training* archive listed
# in training/visibility_model.py. No directory discovery or project JSON.
ARCHIVE = ve.ROOT / ".local/glass"
TOPICS = {
    "sea": ("sea", "open-sea", "coast-sea", "look-sea"),
    "match": ("open-match",),
    "scent": ("look-scent", "print-scent", "salon-scent", "plate-recheck"),
}
PAIRS = np.array(list(combinations(range(9), 2)))
EPS = 1e-8


def engine():
    path = ve.LOCAL / "dinov2-small.onnx"
    if sha256(path.read_bytes()).hexdigest() != ve.DIGEST:
        raise ValueError("Encoder hash mismatch")
    opts = ve.ort.SessionOptions()
    opts.intra_op_num_threads = opts.inter_op_num_threads = 1
    opts.add_session_config_entry("session.intra_op.allow_spinning", "0")
    return ve.ort.InferenceSession(str(path), sess_options=opts, providers=["CPUExecutionProvider"])


def open_screen(folder, k):
    """318 by 612 CSS pixels captured at 1.5x. Omit hardware + status areas."""
    with Image.open(ARCHIVE / folder / f"home-{k}.png") as im:
        if im.size != (479, 920):
            raise ValueError("Unexpected capture size")
        return np.array(im.convert("RGB").crop((13, 59, 466, 875)))


def normalize(x):
    return x / np.maximum(EPS, np.linalg.norm(x, axis=-1, keepdims=True))


def teacher(session, regions, size):
    """Grey thumbnails only. Patch layout and spatially pooled appearance
    are separate proxies. Neither is a ground truth for human similarity.
    """
    images = [
        Image.fromarray(region).convert("L").convert("RGB").resize(size, Image.Resampling.LANCZOS)
        for region in regions
    ]
    xy = np.asarray(images, dtype=np.float32) / 255.0
    t = ((xy - [0.485, 0.456, 0.406]) / [0.229, 0.224, 0.225]).transpose(0, 3, 1, 2).astype("f")
    parts = [session.run(None, {"pixel_values": t[k : k + 3]})[0] for k in range(0, len(t), 3)]
    z = np.concatenate(parts, axis=0).astype(float)[:, 1:, :]
    assert z.shape == (9, (size[0] // 14) * (size[1] // 14), 384)
    # Center each channel within the image before comparing corresponding
    # patches so a shared topic alone is a weaker cue for spatial similarity.
    layout = normalize(z - z.mean(axis=1, keepdims=True))
    pooled = normalize(z.mean(axis=1))
    variation = normalize(z.std(axis=1))
    i, j = PAIRS.T
    structural = 1 - (layout[i] * layout[j]).sum(axis=2).mean(axis=1)
    appearance = 1 - ((pooled[i] * pooled[j] + variation[i] * variation[j]).sum(axis=1) / 2)
    return structural, appearance


def cells(a, h, w):
    # Fractional binning removed by trimming at most one cell of samples.
    y, x = a.shape
    return a[: y // h * h, : x // w * w].reshape(h, y // h, w, x // w).mean(axis=(1, 3))


def euclid(v):
    return np.sqrt(np.sum(v * v, axis=-1))


def bounds(edge):
    # Estimate ink clusters in a uniform 224px viewport coordinate system.
    # These are not actual buttons or DOM boxes. The same normalized geometry
    # can also be computed in a server from projected visible plane rectangles.
    approx = np.asarray(
        Image.fromarray(edge.astype("f")).resize(
            (224, max(12, round(224 * edge.shape[0] / edge.shape[1]))), Image.Resampling.BILINEAR
        )
    )
    mask = approx > max(0.014, 0.38 * approx.std())
    joined = ndi.binary_closing(mask, structure=np.ones((2, 6)))
    labels, _ = ndi.label(joined, structure=np.ones((3, 3)))
    h, w = approx.shape
    rects = []
    for y, x in ndi.find_objects(labels):
        width, height = x.stop - x.start, y.stop - y.start
        if width * height < 8 or width * height > 0.95 * w * h:
            continue
        rects.append((x.start / w, y.start / h, width / w, height / h))
    return geometry(rects)


def geometry(rects):
    """Only normalized [x,y,w,h]. Can be used without colours or content."""
    if not rects:
        rects = [(0.5, 0.5, 1e-5, 1e-5)]
    x, y, w, h = np.asarray(rects).T
    area = w * h
    weight = np.sqrt(area)
    weight /= weight.sum()
    cx, cy = x + w / 2, y + h / 2
    main = np.argmax(area)
    wide = np.argmax(w)
    amount = np.array([np.log1p(len(w)), area.sum(), max(weight)])
    centers = np.array([a @ weight for a in (cx, cy, w, h)])
    spread = np.array([np.sqrt(((a - a @ weight) ** 2) @ weight) for a in (cx, cy, w, h)])
    leader = np.array([cx[main], cy[main], w[main], h[main]])
    longest = np.array([cx[wide], cy[wide], w[wide], h[wide]])

    def mass(a, b, n):
        grid = np.arange(n) / n
        return (np.minimum(b[:, None], grid + 1 / n) - np.maximum(a[:, None], grid)).clip(0) / (b - a)[
            :, None
        ]

    heat = mass(y, y + h, 9).T @ (mass(x, x + w, 6) * weight[:, None])
    return [amount, centers, spread, leader, longest, heat.sum(axis=1), heat.sum(axis=0), heat.ravel()]


def describe(region):
    # Euclidean differences are invariant under RGB-axis permutations, reversal
    # and uniform changes of contrast (except clipping and quantization).
    a = region.astype(float)
    dx = euclid(np.diff(a, axis=1, prepend=a[:, :1])) / 255
    dy = euclid(np.diff(a, axis=0, prepend=a[:1, :])) / 255
    edge = np.hypot(dx, dy)
    scale = max(EPS, np.quantile(edge, 0.985))
    edge = np.minimum(1, edge / scale)
    geom = bounds(edge)
    f = []
    for n, m in [(4, 6), (8, 12), (12, 24)]:
        z = cells(edge, n, m)
        f.extend([normalize(z.ravel()), normalize(z.mean(axis=0)), normalize(z.mean(axis=1))])
    f.extend([normalize(cells(a0 / scale, 6, 12).ravel()) for a0 in (dx, dy)])
    # Distribution of horizontal/vertical and thin/broad contours. This adds
    # stylistic evidence outside the geometry-only model.
    orientation = dx / (dx + dy + EPS)
    local = ndi.uniform_filter(edge, 9)
    s = [
        normalize(np.histogram(orientation, bins=9, range=(0, 1), weights=edge)[0]),
        np.quantile(local, [0.3, 0.6, 0.8, 0.9, 0.97]),
        np.array([(edge > q).mean() for q in (0.05, 0.2, 0.5, 0.85)]),
        np.array([ndi.uniform_filter(edge, r).std() for r in (3, 9, 21, 41)]),
    ]
    return geom + f + s


def distances(family):
    return np.stack(
        [np.linalg.norm(x[PAIRS[:, 0]] - x[PAIRS[:, 1]], axis=1) for x in map(np.stack, zip(*family))],
        axis=1,
    )


def color(region):
    # Descriptive baseline for palette-only differences, kept out of training.
    return np.concatenate(
        [np.histogram(z, bins=12, range=(0, 256), density=True)[0] for z in region.transpose(2, 0, 1)]
    )


def deck(session, folder):
    images = [open_screen(folder, k) for k in range(1, 10)]
    unit = len(images[0]) // 8
    # Upper and lower eighths include candidate fixed bars. They can also show
    # other content: no claim that a visible mark is necessarily a menu tab.
    parts = {
        "body": [a[unit:-unit] for a in images],
        "top": [a[:unit] for a in images],
        "bottom": [a[-unit:] for a in images],
    }
    result = {}
    for role, patches in parts.items():
        spatial, pooled = teacher(session, patches, (196, 266) if role == "body" else (336, 84))
        desc = [describe(p) for p in patches]
        # Algebraic colour perturbation on feature inputs only; no rendered files.
        for patch, values in zip(patches, desc, strict=True):
            before = np.concatenate(values)
            after = np.concatenate(describe(255 - patch[:, :, [2, 0, 1]]))
            if not np.allclose(before, after, atol=1e-5):
                raise ValueError("Chromatic invariance regression")
        rgb = distances([[color(p)] for p in patches]).ravel()
        result[role] = (distances(desc), rgb, spatial, pooled)
    return result


def rho(a, b):
    return float(spearmanr(a, b).statistic) if a.std() > EPS and b.std() > EPS else 0.0


def nearest(d):
    M = np.full((9, 9), np.inf)
    i, j = PAIRS.T
    M[i, j] = M[j, i] = d
    return np.argmin(M, axis=1)


def oof(records, role, target):
    # Whole project families, including all sibling revisions, stay together.
    # Pair features are symmetric. No RGB, gallery index or topic during fitting.
    preds = {}
    for held in TOPICS.values():
        tr = [d[role] for name, d in records.items() if name not in held]
        X = np.vstack([t[0] for t in tr])
        y = np.concatenate([t[target] for t in tr])
        for end in (8, X.shape[1]):
            scale = StandardScaler().fit(X[:, :end])
            fit = Ridge(alpha=72, positive=True).fit(scale.transform(X[:, :end]), y)
            for name in held:
                values = records[name][role]
                z = scale.transform(values[0][:, :end])
                preds.setdefault(name, [values[1], values[0][:, 5]]).append(fit.predict(z))
    return preds


def comparison(records, role, target):
    pred = oof(records, role, target)
    ranks = []
    hits = []
    info = {}
    for name in records:
        y = records[name][role][target]
        estimates = pred[name]
        ranks.append([rho(y, a) for a in estimates])
        hits.append([np.mean(nearest(y) == nearest(a)) for a in estimates])
        info[name] = (y, estimates[-1])
    print(
        role,
        target,
        "rho",
        np.mean(ranks, axis=0).round(3),
        "nearest",
        np.mean(hits, axis=0).round(3),
        "wins",
        sum(r[-1] > r[-2] for r in ranks),
    )
    return info


def regular_groups(region):
    """Conservative check for 3-5 horizontally aligned clusters in a strip.
    Return None when weak or ambiguous. No tab or element labels inferred.
    """
    a = region.astype(float)
    dx = euclid(np.diff(a, axis=1, prepend=a[:, :1])) / 255
    dy = euclid(np.diff(a, axis=0, prepend=a[:1, :])) / 255
    grad = np.hypot(dx, dy)
    centers = []
    for threshold in (0.12, 0.15, 0.18):
        marks = grad > threshold
        # Suppress long horizontal seams between bar and background.
        marks[marks.mean(axis=1) > 0.4] = False
        support = ndi.maximum_filter1d(marks.sum(axis=0), 7) > 4
        labels, _ = ndi.label(support)
        regions = [
            (s.start + 3, s.stop - 3) for (s,) in ndi.find_objects(labels) if s.stop - s.start >= 16
        ]
        if not 3 <= len(regions) <= 5 or any(b - a > 90 for a, b in regions):
            return None
        xy = np.array([(l + r) / 2 for l, r in regions]) / a.shape[1]
        if xy[0] > 0.24 or xy[-1] < 0.76 or np.diff(xy).std() > 0.19 * np.diff(xy).mean():
            return None
        if centers and (len(centers[0]) != len(xy) or abs(centers[0] - xy).max() > 0.035):
            return None
        centers.append(xy)
    return np.mean(centers, axis=0)


def aligned(a, b):
    return a is not None and b is not None and len(a) == len(b) and abs(a - b).max() <= 0.04


def check_band(records, lower):
    totals = np.zeros(6, dtype=int)
    for name in records:
        groups = [regular_groups(open_screen(name, k)[-102:]) for k in range(1, 10)]
        repeated = np.array([aligned(groups[i], groups[j]) for i, j in PAIRS])
        rgb = records[name]["bottom"][1]
        teacher_dist, predicted = lower[name]
        stats = [
            sum(g is not None for g in groups),
            repeated.sum(),
            *[
                repeated[np.argsort(d)[:3]].sum()
                for d in (rgb, records[name]["bottom"][0][:, 5], teacher_dist, predicted)
            ],
        ]
        totals += np.asarray(stats, dtype=int)
        print("bottom groups", name, *stats)
        for k in np.argsort(predicted)[:3]:
            if repeated[k] and (rgb < rgb[k]).sum() >= 18:
                i, j = PAIRS[k]
                print("geometry check", name, i + 1, j + 1, groups[i].round(3), groups[j].round(3))
    print("band totals", totals)


def main():
    session = engine()
    records = {}
    for folder in sum(TOPICS.values(), ()):
        records[folder] = deck(session, folder)
        print("measured", folder, flush=True)
    body = comparison(records, "body", 2)
    style = comparison(records, "body", 3)
    upper = comparison(records, "top", 2)
    lower = comparison(records, "bottom", 2)
    check_band(records, lower)
    for name in records:
        stats = []
        for series in (body, style, upper, lower):
            y, d = series[name]
            k = int(d.argmin())
            rank = 1 + int((y < y[k]).sum())
            stats.append((str(PAIRS[k, 0] + 1) + "-" + str(PAIRS[k, 1] + 1), rank, round(rho(y, d), 2)))
        print(name, *stats)
    for title, first, second in (
        ("body-bottom", body, lower),
        ("body-style", body, style),
        ("top-bottom", upper, lower),
    ):
        rel = []
        for name in records:
            a, b = first[name][0], second[name][0]
            rel.append((rho(a, b), np.mean(nearest(a) == nearest(b))))
        print(title, np.mean(rel, axis=0).round(3))
    for role, info in (("body", body), ("style", style), ("bottom", lower)):
        print("corroborated", role)
        for name in records:
            y, d = info[name]
            rgb = records[name]["bottom" if role == "bottom" else "body"][1]
            for i in np.argsort(d)[:3]:
                rank = lambda x: 1 + int((x < x[i]).sum())
                if rank(y) <= 4 and rank(rgb) >= 19:
                    print(
                        name,
                        *list(PAIRS[i] + 1),
                        rank(y),
                        rank(d),
                        rank(rgb),
                        rank(body[name][0]),
                        rank(style[name][0]),
                        rank(lower[name][0]),
                    )


if __name__ == "__main__":
    main()
