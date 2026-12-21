"""CPU-only development data for predicting ratings and localized critique.

The allowlist is exactly the earlier UICrit development patches. Never call
appearance_mobile.input_features() here: its chunks mix both partitions.
The two public CSVs have no split index. Scan numeric row boundaries in a
read-only mapping, slicing and parsing *only* records for allowlisted keys.
All fingerprints below are of development records only. No disk output.
"""

import ast
import csv
from dataclasses import dataclass
from hashlib import sha256
from io import BytesIO, StringIO
import mmap
from pathlib import Path
import re
import unicodedata

import numpy as np
from PIL import Image
from scipy.spatial.distance import pdist, squareform
from sklearn.model_selection import GroupKFold

from training import critique


LOCAL = Path(__file__).resolve().parents[1] / ".local" / "night-1221"
N, H, W = 823, 24, 14
ENCODER = "f22797eabf810a75e41de68d378541ebea372122b25c4ce3ef25ff618250c20a"
KEYS = "2b60782d8851c85447886954b929238e4e6dca7b3124d2deb09779f8f4fb357a"
FOLDS = "6b9c25dd5a2210e91aba5dd819455265b6283ea6252815ac04b2f6c290c010b7"
APPS = "7aae9c98aa35d6de86bbcefdf26d9609a20eb328b73a92e4c8a46d767c4d0ecb"
REVIEWS = "184fc93119b94e46eb17f99f568a7f674152f9fc5a288af7319f5e3a6334b8d8"
FRAMES = "07e5e2513b92bdc45b3fb22f245fc8876d0927e784cf673cbc7f30649891c566"
GROUPS = "0dcf27acab3f26154cfa8ffaf4af09d4313ab5946f5f80f63671e84a83a1eb35"

RATING_FIELDS = ("aesthetics_rating", "design_quality_rating", "usability_rating")
# Same order and patterns as critique_topics and critique_patches, without
# importing either module's encoder pipeline or reading mixed feature caches.
KINDS = ("all", "color", "contrast", "type", "focus", "art", "identity", "symbol",
         "density", "composition", "surface", "alignment", "proximity", "repetition")
RULES = (*critique.MATCH,
         re.compile(r"align|baseline|margin|indent|cent(?:er|re)(ed|ing)?\b", re.I),
         re.compile(r"proximity|spac(?:e|ing)|gap|group|distance|padding|too close|too far", re.I),
         re.compile(r"repet|repea|inconsisten|consistency|uniform|visual pattern", re.I))
MARK = re.compile(r"Bounding Box:\s*\[([^]]+)\]")


@dataclass(frozen=True)
class PanelData:
    ids: np.ndarray
    groups: np.ndarray
    apps: np.ndarray
    folds: np.ndarray
    ratings: np.ndarray
    marks: np.ndarray
    features: tuple[np.ndarray, np.ndarray]


def _keys_and_folds():
    parts = []
    for start in range(0, N, 32):
        path = LOCAL / "patch-topics" / f"patch-{start:04}.npz"
        with np.load(path, allow_pickle=False) as chunk:
            keys = chunk["keys"]
            if keys.dtype.kind != "i" or keys.shape != (min(32, N-start),):
                raise ValueError("Invalid key block")
            parts.append(keys)
    ids = np.concatenate(parts).astype("<i8")
    if len(np.unique(ids)) != N or sha256(ids.tobytes()).hexdigest() != KEYS:
        raise ValueError("Unrecognized development allowlist")

    folds = np.full(N, -1, dtype=np.int8)
    for j in range(5):
        # 'held' here is the validation membership of this *development*
        # fold. Do not load its logits, forecasts or model parameters.
        path = LOCAL / "regional" / f"dev-v1-context-{j}-2831.npz"
        with np.load(path, allow_pickle=False) as chunk:
            keys = chunk["held"]
        selection = np.isin(ids, keys)
        if not np.array_equal(ids[selection], keys) or (folds[selection] != -1).any():
            raise ValueError("Invalid development fold membership")
        folds[selection] = j
    if sha256(folds.tobytes()).hexdigest() != FOLDS or np.any(folds < 0):
        raise ValueError("Changed development partition")
    return ids, folds


def _rows(file, index, expected):
    """The pinned files have unquoted numeric first fields at line starts."""
    digest = sha256()
    with file.open("rb") as f, mmap.mmap(f.fileno(), 0, access=mmap.ACCESS_READ) as data:
        header = data[:data.find(b"\n")+1]
        digest.update(header)
        columns = next(csv.reader([header.decode("utf-8-sig")]))
        start = None
        for hit in re.finditer(rb"(?m)^([0-9]+),|\Z", data):
            if start is not None:
                raw = data[start:hit.start()]
                digest.update(raw)
                fields, = csv.reader(StringIO(raw.decode("utf8"), newline=""))
                i = index[int(fields[0])]
                yield i, dict(zip(columns, fields, strict=True))
            if hit[1] is None:
                break
            start = hit.start() if int(hit[1]) in index else None
    if digest.hexdigest() != expected:
        raise ValueError("Development metadata changed")


