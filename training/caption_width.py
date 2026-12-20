"""Offline Pretendard advance calibration. Run python -B -m training.caption_width.

Only synthetic team labels from reading_distance learn/dev and local font
measurements are used. The small coefficients, numeric cache and aggregate
report stay in .local/night-1221/caption-v1. No API, screen or user corpus.
"""

from collections import Counter
from hashlib import sha256
import json
import math
import random

import numpy as np

from training import reading_distance as data

OUT = data.night.OUT / "caption-v1"
ROLES = ("headline", "action", "status", "tab")
# Disjoint body/headline point sizes, weights and available width probes.
TRAIN = (
    (24, 28, 32, 36, 40, 44, 48, 52, 56, 60),
    (12, 14, 15, 17, 19, 20),
    (400, 500, 600, 700, 800, 900),
    (108, 140, 180, 224, 264, 312),
    (42, 66, 80, 112, 144, 202, 258),
)
DEV = (
    (26, 30, 31, 33, 34, 38, 42, 50, 58, 62),
    (13, 16, 18),
    (450, 550, 650, 750, 850),
    (103, 136, 158, 172, 195, 220, 254, 284, 304),
    (47, 52, 59, 61, 71, 79, 91, 119, 155, 206),
)


def check():
    data.check()
    if (OUT / "STOP").exists():
        raise InterruptedError("Paused")


def samples(rows, seen, spec):
    """Dedupe before size expansion, also across roles and topic splits."""
    title, small, weights, wide, narrow = spec
    unique = set()
    for product in rows:
        for kind, texts in enumerate(([product[7]], [product[9]], [product[8]], product[10].split("|"))):
            for text in texts:
                label = " ".join(text.split())
                if not label or label in seen or label in unique:
                    continue
                unique.add(label)
                rng = random.Random("caption/v1/" + label)
                sizes = list(title if kind == 0 else small)
                rng.shuffle(sizes)
                rooms = list(wide if kind == 0 else narrow)
                if kind == 2:
                    rooms.extend(wide)
                rng.shuffle(rooms)
                # Every weight twice. Rotate size and room independently.
                for k, weight in enumerate(weights * 2):
                    yield kind, dict(label=label, size=sizes[k % len(sizes)], weight=weight,
                                     width=rooms[k % len(rooms)])


def unit_probes(labels):
    # Some unit abbreviations occur only as pairs. Observe their constituents
    # separately to identify both slopes without inventing extra vocabulary.
    chars = {c for text in labels for c in text if key(c).isdigit()}
    for c in sorted(chars):
        for size in TRAIN[1]:
            for weight in TRAIN[2]:
                yield -1, dict(label=c, size=size, weight=weight, width=TRAIN[4][0])


def measurements(cases, split):
    check()
    digest = sha256(json.dumps(cases, ensure_ascii=False).encode())
    for path in (
        "training/measure_type.mjs", "src/composed/Canvas.css",
        "node_modules/pretendard/dist/web/variable/woff2/PretendardVariable.woff2",
    ):
        digest.update((data.ROOT / path).read_bytes())
    dest = OUT / f"{split}-{digest.hexdigest()[:20]}.npy"
    if dest.is_file():
        values = np.load(dest, allow_pickle=False)
    else:
        observations = []
        for start in range(0, len(cases), 4096):
            check()
            batch = [args for _, args in cases[start:start+4096]]
            observed = data.probes("type", batch)
            observations.extend((r["width"], r["compactWidth"], r["lines"]) for r in observed)
        values = np.asarray(observations, dtype=float)
        check()
        tmp = dest.with_suffix(".part.npy")
        np.save(tmp, values, allow_pickle=False)
        tmp.replace(dest)
    if values.shape != (len(cases), 3) or not np.isfinite(values).all() or values.min() <= 0:
        raise ValueError("Invalid font measurements")
    return values


def key(c, coarse=False):
    if "가" <= c <= "힣":
        return "ko"
    if c == " ":
        return "space"
    if "0" <= c <= "9":
        return "digit"  # Canvas.css uses tabular figures
    if coarse:
        return "letter" if c.isalpha() else "mark"
    return str(ord(c))


def estimate(model, label, size, weight, compact=False):
    """Single line in CSS px before fitting, or None outside calibration.

    Only intended for the default Canvas font with no manual tracking at
    nominal scale. Padding, mark and gap must be subtracted from the box.
    The parent layer sets tracking before the .87em child-size trial.
    """
    if not (12 <= size <= 62 and 400 <= weight <= 900 and 1 <= len(label) <= 28):
        return None
    if label != " ".join(label.split()):
        return None
    scale = size * (.87 if compact else 1)
    tracking = size * (-.045 if size >= 32 else -.023)
    factor = (weight-650) / 250
    advance = 0.
    for char in label:
        pair = model["terms"].get(key(char, model["coarse"]))
        if pair is None:
            return None
        advance += pair[0] + pair[1]*factor
    return model["bias"] + scale*advance + len(label)*tracking


