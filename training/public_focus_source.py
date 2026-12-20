"""Optional small, public object-annotation transfer study. No UI requests.

Uses only a fixed subset of Google Open Images' public validation split
for an unrelated placement task. This does not benchmark Open Images. Per-
image credits stay next to local numerical measurements. Never share pixels,
texts, author details, cache files or per-image annotations with a service.
"""

from training import focal_data as focal
from training.focal_data import np, digest, stop, base, encoder
from training.sequence_fit import torch
from collections import defaultdict, Counter
from hashlib import sha256
from concurrent.futures import ThreadPoolExecutor
from urllib.request import build_opener, HTTPRedirectHandler, Request
from urllib.error import HTTPError, URLError
from PIL import Image
from time import monotonic
import re
import io
import csv
import json
import argparse

ROOT = encoder.LOCAL / "open-images"
CACHE = ROOT / "measures-v1"
FILES = {
    "boxes.csv": "d8bbd59410af14835d7733165a7bb8a3f0213981b22dd5077b0b9f7878991ff2",
    "licence.csv": "ed93a0e121fe345effdfc7359b848dbc64a1ff6778c8c73563157cb500b33a17",
    "names.csv": "2fa47fb1b87e71c90b9fbee2dc1184eb8c59601bb811ea4424b200653cedff8e",
}
ATTRIBUTION = "https://creativecommons.org/licenses/by/2.0/"
HOST = "https://open-images-dataset.s3.amazonaws.com/validation/"
GIB = 1024**3
LIMIT = 1280
MAX_BYTES = 512 * 1024
# Keep neutral objects, animals, food and plants. No OCR, person, portrait,
# biometric, address, medical or other sensitive classes are requested.
FAMILIES = (
    "Dog|Cat|Rabbit|Squirrel|Fox|Mammal|Monkey|Lizard|Frog|Snake|Turtle|Otter|Bear|Elephant|Horse|Lion|Cattle|Sheep|Zebra|Tiger|Giraffe|Mouse|Red panda|Bat|Camel|Panda|Panda bear|Kangaroo|Leopard|Jaguar|Rodent|Carnivore",
    "Airplane|Helicopter|Aircraft|Boat|Sailboat|Train|Canoe|Ship|Submarine",
    "Food|Pasta|Salad|Dessert|Baked goods|Vegetable|Snack|Bread|Cake|Doughnut|Cookie|Hot dog|Ice cream|Pizza|Sandwich|Sushi|Seafood|Candy|Fruit|Cheese|Muffin|Pancake|Waffle|Lemon|Orange|Banana|Mango|Strawberry|Grape|Apple|Pineapple|Peach|Watermelon|Pear|Cucumber|Pumpkin|Carrot|Broccoli|Tomato|Coffee|Croissant|Honeycomb",
    "Fish|Marine invertebrates|Crab|Snail|Rays and skates|Shrimp|Seashell|Sea turtle|Jellyfish|Starfish|Shark|Dolphin|Lobster|Whale|Octopus|Goldfish|Seahorse",
    "Flower|Tree|Plant|Tree house|Rose|Sunflower|Mushroom|Houseplant|Palm tree|Water lily|Maple|Willow",
    "Guitar|Handbag|Office supplies|Box|Toy|Pen|Headphones|Door handle|Clock|Bag|Musical instrument|Bottle|Vase|Mug|Teapot|Violin|Backpack|Pencil|Drum|Saxophone|Hat|Teacup|Pillow|Bowl|Ball|Umbrella|Kite|Luggage and bags|Dice|Coffee cup|Pottery|Tableware|Balloon|Sunglasses|Skateboard|Teddy bear|Scissors|Flashlight|Flowerpot|Candle|Toothbrush|Spoon|Piano|Keyboard (musical)|Boot|Shoe|Footwear|Trumpet|Flute|Watch|Sandal",
    "Insect|Beetle|Butterfly|Bee|Moths and butterflies|Dragonfly|Ladybug|Spider|Worm|Ant|Fly|Caterpillar|Centipede|Grasshopper",
    "Bird|Parrot|Raven|Sparrow|Blue jay|Owl|Duck|Swan|Goose|Falcon|Eagle|Kingfisher|Hummingbird|Penguin|Magpie|Turkey|Woodpecker|Chicken|Canary|Ostrich",
    "Camera|Binoculars|Tripod|Telescope|Microscope|Computer mouse|Printer|Digital camera|Projector|Remote control|Radio|Hair dryer",
)
CODE = {name: i for i, row in enumerate(FAMILIES) for name in row.split("|")}


