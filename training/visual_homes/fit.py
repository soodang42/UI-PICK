"""Learn a compact visual distance and responsive proportions from our rendered homes.

Rebuild after node training/visual_homes/capture.mjs. No uploads, no provider,
no user projects, no ratings. The embedding describes appearance, not quality.
"""
import json
import os
from pathlib import Path

for library in ("OPENBLAS", "OMP", "MKL"):
    os.environ[library + "_NUM_THREADS"] = "1"

import numpy as np
from PIL import Image
from sklearn.decomposition import PCA
from sklearn.model_selection import GroupKFold
from sklearn.preprocessing import StandardScaler

ROOT = Path(__file__).resolve().parents[2]
DATA = ROOT / ".local/visual-home-corpus"
OUT = Path(__file__).with_name("profiles.json")


def read(file):
    return json.loads(file.read_text(encoding="utf8"))


def pixels(path, size):
    with Image.open(path) as image:
        assert image.size == size
        rgb = np.asarray(image.convert("RGB").resize((96, 192), Image.Resampling.BOX), dtype=float) / 255
    lum = rgb @ np.array([.213, .715, .072])
    chroma = rgb.max(axis=2) - rgb.min(axis=2)
    dy, dx = np.gradient(lum)
    detail = np.hypot(dx, dy)
    # Contrast relative to the local panel, so a dark app is not always "dense".
    grid = []
    for feature in (lum, detail, chroma):
        tiles = feature.reshape(4, 48, 3, 32)
        grid.extend((tiles.std if feature is lum else tiles.mean)(axis=(1, 3)).ravel())
    return [*grid, lum.mean(), lum.std(), np.percentile(chroma, 90), (detail < .009).mean()]


def measure(page):
    width, height = page["width"], page["height"]
    regions = [r for r in page["regions"] if r["visibleRatio"] > .42]
    navs = [r for r in regions if r["kind"] == "nav" and r["w"] > width * .55]
    nav = max(navs, key=lambda r: r["w"])
    in_nav = lambda r: nav["y"] - 1 <= r["y"] + r["h"]/2 < nav["y"] + nav["h"] + 1
    content = [r for r in regions if not in_nav(r)]
    words = [r for r in content if r["kind"] == "text" and r["w"] > 8]
    buttons = [r for r in content if r["kind"] == "button" and 36 <= r["h"] <= 68 and r["w"] > width * .23]
    # Prefer the actual page-level CTA to badges and row actions.
    cta = max(buttons, key=lambda r: (r["w"]/width + .45*(44 <= r["h"] <= 58)
                                     + .22*(r["backgroundColor"] != "rgba(0, 0, 0, 0)")), default=None)
    title = max(words, key=lambda r: (min(38, r["fontSize"]), -r["y"]))
    centers = [(r["x"] + r["w"]/2)/width for r in words]
    scale = [r["fontSize"] for r in words]
    body = int(np.clip(round(np.median(scale)), 13, 17))
    level = int(np.clip(round(title["fontSize"]), 20, 34))
    weight = int(np.clip(round(title["fontWeight"]/10)*10, 620, 890))
    button_h = int(np.clip(round(cta["h"]), 44, 58)) if cta else 50
    radius = int(np.clip(round(np.mean(cta["borderRadius"])), 0, button_h//2)) if cta else -1
    center = abs(title["x"]+title["w"]*.5-width*.5) < width*.09
    media = np.zeros((height, width), np.uint8)
    for r in content:
        if r["kind"] not in ("image", "graphic") and not r.get("image"):
            continue
        bounds = r["visible"]
        x, y, w, h = (int(round(bounds[k])) for k in ("x", "y", "w", "h"))
        if w*h > width*height*.008:
            media[max(y, 0):y+h, max(x, 0):x+w] = 1
    area = int(round(media.mean()*100))
    nav_pos = "top" if nav["y"] < height/2 else "float" if nav["w"] < width*.96 else "edge"
    profile = dict(head=level, weight=weight, body=body, center=bool(center), media=area,
                   button=button_h, curve=radius, menu=nav_pos)
    boxes = [len(words), level, weight, body, np.std(scale), np.std(centers), int(center),
             title["y"]/height, len(buttons), button_h, radius, cta["w"]/width if cta else .5,
             cta["y"]/height if cta else .5, nav["h"]/height, nav["w"]/width, nav["y"]/height,
             *[a.mean() for a in np.array_split(media, 4, axis=0)],
             *[sum(a/4 <= r["y"]/height < (a+1)/4 for r in words) for a in range(4)]]
    return profile, boxes


def fit():
    index, pages = read(DATA / "index.json"), read(DATA / "regions.json")
    apps = [row["appId"] for row in index]
    assert len(index) == len(pages) == len({s["sha256"] for s in index})
    profiles, rows = {}, []
    for meta, page in zip(index, pages):
        assert (meta["id"], meta["appId"]) == (page["id"], page["appId"])
        profile, boxes = measure(page)
        profiles[page["id"]] = profile
        rows.append(pixels(DATA / meta["file"], (meta["width"], meta["height"])) + boxes)
    x = np.array(rows)
    assert np.isfinite(x).all()
    # A projection trained without sibling leakage. Evaluation: does projection
    # retain between-screen distances on unseen app groups? Not a preference test.
    k = 12
    correlations = []
    for train, test in GroupKFold(7).split(x, groups=apps):
        normal = StandardScaler().fit(x[train])
        mapper = PCA(k, svd_solver="full").fit(normal.transform(x[train]).clip(-3, 3))
        source = normal.transform(x[test]).clip(-3, 3)
        projected = mapper.transform(source)
        i, j = np.triu_indices(len(test), k=1)
        distance = lambda arr: np.linalg.norm(arr[i] - arr[j], axis=1)
        correlations.append(np.corrcoef(distance(source), distance(projected))[0, 1])
    z = StandardScaler().fit_transform(x).clip(-3, 3)
    model = PCA(k, svd_solver="full").fit(z)
    embedding = model.transform(z)
    # Point distances scaled to approximately 100 for a typical pair.
    i, j = np.triu_indices(len(x), k=1)
    typical = np.median(np.linalg.norm(embedding[i]-embedding[j], axis=1))
    for profile, coords in zip(profiles.values(), embedding):
        profile["z"] = np.rint(coords*100/typical).astype(int).tolist()
    OUT.write_text(json.dumps(profiles, sort_keys=True, separators=(",", ":"))+"\n", encoding="utf8")
    print(f"{len(set(apps))} apps, {len(profiles)} homes, {x.shape[1]} inputs, {k} coordinates")
    print("Held-out app distance agreement (Pearson r, not a quality score):",
          [round(float(c), 3) for c in correlations], "mean", round(float(np.mean(correlations)), 3))


if __name__ == "__main__":
    fit()
