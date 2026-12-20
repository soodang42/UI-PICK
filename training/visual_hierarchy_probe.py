"""First-impression hierarchy experiment. Offline, CPU only, no file output.

Use only explicitly named training and validation rows of the repository's
uncompressed public web archive. No screenshot export and no deployed changes.
"""

import os

for name in (
    "OMP_NUM_THREADS",
    "MKL_NUM_THREADS",
    "OPENBLAS_NUM_THREADS",
    "BLIS_NUM_THREADS",
    "VECLIB_MAXIMUM_THREADS",
    "NUMEXPR_NUM_THREADS",
):
    os.environ[name] = "1"

import struct
from zipfile import ZipFile

import numpy as np
from scipy import ndimage as ndi
from scipy.stats import norm
from sklearn.linear_model import Ridge
from sklearn.model_selection import GroupKFold
from sklearn.preprocessing import StandardScaler

if __package__:
    from . import web_art as art, web_appeal as appeal
else:
    import web_art as art
    import web_appeal as appeal

EPS = 1e-6
N = 955


def rows(name, ids):
    """Read named rows with exact seeks, leaving every other row unread.

    np.load()['images'][ids] would decompress the complete array. Use the
    uncompressed np.savez local header instead (never fall back to that path).
    """
    if name not in ("images", "groups", "y"):
        raise ValueError("unsupported array")
    with ZipFile(art.DATA) as bundle:
        info = bundle.getinfo(name + ".npy")
    if info.compress_type != 0 or info.flag_bits & 1:
        raise ValueError("Expected uncompressed np.savez archive")
    with art.DATA.open("rb", buffering=0) as raw:
        raw.seek(info.header_offset)
        header = raw.read(30)
        if header[:4] != b"PK\x03\x04":
            raise ValueError("Invalid zip header")
        string_size, extra_size = struct.unpack_from("<HH", header, 26)
        if raw.read(string_size).decode("ascii") != name + ".npy":
            raise ValueError("Wrong zip entry")
        raw.seek(extra_size, 1)
        start = raw.tell()
        version = np.lib.format.read_magic(raw)
        if version != (1, 0):
            raise ValueError("Expected .npy v1")
        shape, fortran, dtype = np.lib.format.read_array_header_1_0(raw)
        rowbytes = int(np.prod(shape[1:], dtype=int)) * dtype.itemsize
        offset = raw.tell()
        if (
            fortran
            or dtype.hasobject
            or info.file_size != offset - start + rowbytes * shape[0]
            or min(ids) < 0
            or max(ids) >= shape[0]
        ):
            raise ValueError("Unsupported array layout")
        for i in ids:
            raw.seek(offset + rowbytes * int(i))
            yield np.frombuffer(raw.read(rowbytes), dtype=dtype).reshape(shape[1:])


def zones(a):
    return a.reshape(20, 5, 32, 5).mean(axis=(1, 3))


def normalized(a):
    return a / (a.sum() + EPS)


def agreement(a, b):
    return np.minimum(normalized(a), normalized(b)).sum()


def competitor(a):
    """Gap between two separated peaks, independent of global contrast."""
    y, x = np.unravel_index(a.argmax(), a.shape)
    yy, xx = np.indices(a.shape)
    outside = ((yy - y) / 5) ** 2 + ((xx - x) / 7) ** 2 >= 1
    return (a[y, x] - a[outside].max()) / (a[y, x] + EPS)


def strokes(y):
    """Tiny horizontally linked contrasting marks, not OCR or text labels.

    Bridge gaps up to three pixels within a line. Keep low-height components
    and quantify line-start alignment on separate lines and nearby whitespace.
    """
    hi = ndi.white_tophat(y, size=(3, 3))
    lo = ndi.black_tophat(y, size=(3, 3))
    mask = np.maximum(hi, lo) > 0.063
    linked = ndi.binary_closing(mask, structure=np.ones((1, 4)))
    groups, _ = ndi.label(linked, np.ones((3, 3)))
    spans = []
    for i, (r, c) in enumerate(ndi.find_objects(groups), 1):
        w, h = c.stop - c.start, r.stop - r.start
        if h > 6 or w < max(5, 2 * h) or w >= 100:
            continue
        raw = mask[r, c] & (groups[r, c] == i)
        if 0.14 < raw.mean() < 0.87:
            spans.append((r.start, c.start, h, w))
    if not spans:
        return (0.0, 0.0, 0.0, 0.0)
    top, left, height, width = np.asarray(spans).T
    xgap = abs(left[:, None] - left)
    ygap = abs(top[:, None] - top)
    starts = ((xgap <= 1) & (ygap >= 3) & (ygap <= 26)).any(axis=1)
    on_line = np.zeros_like(mask)
    for y0, x, h, w in spans:
        on_line[y0 : y0 + h, x : x + w] = True
    rim = ndi.maximum_filter(on_line, (5, 7)) & ~on_line
    return (
        np.log1p(len(spans)),
        starts.sum() / (len(spans) + 4),
        (height >= 3).sum() / (len(spans) + 4),
        (rim & mask).sum() / (rim.sum() + EPS),
    )


