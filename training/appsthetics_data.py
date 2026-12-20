"""Offline-only Appsthetics3 study with ratings from ten volunteers.

Lima, A. L. S. and Gresse von Wangenheim, C. (2022), GQS/INCoD/INE/UFSC
https://gqs.ufsc.br/visual-aesthetics-of-app-inventor-app-screenshots-dataset-v2-0/
CC BY-NC-SA 4.0. Keep data, representations and weights out of distribution.
No screenshot, raw stem, program name or personal vote in our reports.
"""

from training import visual_encoder as vision
from training.visual_encoder import LOCAL, Image, np
from training.night_train import awake
from training.sequence_data import Joined
from hashlib import sha256
from sklearn.model_selection import GroupKFold
from zipfile import ZipFile
from pathlib import Path
import io
import csv
import time
import json

ROOT = LOCAL / "appsthetics"
ARCHIVE = ROOT / "Appsthetics3.zip"
DIGEST = "4702c7cee59c76afd81748ddd7f318729438971cb61d5c141b8d737e00f5d4ce"
PIXELS = ROOT / "visual-v1.npz"
INPUT = ROOT / "groups-v1.npz"
LOCK = ROOT / "precommit-v1.json"
PARTS = ("labels3_.csv", "test3.csv", "confusing3.csv")
SIZE = (196, 336)


def check_stop():
    if (LOCAL / "STOP").is_file() or (ROOT / "STOP").is_file():
        raise InterruptedError("Paused")


def digest(path):
    h = sha256()
    with path.open("rb") as f:
        for v in iter(lambda: f.read(1 << 20), b""):
            h.update(v)
    return h.hexdigest()


def save(path, **items):
    tmp = path.with_suffix(".tmp")
    with tmp.open("wb") as f:
        np.savez_compressed(f, **items)
    tmp.replace(path)


def read_records(z):
    evidence = {}
    for part, name in enumerate(PARTS):
        for r in csv.DictReader(io.StringIO(z.read(name).decode("utf-8-sig"))):
            key = r["gui"]
            v = float(r["label"])
            if key in evidence or not 0 <= v <= 1:
                raise ValueError("Invalid rating")
            evidence[key] = (part, v)
    # The published collection lists PNGs. Ignore five same-stem JPEG copies.
    paths = {Path(s).stem: s for s in z.namelist() if s.endswith(".png")}
    if len(paths) != 819 or len(evidence) != 819 or len(set(evidence) - set(paths)) != 1:
        raise ValueError("Different archive")
    if any(p not in paths and item[0] != 2 for p, item in evidence.items()):
        raise ValueError("Missing non-ambiguous image")
    # 32 of the 818 matched entries contain only 122-byte link placeholders.
    # Never resolve a reference found in the archive or infer the missing label.
    usable = [
        (k, paths[k], *v)
        for k, v in evidence.items()
        if k in paths and z.getinfo(paths[k]).file_size != 122
    ]
    if len(usable) != 786:
        raise ValueError("Archive coverage changed")
    return usable


def picture(z, path):
    data = z.read(path)
    if len(data) > 4_000_000:
        raise ValueError("Unexpected payload size")
    with Image.open(io.BytesIO(data), formats=["PNG"]) as src:
        if src.width * src.height > 12_000_000:
            raise ValueError("Unexpected raster size")
        img = src.convert("RGBA")
        bg = Image.new("RGB", src.size, "white")
        bg.paste(img, mask=img.getchannel("A"))
        return bg


def features(z, rows):
    if PIXELS.exists():
        with np.load(PIXELS, allow_pickle=False) as v:
            if v["archive"].item() != DIGEST or v["encoder"].item() != vision.DIGEST:
                raise ValueError("Wrong features")
            return v["dino"], v["thumb"]
    start = time.monotonic()
    model = vision.engine()
    latent = []
    reduced = []
    for i in range(0, len(rows), 12):
        check_stop()
        images = [picture(z, r[1]) for r in rows[i : i + 12]]
        latent.append(vision.encode_batch(model, images, size=SIZE))
        reduced.extend(np.asarray(image.resize((32, 56), Image.Resampling.BOX)) for image in images)
        if i % 120 == 0:
            print("rating features", i, len(rows), round(time.monotonic() - start, 1), flush=True)
    dino = np.concatenate(latent)
    thumb = np.stack(reduced)
    if dino.shape != (len(rows), 5, 384) or not np.isfinite(dino).all():
        raise ValueError("Bad feature")
    save(PIXELS, archive=DIGEST, encoder=vision.DIGEST, dino=dino, thumb=thumb)
    return dino, thumb


