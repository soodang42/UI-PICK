"""Study whether design conventions can be recognized on a different screen.

Use a package only to choose related screens and evaluation groups. There are
no package names, text, labels beyond element type, or screenshot pixels in
network inputs. Remove duplicate layouts even when their packages differ.
"""

from training import sequence_data as data
from training.sequence_data import np, sha256, csv
from training.placement_data import SOURCES, DIRECTORY
from collections import Counter

OUT = data.OUT / "companion-v1"
CAP = 96


def stamp():
    return sha256(
        (data.METADATA + str(data.TYPES) + str(data.QUANTA) + "".join(SOURCES.values())).encode()
    ).hexdigest()


def write():
    OUT.mkdir(exist_ok=True, parents=True)
    meta = data.LOCAL / "ui_details.csv"
    if sha256(meta.read_bytes()).hexdigest() != data.METADATA:
        raise ValueError("Incorrect metadata")
    with meta.open(encoding="utf-8-sig", newline="") as f:
        apps = {r["UI Number"]: r["App Package Name"] for r in csv.DictReader(f)}
    seen = set()
    identifiers = {}
    earlier = set()
    for part, digest in SOURCES.items():
        path = DIRECTORY / (part + ".csv")
        if sha256(path.read_bytes()).hexdigest() != digest:
            raise ValueError("Incorrect source")
        items = []
        rejected = 0
        observed = set()
        with path.open(encoding="utf-8-sig", newline="") as f:
            for row in csv.DictReader(f):
                app = apps[row["screen_id"]]
                if not app or app in earlier:
                    raise ValueError("Cross-source app")
                observed.add(app)
                boxes, _ = data.numeric(row["screen_annotation"])
                if not 3 <= len(boxes) <= CAP or tuple(boxes) in seen:
                    rejected += 1
                    continue
                seen.add(tuple(boxes))
                items.append((identifiers.setdefault(app, len(identifiers)), boxes))
        earlier.update(observed)
        count = Counter(r[0] for r in items)
        used = [(i, q) for i, q in items if count[i] >= 2]
        x = np.zeros((len(used), CAP, 5), dtype=np.uint8)
        codes = np.empty(len(used), dtype=np.int64)
        for i, (c, q) in enumerate(used):
            x[i, : len(q)] = q
            codes[i] = c
        print(
            part,
            len(used),
            "packages",
            len(set(codes)),
            "invalid or duplicate",
            rejected,
            "singleton",
            len(items) - len(used),
            "max",
            (x[:, :, 0] != 0).sum(1).max(),
            flush=True,
        )
        output = OUT / (part + ".npz")
        if output.exists():
            old, old_ids = read(part, metadata_only=False, creating=True)
            if not np.array_equal(old, x) or not np.array_equal(old_ids, codes):
                raise ValueError("Data already exists with different ordering")
        else:
            np.savez_compressed(output, rows=x, id=codes, source=stamp())


def read(part, metadata_only=False, creating=False):
    if part not in SOURCES:
        raise ValueError("Unrecognized split")
    if part == "test" and not creating and not (OUT / "freeze.json").exists():
        raise ValueError("Reserved for confirmed run")
    with np.load(OUT / (part + ".npz"), allow_pickle=False) as f:
        if f["source"].item() != stamp():
            raise ValueError("Source mismatch")
        if metadata_only:
            return f["id"]
        x = f["rows"]
        ids = f["id"]
    n = (x[:, :, 0] != 0).sum(1)
    if len(ids) != len(x) or min(Counter(ids).values()) < 2 or n.min() < 3 or n.max() > CAP:
        raise ValueError("Inconsistent labels or support")
    return x, ids


def bags(classes):
    codes = np.unique(classes)
    order = np.argsort(classes, kind="stable")
    return codes, np.split(order, np.flatnonzero(np.diff(classes[order])) + 1)


def batches(labels, seed, batch):
    # Distinct apps per batch. Draw a different positive on each visit.
    rng = np.random.default_rng(seed)
    codes, groups = bags(labels)
    for i in range(2):
        pairs = [rng.choice(groups[k], 2, replace=False) for k in rng.permutation(len(codes))]
        for j in range(0, len(pairs) - 1, batch):
            yield np.array(pairs[j : j + batch]).T


if __name__ == "__main__":
    write()
