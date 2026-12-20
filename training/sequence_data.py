"""Rebuild a numerical training corpus of UI elements, without text retention.

Use the public training split from Screen Annotation. The local application
mapping is the RICO metadata pinned in appearance_mobile.py. Application and
layout groups are removed as whole units when evaluating the learned grammar.
"""

from collections import Counter
from hashlib import sha256
from pathlib import Path
import csv
import re
from training.visual_encoder import LOCAL, np
from training.appearance_mobile import METADATA
from learning.layout.train import BOX, LEX
from sklearn.model_selection import GroupShuffleSplit

FILE = Path(__file__).resolve().parents[1] / ".local/screenai/train.csv"
DATA = "b72f4e217eefb4be19a7df3843faface942978d037b6505cd4a9a93d4aac1690"
OUT = LOCAL / "sequences"
CACHE = OUT / "mobile-layout-v1.npz"
TYPES = (
    "end",
    "TEXT",
    "PICTOGRAM",
    "LIST_ITEM",
    "BUTTON",
    "IMAGE",
    "LABEL",
    "TEXT_INPUT",
    "CHECKBOX",
    "RADIO_BUTTON",
    "SWITCH",
    "PAGER_INDICATOR",
    "MAP",
    "TOOLBAR",
)
QUANTA = 48
DIM = len(TYPES)
BLANK = DIM
CONTROL = tuple(LEX)
WIDTH = 5
# Limit the number of events visible at once, never the number of screens.
WINDOW = 64
END = (0, 0, 0, 0, 0)
LABEL = re.compile(r"\b(?:[A-Z_]{3,}|\d+)\b")


def numeric(row):
    entries = set()
    words = []
    for hit in BOX.finditer(row):
        kind, l, r, t, b = hit.groups()
        if kind not in TYPES[1:]:
            continue
        left, right, top, bottom = map(int, (l, r, t, b))
        if not (0 <= left < right <= 999 and 0 <= top < bottom <= 999):
            continue
        label = LABEL.sub(" ", row[hit.end(1) : hit.start(2)])
        if label.strip() and kind != "TOOLBAR":
            words.append(label)
        x0, x1, y0, y1 = [round(c * QUANTA / 999) for c in (left, right, top, bottom)]
        x0, y0 = min(x0, QUANTA - 1), min(y0, QUANTA - 1)
        x1, y1 = max(x1, x0 + 1), max(y1, y0 + 1)
        entries.add((TYPES.index(kind), x0, x1, y0, y1))

    # Canonical traversal never uses source order, package, or file name.
    def order(row):
        tag, l, r, t, b = row
        return t, l, -(b - t) * (r - l), tag, r, b

    events = tuple(sorted(entries, key=order))
    tokens = " . ".join(words)
    flags = tuple(int(bool(pattern.search(tokens))) for pattern in LEX.values())
    return events, flags


class Joined:
    def __init__(self, n):
        self.parent = list(range(n))

    def root(self, a):
        while self.parent[a] != a:
            self.parent[a] = self.parent[self.parent[a]]
            a = self.parent[a]
        return a

    def link(self, x, y):
        a, b = self.root(x), self.root(y)
        if a != b:
            self.parent[max(a, b)] = min(a, b)


def connected(apps, layouts):
    sets = Joined(len(apps))
    used = {}
    for i, (app, items) in enumerate(zip(apps, layouts)):
        for value in (app, items):
            if value in used:
                sets.link(i, used[value])
            else:
                used[value] = i
    return np.asarray([sets.root(i) for i in range(len(apps))])


def assign(groups):
    # Hold out two different application clusters. The final group is only
    # used after committing to one inference method and a model digest.
    idx = np.arange(len(groups))
    pre, held = next(GroupShuffleSplit(1, test_size=0.14, random_state=5617).split(idx, groups=groups))
    a, b = next(GroupShuffleSplit(1, test_size=0.16, random_state=90813).split(pre, groups=groups[pre]))
    order = (pre[a], pre[b], held)
    split = np.zeros(len(groups), np.int8)
    for j, ix in enumerate(order):
        split[ix] = j
        if j:
            assert not set(groups[ix]) & set(groups[split < j])
    return split


def build():
    path = LOCAL / "ui_details.csv"
    if (
        sha256(path.read_bytes()).hexdigest() != METADATA
        or sha256(FILE.read_bytes()).hexdigest() != DATA
    ):
        raise ValueError("Unexpected source data")
    with path.open(encoding="utf-8-sig", newline="") as f:
        packages = {r["UI Number"]: r["App Package Name"] for r in csv.DictReader(f)}
    records = []
    with FILE.open(encoding="utf-8-sig", newline="") as f:
        for row in csv.DictReader(f):
            events, flags = numeric(row["screen_annotation"])
            if len(events) < 3:
                continue
            app = packages[row["screen_id"]]
            if not app:
                raise ValueError("Missing source package")
            records.append((app, events, flags))
    apps, layouts, flags = zip(*records)
    groups = connected(apps, layouts)
    split = assign(groups)
    offsets = np.cumsum([0] + [len(row) + 1 for row in layouts])
    packed = np.asarray([t for row in layouts for t in (*row, END)], dtype=np.uint8)
    inputs = np.asarray(flags, dtype=np.uint8)
    print(
        "source rows",
        len(records),
        "independent groups",
        len(set(groups)),
        "largest",
        max(Counter(groups).values()),
        flush=True,
    )
    if max(Counter(groups).values()) > 0.10 * len(groups):
        raise ValueError("Large linked cluster would destabilize the study")
    for j in range(3):
        pick = np.flatnonzero(split == j)
        counts = np.diff(offsets)[pick] - 1
        print(
            "split",
            j,
            "screens",
            len(pick),
            "elements",
            counts.sum(),
            "packages",
            len({apps[i] for i in pick}),
            "layouts",
            len({layouts[i] for i in pick}),
            "groups",
            len(set(groups[pick])),
            "actions",
            int((inputs[pick].sum(axis=1) > 0).sum()),
            "long",
            int((counts >= WINDOW).sum()),
            flush=True,
        )
    OUT.mkdir(exist_ok=True)
    if CACHE.exists():
        raise ValueError("Cache already exists")
    np.savez_compressed(
        CACHE,
        offsets=offsets,
        tokens=packed,
        conditions=inputs,
        split=split,
        groups=groups,
        digest=DATA,
        metadata=METADATA,
        types=TYPES,
        control=CONTROL,
        grid=QUANTA,
    )


def read():
    with np.load(CACHE, allow_pickle=False) as ar:
        if (
            ar["digest"].item() != DATA
            or ar["metadata"].item() != METADATA
            or tuple(ar["types"]) != TYPES
            or tuple(ar["control"]) != CONTROL
            or ar["grid"].item() != QUANTA
        ):
            raise ValueError("Rebuild feature cache")
        tokens, offsets, conditions, split, groups = [
            ar[k] for k in ("tokens", "offsets", "conditions", "split", "groups")
        ]
    if tokens.shape != (offsets[-1], 5) or (tokens[:, 0] >= DIM).any():
        raise ValueError("Unexpected layout token")
    if (tokens[offsets[1:] - 1] != 0).any():
        raise ValueError("Missing EOS")
    return tokens, offsets, conditions, split, groups


if __name__ == "__main__":
    build()