def groups(keys, dino, thumb):
    """Conservative connected groups by shared file prefix or visual similarity.

    The archive has no reliable identifiers for all apps. These proxies can
    miss siblings. Joining too much shrinks support, which is reported.
    """
    n = len(keys)
    joined = Joined(n)
    packages = {}
    for index, k in enumerate(keys):
        root = k.split("_", 1)[0]
        if root in packages:
            joined.link(packages[root], index)
        else:
            packages[root] = index
    x = dino[:, 0]
    x = x / np.linalg.norm(x, axis=1, keepdims=True).clip(1e-7)
    sims = x @ x.T
    # Confirm visual closeness along a second axis on low-resolution raw RGB.
    scaled = thumb.reshape(n, -1).astype(np.float32) / 255.0
    for i in range(1, n):
        check_stop()
        dist = np.abs(scaled[:i] - scaled[i]).mean(1)
        for j in np.flatnonzero(
            (dist <= 0.014) | (sims[i, :i] >= 0.968) | ((sims[i, :i] > 0.93) & (dist <= 0.055))
        ):
            joined.link(i, j)
    return np.asarray([joined.root(i) for i in range(n)])


def blocks(parts, cluster):
    # Protected test families take precedence; never put related examples in
    # training or overwrite original split membership. Confusing items stay out.
    index = (parts == 0) & ~np.isin(cluster, cluster[parts == 1])
    valid = np.flatnonzero(index)
    fold = np.full(len(parts), -1)
    for k, (_, ix) in enumerate(GroupKFold(n_splits=5).split(valid, groups=cluster[valid])):
        fold[valid[ix]] = k
    if np.intersect1d(cluster[fold >= 0], cluster[parts == 1]).size:
        raise ValueError("Holdout contamination")
    return fold


def release(source):
    with np.load(source, allow_pickle=False) as f:
        if f["origin"].item() != DIGEST or f["visual"].item() != digest(PIXELS):
            raise ValueError("Files changed")
        return tuple(f[k] for k in ("part", "fold", "groups", "stratum"))


def labels(final=False):
    if final and not LOCK.is_file():
        raise PermissionError("Reserved ratings")
    if digest(ARCHIVE) != DIGEST:
        raise ValueError("Changed archive")
    part, fold, _, _ = release(INPUT)
    mask = part == 1 if final else fold >= 0
    with ZipFile(ARCHIVE) as z:
        rows = read_records(z)
    if not np.array_equal(part, [r[2] for r in rows]):
        raise ValueError("Index mismatch")
    return np.asarray([r[3] for r in rows])[mask]


def build():
    if digest(ARCHIVE) != DIGEST:
        raise ValueError("Unexpected source archive")
    with ZipFile(ARCHIVE) as z:
        rows = read_records(z)
        dino, thumb = features(z, rows)
    keys = [r[0] for r in rows]
    parts = np.array([r[2] for r in rows])
    # Estimate source variation separately. Filenames are never model features.
    stratum = np.array([int(k.lower().startswith("tela")) for k in keys])
    cluster = groups(keys, dino, thumb)
    fold = blocks(parts, cluster)
    if INPUT.exists():
        if not all(
            np.array_equal(a, b) for a, b in zip(release(INPUT), (parts, fold, cluster, stratum))
        ):
            raise ValueError("Grouping changed")
    else:
        save(
            INPUT,
            part=parts,
            fold=fold,
            groups=cluster,
            stratum=stratum,
            origin=DIGEST,
            visual=digest(PIXELS),
        )
    report = {}
    for k, mask in {
        "learn": fold >= 0,
        "test": parts == 1,
        "unclear": parts == 2,
        "quarantine": (parts == 0) & (fold < 0),
    }.items():
        report[k] = dict(
            n=int(mask.sum()),
            groups=len(np.unique(cluster[mask])),
            strata=np.bincount(stratum[mask]).tolist(),
        )
    print(json.dumps(report), flush=True)


if __name__ == "__main__":
    with awake(True):
        build()