def plan():
    if any(digest(ROOT / f) != v for f, v in FILES.items()):
        raise ValueError("Use pinned public annotation files")
    with (ROOT / "names.csv").open(encoding="utf-8") as f:
        names = dict(csv.reader(f))
    with (ROOT / "licence.csv").open(encoding="utf-8") as f:
        credits = {
            r["ImageID"]: r
            for r in csv.DictReader(f)
            if r["Rotation"] == "0.0"
            and r["Subset"] == "validation"
            and r["License"] == ATTRIBUTION
            and r["Author"]
            and r["AuthorProfileURL"]
            and r["OriginalLandingURL"]
            and re.fullmatch("[0-9a-f]{16}", r["ImageID"])
        }
    grouped = defaultdict(list)
    with (ROOT / "boxes.csv").open(encoding="utf-8") as f:
        for r in csv.DictReader(f):
            if r["ImageID"] in credits:
                grouped[r["ImageID"]].append(r)
    choices = defaultdict(list)
    for idx, rows in grouped.items():
        if len(rows) != 1:
            continue
        r = rows[0]
        family = CODE.get(names.get(r["LabelName"]))
        if family is None or r["Confidence"] != "1":
            continue
        if any(
            r[key] != "0"
            for key in ("IsTruncated", "IsOccluded", "IsInside", "IsGroupOf", "IsDepiction")
        ):
            continue
        box = [float(r[key]) for key in ("XMin", "YMin", "XMax", "YMax")]
        l, t, a, b = box
        if not (0 <= l < a <= 1 and 0 <= t < b <= 1 and 0.035 < (a - l) * (b - t) < 0.84):
            continue
        item = credits[idx]
        choices[family].append(
            dict(
                idx=idx,
                family=family,
                box=box,
                label=names[r["LabelName"]],
                credit={
                    k: item[k]
                    for k in ("Author", "Title", "AuthorProfileURL", "License", "OriginalLandingURL")
                },
            )
        )
    # Prioritize coverage across object groups. Never use the same credit URL
    # for more than one training or assessment observation.
    for v in choices.values():
        v.sort(key=lambda row: sha256(("subjects1" + row["idx"]).encode()).digest())
    out = []
    seen = set()
    while any(choices.values()) and len(out) < LIMIT:
        for group in sorted(choices):
            while choices[group]:
                item = choices[group].pop()
                who = item["credit"]["AuthorProfileURL"]
                if who not in seen:
                    out.append(item)
                    seen.add(who)
                    break
            if len(out) == LIMIT:
                break
    return out


class RejectRedirect(HTTPRedirectHandler):
    def redirect_request(self, *args):
        raise ValueError("Only official image host permitted")


def receive(row):
    stop()
    key = row["idx"]
    if not re.fullmatch("[0-9a-f]{16}", key) or row["credit"]["License"] != ATTRIBUTION:
        raise ValueError("Invalid key")
    try:
        req = Request(HOST + key + ".jpg")
        with build_opener(RejectRedirect()).open(req, timeout=12) as response:
            if response.status != 200 or response.headers.get_content_type() != "image/jpeg":
                raise ValueError("Unexpected server response")
            if int(response.headers.get("Content-Length", 0)) > MAX_BYTES:
                return "oversize"
            raw = response.read(MAX_BYTES + 1)
    except HTTPError as exc:
        if exc.code == 404:
            return "missing"
        raise
    except (TimeoutError, URLError, ConnectionResetError):
        return "connection"
    if len(raw) > MAX_BYTES:
        return "oversize"
    if not raw.startswith(b"\xff\xd8"):
        raise ValueError("Unexpected body")
    with Image.open(io.BytesIO(raw), formats=("JPEG",)) as pic:
        if min(pic.size) < 96 or max(pic.size) > 2048:
            return "size"
        x = torch.from_numpy(np.asarray(pic.convert("RGB")).copy()).permute(2, 0, 1)[None].float()

    # Only numerical model inputs. No original JPEG or rendered version saved.
    def scale(n):
        return (
            torch.nn.functional.interpolate(
                x, (n, n), mode="bilinear", align_corners=False, antialias=True
            )[0]
            .round()
            .clamp(0, 255)
            .to(torch.uint8)
            .permute(1, 2, 0)
            .numpy()
        )

    return scale(32), scale(224), len(raw), sha256(raw).hexdigest()


