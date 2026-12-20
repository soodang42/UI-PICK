"""Pinned UEyes aggregate study for UI PICK. Do not read participant logs.
Only images/ and saliency_maps/fixmaps_1s/ are eligible for feature extraction.
"""

import argparse
from collections import Counter
from hashlib import sha256
from pathlib import Path
import re
import struct
from urllib.request import Request, urlopen
from zipfile import ZipFile
import zlib

ROOT = Path(__file__).resolve().parents[1]
LOCAL = ROOT / ".local/night-1221"
URL = "https://zenodo.org/records/8010312/files/UEyes_dataset.zip"
SIZE = 12912746325
BEGIN = 12889572595
INDEX = LOCAL / "eye-index.bin"
META = LOCAL / "eye-meta.bin"
MAP = LOCAL / "eye-first.bin"
FOLDER = LOCAL / "ueyes"
PRE = "UEyes_dataset/"
FIX = "saliency_maps/fixmaps_1s/"
START = 30908138
END = 853963313 + 500
CHUNK = 16 * 1024 * 1024


def request(start, end):
    if not (0 <= start <= end < SIZE):
        raise ValueError("Unexpected range")
    expected = end - start + 1
    r = Request(URL, headers={"Range": f"bytes={start}-{end}", "Accept-Encoding": "identity"})
    with urlopen(r, timeout=120) as f:
        if f.status != 206 or f.getheader("Content-Range") != f"bytes {start}-{end}/{SIZE}":
            raise ValueError("Expected exact byte range")
        data = f.read(expected + 1)
        if len(data) != expected:
            raise ValueError("Incorrect length")
        return data


def fetch_reference():
    for filename, start, end in (
        (INDEX, BEGIN, SIZE - 1),
        (META, 0, 19000),
        (MAP, 3044331783, 3049272679),
    ):
        if not filename.exists():
            filename.write_bytes(request(start, end))


def index():
    if (
        sha256(INDEX.read_bytes()).hexdigest()
        != "0a55bd3604bbb0c29b670490311aa80ba2f0f9605f7f32a1af2c924c42ab70c7"
    ):
        raise ValueError("Unknown archive version")
    with ZipFile(INDEX) as z:
        return {
            r.filename[len(PRE) :]: r
            for r in z.infolist()
            if r.filename.startswith(PRE) and r.compress_size and r.filename != PRE + ".DS_Store"
        }


def unpack(raw, offset, entry):
    i = entry.header_offset + BEGIN - offset
    if i < 0 or raw[i : i + 4] != b"PK\x03\x04" or entry.file_size > 32_000_000:
        raise ValueError("Invalid entry")
    n, m = struct.unpack_from("<HH", raw, i + 26)
    if raw[i + 30 : i + 30 + n].decode("utf8") != entry.filename:
        raise ValueError("Wrong file")
    part = raw[i + 30 + n + m : i + 30 + n + m + entry.compress_size]
    if entry.compress_type == 8:
        part = zlib.decompressobj(-15).decompress(part, entry.file_size + 1)
    if len(part) != entry.file_size or zlib.crc32(part) != entry.CRC:
        raise ValueError("Mismatch with archive")
    return part


def labels(info):
    raw = unpack(META.read_bytes(), 0, info["image_types.csv"])
    rows = [line.split(";") for line in raw.decode().splitlines() if line.strip()][1:]
    if len(rows) != 1980 or len({r[0] for r in rows}) != 1980:
        raise ValueError("Duplicate label")
    return {name: (kind, part) for name, kind, _, part in rows}


def image_path(name):
    if not re.fullmatch(r"[0-9a-f]{6}\.(?:jpg|png|jpeg)", name):
        raise ValueError("Unexpected asset id")
    return FOLDER / name


def fetch_images(first, last):
    # Read contiguous image-only ranges, validate entry identities and CRCs,
    # retaining only phone and web stimuli locally. End numbers are exclusive.
    info = index()
    targets = labels(info)
    FOLDER.mkdir(exist_ok=True, parents=True)
    eligible = [
        r
        for name, r in info.items()
        if name.startswith("images/")
        and name[7:] in targets
        and targets[name[7:]][0] in ("webpage", "mobile", "web")
    ]
    numbered = sorted(eligible, key=lambda x: x.header_offset)
    total = (END - START + CHUNK) // CHUNK
    if not 0 <= first < last <= total:
        raise ValueError("Unexpected chunk")
    for batch in range(first, last):
        if (LOCAL / "STOP").exists():
            return
        begin = START + batch * CHUNK
        end = min(begin + CHUNK - 1, END)
        needed = [
            r
            for r in numbered
            if begin <= r.header_offset + BEGIN <= end
            and not image_path(r.filename.split("/")[-1]).exists()
        ]
        if not needed:
            continue
        hi = max(r.header_offset + BEGIN + r.compress_size + 256 for r in needed)
        lo = min(r.header_offset + BEGIN for r in needed)
        if not START <= lo < hi <= END or hi - lo > CHUNK + 8_000_000:
            raise ValueError("Check public image range")
        raw = request(lo, hi)
        for entry in needed:
            out = image_path(entry.filename.split("/")[-1])
            content = unpack(raw, lo, entry)
            tmp = out.with_suffix(".tmp")
            tmp.write_bytes(content)
            tmp.replace(out)
        print("part", batch, len(needed), flush=True)


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--reference", action="store_true")
    parser.add_argument("--images", nargs=2, type=int)
    args = parser.parse_args()
    if args.reference:
        fetch_reference()
    info = index()
    records = labels(info)
    maps = MAP.read_bytes()
    print(Counter(records.values()), "parts", (END - START + CHUNK) // CHUNK)
    for name in records:
        image_path(name)
        entry = info[FIX + name]
        unpack(maps, 3044331783, entry)
    if args.images:
        fetch_images(*args.images)
