"""Offline occlusion proxy for the six original commission caches.

Coordinates refer to the *displayed photo rectangle* before any source crop
mapping. Use the authored order on the first canvas, never the selected
editor layer. Filled controls and other solid panels fully obstruct the
underlying photo. Bare captions use the single-line ink estimate in
CanvasFit.rowFor/textRect and a fixed 0.35 occupancy, including icons in
the same run. This is a geometry proxy, not measured pixel coverage.

Small rounded corners count as square. Ignore strokes, shadows, standalone
icons, automatic text movements, line wrapping, tab filtering and viewport
clipping. Reject uncertain silhouettes, ambiguous tile assignments and
fully hidden images. No pixel decoding, network, persistence or masks.
"""

import json
from pathlib import Path
import re
import warnings


_ROOT = Path(__file__).resolve().parents[1]
_GROUPS = ("after", "recheck", "birds", "stamps", "ice", "loft")
_LIMIT = 1 << 20
_JPEG = "data:image/jpeg;base64,"
_ENCODED = re.compile(r"[A-Za-z0-9+/]+={0,2}")
_FIELDS = frozenset(
    (
        "variants",
        "canvas",
        "height",
        "pages",
        "blocks",
        "kind",
        "plane",
        "x",
        "y",
        "w",
        "h",
        "size",
        "align",
        "radius",
        "fill",
        "end",
        "photo",
    )
)


def _check(condition):
    if not condition:
        raise ValueError("Invalid commission geometry")


def _metadata(pairs):
    """Discard nongeometry data while parsing. Never retain a caption or image."""
    d = dict(pairs)
    _check(len(d) == len(pairs))
    out = {key: value for key, value in d.items() if key in _FIELDS}
    if "plane" in d:
        label = d.get("label")
        _check(isinstance(label, str) and 1 <= len(label) <= 64)
        out["units"] = sum(
            0.25
            if c.isspace()
            else 0.59
            if c.isascii() and c.isalnum()
            else 0.35
            if c.isascii()
            else 0.94
            for c in label
        )
    if "fill" in d:
        paths = d.get("paths", [])
        _check(isinstance(paths, list) and len(paths) <= 36 and all(isinstance(p, str) for p in paths))
        out["vector_fill"] = any(not p.startswith("none|") for p in paths)
        out["icon"] = bool(d.get("icon"))
        out["print"] = "technique" in d or "print" in d
        # An envelope check only. These cached designs already passed the
        # browser JPEG validator. No image payload is decoded or returned.
        art = d.get("artwork")
        out["custom"] = (
            isinstance(art, str)
            and 32 < len(art) <= 45000
            and art.startswith(_JPEG + "/9j/")
            and (len(art) - len(_JPEG)) % 4 == 0
            and art.endswith(("/Z", "/9k=", "/2Q=="))
            and bool(_ENCODED.fullmatch(art, len(_JPEG)))
        )
    return out


def _intersect(a, b):
    l, t, r, bottom = max(a[0], b[0]), max(a[1], b[1]), min(a[2], b[2]), min(a[3], b[3])
    return (l, t, r, bottom) if l < r and t < bottom else None


def _subtract(rect, covered):
    """Remaining disjoint rectangles, preserving even partially exposed ink."""
    overlap = _intersect(rect, covered)
    if overlap is None:
        yield rect
        return
    x, y, r, b = rect
    l, t, right, bottom = overlap
    if y < t:
        yield x, y, r, t
    if bottom < b:
        yield x, bottom, r, b
    if x < l:
        yield x, t, l, bottom
    if right < r:
        yield right, t, r, bottom


def _box(block, height):
    p = block["plane"]
    _check(block["kind"] in ("button", "text"))
    x, y, w, h, size, radius = (p[k] for k in ("x", "y", "w", "h", "size", "radius"))
    _check(all(type(n) is int for n in (x, y, w, h, size, radius)))
    _check(0 <= x < x + w <= 360 and 0 <= y < y + h <= height and 0 <= radius <= 180)
    _check((size == 0 or 9 <= size <= 96) and p["align"] in ("l", "c", "r"))
    for color in (p["fill"], p["end"]):
        _check(color == "none" or re.fullmatch(r"#[0-9a-fA-F]{6}", color))
    return x, y, x + w, y + h