def asset_hash(row):
    return sha256(json.dumps(row, sort_keys=True).encode()).hexdigest()


def load(path, rows):
    with np.load(path, allow_pickle=False) as f:
        if (
            f["source"].item() != asset_hash(rows)
            or f["encoder"].item() != encoder.DIGEST
            or f["method"].item() != digest(__file__)
        ):
            raise ValueError("Rebuild using consistent provenance")
        return {k: f[k] for k in ("x", "patch", "rect", "category", "size", "indices")}


def groups(rows):
    for i in range(0, len(rows), 32):
        yield CACHE / f"tile-{i:04}.npz", rows[i : i + 32]


def collect(rows, limit):
    start = monotonic()
    torch.set_num_threads(1)
    CACHE.mkdir(parents=True, exist_ok=True)
    # Keep provenance local, separate from per-measurement tensors.
    pin = asset_hash(rows)
    meta = CACHE / "sources.json"
    if meta.exists() and asset_hash(json.loads(meta.read_bytes())) != pin:
        raise ValueError("Changed subset")
    if not meta.exists():
        base.write(rows, meta)
    total = amount = 0
    failures = Counter()
    with ThreadPoolExecutor(max_workers=4) as workers:
        for j, (path, items) in enumerate(groups(rows)):
            if j >= limit:
                break
            stop()
            if not path.exists():
                rgb = []
                teacher = []
                slots = []
                sizes = []
                digests = []
                for idx, v in enumerate(workers.map(receive, items)):
                    stop()
                    if isinstance(v, str):
                        failures[v] += 1
                    else:
                        mini, large, n, checksum = v
                        rgb.append(mini)
                        teacher.append(large)
                        slots.append(idx)
                        sizes.append(n)
                        digests.append(checksum)
                if not slots or failures["connection"] > 3:
                    raise RuntimeError("Unreliable connection, stop")
                tmp = path.with_suffix(".tmp")
                with tmp.open("wb") as file:
                    np.savez_compressed(
                        file,
                        x=np.stack(rgb),
                        patch=focal.transfer(teacher).astype(np.float16),
                        rect=np.asarray([items[i]["box"] for i in slots]),
                        category=np.asarray([items[i]["family"] for i in slots]),
                        method=digest(__file__),
                        indices=np.asarray(slots),
                        size=np.asarray(sizes),
                        sha=np.asarray(digests),
                        source=asset_hash(items),
                        encoder=encoder.DIGEST,
                    )
                tmp.replace(path)
            arrays = load(path, items)
            total += len(arrays["x"])
            amount += arrays["size"].sum()
            print(
                "batch",
                j + 1,
                "images",
                total,
                "MiB",
                round(amount / 1048576, 2),
                "seconds",
                round(monotonic() - start, 1),
                dict(failures),
                flush=True,
            )


if __name__ == "__main__":
    p = argparse.ArgumentParser()
    p.add_argument("--chunks", type=int, choices=range(41), default=0)
    args = p.parse_args()
    with base.awake(True):
        rows = plan()
        print(
            "planned",
            len(rows),
            "families",
            Counter(i["family"] for i in rows),
            "labels",
            len(set(i["label"] for i in rows)),
            flush=True,
        )
        if args.chunks:
            collect(rows, args.chunks)