def _mark(target, row):
    notes, authors = (ast.literal_eval(row[k]) for k in ("comments", "comments_source"))
    if len(notes) != len(authors):
        return 0
    count = 0
    for note, author in zip(notes, authors):
        if author != "human" or not isinstance(note, str):
            continue
        boxes = MARK.findall(note)
        if len(boxes) != 1:
            continue
        l, t, r, b = [float(v) for v in boxes[0].split(",")]
        if not (0 <= l < r <= 1 and 0 <= t < b <= 1 and (r-l)*(b-t) <= .5):
            continue
        x, y = np.arange(W), np.arange(H)
        dx = (np.minimum(x+1, W*r) - np.maximum(x, W*l)).clip(0)
        dy = (np.minimum(y+1, H*b) - np.maximum(y, H*t)).clip(0)
        area = dy[:, None] * dx
        unit = (area / area.sum().clip(1e-10)).astype("f")
        target[0] += unit
        for j, rule in enumerate(RULES, 1):
            if rule.search(note):
                target[j] += unit
        count += 1
    return count


def _labels(index):
    if tuple(critique.TERMS) != KINDS[1:-3]:
        raise ValueError("Changed topic order")
    count = np.zeros(N, dtype=int)
    total = np.zeros((N, 3))
    tasks = [set() for _ in range(N)]
    marks = np.zeros((N, len(KINDS), H, W), dtype="f")
    details = 0
    for i, row in _rows(critique.DATA, index, REVIEWS):
        points = np.array([float(row[name]) for name in RATING_FIELDS])
        if not ((points >= 1) & (points <= 10)).all():
            raise ValueError("Unexpected rating")
        total[i] += points
        count[i] += 1
        task = re.sub(r"[^\w]", "", unicodedata.normalize("NFKC", row["task"]).casefold())
        if task:
            tasks[i].add(task)
        details += _mark(marks[i], row)
    if count.sum() != 2455 or np.any(count < 1) or details != 5614:
        raise ValueError("Missing rating or human critique")
    mass = marks.sum((2, 3), keepdims=True)
    marks /= mass.clip(1e-7)
    if (not np.allclose(marks.sum((2, 3)), mass[:, :, 0, 0] > 0)
            or np.any(marks < 0) or np.count_nonzero(mass[:, 0]) != 822):
        raise ValueError("Unexpected critique distribution")
    return total / count[:, None], marks, tasks


def _groups(ids, index, tasks, folds):
    # Recompute appearance_mobile.regions only within development. Rebuild
    # tiny thumbnails from allowlisted originals, never from mixed chunks.
    names = [None] * N
    for i, row in _rows(LOCAL / "ui_details.csv", index, APPS):
        if names[i] is not None or not row["App Package Name"]:
            raise ValueError("Ambiguous app mapping")
        names[i] = row["App Package Name"]
    if None in names or len(set(names)) != 726:
        raise ValueError("Invalid app coverage")
    apps = np.unique(names, return_inverse=True)[1]
    raw = sha256()
    small = []
    for key in ids:
        image = (LOCAL / "rico" / f"{key}.jpg").read_bytes()
        raw.update(sha256(image).digest())
        with Image.open(BytesIO(image), formats=("JPEG",)) as frame:
            tiny = frame.convert("RGB").resize((12, 20), Image.Resampling.BILINEAR)
            small.append(np.asarray(tiny).reshape(-1))
    if raw.hexdigest() != FRAMES:
        raise ValueError("Different development images")
    a = np.stack(small).astype(float) / 255
    joined = squareform(pdist(a)) / np.sqrt(a.shape[1]) < .04
    joined |= apps[:, None] == apps[None, :]
    linked = {}
    for i, labels in enumerate(tasks):
        for label in labels:
            linked.setdefault(label, []).append(i)
    for row in linked.values():
        joined[np.ix_(row, row)] = True
    from scipy.sparse.csgraph import connected_components

    n, groups = connected_components(joined, directed=False)
    if n != 556 or sha256(groups.astype("<i4").tobytes()).hexdigest() != GROUPS:
        raise ValueError("Unexpected development groups")
    splitter = GroupKFold(5, shuffle=True, random_state=49057)
    for j, (train, check) in enumerate(splitter.split(groups, groups=groups)):
        if (not np.array_equal(np.flatnonzero(folds == j), check)
                or set(apps[train]) & set(apps[check])
                or set(groups[train]) & set(groups[check])):
            raise ValueError("Groups do not reproduce the development split")
    return groups, apps


def _features(ids):
    values = (np.empty((N, H, W, 24), dtype="f"), np.empty((N, H, W, 384), dtype="f2"))
    for start in range(0, N, 32):
        with np.load(LOCAL / "patch-topics" / f"patch-{start:04}.npz", allow_pickle=False) as block:
            sl = slice(start, start + 32)
            if block["encoder"].item() != ENCODER or not np.array_equal(ids[sl], block["keys"]):
                raise ValueError("Mismatched patch sources")
            for dest, name in zip(values, ("hand", "deep"), strict=True):
                x = block[name]
                if x.shape != dest[sl].shape or x.dtype != dest.dtype or not np.isfinite(x).all():
                    raise ValueError("Invalid numeric features")
                dest[sl] = x
    return values


def load() -> PanelData:
    """One row per screen, equal weight. Scores are on the original 1–10 scale."""
    ids, folds = _keys_and_folds()
    index = {k: i for i, k in enumerate(ids)}
    ratings, marks, tasks = _labels(index)
    groups, apps = _groups(ids, index, tasks, folds)
    return PanelData(ids, groups, apps, folds.astype(int), ratings, marks, _features(ids))
