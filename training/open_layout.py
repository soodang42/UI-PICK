"""Read a pinned MIT archive as data. No extraction, code execution or third-party imports."""
import argparse
from collections import defaultdict
import hashlib
from http.client import HTTPSConnection
import json
from pathlib import Path
import re
import sys
from zipfile import ZipFile

ROOT = Path(__file__).resolve().parents[1]
CACHE = ROOT / ".local/open_layout"
REVISION = "ad4ee4640e397b9cea32e412005feb82dc81d1b6"
FINGERPRINT = "c2b256d94f14bb5c1b5ccf36269b1bf114e5b7a5dfb76acf359a36238071b108"
LICENSE_SHA = "e184e978b1c031612c5486d2b9aee7d127f2f741f141bd9a957e90dc0fa90620"
REPO = "mantinedev/ui.mantine.dev"
LIMIT = 8 * 1024 * 1024

sys.path.insert(0, str(ROOT))
from server.open_layout import GROUPS, FEATURES, fit, losses, valid_model

INTENT = {family: key for key, group in GROUPS.items() for family in group}
# Presence per example, not repeated occurrence. These are static declarations, not screenshots.
TAGS = {
    "row": "Group Flex",
    "grid": "Grid SimpleGrid Table",
    "focused": "Container Center",
    "surface": "Card Paper",
    "title": "Title h1 h2 h3",
    "visual": "Image Avatar Illustration BackgroundImage img",
    "detail": "Text p Typography",
    "status": "Badge Progress RingProgress ThemeIcon Indicator",
    "submit": "Button",
    "entry": "TextInput PasswordInput PinInput Autocomplete NumberInput Textarea Checkbox Switch Slider RangeSlider Dropzone",
    "link": "Anchor a nav Drawer",
    "secondary": "ActionIcon Menu Tooltip Accordion Burger",
}


def get(host, path, limit):
    connection = HTTPSConnection(host, timeout=18)
    try:
        connection.request("GET", path, headers={"User-Agent": "UI-PICK-open-layout/1"})
        with connection.getresponse() as response:
            if response.status != 200:
                raise RuntimeError(f"Upstream HTTP {response.status}")
            data = response.read(limit+1)
            if not data or len(data)>limit:
                raise ValueError("Unexpected response size")
            return data
    finally:
        connection.close()


def archive(fetch=False, latest=False):
    revision = REVISION
    if latest:
        revision = json.loads(get("api.github.com", f"/repos/{REPO}/commits/HEAD", 2097152))["sha"]
    if not re.fullmatch("[0-9a-f]{40}", revision):
        raise ValueError("Expected a GitHub commit")
    target = CACHE / (revision + ".zip")
    if fetch or latest:
        CACHE.mkdir(parents=True, exist_ok=True)
        target.write_bytes(get("codeload.github.com", f"/{REPO}/zip/{revision}", LIMIT))
    return revision, target


def measure(tsx):
    tags = set(re.findall(r"<([A-Za-z][A-Za-z0-9]*)(?=[\s/>.])", tsx))
    return [int(not tags.isdisjoint(names.split())) for names in TAGS.values()]


def read(path, revision):
    if path.stat().st_size > LIMIT:
        raise ValueError("Archive too large")
    prefix = "ui.mantine.dev-" + revision + "/"
    rows = defaultdict(list)
    digest = hashlib.sha256()
    with ZipFile(path) as z:
        names = z.namelist()
        if (len(names)>2500 or len(set(names))!=len(names) or
                sum(i.file_size for i in z.infolist())>32*1024*1024):
            raise ValueError("Unexpected archive structure")

        def part(name, limit):
            info = z.getinfo(prefix + name)
            if info.file_size > limit or info.compress_type not in (0, 8):
                raise ValueError("Unexpected source format")
            data = z.read(info)
            digest.update(hashlib.sha256(data).digest())
            return data

        if hashlib.sha256(part("LICENCE", 4096)).hexdigest() != LICENSE_SHA:
            raise ValueError("License changed. Review upstream before retraining.")
        for member in sorted(names):
            if not member.startswith(prefix):
                continue
            match = re.fullmatch(r"lib/([a-zA-Z0-9_-]{1,80})/attributes\.json", member[len(prefix):])
            if not match:
                continue
            name = match[1]
            category = json.loads(part(f"lib/{name}/attributes.json", 16384))["category"]
            if category not in INTENT:
                raise ValueError("New component family requires review")
            tsx = part(f"lib/{name}/{name}.tsx", 131072).decode("utf8")
            rows[category].append(measure(tsx))
    if set(rows) != set(INTENT) or sum(map(len, rows.values())) not in range(123, 601):
        raise ValueError("Missing or unsupported corpus")
    if revision == REVISION and digest.hexdigest() != FINGERPRINT:
        raise ValueError("Unexpected input for the reference release")
    return rows, digest.hexdigest()


def train(rows, revision, fingerprint):
    if tuple(TAGS) != FEATURES:
        raise ValueError("Training and serving schema differ")
    counts = {family:[len(xs),*(sum(c) for c in zip(*xs))] for family,xs in rows.items()}
    return fit(counts,revision,fingerprint)


def better(model, previous):
    # Compare both models using identical out-of-family trials on the new corpus.
    if model["samples"] < previous["samples"] or model["counts"] == previous["counts"]:
        return False
    new = list(losses(model["counts"], model["counts"]))
    old = list(losses(previous["counts"], model["counts"]))
    gains = [b-a for (_,a),(_,b) in zip(new,old)]
    print("Mean paired improvement:",round(sum(gains)/len(gains),8))
    return (sum(gains) > 1e-6*len(gains) and sum(x>0 for x in gains)>len(gains)/2
            and model["evaluation"]["wins"] >= previous["evaluation"]["wins"])


def main():
    parser=argparse.ArgumentParser(description=__doc__)
    group=parser.add_mutually_exclusive_group()
    group.add_argument("--latest", action="store_true")
    group.add_argument("--fetch", action="store_true")
    parser.add_argument("--output", type=Path, default=ROOT/"server/open_layout.json")
    parser.add_argument("--previous", type=Path)
    opts=parser.parse_args()
    revision,path=archive(opts.fetch,opts.latest)
    rows,digest=read(path,revision)
    model=train(rows,revision,digest)
    print(revision, digest, model["samples"], model["evaluation"])
    if not valid_model(model):
        raise ValueError("Evaluation or structure gate failed. Existing model untouched.")
    payload=json.dumps(model,sort_keys=True,allow_nan=False,indent=2)+"\n"
    payload=payload.encode("utf8")
    if opts.previous:
        original=opts.previous.read_bytes()
        previous=json.loads(original)
        if not valid_model(previous):
            raise ValueError("Incorrect previous model")
        if not better(model,previous):
            print("No verified improvement, preserving the previous model.")
            payload=original
    opts.output.parent.mkdir(parents=True,exist_ok=True)
    temporary=opts.output.with_suffix(".tmp")
    temporary.write_bytes(payload)
    temporary.replace(opts.output)


if __name__=="__main__":
    main()
