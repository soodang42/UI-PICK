"""Unrated Screen Annotation geometry. Each screen gets one vote per element type."""
from collections import Counter, defaultdict
from itertools import groupby
from statistics import median

import numpy as np
from sklearn.cluster import KMeans

from learning.concepts.geometry import structure_from_boxes
from .visual_data import verified_csv
from .visual_features import boxes


def spacing(items):
    # As in training/spacing.py, find the next item in the same column.
    # Keep proportions instead of converting to a specific device's pixels.
    usable = [(l, r, t, b) for _, l, r, t, b in items
              if r-l >= 20 and b-t >= 10 and 40 < t < 930]
    left = [l for l, _, _, _ in usable if 10 <= l <= 135]
    gaps = []
    for l, r, _, b in usable:
        gap = min((a-b for x, z, a, _ in usable
                   if a > b and min(r, z)-max(l, x) > 18), default=999)
        if 4 <= gap <= 65:
            gaps.append(gap)
    if left and len(gaps) >= 2:
        return median(left)/1000, median(gaps)/1000


def samples(rows, ids, layouts):
    counts = Counter()
    families = Counter()
    spacing_samples = defaultdict(list)
    kinds = defaultdict(list)
    for row in rows:
        counts["rows"] += 1
        key = row["screen_id"]
        layout = boxes(row["screen_annotation"], include_chrome=True)
        if not key or key in ids:
            counts["duplicate_id"] += 1
            continue
        ids.add(key)
        if not layout:
            counts["empty"] += 1
            continue
        if layout in layouts:
            counts["duplicate_layout"] += 1
            continue
        layouts.add(layout)
        counts["screens"] += 1
        counts["boxes"] += len(layout)
        family = structure_from_boxes(layout) or "panel"
        families[family] += 1
        gaps = spacing(layout)
        if gaps:
            spacing_samples[family].append(gaps)
        for kind, group in groupby(layout, key=lambda item: item[0]):
            group = list(group)
            for _, l, r, t, b in group:
                # Center and size in fractions of screen width and height.
                point = ((l+r)/2000, (t+b)/2000, (r-l)/1000, (b-t)/1000)
                kinds[kind].append((point, 1/len(group), family))
    return kinds, families, spacing_samples, dict(counts)


def fit_kind(rows):
    x, weights, family = map(np.asarray, zip(*rows))
    n = round(weights.sum())
    # Rare types should not generate a large set of weakly supported modes.
    k = min(6, 1+n//80, len(np.unique(x, axis=0)))
    km = KMeans(n_clusters=k, random_state=42, n_init=10).fit(x, sample_weight=weights)
    by_family = {}
    for key in sorted(set(family)):
        mask = family == key
        mass = np.bincount(km.labels_[mask], weights=weights[mask], minlength=k)
        by_family[str(key)] = dict(screens=round(float(mass.sum())), mode=int(mass.argmax()))
    return dict(screens=n, boxes=len(x), modes=km.cluster_centers_.round(5).tolist(),
                families=by_family, mean=np.average(x, weights=weights, axis=0).round(5).tolist())


def evaluate(rows, model):
    # Descriptive reconstruction of boxes, not accuracy for unseen user prompts.
    total = 0
    single = np.zeros(4)
    multi = np.zeros(4)
    examples = 0
    matches = np.zeros(2)
    for kind, observations in rows.items():
        if kind not in model:
            continue
        ref = model[kind]
        x, weights, families = map(np.asarray, zip(*observations))
        residuals = x[:, None, :] - np.array(ref["modes"])[None, :, :]
        best = np.argmin((residuals**2).sum(axis=2), axis=1)
        delta = residuals[np.arange(len(x)), best]
        total += weights.sum()
        single += (weights[:, None]*(x-ref["mean"])**2).sum(axis=0)
        multi += (weights[:, None]*delta**2).sum(axis=0)
        # Separately check the mode actually suggested for a known structure
        # and kind, without picking the closest mode using the test box.
        for family, stats in ref["families"].items():
            if stats["screens"] < 20:
                continue
            mask = families == family
            examples += weights[mask].sum()
            for i, point in enumerate((ref["mean"], ref["modes"][stats["mode"]])):
                near = (abs(x[mask]-point) <= .1).all(axis=1)
                matches[i] += weights[mask][near].sum()
    return dict(screen_kind_pairs=round(float(total)), mean_rmse=np.sqrt(single/total).round(5).tolist(),
                mode_rmse=np.sqrt(multi/total).round(5).tolist(),
                evaluated_pairs=round(float(examples)), mean_near=round(float(matches[0]/examples), 5),
                suggested_near=round(float(matches[1]/examples), 5))


def fit(download=False):
    ids, layouts = set(), set()

    def load(split):
        return samples(verified_csv(split, download), ids, layouts)

    training, families, spaces, summary = load("train")
    model = {kind: fit_kind(training[kind]) for kind in sorted(training)}
    context = {}
    for name, count in sorted(families.items()):
        inset, gap = np.median(spaces[name], axis=0).round(5).tolist()
        context[name] = dict(screens=count, spacing_samples=len(spaces[name]), inset=inset, gap=gap)
    report = dict(train=summary, box_fields=["center_x", "center_y", "width", "height"])
    for split in ("valid", "test"):
        rows, _, _, summary = load(split)
        report[split] = dict(summary, **evaluate(rows, model))
    return dict(kinds=model, structures=context), report
