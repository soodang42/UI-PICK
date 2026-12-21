"""Offline home-gallery audit. No generation, network, raw text or scores of taste.

Run python -B -m training.folio_review <round directory or result.json> [...]
Numbers are aggregated or indexed by the displayed ordinal only. Never compare
generation order when round.mjs has recorded out-of-order network completions.
See folio_baseline.md for the heuristics and their limitations.
"""

from collections import Counter
from hashlib import sha256
from itertools import combinations
from pathlib import Path
import argparse
import json

import numpy as np
from PIL import Image


W, H = 360, 540                 # Common design window, excluding tab bar.
DOMAIN = W*H
MOSAIC = (1160, 2208)          # Original editorial reference contact sheet.


def _box(p):
    return p["x"], p["y"], p["x"] + p["w"], p["y"] + p["h"]


def _bounds(rects):
    return (min(a for a, _, _, _ in rects), min(b for _, b, _, _ in rects),
            max(c for _, _, c, _ in rects), max(d for _, _, _, d in rects))


def _area(rects):
    """Clipped union, ignoring rounded corners, paths and opaque overpainting."""
    rects = [(max(0, x), max(0, y), min(W, r), min(H, b)) for x, y, r, b in rects
             if x < W and r > 0 and y < H and b > 0]
    edges = sorted({v for x, _, r, _ in rects for v in (x, r)})
    total = 0
    for start, end in zip(edges, edges[1:]):
        covered = 0
        for top, bottom in sorted((y, b) for x, y, r, b in rects if x <= start and r >= end):
            total += (end-start) * max(0, bottom - max(covered, top))
            covered = max(covered, bottom)
    return total


def _photo(p):
    key = p.get("photo")
    return bool(key and key != "none") or bool(p.get("artwork"))


def _source(p):
    # Names such as sea1 denote shared assets. art1..art9 can contain the
    # actual JPEG after capture. Identical bytes count only once in that case.
    return sha256((p.get("artwork") or p["photo"]).encode("utf8")).digest()


def _nav(nav):
    labels, icons, inline = [nav.get(k, []) for k in ("labels", "icons", "inline")]
    if not nav or not nav.get("height"):
        return "none"
    kinds = set()
    for i in range(max(len(labels), len(icons))):
        text = i < len(labels) and labels[i]
        icon = i < len(icons) and icons[i]
        if text and icon:
            kinds.add("inline" if i < len(inline) and inline[i] else "stack")
        elif text or icon:
            kinds.add("text" if text else "icon")
    kind = next(iter(kinds)) if len(kinds) == 1 else ("mixed" if kinds else "unknown")
    return ("top" if nav.get("top") else "bottom") + "-" + kind


def _action(buttons):
    """A reproducible priority, not an assertion of the author's intent."""
    choices = sorted((p for p in buttons if not _photo(p)), key=lambda p: (p["y"], p["x"]))
    for p in choices:
        if p.get("size", 0) and p["w"] >= 100 and 44 <= p["h"] <= 84 and p.get("align") == "c":
            return p, "wide" if p["w"] >= W*.8 else "compact"
    for p in choices:
        if (p.get("size", 0) and p.get("icon") and p["w"] >= 110 and 32 <= p["h"] <= 84
                and p["y"] >= H*.65):
            return p, "inline"
    icons = [p for p in choices if not p.get("size") and (p.get("icon") or p.get("paths"))
             and min(p["w"], p["h"]) >= 32 and max(p["w"], p["h"]) <= 96]
    if icons:
        return max(icons, key=lambda p: p["w"]*p["h"]), "glyph"
    return None, "none"


def _relative(p, media):
    if p is None:
        return "missing"
    if media is None:
        return "no-art"
    mid = p["y"] + p["h"]/2
    return "above" if mid < media[1] else ("below" if mid >= media[3] else "level")