def _caption(block, box):
    p = block["plane"]
    size = p["size"]
    width = min(p["w"], (block["units"] + 1.6 * p["icon"]) * size)
    left = p["x"] + (p["w"] - width) * {"l": 0, "c": 0.5, "r": 1}[p["align"]]
    cy = p["y"] + p["h"] / 2
    return _intersect(box, (left, cy - 0.54 * size, left + width, cy + 0.54 * size))


def _placement(tile, layers, index):
    block, photo = layers[index]
    p = block["plane"]
    if (
        not p["custom"]
        or p["print"]
        or p["photo"] != f"art{tile + 1}"
        or p["size"]
        or p["icon"]
        or p["radius"] > 0.25 * min(p["w"], p["h"])
    ):
        return None
    fills, captions = [], []
    for front, rect in layers[index + 1 :]:
        clipped = _intersect(photo, rect)
        if clipped is None:
            continue
        q = front["plane"]
        if q["fill"] != "none" or q["custom"]:
            fills.append(clipped)
        elif q.get("photo") or q["end"] != "none" or q["vector_fill"]:
            return None
        elif q["size"]:
            ink = _caption(front, rect)
            if ink and (visible := _intersect(photo, ink)):
                captions.append(visible)

    # Use the maximum occupancy at each point. A caption drawn either on
    # top of or behind a solid panel cannot cover more of the photo there.
    regions = []
    for weight, candidates in [(1, fills), (0.35, captions)]:
        for rect in candidates:
            pieces = [rect]
            for cover, _ in regions:
                pieces = [part for piece in pieces for part in _subtract(piece, cover)]
                if not pieces:
                    break
            regions.extend((part, weight) for part in pieces)
    if sum((r - l) * (b - t) for (l, t, r, b), w in regions if w == 1) >= p["w"] * p["h"]:
        return None
    x, y, w, h = p["x"], p["y"], p["w"], p["h"]
    return dict(
        tile=tile,
        width=w,
        height=h,
        obstacles=[
            [(l - x) / w, (t - y) / h, (r - x) / w, (b - y) / h, weight]
            for (l, t, r, b), weight in regions
        ],
    )


def _cases(data):
    variants = data["variants"]
    _check(isinstance(variants, list) and len(variants) == 9)
    cases = []
    for tile, variant in enumerate(variants):
        height = variant["canvas"]["height"]
        _check(type(height) is int and 360 <= height <= 1800)
        blocks = variant["pages"][0]["blocks"]
        _check(isinstance(blocks, list) and 1 <= len(blocks) <= 64)
        layers = [(b, _box(b, height)) for b in blocks]
        for i, (block, _) in enumerate(layers):
            if not re.fullmatch(r"art[1-9]", block["plane"].get("photo", "")):
                continue
            case = _placement(tile, layers, i)
            if case is None:
                warnings.warn("Excluded uncertain or fully hidden photo placement", stacklevel=2)
            else:
                cases.append(case)
    return cases


def load(group):
    """Return numeric placements only, for an exact allowlisted original group."""
    if type(group) is not str or group not in _GROUPS:
        raise ValueError("Unknown commission group")
    path = _ROOT / ".local" / "glass" / f"plate-{group}" / "result.json"
    try:
        _check(path.resolve(strict=True) == path and path.is_file())
        with path.open("rb") as handle:
            raw = handle.read(_LIMIT + 1)
        _check(len(raw) <= _LIMIT)
        return _cases(json.loads(raw, object_pairs_hook=_metadata))
    except (OSError, KeyError, IndexError, TypeError, ValueError, RuntimeError):
        raise ValueError("Unavailable or invalid commission geometry") from None
