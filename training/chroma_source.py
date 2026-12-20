"""Offline feasibility study: predict a separate UI accent from a 30x30 image.

The only model input is rgb, a uint8 sRGB tile in HWC order. target is a
measured OKLab color (signed a,b), not a designer preference. group, role and
surface (True for fill, False for ink) are for auditing and stratification.
One example at most per app. No OCR, network calls or final-set extraction.

Run python -B -m training.chroma_source after preparing the role_layers cache.
The outputs are local numerical research inputs, never distribution assets.
"""

from collections import Counter
from pathlib import Path
from tempfile import NamedTemporaryFile

from training import role_layers as layers, role_pairs as pairs
from training.museum_mobile import sample_tile
from training.role_layers import BytesIO, Image, json, np, r, sha256


OUT = r.LOCAL / "chroma-v1"
COUNT = 3176
PARTS = ("train", "dev")
IMAGE, BUTTON, TOOLBAR = (r.seq.TYPES.index(k) for k in ("IMAGE", "BUTTON", "TOOLBAR"))
CONTROLS = (BUTTON, 7, 8, 9, 10, TOOLBAR)
MIN_CHROMA = 0.055


def check_stop():
    if any((folder / "STOP").exists() for folder in (r.LOCAL, r.FOLDER, OUT)):
        raise SystemExit("Stopped")


def partition(row):
    if row["part"] != 0:
        raise ValueError("Only training and development sources are permitted")
    return "dev" if pairs.cohort(row["group"]) % 5 == 0 else "train"


def candidates(boxes):
    """Choose by geometry only, before reading any measured colors."""
    roles, left, right, top, bottom = boxes.T
    width, height = right - left, bottom - top
    if (boxes[:, 1:].min() < 0 or boxes[:, 1:].max() > 1000
            or np.any(width <= 0) or np.any(height <= 0)):
        raise ValueError("Invalid annotation")
    area = width * height
    # Original units are thousandths of screen width or height. Avoid strips.
    possible = np.flatnonzero(
        (roles == IMAGE) & (area >= 20_000) & (width >= 100) & (height >= 75)
    )
    return possible[np.argsort(-area[possible], kind="stable")]


def separate(roles, normalized, native, i):
    """Exclude overlays and second-hand artwork pixels in the measured label.

    A LIST_ITEM can be the structural parent of a photograph. Permit such
    containers, but not a contained or partially occluding list cell. Reject
    text, pictograms, controls and other non-image annotations touching the
    photo in either pixel grid. Any target must also avoid *other* images.
    """
    clear = np.ones(len(roles), dtype=bool)
    parent = roles == 3
    for rect in (normalized, native):
        clear &= pairs.disjoint(rect, rect[i])
        parent &= (rect[:, ::2] <= rect[i, ::2]).all(1)
        parent &= (rect[:, 1::2] >= rect[i, 1::2]).all(1)
    if np.any(~clear & ~parent & (roles != IMAGE)):
        return None
    for j in np.flatnonzero(roles == IMAGE):
        if j != i:
            clear &= pairs.disjoint(normalized, normalized[j])
            clear &= pairs.disjoint(native, native[j])
    return clear


def accent(boxes, raw, clear):
    """Pick one strong, legible accent without consulting the image palette.

    Apply the role_pairs quality filter. Prefer a button, then an input,
    toggle or toolbar, and finally standalone icon/text ink as a proxy.
    Consider the modal interior fill only on buttons and toolbars. JPEG
    does not identify opacity, so a dominant flat surface is a proxy.
    Never use the rim sample, which might inadvertently include artwork.
    """
    role, left, right, top, bottom = boxes.T
    width, height = right - left, bottom - top
    clean = (
        clear & np.isin(role, pairs.ROLES)
        & (width >= 15) & (height >= 11)
        & (raw[:, 11] > 0.55) & (raw[:, 9] > 0.15)
        & (raw[:, 10] > 0.005) & (raw[:, 10] < 0.45)
        & (raw[:, 14] > 0.1) & (np.abs(raw[:, 0] - raw[:, 3]) > 0.12)
    )
    best, selected = None, None
    for j in np.flatnonzero(clean):
        kind = int(role[j])
        colors = raw[j, :6].reshape(2, 3)
        chroma = np.linalg.norm(colors[:, 1:], axis=1)
        use_fill = kind in (BUTTON, TOOLBAR) and chroma[0] >= MIN_CHROMA
        side = 0 if use_fill else 1
        if chroma[side] < MIN_CHROMA:
            continue
        # Larger visible marks contribute more, with a diminishing area bonus.
        fraction = raw[j, 11] if use_fill else raw[j, 10]
        footprint = float(width[j] * height[j]) * float(fraction)
        priority = 2 if kind == BUTTON else int(kind in CONTROLS)
        score = (priority, float(chroma[side]) * footprint ** 0.2, -j)
        if best is None or score > best:
            best = score
            selected = (colors[side].copy(), kind, bool(use_fill))
    return selected


