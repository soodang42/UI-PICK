"""Screen composition from existing numeric measurements. No screenshots or critique labels."""
import csv
from hashlib import sha256
import mmap
from pathlib import Path
import re
import sys

import numpy as np
from training.panel_data import _keys_and_folds

ROOT = Path(__file__).resolve().parents[2]
CACHE = ROOT / ".local/night-1221"
# mobile_review is a script whose imports assume training/ is on sys.path.
_paths = sys.path[:]
try:
    sys.path.insert(0, str(ROOT / "training"))
    import mobile_appeal as prior
    import mobile_review as review
finally:
    sys.path[:] = _paths


def ratings(keys):
    """Use only requested IDs and their public aesthetics ratings."""
    selected = {int(key): [] for key in keys}
    # Match only the third CSV field of requested IDs. Skip the complete second
    # field (which may be quoted) and never decode task or critique text.
    rating = re.compile(rb'(?:"(?:[^"]|"")*"|[^,"\n]*),([0-9.]+),')
    with prior.SOURCE.open("rb") as f, mmap.mmap(f.fileno(), 0, access=mmap.ACCESS_READ) as data:
        if not data.readline().decode("utf-8-sig").startswith("rico_id,task,aesthetics_rating,"):
            raise ValueError("Changed rating schema")
        for row in re.finditer(rb"(?m)^([0-9]+),", data):
            bucket = selected.get(int(row[1]))
            if bucket is not None:
                field = rating.match(data, row.end())
                if field is None:
                    raise ValueError("Invalid rating format")
                value = float(field[1])
                if not 1 <= value <= 10:
                    raise ValueError("Invalid aesthetics rating")
                bucket.append(value)
    if not all(selected.values()):
        raise ValueError("Missing rating")
    return np.array([np.mean(selected[k]) for k in keys]), sum(map(len, selected.values()))


def numeric():
    """Same 68 values as visualFeatures() on the cached 112 x 196 summaries."""
    keys, hand = [], []
    for first in range(0, 1000, 25):
        with np.load(CACHE / f"phone-features-{first:04}.npz", allow_pickle=False) as data:
            keys.append(data["ids"])
            hand.append(data["manual"])
    keys, hand = np.concatenate(keys), np.concatenate(hand)
    if len(np.unique(keys)) != 1000 or hand.shape != (1000, 68) or not np.isfinite(hand).all():
        raise ValueError("Changed feature coverage")
    ids, outer = _keys_and_folds()
    assignments = dict(zip(ids, outer, strict=True))
    fold = np.array([assignments.get(key, -1) for key in keys])
    if (fold == -1).sum() != 177:
        raise ValueError("Changed holdout")
    path = CACHE / "ui_details.csv"
    if sha256(path.read_bytes()).hexdigest() != "0b80662bf5e06a480dcf382f64510a93107e5018ec56453ccff082ae4e4f4bc6":
        raise ValueError("Changed RICO metadata")
    with path.open(encoding="utf8", newline="") as f:
        packages = {int(r["UI Number"]): r["App Package Name"] for r in csv.DictReader(f)}
    app = np.unique([packages[k] for k in keys], return_inverse=True)[1]
    if len(set(app)) != 885 or len(set(app[fold >= 0])) != 726:
        raise ValueError("Changed app count")
    verify_groups(app, fold)
    return keys, app, fold, hand


def verify_groups(group, fold):
    seen = {}
    for g, part in zip(group, fold, strict=True):
        if seen.setdefault(g, part) != part:
            raise ValueError("Leakage between folds")


