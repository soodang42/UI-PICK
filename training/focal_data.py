"""Local, numerical supervision of subject retention in commissioned art.

Use only established local source sheets. All source variants, compressed
copies and positions stay together. No uploaded images or human ratings.
"""

from training import sequence_fit as base, photo_space as source, visual_encoder as encoder
from training.sequence_fit import np
from pathlib import Path
from hashlib import sha256
import subprocess
import argparse
import json


ROOT = encoder.LOCAL / "focal-v1"
SPLIT = {
    "train": ("sea", "sport", "daily"),
    "dev": ("after", "recheck"),
    "check": ("birds", "ice", "loft", "stamps"),
}
PIN = {
    "after": "3bc48baf09bd620ee4156b6f2a4cba8b46a7ee412cd5da8e5218228a0159eee5",
    "recheck": "9b41cf1cbe7dde957bddf4189748ea6af75a785e1c303779dc18034b6cc21c5b",
    "birds": "7c2998c2a0a4b2b50c7a3f1f8900d803a1e2432db6d409e803dd3ffd837c0ed3",
    "stamps": "831a39cd6c0da350d58904101b4db31ae9bcc1fb16f8d3ea8fb590b7a007f197",
    "ice": "41c6e4fc8b691c3562b72e78e1afa67f77368aaddf2c1af3e4502dcbc6723ddc",
    "loft": "bcdf03d3eca9f60a0e48091de1640dbc870c283f5c476bcd4bfa8c9c7fb0546b",
}
FREEZE = ROOT / "lock.json"
WIDTH = 16
TARGET = 96


def digest(file):
    return sha256(Path(file).read_bytes()).hexdigest()


def stop():
    if (encoder.LOCAL / "STOP").exists() or (ROOT / "STOP").exists():
        raise SystemExit("Stopped")


def labels(group):
    if group in source.TRAIN:
        return [source.TRAIN[group]] * 2
    if group == "recheck":
        return [source.HELD_OUT] * 2
    if group not in PIN:
        raise ValueError(group)
    return [
        json.loads((encoder.LOCAL / f"focal-anns-{j}.json").read_text(encoding="utf-8-sig"))[group]
        for j in ("a", "b")
    ]


def mark(ellipses):
    y, x = (np.mgrid[:TARGET, :TARGET] + 0.5) * (100 / TARGET)
    z = np.zeros((TARGET, TARGET), bool)
    for cx, cy, rx, ry in ellipses:
        if not (0 <= cx <= 100 and 0 <= cy <= 100 and 0 < rx <= 100 and 0 < ry <= 100):
            raise ValueError("Invalid mask")
        z |= ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1
    return z


def signature(part):
    if part == "check" and (not FREEZE.is_file() or not json.loads(FREEZE.read_bytes())["eligible"]):
        raise ValueError("No research decision")
    v = encoder.ROOT
    sources = [
        Path(__file__),
        Path(source.__file__),
        v / "training/focal_pixels.mjs",
        v / "src/composed/ProjectArt.ts",
    ]
    record = {str(p.name): digest(p) for p in sources}
    for name in SPLIT[part]:
        if name in PIN:
            p = v / ".local/glass" / ("plate-" + name) / "sheet.jpg"
            if digest(p) != PIN[name]:
                raise ValueError("Unexpected sheet")
        else:
            p = v / "src/media" / (name + ".webp")
        record[name] = (digest(p), labels(name))
    if part == "train":
        record["teacher"] = encoder.DIGEST
    return sha256(json.dumps(record, sort_keys=True).encode()).hexdigest()


def transfer(batch):
    # Training-only patch features. No encoder or visual features of a
    # development or confirmation case are used as supervision.
    session = encoder.engine()
    chunks = []
    for start in range(0, len(batch), 8):
        stop()
        z = np.stack(batch[start : start + 8]).astype("f") / 255
        z = (z - [0.485, 0.456, 0.406]) / [0.229, 0.224, 0.225]
        tokens = session.run(None, {"pixel_values": z.transpose(0, 3, 1, 2).astype("f")})[0][:, 1:]
        chunks.append(tokens.reshape(-1, WIDTH, WIDTH, 384))
    return np.concatenate(chunks)


def path(part):
    return ROOT / f"{part}.npz"


def load(part):
    stamp = signature(part)
    with np.load(path(part), allow_pickle=False) as z:
        if stamp != z["signature"].item():
            raise ValueError("Cache mismatch")
        return {k: z[k] for k in z.files if k != "signature"}


def collect(part):
    ROOT.mkdir(exist_ok=True, parents=True)
    stamp = signature(part)
    stop()
    if path(part).exists():
        load(part)
        return
    run = subprocess.run(
        ["node", "training/focal_pixels.mjs", part],
        cwd=encoder.ROOT,
        stdout=subprocess.PIPE,
        check=True,
        timeout=150,
    )
    stream = memoryview(run.stdout)

    def take(side):
        nonlocal stream
        n = side * side * 4
        arr = np.frombuffer(stream[:n], dtype=np.uint8).reshape(side, side, 4)
        stream = stream[n:]
        if np.any(arr[..., 3] != 255):
            raise ValueError("Unexpected alpha")
        return arr[:, :, :3]

    bodies = []
    small = []
    masks = []
    tags = []
    for i, name in enumerate(SPLIT[part]):
        la, lb = labels(name)
        if len(la) != len(lb) or len(la) != (16 if name == "daily" else 9):
            raise ValueError("Bad tile count")
        for a, b in zip(la, lb, strict=True):
            small.append(take(32))
            if part == "train":
                bodies.append(take(224))
            masks.append([mark(a), mark(b)])
            tags.append(i)
    if stream:
        raise ValueError("Unexpected extra bytes")
    roi = np.asarray(masks)
    copy = np.asarray(small)
    if len(np.unique(copy, axis=0)) != len(tags):
        raise ValueError("Repeated tile")
    inputs = dict(x=copy, roi=roi, group=np.asarray(tags), signature=stamp)
    if bodies:
        inputs["tokens"] = transfer(bodies)
    tmp = path(part).with_suffix(".tmp")
    with tmp.open("wb") as f:
        np.savez_compressed(f, **inputs)
    tmp.replace(path(part))
    print(
        part,
        copy.shape,
        "regions",
        roi.any((2, 3)).sum(0),
        "independent sheets",
        len(set(tags)),
        flush=True,
    )


if __name__ == "__main__":
    p = argparse.ArgumentParser()
    p.add_argument("part", choices=tuple(SPLIT))
    with base.awake(True):
        collect(p.parse_args().part)
