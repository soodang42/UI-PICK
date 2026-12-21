"""Measure fitted typography on previously generated studio study pages.

Retain only aggregate statistics and numeric results in the private scratch
area. Keep archives, manual reviews and private labels out of the repository.
No new design is requested or constructed by this measurement.
"""

from pathlib import Path
from collections import Counter
from hashlib import sha256
import json
import os
import subprocess

from training import visibility_model as archive

ROOT = archive.ROOT
TEMP = ROOT / ".local/night-1221/type-replay"
TEMPS = ("learn", "dev")
SIZES = (320, 360, 390)


def check():
    if (TEMP.parent / "STOP").exists():
        raise SystemExit("Stopped")


def pages(part):
    check()
    return [
        [
            dict(
                label=b["label"],
                items=b["items"],
                plane={
                    k: v
                    for k, v in b["plane"].items()
                    if k not in ("artwork", "photo", "technique", "print")
                },
            )
            for b in blocks
        ]
        for _, _, blocks in archive.load(archive.SETS[TEMPS.index(part)])
    ]


def play(views):
    check()
    h = sha256()
    stream = json.dumps(views, ensure_ascii=False).encode("utf8")
    h.update(stream)
    for name in (
        "training/measure_composed.mjs",
        "src/composed/Canvas.css",
        "src/composed/Canvas.tsx",
        "src/composed/CanvasFit.ts",
        "src/composed/CanvasModel.ts",
        "node_modules/pretendard/dist/web/variable/woff2/PretendardVariable.woff2",
    ):
        h.update((ROOT / name).read_bytes())
    TEMP.mkdir(parents=True, exist_ok=True)
    dest = TEMP / (h.hexdigest() + ".json")
    if not dest.exists():
        proc = subprocess.run(
            ["node", "training/measure_composed.mjs"],
            input=stream,
            cwd=ROOT,
            stdout=subprocess.PIPE,
            timeout=180,
            check=True,
        )
        check()
        obj = json.loads(proc.stdout)
    else:
        obj = json.loads(dest.read_bytes())
    assert tuple(a["width"] for a in obj) == SIZES
    for a in obj:
        for blocks, stats in zip(views, a["stats"], strict=True):
            if [n for n, b in enumerate(blocks) if b["plane"]["size"]] != [s["i"] for s in stats]:
                raise ValueError("Missing text")
            if any(not s["lines"] or not (0 < s["ratio"] <= 1.001) or s["px"] <= 0 for s in stats):
                raise ValueError("Invalid text measurement")
    if not dest.exists():
        tmp = dest.with_suffix(f".{os.getpid()}.part")
        tmp.write_bytes(proc.stdout)
        tmp.replace(dest)
    return obj


def intersect(a, b):
    return min(a[2], b[2]) - max(a[0], b[0]) > 1 and min(a[3], b[3]) - max(a[1], b[1]) > 2


def collisions(stats):
    glyphs = [[*s["lines"], *([s["icon"]] if s["icon"] else [])] for s in stats]
    return {
        (stats[i]["i"], stats[j]["i"])
        for i, group in enumerate(glyphs)
        for j, prior in enumerate(glyphs[:i])
        if any(intersect(a, b) for a in group for b in prior)
    }


def counts(views, rows):
    c = Counter()
    for blocks, stats in zip(views, rows, strict=True):
        c["collisions"] += len(collisions(stats))
        for s in stats:
            b = blocks[s["i"]]
            kind = "action" if b["items"] else "headline" if b["plane"]["size"] >= 22 else "caption"
            c["visible"] += 1
            c["multiple"] += int(len(s["lines"]) > 1)
            c["shrink"] += int(s["ratio"] < 0.999)
            c["tiny"] += int(s["px"] < 11.99)
            c["outside"] += int(s["outside"])
            if s["ratio"] < 0.87:
                c[kind + "Below87"] += 1
    return dict(c)


def run(part):
    if part not in TEMPS[:2]:
        raise ValueError("Research partition only")
    views = pages(part)
    print(part, len(views), flush=True)
    for r in play(views):
        print(r["width"], counts(views, r["stats"]), flush=True)


if __name__ == "__main__":
    for part in TEMPS[:2]:
        run(part)