def _media(photos, vectors):
    # A large vector layered over a photo does not replace that source.
    if not photos:
        return (_bounds([_box(p) for p in vectors]), "vector") if vectors else (None, "empty")
    key = photos[0]
    if sum(p["w"]*p["h"] >= 0.06*DOMAIN for p in photos) >= 2 and key["w"] < .75*W:
        return _box(key), "gallery"
    if key.get("radius", 0) * 2 >= .90 * min(key["w"], key["h"]):
        return _box(key), "round"
    if key["w"] >= .95*W:
        return _box(key), "bleed"
    return _box(key), "inset"


def inspect_home(v, known, ordinal):
    canvas = v["canvas"]
    blocks = next((p["blocks"] for p in v["pages"] if p.get("name") == "홈"), None)
    if blocks is None:
        raise ValueError("Expected a home page")
    planes = [b["plane"] for b in blocks]
    for p in planes:
        coords = [p[k] for k in ("x", "y", "w", "h")]
        if not np.isfinite(coords).all() or min(coords[-2:]) <= 0:
            raise ValueError("Invalid design rectangle")
    buttons = [b for b in blocks if b["kind"] == "button"]
    linked = [b for b in buttons if b.get("items") and b["items"][0] in known]
    targets = {b["items"][0] for b in linked}
    photos = sorted((p for p in planes if _photo(p)), key=lambda p: -_area([_box(p)]))
    vectors = [p for p in planes if p.get("paths") and not _photo(p)
               and p["w"]*p["h"] >= .04*DOMAIN]
    media, role = _media(photos, vectors)
    title = max((p for p in planes if p.get("size", 0) > 0), default=None,
                key=lambda p: (p["size"], -p["y"]))
    action, form = _action([b["plane"] for b in buttons if b["plane"] is not title])
    order = _relative(title, media) + "/" + _relative(action, media)
    flow = ("missing" if title is None or action is None else
            "same-row" if min(title["y"]+title["h"], action["y"]+action["h"]) >
            max(title["y"], action["y"]) else "title-first" if title["y"] < action["y"]
            else "action-first")
    nav = _nav(canvas.get("nav") or {})
    rects = [_box(p) for p in photos]
    types = [p["size"] for p in planes if p.get("size", 0) > 0 and p is not title]
    details = {
        "slot": ordinal, "height": canvas["height"], "structure": order, "titleAction": flow,
        "largestType": title["size"] if title else None, "align": title.get("align") if title else None,
        "typeRatio": round(float(title["size"]/np.median(types)), 3) if types else None,
        "titleY": title["y"] if title else None, "action": form,
        "actionY": action["y"] if action else None,
        "actionPast540": bool(action and action["y"] + action["h"] > H),
        "actionLinked": bool(action and any(action is b["plane"] for b in linked)),
        "media": role, "photos": len(photos), "photoPct": round(100*_area(rects)/DOMAIN, 3),
        "mediaPct": round(100*_area(rects + [_box(p) for p in vectors])/DOMAIN, 3),
        "photoLinked": bool(photos and any(photos[0] is b["plane"] for b in linked)),
        "buttons": len(buttons), "destinations": len(targets),
        "unverifiedButtons": len(buttons)-len(linked), "nav": nav,
    }
    return details, _source(photos[0]) if photos else None, frozenset(targets)


def _edges(frame):
    """Relative spatial distribution of luminance edges including navigation."""
    w, h = frame.size
    if not .46 <= w/h <= .59:
        raise ValueError("Expected a phone capture")
    crop = frame.crop((round(.034*w), round(.065*h), round(.966*w), round(.944*h)))
    y = np.asarray(crop.convert("L").resize((180, 288), Image.Resampling.BOX), float)
    energy = abs(np.diff(y, axis=0, prepend=y[:1])) + abs(np.diff(y, axis=1, prepend=y[:, :1]))
    hist = energy.reshape(16, 18, 10, 18).sum((1, 3)).ravel()
    return hist/hist.sum() if hist.sum() > 0 else None


