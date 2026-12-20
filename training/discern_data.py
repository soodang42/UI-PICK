"""CMU BIG Lab UIClip human split. No generation, network access, or raw asset export.

Experiment recreates the pair relation from the numeric source index only when
the caption and complementary polarity agree. The index, caption, filenames
and source are never used as visual features.
"""

from training import visual_encoder as v
from training.visual_encoder import LOCAL, Image, np
from training.web_appeal import features
from hashlib import sha256
from io import BytesIO
import argparse
import json

REVISION = "166cc0bb9d1620fa3f3553eb394cd28b9eef2be1"
ORIGIN = "https://huggingface.co/datasets/biglab/uiclip_human_data_hf/resolve/" + REVISION + "/data/"
PINS = {
    "train": "1422733dbed4e009a76ce4133e139db737bd691b51e08f195731a86c7d1ebe73",
    "validation": "1841f182e2a984a30e92a65f0116c12b9e0b2d510c45c165b742d9632f2d0620",
    "test": "a4c2400289ed7ccdc9971a5cf3dd3931b0d5f86e720d44cf1f1d074bfab214f1",
}
LOCK = LOCAL / "discern-locked.json"
DEFECTS = ("contrast", "alignment", "proximity", "repetition", "others")


def dataset(split):
    import pyarrow.parquet as parquet

    src = LOCAL / f"discern-{split}.parquet"
    digest = sha256()
    with src.open("rb") as f:
        for block in iter(lambda: f.read(1024 * 1024), b""):
            digest.update(block)
    if digest.hexdigest() != PINS[split]:
        raise ValueError("Unexpected UIClip archive")
    return parquet.ParquetFile(src)


def identity(path):
    number, asset = path.split("-", 1)
    if not number.isdigit() or not asset.startswith("images-"):
        raise ValueError("Unexpected asset identity")
    source = asset.split("-")[2] if asset.startswith("images-vins-") else "mixtral"
    return int(number), sha256(asset.encode()).hexdigest(), source


def annotated(split):
    if split == "test":
        frozen = (LOCAL / "ui-expert-read.json").exists()
        if not frozen and not (LOCK.exists() and json.loads(LOCK.read_bytes())["eligible"]):
            raise ValueError("Freeze the estimator first")
    table = dataset(split).read(columns=["image.path", "captions"]).to_pylist()
    data = {}
    for r in table:
        index, key, source = identity(r["image"]["path"])
        if index in data or len(r["captions"]) != 1:
            raise ValueError("Ambiguous annotation")
        parts = r["captions"][0].split(". ")
        if parts[0] != "ui screenshot":
            raise ValueError("Unexpected prefix")
        sign = {"poor design": -1, "well-designed": 1}.get(parts[1], 0)
        if not sign:
            continue
        defects = []
        start = 2
        while start < len(parts) and parts[start].startswith("bad "):
            defects.append(parts[start][4:])
            start += 1
        if not set(defects) <= set(DEFECTS):
            raise ValueError("Unknown issue")
        text = ". ".join(parts[start:]).strip().casefold()
        data[index] = (key, source, sign, sha256(text.encode()).hexdigest(), defects)
    pairs = []
    for i, (key, source, sign, task, _) in sorted(data.items()):
        if sign != 1:
            continue
        if i + 1 not in data:
            raise ValueError("No adjacent negative")
        other, oss, right, target, issues = data[i + 1]
        if right != -1 or task != target:
            raise ValueError("Mismatched comparison")
        pairs.append((key, other, source, oss, task, [k in issues for k in DEFECTS]))
    if len(pairs) * 2 != len(data):
        raise ValueError("Unpaired examples")
    return pairs


def source_images(split):
    seen = {}
    # Only open image bytes. The label table is a separate projection.
    for batch in dataset(split).iter_batches(columns=["image"], batch_size=12):
        for item in batch.to_pylist():
            img = item["image"]
            _, key, source = identity(img["path"])
            raw = img["bytes"]
            digest = sha256(raw).hexdigest()
            if key in seen:
                if seen[key] != digest:
                    raise ValueError("One stimulus id has different pixels")
                continue
            seen[key] = digest
            with Image.open(BytesIO(raw)) as src:
                if src.width * src.height > 24_000_000:
                    raise ValueError("Unexpected dimensions")
                yield key, source, src.convert("RGB")


def measure(im):
    rgb = np.asarray(im.resize((112, 196), Image.Resampling.LANCZOS))
    tiny = np.asarray(im.resize((12, 20), Image.Resampling.BILINEAR))
    return features(rgb), tiny


def measure_batch(net, batch):
    ids, sources, images = zip(*batch)
    hand, tiny = zip(*(measure(im) for im in images))
    deep = v.encode_batch(net, images, (196, 336))
    if not np.isfinite(deep).all() or not np.isfinite(hand).all():
        raise ValueError("Missing image features")
    return dict(key=ids, source=sources, tiny=tiny, hand=hand, deep=deep)


def offline(split):
    return LOCAL / f"discern-v1-{split}.npz"


def load(split):
    with np.load(offline(split), allow_pickle=False) as ar:
        if ar["archive"].item() != PINS[split] or ar["encoder"].item() != v.DIGEST:
            raise ValueError("Stale feature cache")
        return {k: ar[k] for k in ("key", "source", "tiny", "hand", "deep")}


def prepare():
    net = None
    for split in PINS:
        if offline(split).exists():
            print(split, len(load(split)["key"]), "unchanged")
            continue
        if net is None:
            net = v.engine()
        blocks = []
        batch = []
        for item in source_images(split):
            if (LOCAL / "STOP").exists():
                return
            batch.append(item)
            if len(batch) == 5:
                blocks.append(measure_batch(net, batch))
                batch = []
                if len(blocks) % 30 == 0:
                    print(split, len(blocks) * 5, flush=True)
        if batch:
            blocks.append(measure_batch(net, batch))
        complete = {k: np.concatenate([b[k] for b in blocks]) for k in blocks[0]}
        np.savez_compressed(offline(split), **complete, archive=PINS[split], encoder=v.DIGEST)
        print(split, len(complete["key"]), "image measurements", flush=True)


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("action", choices=["sources", "measure", "check"])
    action = parser.parse_args().action
    if action == "measure":
        prepare()
    elif action == "check":
        for name in ("train", "validation"):
            pairs = annotated(name)
            print(
                name, "directional", len(pairs), "same source", sum(a == b for _, _, a, b, *_ in pairs)
            )
    else:
        for name, digest in PINS.items():
            print(name, ORIGIN + name + "-00000-of-00001.parquet", digest)
