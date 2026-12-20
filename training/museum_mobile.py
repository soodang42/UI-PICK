"""Offline transfer study from an illustration or photo to a separate UI accent.

One observation per eligible screen. The input is three swatches, never the
role, screen ID, UI geometry or pixels outside the artwork. A colored button is
preferred. Other roles are proxies and should be reported separately. The
observed pairing is not a human preference label. OKLab uses L in [0, 1] and
signed a and b. Run only after preparing role_layers on the local corpus.
"""

import argparse
from collections import Counter
from pathlib import Path
from tempfile import NamedTemporaryFile

from training import role_layers as layers, role_pairs as pair
from training.role_layers import BytesIO, Image, json, np, r, sha256

STORE = r.LOCAL / "museum"
TOTAL = 3176
PHOTO = r.seq.TYPES.index("IMAGE")
BUTTON = r.seq.TYPES.index("BUTTON")
MIN_CHROMA = 0.045


def stop():
    if any((folder / "STOP").exists() for folder in (r.LOCAL, r.FOLDER, STORE)):
        raise SystemExit("Stopped")


def guard(limit, part):
    if part not in ("train", "dev", "final") or not 1 <= limit <= TOTAL:
        raise ValueError("Invalid study partition")
    if part == "final" and (limit != TOTAL or not (STORE / "freeze.json").is_file()):
        raise ValueError("Final evaluation requires a frozen procedure and the complete cohort")


def split(row):
    if row["part"]:
        return "final"
    return "dev" if pair.cohort(row["group"]) % 5 == 0 else "train"


def tones(tile):
    """Match Commission.ts tones on the same 900 sRGB samples, then convert."""
    pixels = np.asarray(tile, dtype=np.float64).reshape(900, 3)
    y = pixels[:, 0] * 0.2126 + pixels[:, 1] * 0.7152 + pixels[:, 2] * 0.0722
    pixels = pixels[np.argsort(y, kind="stable")]
    # The TypeScript reduction keeps the last pixel in a chroma tie.
    strongest = len(pixels) - 1 - np.argmax(np.ptp(pixels, axis=1)[::-1])
    centers = pixels[[50, 850, strongest]]
    for _ in range(6):
        nearest = ((pixels[:, None] - centers[None]) ** 2).sum(-1).argmin(1)
        for i in range(3):
            selected = pixels[nearest == i]
            if len(selected):
                centers[i] = selected.mean(0)
    return layers.lab(np.floor(centers + 0.5).astype(np.uint8))


def sample_tile(rgb, rect):
    """Bilinear approximation of the 30x30 canvas, entirely inside the photo."""
    x0, x1, y0, y1 = rect
    # Leave a guard band for the Lanczos support of the independent role
    # measurement on the canonical 720x1280 screen, in source pixel units.
    margin = np.ceil(4 * np.maximum(1.0, np.array(rgb.shape[1::-1]) / layers.SIZE)).astype(int)
    dx, dy = margin
    if x1 - x0 <= 2 * dx + 1 or y1 - y0 <= 2 * dy + 1:
        return None
    patch = rgb[y0 + dy : y1 - dy, x0 + dx : x1 - dx]
    for axis in (0, 1):
        n = patch.shape[axis]
        q = ((np.arange(30) + 0.5) * n / 30 - 0.5).clip(0, n - 1)
        low = q.astype(int)
        frac = (q - low).reshape((30, 1, 1) if axis == 0 else (1, 30, 1))
        patch = (
            np.take(patch, low, axis) * (1 - frac)
            + np.take(patch, (low + 1).clip(max=n - 1), axis) * frac
        )
    # Remove flat fills and plain two-color marks. This is a texture filter,
    # not a claim that every retained IMAGE annotation is a photograph.
    tile = np.floor(patch + 0.5).astype(np.uint8)
    bins = (tile.reshape(-1, 3).astype(int) >> 4) @ np.array([256, 16, 1])
    if tile.std(axis=(0, 1)).max() < 12 or (np.bincount(bins) >= 3).sum() < 6:
        return None
    return tile


def select_accent(boxes, raw, apart):
    """Score by role, chroma and footprint, with no access to image colors."""
    roles, bounds = boxes[:, 0], boxes[:, 1:]
    w, h = bounds[:, 1] - bounds[:, 0], bounds[:, 3] - bounds[:, 2]
    # Use only the measured interior. The exterior halo may contain artwork.
    clean = (
        apart
        & np.isin(roles, pair.ROLES)
        & (w >= 15)
        & (h >= 11)
        & (raw[:, 11] > 0.55)
        & (raw[:, 9] > 0.15)
        & (raw[:, 10] > 0.005)
        & (raw[:, 10] < 0.45)
        & (raw[:, 14] > 0.1)
        & (np.abs(raw[:, 0] - raw[:, 3]) > 0.12)
    )
    best, chosen = None, None
    for i in np.flatnonzero(clean):
        role = int(roles[i])
        # For bare text and icons the surrounding field is not their own fill.
        options = raw[i, :6].reshape(2, 3)
        if role in (1, 2, 6):
            options = options[1:]
        chroma = np.linalg.norm(options[:, 1:], axis=1)
        j = int(chroma.argmax())
        if chroma[j] < MIN_CHROMA:
            continue
        score = (role == BUTTON, float(chroma[j]) * (w[i] * h[i]) ** 0.2, -i)
        if best is None or score > best:
            best = score
            chosen = (options[j].copy(), role)
    return chosen