def _captures(path, ids):
    # Do not search recursively or read secondary files containing user input.
    result = {}
    if (path / "final.png").is_file() and not (path / "home-1.png").is_file():
        with Image.open(path / "final.png") as sheet:
            if sheet.size != MOSAIC:
                raise ValueError("Unknown contact sheet geometry")
            for i in ids:
                x, y = 45+(i % 3)*376, 90+(i//3)*728
                result[i] = _edges(sheet.crop((x, y, x+318, y+612)))
    else:
        for i in ids:
            file = path / f"home-{i+1}.png"
            if file.is_file():
                with Image.open(file) as frame:
                    result[i] = _edges(frame)
    return result


def _repetition(values):
    n = len(values)
    counts = Counter(values)
    same = sum(k*(k-1)//2 for k in counts.values())
    return {"distinct": len(counts), "largest": max(counts.values(), default=0),
            "samePairs": same, "pairs": n*(n-1)//2}


def _prefix(entries, frames):
    rows, sources, target_sets = zip(*entries)
    main = [x for x in sources if x is not None]
    caps = [frames.get(r["slot"]-1) for r in rows]
    available = [x for x in caps if x is not None]
    distances = [float(abs(a-b).sum()/2) for a, b in combinations(available, 2)]
    type_ratios = [r["typeRatio"] for r in rows if r["typeRatio"] is not None]
    out = {
        "homes": len(rows), "withPhoto": len(main), "leadSource": _repetition(main),
        "destinationSets": _repetition(target_sets),
        "layout": _repetition([(r["structure"], r["titleAction"], r["action"]) for r in rows]),
        "medianTypeRatio": float(np.median(type_ratios)) if type_ratios else None,
        "meanPhotoPct": round(sum(r["photoPct"] for r in rows)/len(rows), 3),
        "meanMediaPct": round(sum(r["mediaPct"] for r in rows)/len(rows), 3),
        "captures": len(available), "edgePairs": len(distances),
        "meanEdgeDistance": round(float(np.mean(distances)), 5) if distances else None,
        "minEdgeDistance": round(min(distances), 5) if distances else None,
    }
    for field in ("structure", "action", "media", "nav"):
        out[field] = _repetition([r[field] for r in rows])
    for field in ("photoLinked", "actionLinked", "actionPast540"):
        out[field] = sum(r[field] for r in rows)
    return out


def audit(data, folder=None):
    variants = data["variants"]
    indices = data.get("indices", list(range(len(variants))))
    if (len(variants) != len(indices) or any(type(i) is not int or not 0 <= i < 9 for i in indices)
            or len(set(indices)) != len(indices)):
        raise ValueError("Invalid gallery indices")
    captures = data.get("captures", indices)
    if (len(set(captures)) != len(captures) or any(type(i) is not int or i not in indices
                                                   for i in captures)):
        raise ValueError("Invalid capture indices")
    keyed = dict(zip(indices, variants))
    known = {s["name"] for s in data["plan"]["screens"]}
    entries = {i: inspect_home(keyed[i], known, i+1) for i in sorted(indices)}
    frames = _captures(folder, captures) if folder is not None else {}
    complete = (len(variants) == 9 and len(captures) == 9 and data.get("complete", True)
                and all(frames.get(i) is not None for i in indices))
    return {
        "complete": bool(complete), "screens": [v[0] for v in entries.values()],
        "prefixes": {str(n): _prefix([entries[i] for i in range(n)], frames)
                     for n in (3, 6, 9) if all(i in entries for i in range(n))},
    }


def review(path):
    path = Path(path)
    file = path / "result.json" if path.is_dir() else path
    return audit(json.loads(file.read_bytes()), file.parent)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("rounds", nargs="+", type=Path)
    args = parser.parse_args()
    print(json.dumps([review(p) for p in args.rounds], indent=2, allow_nan=False))