def hierarchy(rgb):
    """Fixed, label-blind visual proxies, including spatial cross-scale relations."""
    r, g, b = rgb.astype(float).transpose(2, 0, 1) / 255
    y = 0.299 * r + 0.587 * g + 0.114 * b
    u, v = r - g, (r + g) * 0.5 - b
    planes = np.stack((y, 0.45 * u, 0.45 * v))
    medium = ndi.gaussian_filter(planes, (0, 1.7, 1.7))
    wide = ndi.gaussian_filter(planes, (0, 7, 7))

    def magnitude(a):
        return np.sqrt((a * a).sum(axis=0))

    fine = zones(magnitude(planes - medium))
    broad = zones(magnitude(medium - wide))
    coarse = zones(magnitude(wide - planes.mean(axis=(1, 2), keepdims=True)))
    a, broad_focus = [ndi.uniform_filter(x, size=(4, 6)) for x in (fine, broad)]
    # Low-amplitude, multi-direction tonal transitions distinguish broad,
    # textured artwork from clusters of strong rules and tiny strokes.
    dx = abs(np.diff(y, axis=1, prepend=y[:, :1]))
    dy = abs(np.diff(y, axis=0, prepend=y[:1]))
    weak = (np.minimum(dx, dy) > 0.008) & (np.maximum(dx, dy) < 0.095)
    field = zones(weak) > 0.16
    connected, _ = ndi.label(field)
    largest = np.bincount(connected.ravel())[1:].max(initial=0)
    long_rules = (
        ndi.binary_opening(dy > 0.055, structure=np.ones((1, 26))).sum()
        + ndi.binary_opening(dx > 0.055, structure=np.ones((19, 1))).sum()
    )
    accents = np.hypot(zones(u), zones(v))
    # Same colour family in physically separated quadrants; weighting by
    # saturation suppresses unstable hue estimates for greys.
    ua, va = zones(u), zones(v)
    vectors = np.stack([ua, va]).reshape(2, 2, 10, 2, 16).sum(axis=(2, 4)).reshape(2, 4)
    mass = accents.reshape(2, 10, 2, 16).sum(axis=(1, 3)).ravel()
    pair = np.triu_indices(4, 1)
    shared = (vectors.T @ vectors)[pair].sum() / (np.outer(mass, mass)[pair].sum() + 1.0)

    # Contrast recurring on the same horizontal or vertical grid lines.
    # Compare distant bands. Adjacent contributions would measure one panel.
    def repeated(edge):
        bins = edge.reshape(5, edge.shape[0] // 5, -1).mean(axis=1)
        bins -= bins.mean(axis=1, keepdims=True)
        bins /= np.sqrt((bins**2).sum(axis=1, keepdims=True)) + 0.015
        return (bins @ bins.T)[np.triu_indices(5, 2)].mean()

    result = {
        "fineBroadTogether": agreement(fine, broad),
        "broadCoarseTogether": agreement(broad, coarse),
        "sharedPeak": agreement(a, broad_focus),
        "isolatedPeak": competitor(broad_focus),
        "detailPeak": competitor(a),
        "accentNearFocus": agreement(accents, broad),
        "distantHueEcho": shared,
        "fineToneArea": weak.mean(),
        "tonePatch": largest / (field.sum() + 6),
        "ruleCoverage": long_rules / y.size,
        "columnAnchors": repeated(dx),
        "rowAnchors": repeated(dy.T),
    }
    result.update(zip(("shortRuns", "alignedStarts", "tallerRuns", "busyRims"), strokes(y)))
    return result


def read():
    with np.load(art.DATA, allow_pickle=False) as archive:
        train, valid = archive["train"], archive["valid"]
    ids = np.r_[train, valid]
    if len(train) != N or len(valid) != 238 or len(set(ids)) != len(ids):
        raise ValueError("Changed development partition")
    g = np.array(list(rows("groups", ids)))
    if set(g[:N]).intersection(g[N:]):
        raise ValueError("Overlapping groups")
    print("development groups", len(set(g[:N])), len(set(g[N:])), flush=True)
    y = np.array(list(rows("y", ids)))
    keep = list(range(len(art.CONTROL))) + [
        len(art.CONTROL) + art.FEATURES.index(k) for k in art.SELECTED
    ]
    compact, full, candidates = [], [], []
    for image in rows("images", ids):
        lang = art.signals(image)
        compact.append(lang[keep])
        full.append(np.r_[lang, appeal.features(image), appeal.details(image)])
        h = hierarchy(image)
        if not candidates:
            names = list(h)
        assert list(h) == names
        candidates.append(list(h.values()))
    return np.array(compact), np.array(full), np.array(candidates), names, y, g


def metrics(y, pred):
    return art.result(y, pred)


def signed_test(y, x, groups):
    """Cross-fitted partial slopes, using related pages as score clusters."""
    y = y - y.mean()
    x = x - x.mean(axis=0)
    denom = (x * x).sum(axis=0).clip(min=EPS)
    slope = (y @ x) / denom
    residual = y[:, None] - x * slope
    _, ids = np.unique(groups, return_inverse=True)
    influence = np.zeros((ids.max() + 1, x.shape[1]))
    np.add.at(influence, ids, x * residual)
    se = np.sqrt((influence * influence).sum(axis=0)) / denom
    return slope, np.minimum(1, 2 * x.shape[1] * norm.sf(abs(slope) / np.maximum(EPS, se)))


def outline(x, extra, names, y, g):
    """Hold out related pages together. Fit the controls to y and each
    candidate independently before checking a conditional association.
    """
    t = np.arange(N)
    validation = np.arange(N, len(y))
    tr_folds = list(GroupKFold(n_splits=5).split(x[t], groups=g[t]))
    baseline = np.empty(len(y))
    full = np.empty(len(y))
    extra_pred = np.empty_like(extra)
    coef = []
    aug = np.column_stack([x, extra])
    for tr, te in tr_folds + [(t, validation)]:
        assert not set(g[tr]).intersection(g[te])
        z = StandardScaler().fit(x[tr]).transform(x).clip(-3, 3)
        # Same ridge penalty and clipping as training/web_art.py.
        reg = Ridge(alpha=100).fit(z[tr], np.column_stack([y[tr], extra[tr]]))
        pred = reg.predict(z[te])
        baseline[te] = pred[:, 0]
        extra_pred[te] = pred[:, 1:]
        full[te], w = art.fit(aug, y, tr, te)
        coef.append(w[-extra.shape[1] :])
    print("control_count", x.shape[1])
    for title, index in (("group_cv", t), ("validation", validation)):
        print(
            title,
            metrics(y[index], baseline[index]),
            metrics(y[index], full[index]),
            "delta95",
            art.interval(y[index], baseline[index], full[index], g[index]),
        )
    unit = extra[t].std(axis=0).clip(min=EPS)
    xx = (extra - extra_pred) / unit
    yy = y - baseline
    slope, adjusted = signed_test(yy[t], xx[t], g[t])
    confirm, _ = signed_test(yy[validation], xx[validation], g[validation])
    coefs = np.array(coef)
    print(
        "name | train partial | Bonferroni | validation partial | fold min | fold max | final | stable"
    )
    for i, name in enumerate(names):
        w = coefs[:-1, i]
        consistent = (
            adjusted[i] < 0.05
            and confirm[i] * slope[i] > 0
            and np.all(coefs[:, i] * np.sign(slope[i]) > 0.015)
        )
        values = (slope[i], adjusted[i], confirm[i], min(w), max(w), coefs[-1, i])
        print(name, *[round(float(v), 5) for v in values], bool(consistent))
    return baseline, full


def select(compact, extra, y, g):
    """Exploratory distillation from the TRAIN partition of an outer split.
    Select without reading outer fold labels or pooling across folds.
    """
    r = np.empty_like(extra)
    t = np.empty_like(y)
    coefs = []
    for tr, te in GroupKFold(n_splits=4).split(compact, groups=g):
        assert not set(g[tr]).intersection(g[te])
        x = StandardScaler().fit(compact[tr]).transform(compact).clip(-3, 3)
        joint = np.column_stack([y, extra])
        pred = Ridge(alpha=100).fit(x[tr], joint[tr]).predict(x[te])
        t[te] = y[te] - pred[:, 0]
        r[te] = extra[te] - pred[:, 1:]
        _, w = art.fit(np.c_[compact, extra], y, tr, te)
        coefs.append(w[-extra.shape[1] :])
    sign, p = signed_test(t, r / extra.std(axis=0).clip(min=EPS), g)
    return np.where((p < 0.05) & np.all(np.array(coefs) * np.sign(sign) > 0.015, axis=0))[0]


def sparse(compact, extra, names, y, g):
    tr = np.arange(N)
    cv = list(GroupKFold(n_splits=5).split(compact[tr], groups=g[tr]))
    control = np.zeros_like(y)
    pred = np.zeros_like(y)
    votes = np.zeros(len(names), dtype=int)
    for i, (train, evaluate) in enumerate(cv + [(tr, np.arange(N, len(y)))]):
        assert not set(g[train]).intersection(g[evaluate])
        selected = select(compact[train], extra[train], y[train], g[train])
        if i < len(cv):
            votes[selected] += 1
        else:
            print("selected", [(names[j], int(votes[j])) for j in selected])
        control[evaluate], _ = art.fit(compact, y, train, evaluate)
        pred[evaluate], _ = art.fit(np.c_[compact, extra[:, selected]], y, train, evaluate)
    for title, part in (("cv", slice(N)), ("valid", slice(N, None))):
        print(
            "sparse",
            title,
            metrics(y[part], pred[part]),
            art.interval(y[part], control[part], pred[part], g[part]),
        )


def main():
    compact, full, extra, names, y, g = read()
    assert np.isfinite(np.c_[compact, full, extra, y]).all()
    for x in (compact, full):
        outline(x, extra, names, y, g)
    sparse(compact, extra, names, y, g)


if __name__ == "__main__":
    main()
