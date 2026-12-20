"""Projected surface distance on synthetic component groups, no color or subject.

Fit the discrepancy between proposal tokens and resolved geometry. Training
observations use the app's real navigation solver and offline text metrics.
No image, prompt, artwork or app layout is produced. This is not taste data.
"""

from training import night_train as night
from server import atelier, atelier_online as meta, study_prior
from hashlib import sha256
from itertools import combinations
from pathlib import Path
import random
import json
import numpy as np
import subprocess

ROOT = Path(__file__).resolve().parents[1]
OUT = night.OUT / "legibility-v1"
NAMES = (
    "top",
    "text",
    "both",
    "bar",
    "mark",
    "inset",
    "tab",
    "face",
    "symbol",
    "line",
    "label",
    "radius",
    "size",
    "weight",
    "body",
    "heading",
    "paragraph",
    "measure",
)
# Width and topic group move together, representing transfer across both.
WIDTHS = {"learn": (320, 390), "dev": (360,), "check": (344, 412)}
NAV_KEYS = ("nav", "display", "bar", "active", "tabSize", "inset")
PAIRS = list(combinations(range(9), 2))


def check():
    if (night.OUT / "STOP").exists() or (OUT / "STOP").exists():
        raise InterruptedError("Paused")


def probes(name, items):
    # The input comes only from authored study lines bundled with the trainer.
    allowed = {
        "ribbon": ["node", "--import", "tsx", "training/measure_ribbon.mjs"],
        "type": ["node", "training/measure_type.mjs"],
    }
    check()
    # Deduplicate identical measurements before starting Chromium.
    keys = [json.dumps(x, ensure_ascii=False, sort_keys=True) for x in items]
    unique = dict.fromkeys(keys)
    work = "\n".join(unique) + "\n"
    call = subprocess.run(
        allowed[name],
        encoding="utf-8",
        cwd=ROOT,
        input=work,
        capture_output=True,
        timeout=420,
        check=False,
    )
    if call.returncode:
        raise ValueError("Local metric extraction failed: " + call.stderr[:300])
    rows = call.stdout.splitlines()
    if len(rows) != len(unique):
        raise ValueError("Metric coverage changed")
    result = {k: json.loads(line) for k, line in zip(unique, rows, strict=True)}
    return [result[k] for k in keys]


