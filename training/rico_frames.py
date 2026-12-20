"""Opt-in cache of matching public RICO screenshots for UICrit research.

No uploaded data, credentials or derivatives served. The catalog and files are
restricted to Voxel51/rico at a pinned dataset commit from the data card.
"""

import argparse
import csv
from hashlib import sha256
import json
from pathlib import Path
import re
import time
from urllib.error import HTTPError
from urllib.request import urlopen

ROOT = Path(__file__).resolve().parents[1]
LABELS = ROOT / ".local/aesthetics/uicrit_public.csv"
CACHE = ROOT / ".local/night-1221/rico"
MANIFEST = CACHE / "index.json"
VERSION = "a675f84fbb93e23e1a74681638951c8efe18c0eb"
API = "https://huggingface.co/api/datasets/Voxel51/rico/tree/" + VERSION + "/data"
FILES = "https://huggingface.co/datasets/Voxel51/rico/resolve/" + VERSION + "/"
HASH = "148646535e0dc5c89a6bac44e050a60e209a258f638e90f4578724f77882d8ce"


def ids():
    if sha256(LABELS.read_bytes()).hexdigest() != HASH:
        raise ValueError("Use pinned ratings")
    with LABELS.open(encoding="utf8", newline="") as f:
        target = {int(r["rico_id"]) for r in csv.DictReader(f)}
    assert len(target) == 1000
    return target


def fetch(url, limit):
    for attempt in range(4):
        try:
            with urlopen(url, timeout=55) as response:
                body = response.read(limit + 1)
                if len(body) > limit:
                    raise ValueError("Rejected oversize file")
                return body, response.headers.get("Link", "")
        except HTTPError as exc:
            if exc.code not in (429, 500, 502, 503, 504) or attempt == 3:
                raise RuntimeError(f"Public dataset HTTP {exc.code}") from None
            time.sleep(max(60 * 2**attempt, int(exc.headers.get("Retry-After") or 0)))
        except OSError:
            if attempt == 3:
                raise RuntimeError("Network error") from None
            time.sleep(8 * (attempt + 1))


def catalog(target=None, destination=MANIFEST):
    destination.parent.mkdir(parents=True, exist_ok=True)
    if target is None:
        target = ids()
    found = {}
    dirs = json.loads(fetch(API + "?limit=1000", 2000000)[0])
    if not 1 <= len(dirs) <= 100:
        raise ValueError("Unexpected directory count")
    for item in dirs:
        name = item["path"]
        if not re.fullmatch("data/data_[0-9]+", name):
            raise ValueError("Unexpected path")
        url = API + name[4:] + "?limit=1000"
        for page in range(5):
            raw, link = fetch(url, 2000000)
            for info in json.loads(raw):
                match = re.fullmatch(name + r"/(\d+)\.jpg", info["path"])
                if not match or int(match[1]) not in target:
                    continue
                if match[1] in found:
                    raise ValueError("Duplicate id")
                found[match[1]] = dict(path=info["path"], size=info["size"], hash=info["lfs"]["oid"])
            more = re.search(r'<([^>]+)>; rel="next"', link)
            if not more:
                break
            url = more[1]
            if not url.startswith(API + name[4:] + "?"):
                raise ValueError("Unexpected pagination source")
        if len(found) == len(target):
            break
    destination.write_text(json.dumps(found, sort_keys=True), encoding="utf8")
    print(len(found), "available", sum(r["size"] for r in found.values()), "bytes")


def download():
    target = ids()
    sources = json.loads(MANIFEST.read_bytes())
    if len(sources) > 1000 or sum(r["size"] for r in sources.values()) > 350000000:
        raise ValueError("Unexpected total")
    for n, (key, row) in enumerate(sorted(sources.items())):
        size = row["size"]
        if (
            int(key) not in target
            or not re.fullmatch(r"data/data_\d+/" + key + r"\.jpg", row["path"])
            or not 100 < size <= 4000000
            or not re.fullmatch("[0-9a-f]{64}", row["hash"])
        ):
            raise ValueError("Invalid file description")
        path = CACHE / (key + ".jpg")
        if path.exists():
            raw = path.read_bytes()
        else:
            raw, _ = fetch(FILES + row["path"], size)
            time.sleep(0.55)
        if len(raw) != size or sha256(raw).hexdigest() != row["hash"] or raw[:2] != b"\xff\xd8":
            raise ValueError("Invalid image")
        if not path.exists():
            path.write_bytes(raw)
        if (n + 1) % 50 == 0:
            print(n + 1, "verified", flush=True)


if __name__ == "__main__":
    args = argparse.ArgumentParser()
    args.add_argument("action", choices=("catalog", "download"))
    if args.parse_args().action == "catalog":
        catalog()
    else:
        download()
