"""Capture the spatial layout of controls, text and pictures, independent of navigation."""
import os
for backend in ("OPENBLAS", "OMP", "MKL"):
    os.environ[backend + "_NUM_THREADS"] = "1"

from collections import Counter
from hashlib import sha256
import json
from pathlib import Path
import numpy as np
from PIL import Image
from scipy.spatial.distance import pdist
from scipy.stats import spearmanr
from sklearn.decomposition import PCA
from sklearn.linear_model import Ridge
from sklearn.model_selection import GroupKFold
from sklearn.preprocessing import StandardScaler

from training.visual_homes import fit as previous

HERE = Path(__file__).resolve().parent
DATA = HERE.parents[1] / ".local/visual-home-corpus"
FIELDS = ("main_control", "interactive", "text", "media")
METHODS = ("published_z12", "refitted_z12", "structure8")


def rect(r, width, height):
    b = r["visible"]
    left, top = round(b["x"]), round(b["y"])
    right, bottom = round(b["x"] + b["w"]), round(b["y"] + b["h"])
    return max(0, left), max(0, top), min(width, right), min(height, bottom)


def measure(page):
    width, height = page["width"], page["height"]
    nodes = {r["key"]: r for r in page["regions"]}
    maps = np.zeros((4, height, width), dtype=np.uint8)
    dock = np.zeros((height, width), dtype=bool)
    for row in nodes.values():
        if row["kind"] == "nav":
            x, y, r, b = rect(row, width, height)
            dock[y:b, x:r] = True
    controls = []
    for node in nodes.values():
        if node["visibleRatio"] <= .42:
            continue
        ancestor = node
        while ancestor is not None and ancestor["kind"] != "nav":
            ancestor = nodes.get(ancestor["parent"])
        if ancestor:
            continue
        x, y, right, bottom = box = rect(node, width, height)
        if right <= x or bottom <= y:
            continue
        kind = node["kind"]
        if kind in ("button", "input"):
            maps[1, y:bottom, x:right] = 1
            w, h = right - x, bottom - y
            normal = 36 <= h <= 68 and w > .23 * width
            priority = w / width + .45 * (44 <= h <= 58) + .22 * (
                node["backgroundColor"] != "rgba(0, 0, 0, 0)")
            if not dock[(y + bottom) // 2, (x + right) // 2]:
                controls.append((normal, priority, box))
        if kind == "text":
            maps[2, y:bottom, x:right] = 1
        if kind in ("image", "graphic") or node.get("image"):
            maps[3, y:bottom, x:right] = 1
    # A geometric proxy for a CTA, not an event log or an intent label.
    if controls:
        _, _, (x, y, right, bottom) = max(controls, key=lambda c: c[:2])
        maps[0, y:bottom, x:right] = 1
    maps[:, dock] = 0
    # Union within each channel avoids double-counting nested boxes.
    tiles = [[cell.mean(axis=(1, 2)) for cell in np.array_split(row, 3, axis=2)]
             for row in np.array_split(maps, 8, axis=1)]
    return np.sqrt(np.array(tiles)).reshape(24, 4).T


def load():
    pages = previous.read(DATA / "regions.json")
    index = previous.read(DATA / "index.json")
    profiles = previous.read(HERE.parent / "visual_homes/profiles.json")
    ids = [p["id"] for p in pages]
    apps = np.array([p["appId"] for p in pages])
    if len(ids) != 189 or len(set(ids)) != 189 or set(ids) != set(profiles):
        raise ValueError("Unexpected source ids")
    if set(Counter(apps).values()) != {3} or len(set(apps)) != 63:
        raise ValueError("Expected three homes per app")
    old = []
    for meta, page in zip(index, pages, strict=True):
        path = DATA / meta["file"]
        with Image.open(path) as image:
            digest = sha256(image.convert("RGB").tobytes()).hexdigest()
        if (meta["id"] != page["id"] or meta["appId"] != page["appId"]
                or digest != meta["sha256"]):
            raise ValueError("Mismatched source image")
        pix = previous.pixels(path, (meta["width"], meta["height"]))
        old.append(pix + previous.measure(page)[1])
    current = np.stack([measure(p) for p in pages])
    if not np.isfinite(current).all():
        raise ValueError("Invalid occupancy")
    return ids, apps, current, np.asarray(old), np.array([profiles[k]["z"] for k in ids])


def project(matrix, train, dims):
    model = PCA(n_components=dims, svd_solver="full").fit(matrix[train])
    coords = model.transform(matrix)
    scale = np.median(pdist(coords[train]))
    if scale <= 0:
        raise ValueError("Degenerate projection")
    return np.rint(coords * (100 / scale)).astype(int)


def normalize(matrix, train):
    centered = matrix - matrix[train].mean(axis=0)
    # Equal total variance per semantic channel without magnifying a rare tile.
    spread = np.sqrt(np.mean(centered[train] ** 2, axis=(0, 2)))
    if np.any(spread == 0):
        raise ValueError("Constant channel")
    return (centered / spread[None, :, None]).reshape(len(matrix), -1)


def assess(x, codes, apps, train, held):
    z = StandardScaler().fit(codes[train]).transform(codes)
    fitted = Ridge(alpha=1.).fit(z[train], x[train])
    err = (fitted.predict(z[held]) - x[held]) ** 2
    pairs = [held[apps[held] == app] for app in np.unique(apps[held])]
    observed = np.stack([pdist(x[trio]) for trio in pairs])
    decoded = np.stack([pdist(codes[trio]) for trio in pairs])
    matches = decoded == decoded.max(axis=1, keepdims=True)
    winners = observed == observed.max(axis=1, keepdims=True)
    credit = (matches & winners).sum(axis=1) / matches.sum(axis=1)
    return dict(mse=err.mean(), **dict(zip(FIELDS, err.reshape(len(held), 4, 24).mean(axis=(0, 2)))),
                same_app_rank=spearmanr(observed.ravel(), decoded.ravel()).statistic,
                farthest=credit.mean())


def main():
    ids, apps, current, old, supplied = load()
    rows = []
    for train, held in GroupKFold(7).split(current, groups=apps):
        if set(apps[train]) & set(apps[held]):
            raise ValueError("App leakage")
        x = normalize(current, train)
        original = StandardScaler().fit(old[train]).transform(old).clip(-3, 3)
        codes = (supplied, project(original, train, 12), project(x, train, 8))
        rows.append({key: assess(x, value, apps, train, held)
                     for key, value in zip(METHODS, codes, strict=True)})
    result = {key: {metric: float(np.mean([r[key][metric] for r in rows]))
                    for metric in rows[0][key]} for key in METHODS}
    all_rows = np.arange(len(current))
    embedding = project(normalize(current, all_rows), all_rows, 8)
    rebuilt = project(StandardScaler().fit_transform(old).clip(-3, 3), all_rows, 12)
    report = dict(apps=len(set(apps)), homes=len(ids), within_app_pairs=189,
                  source_sha256=sha256((DATA / "regions.json").read_bytes()).hexdigest(),
                  matches_published_z=bool(np.array_equal(supplied, rebuilt)),
                  median_distance=float(np.median(pdist(embedding))), means=result, folds=rows)
    payload = dict(zip(ids, embedding.tolist(), strict=True))
    encoded = json.dumps(report, indent=2, allow_nan=False)
    (HERE / "profiles.json").write_text(json.dumps(payload, sort_keys=True, separators=(",", ":")) + "\n", encoding="utf8")
    (HERE / "report.json").write_text(encoded + "\n", encoding="utf8")
    print(json.dumps({k: v for k, v in report.items() if k != "folds"}, indent=2))


if __name__ == "__main__":
    main()
