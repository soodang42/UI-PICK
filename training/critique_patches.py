"""Keep cell descriptors and aggregate areas for the UICrit development portion."""

from training import critique_topics as topics, gaze_features as gaze
from training import visual_encoder as v
from training.visual_encoder import LOCAL, Image, np
from hashlib import sha256
from concurrent.futures import ThreadPoolExecutor
from collections import Counter
import ast
import csv
import json
import re

ROOT = LOCAL / "patch-topics"
W, H = gaze.DIMENSIONS["mobile"]
KINDS = ("all",) + topics.TOPICS
MARK = re.compile(r"Bounding Box:\s*\[([^]]+)\]")


def masks(rects):
    """Area-normalized rectangle rasterization, including thin text regions."""
    rects = np.asarray(rects, dtype=np.float64)
    a, b, c, d = rects.T

    def overlap(l, r, n):
        x = np.arange(n)
        return (
            np.minimum(x[None, :] + 1, n * r[:, None]) - np.maximum(x[None, :], n * l[:, None])
        ).clip(0.0)

    width = overlap(a, c, W)
    height = overlap(b, d, H)
    matrix = height[:, :, None] * width[:, None, :]
    return matrix / matrix.sum(axis=(1, 2), keepdims=True).clip(1.0e-10)


def marked(ids):
    index = {k: i for i, k in enumerate(ids)}
    coords = []
    at = []
    tags = []
    excluded = Counter()
    with topics.CSV.open(encoding="utf-8-sig", newline="") as f:
        for row in csv.DictReader(f):
            item = int(row["rico_id"])
            if item not in index:
                continue
            notes, authors = [ast.literal_eval(row[k]) for k in ("comments", "comments_source")]
            if len(notes) != len(authors):
                excluded["fields"] += 1
                continue
            for note, who in zip(notes, authors):
                if who != "human" or not isinstance(note, str):
                    continue
                hits = MARK.findall(note)
                if len(hits) != 1:
                    excluded["count"] += 1
                    continue
                box = [float(x) for x in hits[0].split(",")]
                a, b, c, d = box
                if not (0 <= a < c <= 1 and 0 <= b < d <= 1):
                    excluded["order"] += 1
                    continue
                if (c - a) * (d - b) > 0.5:
                    excluded["global"] += 1
                    continue
                tags.append([True] + [bool(rx.search(note)) for rx in topics.RULES])
                coords.append(box)
                at.append(index[item])
    maps = masks(coords).astype("f")
    targets = np.zeros((len(ids), len(KINDS), H, W), dtype="f")
    for i, j in zip(*np.nonzero(tags)):
        targets[at[i], j] += maps[i]
    counts = np.asarray(tags).sum(axis=0)
    if not np.allclose(targets.sum(axis=(2, 3)).sum(axis=0), counts):
        raise ValueError("Unexpected mass")
    targets /= targets.sum(axis=(2, 3), keepdims=True).clip(1.0e-7)
    return targets, dict(marked=dict(zip(KINDS, counts.tolist())), excluded=dict(excluded))


def measure(k, catalog):
    path = topics.phone.rico.CACHE / f"{k}.jpg"
    if sha256(path.read_bytes()).hexdigest() != catalog[str(k)]["hash"]:
        raise ValueError("Inconsistent pixels")
    with Image.open(path) as src:
        image = src.convert("RGB").resize((W * 14, H * 14), Image.Resampling.BICUBIC)
    pixels = np.asarray(image, dtype="f") / 255
    manual = gaze.statistics(pixels, H, W)
    return pixels, manual


def parts(ids, folder=ROOT):
    for j in range(0, len(ids), 32):
        yield ids[j : j + 32], folder / f"patch-{j:04}.npz"


def capture(split=None, folder=ROOT):
    ids, groups = topics.inp.split() if split is None else split
    print("screens", len(ids), "groups", len(set(groups)), flush=True)
    folder.mkdir(exist_ok=True)
    catalog = json.loads(topics.phone.rico.MANIFEST.read_bytes())
    net = None
    for keys, path in parts(ids, folder):
        if path.exists():
            continue
        if net is None:
            net = v.engine()
        hand = []
        deep = []
        for j in range(0, len(keys), 8):
            if (LOCAL / "STOP").exists():
                return
            with ThreadPoolExecutor(max_workers=3) as pool:
                pairs = list(pool.map(lambda k: measure(k, catalog), keys[j : j + 8]))
            img, stat = zip(*pairs)
            z = (
                ((np.stack(img) - [0.485, 0.456, 0.406]) / [0.229, 0.224, 0.225])
                .astype("f")
                .transpose(0, 3, 1, 2)
            )
            token = net.run(None, {"pixel_values": z})[0][:, 1:].reshape(len(img), H, W, 384)
            hand.extend(stat)
            deep.append(token.astype("f2"))
        np.savez_compressed(
            path, keys=keys, encoder=v.DIGEST, hand=np.stack(hand), deep=np.concatenate(deep)
        )
        print("tiles", path.name, flush=True)


def read(split=None, folder=ROOT):
    ids, groups = topics.inp.split() if split is None else split
    y, count = marked(ids)
    parts_data = []
    for keys, path in parts(ids, folder):
        with np.load(path, allow_pickle=False) as f:
            if not np.array_equal(keys, f["keys"]) or f["encoder"].item() != v.DIGEST:
                raise ValueError("Different stimulus mapping")
            parts_data.append((f["hand"], f["deep"]))
    hand, deep = [np.concatenate(t) for t in zip(*parts_data)]
    if not np.isfinite(deep).all() or not np.isfinite(hand).all():
        raise ValueError("Nonfinite image descriptor")
    return ids, groups, y, count, hand, deep


if __name__ == "__main__":
    capture()
