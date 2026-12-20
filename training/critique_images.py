"""Numerical UIClip measurements for RICO train/dev, without rating access."""

from training import interface_features as vf
from training import appearance_mobile as phone
from training.visual_encoder import LOCAL, Image, np
from hashlib import sha256
import json

DIRECTORY = LOCAL / "tag-blocks"


def split():
    _, _, g, apps, tr, te = phone.input_features()
    assert not set(g[tr]) & set(g[te])
    assert not set(apps[tr]) & set(apps[te])
    return np.array(phone.ordered_ids())[tr], g[tr]


def chunks(ids):
    for lo in range(0, len(ids), 48):
        yield ids[lo : lo + 48], DIRECTORY / f"part-{lo:04}.npz"


def capture():
    DIRECTORY.mkdir(exist_ok=True)
    ids, _ = split()
    model = None
    catalog = json.loads(phone.rico.MANIFEST.read_bytes())
    for keys, dest in chunks(ids):
        if dest.exists():
            continue
        if model is None:
            model, lex = vf.frozen()
        outputs = []
        for start in range(0, len(keys), 12):
            if (LOCAL / "STOP").exists():
                return
            images = []
            for k in keys[start : start + 12]:
                p = phone.rico.CACHE / f"{k}.jpg"
                if sha256(p.read_bytes()).hexdigest() != catalog[str(k)]["hash"]:
                    raise ValueError("Inconsistent stimulus")
                with Image.open(p) as src:
                    images.append(src.convert("RGB"))
            outputs.append(vf.encode(model, images))
        main, loc, regions = (np.concatenate(z) for z in zip(*outputs))
        np.savez_compressed(dest, keys=keys, main=main, loc=loc, regions=regions, encoder=vf.WEIGHTS)
        print("measured", dest.name, len(keys), flush=True)


def read():
    ids, g = split()
    data = []
    for keys, dest in chunks(ids):
        with np.load(dest, allow_pickle=False) as row:
            if not np.array_equal(keys, row["keys"]) or row["encoder"].item() != vf.WEIGHTS:
                raise ValueError("Data mismatch")
            data.append((row["main"], row["loc"], row["regions"]))
    return ids, g, tuple(np.concatenate(z) for z in zip(*data))


if __name__ == "__main__":
    capture()