def fit(cases, widths, *, coarse=False, weighted=True):
    # Estimate a fixed advance and its weight derivative for each class.
    # Tracking follows CanvasLayer; no topic, word or string ID is a feature.
    hist = [Counter(key(c, coarse) for c in x["label"]) for _, x in cases]
    terms = sorted({g for row in hist for g in row})
    count = np.array([[row[g] for g in terms] for row in hist], dtype=float)
    size = np.array([x["size"] for _, x in cases])
    scale = np.r_[size, size*.87]
    tracking = size * np.where(size >= 32, -.045, -.023)
    y = widths[:, :2].T.reshape(-1) - np.tile(tracking * count.sum(1), 2)
    if weighted:
        z = np.array([(x["weight"]-650)/250 for _, x in cases])
        count = np.column_stack([count, count*z[:, None]])
    design = np.column_stack([np.ones(len(y)), np.tile(count, (2, 1))*scale[:, None]])
    gram = design.T @ design
    if np.linalg.matrix_rank(gram) != len(gram):
        raise ValueError("Unidentifiable character widths")
    ridge = np.eye(len(gram)) * .01
    ridge[0, 0] = 0
    beta = np.linalg.solve(gram + ridge, design.T @ y)
    if not np.isfinite(beta).all():
        raise ValueError("Non-finite coefficients")
    return dict(
        version=1, coarse=coarse, bias=round(float(beta[0]), 8),
        terms={k: [round(float(beta[j+1]), 8),
                   round(float(beta[j+1+len(terms)]), 8) if weighted else 0.]
               for j, k in enumerate(terms)},
    )


def rule(label, size, method):
    # server/canvas.py refine_controls and audit, then RibbonModel.ts.
    space, ascii_width, other = {
        "canvas": (.30, .64, 1.), "audit": (.56, .56, 1.), "ribbon": (.28, .62, .93),
    }[method]
    return size * sum(space if c == " " else ascii_width if ord(c) < 128 else other for c in label)


def predictions(dev, method, model):
    values = []
    for _, x in dev:
        estimates = []
        for compact in (False, True):
            label, size = x["label"], x["size"]
            if model is not None:
                value = estimate(model, label, size, x["weight"], compact)
            else:
                value = rule(label, size*(.87 if compact else 1), method)
            estimates.append(value if value is not None else math.nan)
        values.append(estimates)
    return np.array(values)


def errors(pred, truth, room):
    diff = pred-truth
    safe = pred <= room+.5
    actual = truth <= room+.5
    return dict(
        mae=round(float(np.abs(diff).mean()), 5),
        p95=round(float(np.quantile(np.abs(diff), .95)), 5),
        worst_under=round(max(0., float(-diff.min())), 5),
        false_fit=int((safe & ~actual).sum()), false_alarm=int((actual & ~safe).sum()),
    )


def evaluate(dev, observations, methods):
    role = np.array([k for k, _ in dev])
    room = np.array([x["width"] for _, x in dev])
    estimates = {m: predictions(dev, m, model) for m, model in methods.items()}
    # All comparisons use the same labels. Unsupported symbols are counted
    # separately rather than replaced with their approximate Latin widths.
    common = np.isfinite(np.stack(list(estimates.values()))).all(axis=(0, 2))
    report = {}
    for k, name in enumerate((*ROLES, "pooled")):
        mask = role == k if k < len(ROLES) else np.ones(len(dev), dtype=bool)
        use = mask & common
        group = dict(total=int(mask.sum()), supported=int(use.sum()),
                     labels=len({dev[i][1]["label"] for i in np.flatnonzero(use)}), metrics={})
        if not use.any():
            raise ValueError("Empty measurement group")
        for method, pred in estimates.items():
            group["metrics"][method] = dict(
                natural=errors(pred[use, 0], observations[use, 0], room[use]),
                compact=errors(pred[use, 1], observations[use, 1], room[use]),
                # Compare expected pressure directly with Chrome's balanced
                # line count. This is before Canvas.Copy's adaptive fitting.
                wrap_mismatches=int(np.count_nonzero((pred[use, 0] > room[use]) !=
                                                      (observations[use, 2] > 1))),
            )
        report[name] = group
    return report


def run():
    check()
    OUT.mkdir(exist_ok=True, parents=True)
    train = list(samples(data.products("learn"), set(), TRAIN))
    seen = {x["label"] for _, x in train}
    if not all(len(label) <= 28 and all(ord(c) < 65536 for c in label) for label in seen):
        raise ValueError("Compact trial not valid for this training set")
    probes = list(unit_probes(seen))
    observed = np.vstack([measurements(train, "learn"), measurements(probes, "units")])
    examples = train + probes
    models = dict(
        canvas=None, audit=None, ribbon=None,
        constant=fit(examples, observed, weighted=False),
        class_weight=fit(examples, observed, coarse=True),
        glyph_weight=fit(examples, observed),
    )
    # The model is fixed before development copy is read.
    check()
    dev = list(samples(data.products("dev"), seen, DEV))
    if {x["label"] for _, x in examples}.intersection(x["label"] for _, x in dev):
        raise ValueError("Label leakage")
    for feature in ("size", "weight", "width"):
        if {x[feature] for _, x in dev} & {x[feature] for _, x in train}:
            raise ValueError("Overlapping probe conditions")
    result = dict(training_labels=len(seen), training_cases=len(train), unit_cases=len(probes),
                  development_cases=len(dev),
                  development=evaluate(dev, measurements(dev, "dev"), models))
    check()
    data.night.save(OUT / "model.json", models["glyph_weight"])
    data.night.save(OUT / "report.json", result)
    return result


if __name__ == "__main__":
    print(json.dumps(run(), allow_nan=False))