def surface(row, p):
    # Mirror exactly the visible properties of the current plan. In particular,
    # leading and trailing marks produce the same hint. Horizontal placement
    # is not scored because the spatial model can replace it before drawing.
    return dict(
        nav=p["nav"],
        display=p["display"],
        bar=p["bar"],
        active=p["active"],
        tabSize=p["tabSize"],
        inset=round((row[12] + p["inset"]) / 2),
        button=p["button"],
        symbol=p["icon"] != "none",
        height=p["height"],
        label=p["label"],
        radius=min(p["height"] // 2, round((p["round"] + row[11]) / 2)),
        weight=p["weight"],
        body=p["body"],
        align=p["align"],
        bodyAlign=p["bodyAlign"],
        heading=max(24, min(62, row[4])),
        span=row[9],
    )


def marks(row, p):
    state = surface(row, p)
    return (
        state["nav"],
        state["display"],
        state["bar"],
        state["active"],
        state["inset"],
        state["tabSize"],
        state["button"],
        state["symbol"],
        state["height"],
        state["label"],
        state["radius"],
        state["heading"],
        state["weight"],
        state["body"],
        state["align"],
        state["bodyAlign"],
        state["span"],
    )


def features(a, b):
    def gap(i, scale):
        return min(1.0, abs(a[i] - b[i]) / scale)

    def vs(i):
        return float(a[i] != b[i])

    return (
        vs(0),
        float((a[1] == "text") != (b[1] == "text")),
        float((a[1] == "both") != (b[1] == "both")),
        vs(2),
        vs(3),
        gap(4, 24),
        gap(5, 3),
        vs(6),
        vs(7),
        gap(8, 14),
        gap(9, 3),
        gap(10, 30),
        gap(11, 36),
        gap(12, 200),
        gap(13, 4),
        vs(14),
        vs(15),
        gap(16, 240),
    )


def labels(product, profile, width):
    scale = width / 360.0
    symbol = profile["symbol"]
    w = profile["span"]
    h = profile["height"]
    point = profile["label"]
    sign = min(h * 0.7, point * 1.25, w * 0.28) if symbol else 0.0
    gap = min(9.0, w * 0.06, sign * 0.34)
    pad = min(15.0, w * 0.08, h * 0.32)

    def sample(text, size, weight, room):
        return dict(
            label=text,
            size=round(size * scale, 3),
            weight=weight,
            width=round(max(12.0, scale * room), 3),
        )

    # Body and CTA weights are unobserved, so the same prior is used for
    # every comparison. These are measurements, not instructions to render.
    return (
        sample(product[7], profile["heading"], profile["weight"], 312),
        sample(product[8], profile["body"], 500, 312),
        sample(product[9], point, 650, w - pad * 2 - sign - gap),
    )


def menu(product, profile, width):
    args = {k: profile[k] for k in NAV_KEYS}
    return dict(width=width, labels=product[10].split("|"), **args)


def strip(q, scale):
    show = q["format"] != 1
    return (
        q["top"],
        q["format"],
        q["inset"] / scale,
        q["size"] / scale if show else 0.0,
        q["icon"] / scale if q["format"] != 0 else 0.0,
        q["minWidth"] / scale,
        q["height"] / scale,
    )


def projection(p, width, nav, chars):
    """Footprints in a shared 360-unit basis, excluding horizontal CTA choreography."""
    scale = width / 360
    total = []
    for outcome in (nav, nav.get("fallback", nav)):
        total.extend(strip(outcome, scale))
    total.extend(
        [
            meta.VALUES["bar"].index(p["bar"]),
            meta.VALUES["active"].index(p["active"]),
            meta.VALUES["button"].index(p["button"]),
            float(p["symbol"]),
            p["height"],
            p["radius"],
            p["weight"],
            p["span"],
        ]
    )
    for row, alignment in zip(chars, (p["align"], p["bodyAlign"], "center"), strict=True):
        limit = 312.0 if len(total) < 32 else p["span"]
        content = min(limit, row["width"] / scale)
        offset = (limit - content) * {"left": 0.0, "center": 0.5, "right": 1.0}[alignment]
        total.extend((offset, content, row["height"] / scale, row["lines"], row["lineHeight"] / scale))
    # Include pressure and hidden labels separately from the distance score.
    return np.asarray(total), np.asarray(
        (
            chars[0]["lines"] > 1,
            chars[1]["lines"] > 1,
            chars[2]["lines"] > 1,
            nav["labelDeficit"] > 0,
            nav["touchDeficit"] > 0,
        ),
        dtype=float,
    )


def distances(a, b):
    # Local role-specific units, with categorical matches and continuous
    # measurements independently bounded. No visual quality label is used.
    scale = np.asarray(
        [1, 1, 24, 15, 26, 24, 24] * 2 + [1, 1, 1, 1, 14, 30, 200, 240] + [156, 140, 36, 1, 30] * 3
    )
    diff = np.minimum(1, np.abs(a - b) / scale)
    categories = [1, 8, 14, 15, 16]
    diff[..., categories] = a[..., categories] != b[..., categories]
    nav = (diff[..., :14].mean(-1) + diff[..., 14:16].mean(-1)) / 2
    button = (diff[..., 16:20].mean(-1) + diff[..., 21] + diff[..., 32:].mean(-1)) / 3
    text = (diff[..., 20] + diff[..., 22:27].mean(-1) + diff[..., 27:32].mean(-1)) / 3
    return np.stack([text, button, nav], axis=-1)


def products(which):
    train, parts = night.sources()
    pools = train + [parts[0]]
    bins = {"learn": range(6), "dev": [6], "check": [7]}[which]
    return [p for k in bins for p in pools[k][0]]


def measured(items, width):
    maps = probes("ribbon", [menu(r, p, width) for r, p in items])
    text = probes("type", [v for r, p in items for v in labels(r, p, width)])
    observed = [projection(p, width, maps[j], text[3 * j : 3 * j + 3]) for j, (r, p) in enumerate(items)]
    return tuple(np.stack(z) for z in zip(*observed, strict=True))


def build(which):
    if which == "check":
        raise ValueError("Never fit the held profiles")
    dest = OUT / f"dist-{which}.npz"
    sources = [
        Path(__file__),
        ROOT / "training/measure_type.mjs",
        ROOT / "training/measure_ribbon.mjs",
        ROOT / "src/composed/RibbonModel.ts",
        ROOT / "server/atelier.json",
    ]
    digest = sha256(b"".join(f.read_bytes() for f in sources)).hexdigest()
    if dest.exists():
        with np.load(dest, allow_pickle=False) as data:
            if data["source"].item() != digest:
                raise ValueError("Recipe changed")
            return data["features"], data["observed"], data["groups"]
    corpus = products(which)
    cases = []
    values = []
    groups = []
    for j, product in enumerate(corpus):
        check()
        for rep in range(4):
            seed = f"footprints 2 | {rep} " + product[0]
            rng = random.Random(seed)
            rows = study_prior._draw(seed)
            tokens = []
            for r in rows:
                p = atelier._sample(rng, r, {})
                cases.append((product, surface(r, p)))
                tokens.append(marks(r, p))
            values.extend(features(tokens[i], tokens[k]) for i, k in PAIRS)
            groups.extend([j] * len(PAIRS))
    blocks = []
    for w in WIDTHS[which]:
        print("offline", which, len(cases), w, flush=True)
        grid, pressure = measured(cases, w)
        grid = grid.reshape(-1, 9, grid.shape[1])
        i, k = np.array(PAIRS).T
        blocks.append(distances(grid[:, i], grid[:, k]).reshape(-1, 3))
        print("layout pressure", pressure.mean(0).round(5).tolist(), flush=True)
    x = np.asarray(values)
    y = np.mean(blocks, axis=0)
    ids = np.asarray(groups)
    if len(x) != len(y) or not np.all(np.isfinite(y)):
        raise ValueError("Mismatched render metrics")
    OUT.mkdir(exist_ok=True, parents=True)
    np.savez_compressed(dest, source=digest, features=x, observed=y, groups=ids)
    return x, y, ids


if __name__ == "__main__":
    with night.awake(True):
        for name in ("learn", "dev"):
            build(name)