def observation(blob, row, raw):
    boxes = np.asarray(row["boxes"], dtype=np.int64)
    units = boxes[:, 1:]
    if units.min() < 0 or units.max() > 1000:
        raise ValueError("Invalid annotation")
    w, h = units[:, 1] - units[:, 0], units[:, 3] - units[:, 2]
    area = w * h
    photos = np.flatnonzero((boxes[:, 0] == PHOTO) & (area > 35000) & (w >= 155) & (h >= 90))
    if not len(photos):
        return "noImage"
    rect = pair.pixels(units / 1000)
    with Image.open(BytesIO(blob)) as source:
        if source.format != "JPEG" or source.width * source.height > 20_000_000:
            raise ValueError("Invalid study frame")
        if abs(source.width / source.height - layers.SIZE[0] / layers.SIZE[1]) > 0.015:
            raise ValueError("Unexpected aspect ratio")
        native = (units * np.repeat(source.size, 2) + [0, 999, 0, 999]) // 1000
        rgb = np.asarray(source.convert("RGB"))
    # The first non-flat image wins by geometry. Do not search for another
    # photo if this one has no separate accent or an inconvenient hue.
    for i in photos[np.argsort(-area[photos], kind="stable")]:
        tile = sample_tile(rgb, native[i])
        if tile is None:
            continue
        apart = pair.disjoint(rect, rect[i]) & pair.disjoint(native, native[i])
        accent = select_accent(boxes, raw, apart)
        if accent is None:
            return "noAccent"
        target, role = accent
        return tones(tile), target, int(row["group"]), role
    return "flat"


def extract(limit, part):
    guard(limit, part)
    stop()
    if not layers.PLAN.is_file():
        raise FileNotFoundError("Prepare role_layers first")
    catalog = layers.annotations()
    manifest = json.loads(r.INDEX.read_bytes())
    if len(catalog) != TOTAL or set(catalog) != set(map(int, manifest)):
        raise ValueError("Inconsistent role corpus")
    owners = {}
    for row in catalog.values():
        if owners.setdefault(row["group"], split(row)) != split(row):
            raise ValueError("Overlapping groups")
    records, counts = [], Counter()
    for k in r.sequence(catalog)[:limit]:
        row = catalog[k]
        if split(row) != part:
            continue
        stop()
        meta = manifest[str(k)]
        r.valid(k, meta)
        blob = r.image(k).read_bytes()
        if len(blob) != meta["size"] or sha256(blob).hexdigest() != meta["hash"]:
            raise ValueError("Unexpected local JPEG digest")
        result = observation(blob, row, layers.read(k, row, manifest))
        if isinstance(result, str):
            counts[result] += 1
        else:
            records.append(result)
            counts["accepted"] += 1
    columns = list(zip(*records)) if records else ([], [], [], [])
    arrays = dict(
        colors=np.asarray(columns[0], np.float32).reshape(-1, 3, 3),
        target=np.asarray(columns[1], np.float32).reshape(-1, 3),
        group=np.asarray(columns[2], np.int64),
        role=np.asarray(columns[3], np.int64),
    )
    if not all(np.isfinite(a).all() for a in arrays.values()):
        raise ValueError("Nonfinite measurement")
    guard(limit, part)
    stop()
    STORE.mkdir(parents=True, exist_ok=True)
    path = STORE / f"mobile-{limit}-{part}.npz"
    if path.exists():
        with np.load(path, allow_pickle=False) as previous:
            if set(previous.files) != set(arrays) or not all(
                np.array_equal(previous[key], x) for key, x in arrays.items()
            ):
                raise ValueError("Existing study data changed")
    else:
        with NamedTemporaryFile(dir=STORE, suffix=".part", delete=False) as temp:
            np.savez_compressed(temp, **arrays)
        Path(temp.name).replace(path)
    print(
        part,
        dict(counts),
        "groups",
        len(np.unique(arrays["group"])),
        "roles",
        dict(Counter(arrays["role"].tolist())),
        flush=True,
    )


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--limit", type=int, required=True)
    parser.add_argument("--final", action="store_true")
    args = parser.parse_args()
    for part in ("final",) if args.final else ("train", "dev"):
        extract(args.limit, part)
