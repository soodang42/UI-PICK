"""Fit-time observations for Korean text on artwork. No user examples.

The predictor sees unrendered numerical measurements only. Actual text alpha,
size and final-resolution pixels are labels and never input features. This does
not generate a design or modify any artwork. Store no images, text or masks.
"""

from training import photo_shade as shade
from training.night_train import OUT, awake
from pathlib import Path
from hashlib import sha256
import numpy as np
import argparse
import base64
import json
import subprocess

CACHE = OUT / "ink-v1"
ROOT = Path(__file__).resolve().parents[1]
GROUPS = {
    "learn": ["sea", "sport", "daily"],
    "dev": ["after", "recheck"],
    "check": ["birds", "ice", "loft", "stamps"],
}
# Separate labels, image themes, viewport dimensions and random streams.
LABELS = {
    "learn": (
        "하루의 시작|요약 보기|지금 진행 중|이어서 보기|다음 일정|다시 읽는 노트|"
        "어제보다 한 걸음 더|아침에 모은 기록|짧은 순간을 남겨요|그날의 기억을 따라|"
        "선택된 항목 2개|오늘의 소식|작은 발견|6월 18일|3분 전|09:40|1,270|32 / 60|Week 1"
    ),
    "dev": (
        "여정의 중간|관심 목록|이번 달 순위|둘러보기|나만의 모음집|긴 하루를 마치며|"
        "곧 도착해요|즐겨찾기 12개|13:27|3.6km|사소해서 좋은 순간|우리의 12번째 만남"
    ),
    "check": (
        "새로운 작업|지금의 온도|저장된 장면|마지막 방문|06.23|약 5분|02:39|20회 완료|"
        "저녁이 오기 전에|한 주 동안 달라진 모습|추천하는 장소|고요한 시간을 기록해요"
    ),
}
DEFAULT = json.loads(shade.MODEL.read_bytes())["weights"]
SEEDS = {"learn": 703, "dev": 933, "check": 1675}
# Compare the same text/background under multiple smooth shadow radii.
RANGES = (1.0, 0.86, 0.74)
yy, xx = np.mgrid[0:100, 0:100]


def hash_data(p):
    return sha256(p.read_bytes()).hexdigest()


def provenance():
    files = [
        Path(__file__),
        ROOT / "training/measure_ink.mjs",
        ROOT / "training/ink_pixels.mjs",
        ROOT / "training/photo_shade.py",
        shade.MODEL,
        ROOT / "node_modules/pretendard/dist/web/variable/woff2/PretendardVariable.woff2",
    ]
    files.extend(
        ROOT / "src/composed" / f
        for f in (
            "Canvas.css",
            "Canvas.tsx",
            "CanvasFit.ts",
            "PhotoPlate.tsx",
            "ProjectArt.ts",
            "photoShade.ts",
        )
    )
    return {f.name: hash_data(f) for f in files}


def snapshots(part):
    with subprocess.Popen(
        ["node", "training/ink_pixels.mjs", part], cwd=ROOT, stdout=subprocess.PIPE
    ) as job:
        while raw := job.stdout.readline():
            meta = json.loads(raw)
            w, h = meta["width"], meta["height"]
            if w < 100 or h < 100 or max(w, h) > 600:
                raise ValueError("Invalid viewport")
            arrays = [
                np.frombuffer(job.stdout.read(a * b * 4), np.uint8).reshape(b, a, 4)[:, :, :3]
                for a, b in ((100, 100), (w, h))
            ]
            yield meta, arrays
        if job.wait():
            raise RuntimeError("Chrome measurement failed")


