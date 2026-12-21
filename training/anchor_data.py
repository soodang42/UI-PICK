"""Recover explicit image, title and button triples from public annotations."""

from training import placement_data as legacy, anchor_math as mathpack
from training.placement_data import archive, seq, np, scene, SOURCES
from training.focal_data import digest, stop
from types import SimpleNamespace
from dataclasses import dataclass
from collections import defaultdict
import csv
import json

OUT = seq.LOCAL / "anchor-action-v1"
SELECTED = OUT / "decision.json"
CHECK = OUT / "review.json"
WEIGHTS = OUT / "distribution.json"
HOME = archive.ROOT


def annotated(text, goal):
    # Keep the same source roles and selected bounds as the existing ranking
    # study but require an actual IMAGE and BUTTON, not maps or text fields.
    w, h, x, y, tx, ty, tw, ax, ay, aw = goal
    image = False
    action = False
    sizes = []
    for role, l, r, t, b in archive.BOX.findall(text):
        l, r, t, b = map(int, (l, r, t, b))
        cx = (l + r) / 2000
        cy = (t + b) / 2000
        width = (r - l) / 1000
        height = (b - t) / 1000

        def matches(u, v, z):
            return max(abs(u - cx), abs(v - cy), abs(z - width)) < 1.0e-5

        if role == "IMAGE" and matches(x, y, w) and abs(height - h) < 1.0e-5:
            image = True
        if role == "BUTTON" and matches(ax, ay, aw):
            action = True
        if role in ("TEXT", "LABEL") and matches(tx, ty, tw):
            sizes.append(height)
    if not image or not action or not sizes:
        return None
    size = min(62, max(24, round(max(sizes) * 540)))
    observed = (x - w * 0.5, y - h * 0.5, w, h, tx - tw * 0.5, ty - size / 1080, size / 540)
    pixels = np.rint(np.array(observed) * [360, 540, 360, 540, 360, 540, 540]).clip(0, None)
    return pixels.astype(np.int32), np.array([tw, ax, ay, aw])


@dataclass
class Batch:
    group: np.ndarray
    x: np.ndarray
    y: np.ndarray

    def draw(self, seed, perturb):
        if not perturb:
            return self.x.copy()
        rng = np.random.default_rng(seed)
        # Simulate uncertainty in the rectangle and start of the title.
        noise = rng.normal(size=self.x.shape) * [13, 19, 21, 26, 14, 19, 3]
        out = np.rint(self.x + noise).astype(np.int32)
        return np.clip(out, [0, 0, 1, 1, 0, 0, 24], [360, 540, 360, 540, 360, 540, 62])


def load(which):
    if which not in SOURCES:
        raise ValueError("Unknown split")
    if which == "test" and (not SELECTED.exists() or not json.loads(SELECTED.read_bytes())["eligible"]):
        raise ValueError("Start with development")
    meta = seq.LOCAL / "ui_details.csv"
    if digest(meta) != seq.METADATA:
        raise ValueError("Unexpected app assignment")
    with meta.open(encoding="utf-8-sig", newline="") as f:
        app = {r["UI Number"]: r["App Package Name"] for r in csv.DictReader(f)}
    earlier = set()
    seen = set()
    for part, sha in SOURCES.items():
        stop()
        path = archive.DIRECTORY / (part + ".csv")
        if digest(path) != sha:
            raise ValueError("Unrecognized annotation source")
        groups = {}
        examples = []
        with path.open(encoding="utf-8-sig", newline="") as f:
            for row in csv.DictReader(f):
                raw = row["screen_annotation"]
                goal = archive.sample(raw)
                if goal is None:
                    continue
                app_id = app[row["screen_id"]]
                if app_id in earlier:
                    raise ValueError("Shared app")
                key = tuple(round(v * 50) for v in goal)
                if key in seen:
                    continue
                seen.add(key)
                candidate = annotated(raw, goal)
                if candidate is None:
                    continue
                group = groups.setdefault(app_id, len(groups))
                if part == which:
                    examples.append((group, *candidate))
        earlier.update(groups)
        if part == which:
            g, x, y = map(np.asarray, zip(*examples, strict=True))
            return Batch(g, x, y)
    raise ValueError("Missing partition")


def boards(data, x, seed):
    # A display board here is a numerical comparison of independent requests,
    # not a collection of new UI designs. Keep these pseudo-decks local.
    rng = np.random.default_rng(seed)
    available = defaultdict(list)
    for i, g in enumerate(data.group):
        available[g].append(i)
    ids = rng.permutation([rng.choice(v) for v in available.values()])
    for j in range(0, len(ids), 9):
        indices = ids[j : j + 9]
        layouts = []
        for idx in indices:
            s = x[idx]
            a, b = map(str, rng.integers(0, 2**31, size=2))
            layouts.append(
                SimpleNamespace(
                    focus=s[:4].tolist(), typeBox=s[4:].tolist(), subject=a, snapshot=b, art="eligible"
                )
            )
        plan = scene.calibrated("development", layouts)
        if len(plan) != len(layouts):
            raise ValueError("Incomplete original proposal")
        yield indices, layouts, plan
