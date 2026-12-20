"""Predict candidate suitability from planner geometry, never from app identity.

The visual focus, headline starting point and approximate size are available.
The button and text width are not. Target coordinates are only used in the
offline loss. The source is the public Screen Annotation CSV split.
"""

from training import scene_relation as archive
from training.scene_relation import np, DIRECTORY
from training import sequence_data as seq
from server import placement_signals as features
from server import scene_relation as scene, scene_rank
from types import SimpleNamespace
from hashlib import sha256
import random
import csv
import math
import argparse

BASE = seq.LOCAL / "scene-calibration"
SOURCES = {
    "train": seq.DATA,
    "valid": "a1f5928168d2dc71e70f41f8dcd7cc8f855d76bde709ddfd4b58e4660aa18457",
    "test": "db247ac02ce875c49c3429ae0bdfef0039cacc663598c61b7541f24342537f98",
}


def cases(which):
    meta = seq.LOCAL / "ui_details.csv"
    if sha256(meta.read_bytes()).hexdigest() != seq.METADATA:
        raise ValueError("Unexpected app index")
    with meta.open(encoding="utf-8-sig", newline="") as f:
        app = {q["UI Number"]: q["App Package Name"] for q in csv.DictReader(f)}
    known = set()
    previous = set()
    for part, pin in SOURCES.items():
        path = DIRECTORY / (part + ".csv")
        if sha256(path.read_bytes()).hexdigest() != pin:
            raise ValueError("Unrecognized public split")
        seen = {}
        with path.open(encoding="utf-8-sig", newline="") as f:
            for row in csv.DictReader(f):
                text = row["screen_annotation"]
                target = archive.sample(text)
                if target is None:
                    continue
                key = tuple(round(x * 50) for x in target)
                if key in known:
                    continue
                known.add(key)
                code = app[row["screen_id"]]
                if code in previous:
                    raise ValueError("One app crossed the public partitions")
                group = seen.setdefault(code, len(seen))
                if part != which:
                    continue
                w, h, x, y, tx, ty, tw, ax, ay, aw = target
                candidates = [
                    (int(b) - int(t)) / 1000
                    for k, l, r, t, b in archive.BOX.findall(text)
                    if k in ("TEXT", "LABEL")
                    and abs((int(l) + int(r)) / 2000 - tx) < 0.00011
                    and abs((int(t) + int(b)) / 2000 - ty) < 0.00011
                    and abs((int(r) - int(l)) / 1000 - tw) < 0.00011
                ]
                if not candidates:
                    raise ValueError("Unrecognized headline")
                # Describe only the observed source boxes using the planner's schema.
                # Quantization is the same for every split, including all baselines.
                size = min(62, max(24, round(max(candidates) * 540)))
                point = lambda z: max(0, round(z))
                sketch = SimpleNamespace(
                    focus=list(map(point, (360 * (x - w / 2), 540 * (y - h / 2), 360 * w, 540 * h))),
                    typeBox=[point(360 * (tx - tw / 2)), point(540 * ty - size / 2), size],
                )
                yield group, sketch, target
        previous.update(seen)
        if part == which:
            break


def shortlist(sketch, seed):
    rng = random.Random(seed)
    candidates = []
    X, Y, W, H = sketch.focus
    T = min(510, sketch.typeBox[1])
    font = sketch.typeBox[2]
    for _ in range(104):
        p = scene._proposal(sketch, scene._draw(rng))
        if not p:
            continue
        x, y, w, h, tx, ty, tw, ax, ay, aw = p
        anchor = math.hypot(
            (X + W / 2 - x - w / 2) / 110,
            (Y + H / 2 - y - h / 2) / 115,
            (W - w) / 140,
            (H - h) / 120,
            (T - ty) / 145,
        )
        excess = max(0, min(y, ty, ay) - 82) / 48
        candidates.append((-0.76 * anchor - excess, p))
    batch = sorted(candidates, key=lambda pair: pair[0], reverse=True)[:8]
    if len(batch) != 8:
        raise ValueError("Not enough eligible proposals")
    return [(row, grade + 0.35 * scene_rank.compatibility(row, font)) for grade, row in batch]


def objective(row, sketch, target):
    x, y, w, h, tx, ty, tw, ax, ay, aw = row
    font = sketch.typeBox[2]
    p = (
        w / 360,
        h / 540,
        (x + w / 2) / 360,
        (y + h / 2) / 540,
        (tx + tw / 2) / 360,
        (ty + font / 2) / 540,
        tw / 360,
        (ax + aw / 2) / 360,
        (ay + 26) / 540,
        aw / 360,
    )
    delta = [abs(a - b) for a, b in zip(p, target, strict=True)]
    media = sum(delta[:4]) / 4
    title = sum(delta[4:7]) / 3
    control = sum(delta[7:]) / 3
    difference = lambda i, j: int((p[i] > p[j]) != (target[i] > target[j]))
    order = (difference(5, 3) + difference(8, 3) + difference(8, 5)) / 3
    return [
        0.2 * media + 0.25 * title + 0.55 * control,
        media,
        title,
        control,
        order,
        delta[6],
        delta[7],
        delta[8],
        delta[9],
    ]


def build(which, repeats):
    BASE.mkdir(parents=True, exist_ok=True)
    if which == "test" and not (BASE / "locked.json").exists():
        raise ValueError("No locked configuration")
    output = BASE / f"{which}-{repeats}.npz"
    if output.exists():
        return
    rows = []
    for i, (group, sketch, goal) in enumerate(cases(which)):
        if i % 24 == 0 and ((seq.LOCAL / "STOP").exists() or (BASE / "STOP").exists()):
            raise SystemExit("Stopped")
        for j in range(repeats):
            # The cohort index enters only the independent pseudorandom draw.
            # Never seed with the withheld button or the target text width.
            offered = shortlist(sketch, f"placement {which} {i} {j}")
            values = [features.fields(sketch, row) for row, grade in offered]
            scores = [grade for row, grade in offered]
            observed = [objective(row, sketch, goal) for row, grade in offered]
            rows.append((group, i, values, scores, observed))
        if (i + 1) % 300 == 0:
            print(which, i + 1, flush=True)
    g, ids, x, b, y = map(np.array, zip(*rows))
    if not np.isfinite(x).all() or not np.isfinite(y).all():
        raise ValueError("Invalid target")
    path = output.with_suffix(".tmp")
    with path.open("wb") as f:
        np.savez_compressed(f, groups=g, ids=ids, x=x.astype("f"), baseline=b, loss=y)
    path.replace(output)
    print(which, x.shape, len(np.unique(g)), flush=True)


def load(which, repeats):
    path = BASE / f"{which}-{repeats}.npz"
    with np.load(path, allow_pickle=False) as f:
        return tuple(f[k] for k in ("groups", "ids", "x", "baseline", "loss"))


if __name__ == "__main__":
    cmd = argparse.ArgumentParser()
    cmd.add_argument("--confirm", action="store_true")
    a = cmd.parse_args()
    for k in ("test",) if a.confirm else ("train", "valid"):
        build(k, 3)