def labels(part, count=432):
    rng = np.random.default_rng(SEEDS[part])
    choices = LABELS[part].split("|")
    rows = []
    for k in range(count):
        label = choices[int(rng.integers(len(choices)))]
        size = int(rng.choice([13, 14, 15, 16, 17, 18, 20, 22, 24, 25, 27, 28, 32, 34, 38]))
        estimate = units(label) * size
        w = min(258, max(int(size * 2), int(estimate * rng.uniform(0.70 if k % 3 == 0 else 1.0, 1.35))))
        h = round(size * rng.uniform(2.43, 2.77) if k % 4 == 2 else size * rng.uniform(1.22, 1.54))
        rows.append(
            dict(
                label=label,
                width=w,
                height=h,
                align=str(rng.choice(["left", "center", "right"])),
                size=size,
                weight=int(rng.choice([500, 600, 700, 800, 850, 900])),
            )
        )
    pipe = subprocess.run(
        ["node", "training/measure_ink.mjs"],
        input="".join(json.dumps(r) + "\n" for r in rows),
        cwd=ROOT,
        capture_output=True,
        text=True,
        encoding="utf8",
        timeout=300,
    )
    if pipe.returncode:
        raise ValueError(pipe.stderr[:450])
    ans = []
    for source, line in zip(rows, pipe.stdout.splitlines(), strict=True):
        actual = json.loads(line)
        h, w = actual["height"], actual["width"]
        opacity = np.frombuffer(base64.b64decode(actual["mask"], validate=True), dtype=np.uint8).reshape(
            h, w
        )
        py, px = np.nonzero(opacity >= 204)
        if len(px) < 8:
            raise ValueError("Missing rendered ink")
        ans.append((source, actual["box"], actual["actualSize"], actual["lines"], px, py))
    return ans


def units(label):
    return sum(
        0.25 if c.isspace() else 0.59 if c.isascii() and c.isalnum() else 0.35 if c.isascii() else 0.94
        for c in label
    )


def engineered(small, guide, size, light, ratio, spare):
    """Only the preview crop and pre-layout signals may appear here."""
    l, t, r, b = guide
    target = (light + 0.05) / (3.0 if size >= 24 else 4.5) - 0.05
    x = shade.features(small[t:b, l:r].reshape(-1, 3).astype(float), target)
    old = max(0.015, min(0.8, max(np.dot(x, DEFAULT), x[4]) + 0.02 * min(1, x[4] * 2)))
    # Conservative comparison for text where shrinking is possible.
    wrapped = size >= 24 and ratio > 0.97 and size < 24 * ratio * 1.10
    alt = (light + 0.05) / (4.5 if wrapped or size < 24 else 3.0) - 0.05
    strict = shade.features(small[t:b, l:r].reshape(-1, 3).astype(float), alt)
    top = max(0, t - round(spare))
    bottom = min(100, b + round(spare))
    wide = shade.features(small[top:bottom, l:r].reshape(-1, 3).astype(float), alt)
    z = [
        *x[1:],
        (r - l) / 100,
        (b - t) / 30,
        light,
        size / 40,
        ratio,
        spare / 20,
        old,
        strict[4],
        strict[5],
        wide[4],
        wide[5],
    ]
    return z, old


def grid(guide, radius):
    l, t, r, b = guide
    dx = np.maximum(0, np.maximum(l - xx, xx - r)) / 31
    dy = np.maximum(0, np.maximum(t - yy, yy - b)) / 25
    d = np.minimum(1, np.hypot(dx, dy) / radius)
    return 1 - d * d * (3 - 2 * d)


def interpolated(mask, px, py, w, h):
    u = np.clip((px + 0.5) * 100 / w - 0.5, 0, 99)
    v = np.clip((py + 0.5) * 100 / h - 0.5, 0, 99)
    x, y = u.astype(int), v.astype(int)
    x1, y1 = np.minimum(x + 1, 99), np.minimum(y + 1, 99)
    a, b = u - x, v - y
    return (1 - b) * ((1 - a) * mask[y, x] + a * mask[y, x1]) + b * (
        (1 - a) * mask[y1, x] + a * mask[y1, x1]
    )


def required(pixels, target):
    # Unsorted requirements preserve the relation to the mask interpolation.
    lo = np.zeros(len(pixels))
    hi = (shade.luminance(pixels) > target).astype(float)
    for _ in range(11):
        mid = (lo + hi) * 0.5
        lit = shade.luminance(pixels + (shade.INK - pixels) * mid[:, None]) > target
        lo, hi = np.where(lit, mid, lo), np.where(lit, hi, mid)
    return hi