def observation(key, row, manifest):
    partition(row)
    boxes = np.asarray(row["boxes"], dtype=np.int64)
    options = candidates(boxes)
    if not len(options):
        return "no_large_image"
    meta = manifest[str(key)]
    r.valid(key, meta)
    blob = r.image(key).read_bytes()
    if len(blob) != meta["size"] or sha256(blob).hexdigest() != meta["hash"]:
        raise ValueError("Unexpected image digest")
    with Image.open(BytesIO(blob)) as source:
        if (source.format != "JPEG" or source.width * source.height > 20_000_000
                or abs(source.width / source.height - layers.SIZE[0] / layers.SIZE[1]) > 0.015):
            raise ValueError("Unexpected source format")
        units = boxes[:, 1:]
        normalized = pairs.pixels(units / 1000.0)
        native = (units * np.repeat(source.size, 2) + [0, 999, 0, 999]) // 1000
        rgb = None
        for i in options:
            apart = separate(boxes[:, 0], normalized, native, i)
            if apart is None:
                continue
            if rgb is None:
                rgb = np.asarray(source.convert("RGB"))
            # Shared sampler leaves four pixels scaled to cover the Lanczos
            # support, then bilinearly samples the crop interior. Rejects
            # flat fills and low-texture marks. Never sample the outer rim.
            tile = sample_tile(rgb, native[i])
            if tile is None:
                continue
            # Commit to the first valid image even if no accent is found.
            label = accent(boxes, layers.read(key, row, manifest), apart)
            if label is None:
                return "no_separate_accent"
            target, role, surface = label
            return tile, target, row["group"], role, surface
        return "overlay" if rgb is None else "flat_or_small"


def save(part, records):
    if part not in PARTS:
        raise ValueError("Unsupported partition")
    tiles, colors, groups, roles, surfaces = zip(*records) if records else ([],) * 5
    arrays = dict(
        rgb=np.asarray(tiles, np.uint8).reshape(-1, 30, 30, 3),
        target=np.asarray(colors, np.float32).reshape(-1, 3),
        group=np.asarray(groups, np.int64),
        role=np.asarray(roles, np.int64),
        surface=np.asarray(surfaces, np.bool_),
    )
    if not np.isfinite(arrays["target"]).all():
        raise ValueError("Nonfinite target")
    check_stop()
    OUT.mkdir(exist_ok=True)
    dest = OUT / f"{part}.npz"
    if dest.exists():
        with np.load(dest, allow_pickle=False) as old:
            if set(old.files) != set(arrays) or any(
                old[k].dtype != v.dtype or not np.array_equal(old[k], v) for k, v in arrays.items()
            ):
                raise ValueError("Cache changed; keep the previous version separate")
    else:
        with NamedTemporaryFile(dir=OUT, suffix=".part", delete=False) as temp:
            np.savez_compressed(temp, **arrays)
        Path(temp.name).replace(dest)
    counts = Counter((r.seq.TYPES[role], "fill" if surface else "ink")
                     for role, surface in zip(roles, surfaces))
    print(part, "screens", len(records), "groups", len(set(groups)), "labels", dict(counts), flush=True)


def extract():
    check_stop()
    if not layers.PLAN.is_file() or not r.INDEX.is_file():
        raise FileNotFoundError("A validated local role_layers corpus is required")
    catalog = layers.annotations()
    manifest = json.loads(r.INDEX.read_bytes())
    if len(catalog) != COUNT or set(catalog) != set(map(int, manifest)):
        raise ValueError("Unexpected corpus coverage")
    # Only the shared partition index is consulted for reserved entries.
    eligible = {k: row for k, row in catalog.items() if row["part"] == 0}
    seen, owner = set(), {}
    for part in PARTS:
        records, counts = [], Counter()
        for key in r.sequence(eligible):
            row = eligible[key]
            if partition(row) != part:
                continue
            check_stop()
            if owner.setdefault(row["group"], part) != part:
                raise ValueError("Source group crossed partitions")
            result = observation(key, row, manifest)
            if isinstance(result, str):
                counts[result] += 1
                continue
            # Retain the first exact input only, with training processed first.
            digest = sha256(result[0].tobytes()).digest()
            if digest in seen:
                counts["repeat_tile"] += 1
                continue
            seen.add(digest)
            records.append(result)
            counts["kept"] += 1
        print(part, "inspected", sum(counts.values()), dict(counts), flush=True)
        save(part, records)


if __name__ == "__main__":
    extract()
