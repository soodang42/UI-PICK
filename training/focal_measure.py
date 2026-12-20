"""Fraction of a marked subject visible through a fixed image viewport.

Only a single object-position value changes. The square source is immutable.
Labels are never used when choosing which position to take.
"""

from training import focal_cases as actual
from training.focal_fit import m, np, json, ROOT

POS = np.array([0.5] + [0.5 + s * i / 20 for i in range(1, 8) for s in (-1, 1)])
MARGINS = (0.01, 0.025, 0.05)
TEST = ROOT / "comparison.json"
SPLIT = m.data.SPLIT


def grid(part):
    ranges = {
        "train": (0.55, 0.78, 1.25, 1.65, 2.1),
        "dev": (0.62, 0.81, 1.31, 1.73, 2.2),
        "check": (0.57, 0.75, 1.4, 1.85, 2.05),
    }[part]
    # Geometry stress tests, not generated screens. Obstructions within
    # one case never overlap; these rectangles are measured numerically.
    overlays = [
        [],
        [[0.23, 0.06, 0.77, 0.25, 1]],
        [[0.16, 0.73, 0.84, 0.94, 1]],
        [[0.65, 0.57, 0.94, 0.85, 1]],
        [[0.05, 0.55, 0.74, 0.81, 0.35]],
        [[0.15, 0.05, 0.86, 0.23, 0.35], [0.43, 0.68, 0.94, 0.9, 1]],
    ]
    return [(w, z) for w in ranges for z in overlays]


def basis(w, rects, n):
    # Analytical fractional overlap, including cells straddling a cut.
    sw = min(1, w)
    sh = min(1, 1 / w)
    xs = (1 - sw) * POS[:, None]
    ys = (1 - sh) * POS[:, None]
    cells = np.arange(n)

    def axis(start, length, l, r):
        lo = (start + length * l) * n
        hi = (start + length * r) * n
        return (np.minimum(cells + 1, hi) - np.maximum(cells, lo)).clip(0, 1)

    def patch(l, t, r, b):
        return axis(ys, sh, t, b)[:, :, None] * axis(xs, sw, l, r)[:, None, :]

    block = patch(0, 0, 1, 1)
    for l, t, r, b, opacity in rects:
        if not (0 <= l < r <= 1 and 0 <= t < b <= 1 and 0 <= opacity <= 1):
            raise ValueError("Bad occlusion")
        block -= patch(l, t, r, b) * opacity
    if block.min() < -0.00001:
        raise ValueError("Overlapping blockers")
    return block.clip(0, 1).reshape(len(POS), -1)


def rule(mass, margin):
    # The first entry is always the protected default. Prefer the smallest
    # shift near ties and require a minimum absolute predicted gain.
    ix = (mass - 0.035 * np.abs(POS - 0.5)).argmax(-1)
    gain = np.take_along_axis(mass, ix[..., None], axis=-1)[..., 0] - mass[..., 0]
    return np.where(gain > margin, ix, 0)


def label(batch):
    mask = batch["roi"].astype("d")
    total = mask.sum((-1, -2), keepdims=True)
    available = (total > 0).sum(1, keepdims=True)
    labels = (mask / total.clip(min=1)).sum(1, keepdims=True) / available.clip(min=1)
    return labels.reshape(len(labels), -1), available.ravel() > 0


def baselines(batch):
    # Equal-dimensional diagnostics for the simple color and centrality
    # signals. The third uses the old photo_space coefficients (resampled).
    x = batch["x"].astype("d") / 255.0
    b = x.reshape(len(x), 16, 2, 16, 2, 3).mean((2, 4))
    y, z = (np.mgrid[0:16, 0:16] + 0.5) * 6.25
    center = 1 - ((y - 50) ** 2 + (z - 50) ** 2) / 5000
    edge = np.maximum(abs(z - 50), abs(y - 50)) >= 44
    delta = np.abs(b - b[:, edge].mean(1)[:, None, None]).mean(-1)
    gradient = sum(np.abs(b - np.roll(b, s, axis=d)).mean(-1) for s in (-1, 1) for d in (1, 2)) / 4
    center = np.broadcast_to(center, delta.shape)
    axis = np.broadcast_to(np.minimum(abs(y - 50), abs(z - 50)) / 50, center.shape)
    chroma = b.max(-1) - b.min(-1)
    x0 = np.stack([delta, gradient, center, chroma, axis], axis=-1)
    prev = json.loads(m.data.source.MODEL.read_bytes())
    old = 1 / (1 + np.exp(-(x0 @ prev["w"] + prev["bias"])))
    contrast = delta + gradient
    return {
        name: dist.reshape(len(b), -1) / dist.sum((1, 2))[:, None].clip(min=1e-10)
        for name, dist in (("color", contrast), ("legacy", old))
    }


def data(part, batch, real=False):
    w = m.data.TARGET
    truth, mask = label(batch)
    if not real:
        # Include all artwork on every synthetic geometry.
        choices = grid(part)
        full = np.stack([basis(ratio, obstacles, w) for ratio, obstacles in choices])
        summary = np.stack([basis(ratio, obstacles, m.S) for ratio, obstacles in choices])
        mass = np.einsum("im,tpm->itp", truth, full, optimize=True)
        return mass, summary, mask
    visible = np.zeros((len(mask), 1, len(POS)))
    summary = np.zeros((len(mask), 1, len(POS), m.S * m.S))
    use = np.zeros(len(mask), bool)
    for i, name in enumerate(SPLIT[part]):
        for layout in actual.load(name):
            j = i * 9 + layout["tile"]
            if use[j]:
                raise ValueError("Ambiguous geometry")
            use[j] = True
            ratio = layout["width"] / layout["height"]
            rect = layout["obstacles"]
            visible[j, 0] = basis(ratio, rect, w) @ truth[j]
            summary[j, 0] = basis(ratio, rect, m.S)
    return visible, summary, mask & use


def outcomes(matrix, prediction, margin):
    truth, operator, valid = matrix
    if operator.ndim == 3:
        predicted = np.einsum("im,tpm->itp", prediction, operator, optimize=True)
    else:
        predicted = np.einsum("im,itpm->itp", prediction, operator, optimize=True)
    pos = rule(predicted, margin)
    return np.take_along_axis(truth, pos[..., None], axis=2)[:, :, 0], pos


def objective(matrix, pred, margin):
    true, _, valid = matrix
    result, ix = outcomes(matrix, pred.reshape(len(pred), -1), margin)
    delta = result - true[..., 0]
    # Discourage rare destructive shifts as well as low mean retention.
    return float((delta - 0.8 * np.maximum(-delta - 0.035, 0))[valid].mean())


def aggregate(batch, matrix, pred, margin):
    true, _, valid = matrix
    z, ix = outcomes(matrix, pred.reshape(len(pred), -1), margin)
    center = true[..., 0]
    change = z - center
    moved = ix != 0
    all_rows = np.unique(batch["group"])
    within = {str(i): float(change[valid & (batch["group"] == i)].mean()) for i in all_rows}
    return dict(
        images=int(valid.sum()),
        panes=int(change[valid].size),
        mean=float(z[valid].mean()),
        center=float(center[valid].mean()),
        ideal=float(true.max(2)[valid].mean()),
        moved=float(moved[valid].mean()),
        gain=float(change[valid].mean()),
        sheets=within,
        better=float((change[valid] > 0.001).mean()),
        worse=float((change[valid] < -0.001).mean()),
        damaged=float((change[valid] < -0.1).mean()),
        worst=float(change[valid].min()),
        ambiguousShift=float(moved[~valid].mean()) if (~valid).any() else 0.0,
    )