def visual(values):
    """Relative composition measures without reference to a particular brand or topic."""
    light, edges, chroma = values[41:].reshape(3, 3, 3)
    out = {}
    for name, grid in (("light", light), ("edge", edges), ("chroma", chroma)):
        # Brightness mass is deviation from the page tone; edge/chroma are unsigned.
        mass = np.abs(grid - grid.mean()) if name == "light" else grid
        p = (mass + .0001) / (mass.sum() + .0009)
        rows, cols = p.sum(1), p.sum(0)
        measures = {
            "contrast": np.ptp(grid), "concentration": (p * p).sum(), "peak": p.max(),
            "center": p[1, 1], "corners": p[::2, ::2].sum(),
            "biasX": abs(cols[0] - cols[2]), "biasY": rows[2] - rows[0],
            "centerRow": rows[1], "centerCol": cols[1],
            "symmetry": np.abs(p[:, 0] - p[:, 2]).sum(),
            "diagonal": abs(p[0, 0] + p[2, 2] - p[0, 2] - p[2, 0]),
            "bands": np.std(rows) - np.std(cols),
            "rowEdges": abs(np.diff(grid, axis=0)).mean(),
            "colEdges": abs(np.diff(grid, axis=1)).mean(),
        }
        out.update({name + "." + k: v for k, v in measures.items()})
    for name, a, b in (("lightEdge", light, edges), ("lightColor", light, chroma),
                       ("edgeColor", edges, chroma)):
        out[name] = ((a - a.mean()) * (b - b.mean())).mean() / (a.std()*b.std() + .00001)
    out.update(
        texture=values[25] / (.01 + values[1]),
        orientation=(values[23] - values[24]) / (.005 + values[25]),
        contrastFocus=values[26] / (.005 + values[25]),
        edgeStrength=values[30] / (.005 + values[28]),
        xSpread=values[35], ySpread=values[36], yCenter=values[34],
        asymmetry=values[32] / (.01 + values[1]),
        verticalContrast=values[31] / (.01 + values[1]),
        peakColumn=values[39] / (.005 + values[25]),
        peakRow=values[40] / (.005 + values[25]),
        colorFocus=values[3] / (.01 + values[2]),
    )
    return out


def composition(boxes):
    """Use only the geometry extractor in mobile_review, not its annotations or fitted weights."""
    descriptors = np.asarray(review.features(boxes), dtype=float).reshape(-1, len(review.NAMES))
    out = {}
    for column, name in enumerate(review.NAMES[6:], start=6):
        x = descriptors[:, column]
        out[name + ".mean"] = x.mean() if len(x) else 0.
        out[name + ".std"] = x.std() if len(x) else 0.
    # Treat compound list rows and their children as distinct, excluding containers
    # from the whitespace calculation. A 360 x 740 projected gap sets the scale.
    atoms = [(k, l, r, t, b) for k, l, r, t, b in boxes if k != "row" and r-l < 980 and b-t < 900]
    for key, group in (("all", atoms), ("text", [a for a in atoms if a[0] == "text"])):
        heights, margins, vertical, side = [], [], [], []
        for _, l, r, t, b in group:
            heights.append(b-t)
            margins.append(min(l, 999-r))
            below = [y-b for _, x, z, y, _ in group if y >= b and min(r, z)-max(l, x) >= 18]
            right = [x-r for _, x, _, y, z in group if x >= r and min(b, z)-max(t, y) >= 10]
            if below:
                vertical.append(min(150, min(below))*.74)
            if right:
                side.append(min(300, min(right))*.36)
        for role, vals in (("height", heights), ("margin", margins), ("gap", vertical), ("side", side)):
            a = np.asarray(vals or [0.])
            out[key + "." + role + ".typical"] = np.median(a)
            out[key + "." + role + ".spread"] = a.std() / (a.mean()+1)
            out[key + "." + role + ".peak"] = a.max() / (np.median(a)+1)
    return out


def layouts(keys):
    selected, result = set(keys), {}
    for part in ("train", "valid", "test"):
        with (ROOT / ".local/screenai" / (part + ".csv")).open(encoding="utf-8-sig", newline="") as f:
            for row in csv.DictReader(f):
                key = int(row["screen_id"])
                if key not in selected:
                    continue
                if key in result:
                    raise ValueError("Duplicate screen")
                raw = {(prior.TAGS[k], *map(int, rect)) for k, *rect in prior.BOX.findall(row["screen_annotation"])
                       if k in prior.TAGS}
                result[key] = tuple(sorted(
                    (kind, l, r, t, b) for kind, l, r, t, b in raw
                    if r-l >= 20 and b-t >= 10 and not (kind == "image" and ("icon", l, r, t, b) in raw)
                ))
    if len(result) != 443:
        raise ValueError("Changed intersection with Screen Annotation")
    return result


def matrix(rows):
    labels = list(rows[0])
    if not all(list(row) == labels for row in rows):
        raise ValueError("Inconsistent columns")
    x = np.array([list(row.values()) for row in rows])
    if not np.isfinite(x).all():
        raise ValueError("Invalid feature")
    return labels, x


def datasets():
    keys, apps, folds, hand = numeric()
    sources = layouts(keys)
    matched = np.isin(keys, list(sources))
    boxes = [sources[k] for k in keys[matched]]
    verify_groups(boxes, folds[matched])
    attributes = np.asarray([prior.features(b) for b in boxes])
    return {
        "visual": (keys, apps, folds, hand, matrix([visual(row) for row in hand])),
        "boxes": (keys[matched], apps[matched], folds[matched], attributes,
                  matrix([composition(b) for b in boxes])),
    }, matched
