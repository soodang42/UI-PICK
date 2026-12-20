"""Foreground geometry on unseen object families. Numerical inputs stay local."""

from training import public_focus_source as src, focal_measure as metric
from training.public_focus_source import np, torch, digest, stop, base
from scipy.spatial.distance import cdist

ROOT = src.ROOT.parent / "subject-v1"
# Fixed from the source inventory, not the outcomes. No object label is
# passed to either network. The fourth fold plus one denotes the full refit.
FAMILIES = ((0, 3), (1, 6, 8), (2, 7), (4, 5))
K = len(FAMILIES)
INDEX = {v: i for i, row in enumerate(FAMILIES) for v in row}
if sorted(INDEX) != list(range(len(src.FAMILIES))) or len(INDEX) != sum(map(len, FAMILIES)):
    raise ValueError("Overlapping or missing subject groups")


def unique(x, sha):
    """Drop later matches, including reflected near copies, before splitting."""
    n = len(x)
    if n != len(sha) or x.shape != (n, 32, 32, 3) or x.dtype != np.uint8:
        raise ValueError("Bad input")
    z = x.astype("f") / 255
    # Test RMS at 16 x 16. No images or pairwise distances go into the model.
    z = z.reshape(n, 16, 2, 16, 2, 3).mean((2, 4))
    a = z.reshape(n, -1)
    b = z[:, :, ::-1].reshape(n, -1)
    d = np.minimum(cdist(a, a), cdist(a, b)) / np.sqrt(a.shape[1])
    return ~(np.tril((d < 0.045) | (sha[:, None] == sha[None, :]), -1)).any(1)


def load():
    selected = src.plan()
    with (src.ROOT / "licence.csv").open(encoding="utf-8") as f:
        counts = src.Counter(r["ImageID"] for r in src.csv.DictReader(f))
    if any(counts[r["idx"]] != 1 for r in selected):
        raise ValueError("Ambiguous source")
    for key in ("OriginalLandingURL", "AuthorProfileURL"):
        if len({r["credit"][key].lower().rstrip("/") for r in selected}) != len(selected):
            raise ValueError("Repeated source")
    chunks, credited, stamps = [], [], []
    for f, part in src.groups(selected):
        stop()
        a = src.load(f, part)
        with np.load(f, allow_pickle=False) as z:
            a["sha"] = z["sha"]
        if not all(len(a[k]) == len(a["indices"]) for k in a):
            raise ValueError("Wrong chunk rows")
        for j, idx in enumerate(a.pop("indices")):
            if idx < 0 or idx >= len(part):
                raise ValueError("Bad source row")
            row = part[idx]
            if row["family"] != a["category"][j] or not np.array_equal(row["box"], a["rect"][j]):
                raise ValueError("Detached label")
            credited.append(row)
        chunks.append(a)
        stamps.append(digest(f))
    if len(credited) != len({r["credit"]["AuthorProfileURL"] for r in credited}):
        raise ValueError("Repeated author")
    batch = {k: np.concatenate([v[k] for v in chunks]) for k in chunks[0]}
    keep = unique(batch["x"], batch.pop("sha"))
    count = int(keep.sum())
    batch = {k: v[keep] for k, v in batch.items()}
    g = np.array([INDEX[i] for i in batch.pop("category")])
    if count < 800 or np.bincount(g, minlength=K).min() < 125:
        raise ValueError("Not enough independent data")
    if batch["patch"].shape != (count, 16, 16, 384) or not np.isfinite(batch["patch"]).all():
        raise ValueError("Bad patch data")
    details = dict(
        input=src.asset_hash(stamps),
        rows=len(keep),
        observations=count,
        folds=np.bincount(g).tolist(),
        labels=len({r["label"] for r, k in zip(credited, keep, strict=True) if k}),
        sourceBytes=int(batch.pop("size").sum()),
    )
    return {**batch, "group": g}, details


def raster(rect, size=16):
    """Fractional mass continuity, even for a narrow projected subject."""
    l, t, r, b = rect.T
    if not ((0 <= l) & (l < r) & (r <= 1) & (0 <= t) & (t < b) & (b <= 1)).all():
        raise ValueError("Invalid rectangles")
    i = np.arange(size)

    def overlap(a, b):
        return (np.minimum(i + 1, b[:, None] * size) - np.maximum(i, a[:, None] * size)).clip(0, 1)

    return overlap(t, b)[:, :, None] * overlap(l, r)[:, None, :]


def tensors(batch, device):
    rgb = torch.as_tensor(batch["x"], device=device).float().permute(0, 3, 1, 2) / 255
    y = torch.as_tensor(raster(batch["rect"]), device=device, dtype=torch.float32)
    patch = torch.as_tensor(batch["patch"], device=device).float().permute(0, 3, 1, 2)
    return rgb, y, patch, batch["group"]


def folds(groups, omitted):
    if not omitted or len(omitted) != len(set(omitted)) or not set(omitted).issubset(range(K + 1)):
        raise ValueError("Invalid fold")
    test = np.isin(groups, omitted)
    tr = np.flatnonzero(~test)
    te = np.flatnonzero(test)
    if not len(tr) or (not len(te) and tuple(omitted) != (K,)) or set(groups[tr]) & set(groups[te]):
        raise ValueError("Incorrect split")
    return tr, te


def operator():
    return np.stack([metric.basis(w, q, 16) for w, q in metric.grid("train")])


def matrix(batch):
    # Evaluation uses the exact fractional overlap with the high-resolution
    # annotation, not the 16x16 targets seen by the model.
    field = raster(batch["rect"], 96).reshape(len(batch["x"]), -1)
    field /= field.sum(1, keepdims=True)
    full = np.stack([metric.basis(w, q, 96) for w, q in metric.grid("train")])
    truth = np.einsum("im,tpm->itp", field, full, optimize=True)
    return truth, operator(), np.ones(len(field), bool)