def row(ink, meta, arrays, rng, k):
    small, full = arrays
    source, box, actual, lines, x, y = ink
    w, h = meta["width"], meta["height"]
    left = int(rng.integers(2, w - source["width"] - 1))
    top = int(rng.integers(2, h - source["height"] - 1))
    x, y = x + left, y + top
    size = source["size"]
    light = float(rng.choice([0.84, 0.91, 0.96, 1.0, 1.0, 1.0]))
    ratio = round(100 * min(4, units(source["label"]) * size / source["width"])) / 100
    spare = np.floor(max(0, source["height"] - size * 1.08) * 50 / h + 0.5)
    guide = np.clip(
        np.floor(
            (np.asarray(box) + [left, top, left, top]) * [100 / w, 100 / h, 100 / w, 100 / h] + 0.5
        ),
        0,
        100,
    ).astype(int)
    features, old = engineered(small, guide, size, light, ratio, spare)
    target = (light + 0.05) / (3 if actual >= 24 else 4.5) - 0.05
    needs = required(full[y, x].astype(float), target)
    outputs = []
    for radius in RANGES:
        mask = grid(guide, radius)
        on_text = interpolated(mask, x, y, w, h)
        threshold = np.sort(needs / np.maximum(0.001, on_text))
        # >=98% of ink interiors must pass, including highlights lost in preview.
        floor = threshold[len(x) - 1 - int(0.02 * len(x))]
        # Compact empirical CDF for measuring deficit at each chosen opacity.
        counts = np.bincount(np.minimum(257, np.ceil(threshold * 255).astype(int)), minlength=258)
        miss = 1 - np.cumsum(counts[:256]) / len(x)
        outputs.append([floor, mask.mean(), *miss])
    context = [GROUPS[k].index(meta["group"]), meta["tile"], w, h, size, actual, lines, len(x), old]
    return features, outputs, context


def cache(part):
    return CACHE / f"{part}.npz"


def collect(part, n=144):
    if part == "check" and not (CACHE / "decision.json").exists():
        raise ValueError("Freeze weights first")
    if cache(part).exists():
        raise ValueError("Already measured")
    if any(
        set(LABELS[a].split("|")) & set(LABELS[b].split("|")) for a in LABELS for b in LABELS if a != b
    ):
        raise ValueError("Shared copy")
    CACHE.mkdir(parents=True, exist_ok=True)
    rows = []
    masks = labels(part)
    print("labels", len(masks), flush=True)
    rng = np.random.default_rng(SEEDS[part] + 79)
    seen = set()
    for meta, arrays in snapshots(part):
        if (OUT / "STOP").exists():
            raise InterruptedError()
        group, tile = meta["group"], meta["tile"]
        seen.add((group, tile))
        for j in rng.choice(len(masks), n, replace=False):
            rows.append(row(masks[j], meta, arrays, rng, part))
        if len(rows) % (n * 20) == 0:
            print(part, len(rows), flush=True)
    if len(seen) != {"learn": 34, "dev": 18, "check": 36}[part]:
        raise ValueError("Missing tiles")
    x, y, c = map(np.asarray, zip(*rows))
    if not all(np.isfinite(d).all() for d in (x, y, c)):
        raise ValueError("Bad measurements")
    with cache(part).with_suffix(".working").open("wb") as f:
        np.savez_compressed(
            f,
            x=x.astype("f"),
            targets=y.astype("f"),
            info=c.astype("f"),
            sources=json.dumps(provenance()),
        )
    cache(part).with_suffix(".working").replace(cache(part))
    print(part, len(rows), x.shape, y.shape, flush=True)


if __name__ == "__main__":
    p = argparse.ArgumentParser()
    p.add_argument("partition", choices=tuple(GROUPS))
    with awake(True):
        collect(p.parse_args().partition)
