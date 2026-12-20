"""Offline grouped learning on feasible donor swaps. No rendering or weights export."""

import os

for key in (
    "OMP_NUM_THREADS",
    "OPENBLAS_NUM_THREADS",
    "MKL_NUM_THREADS",
    "BLIS_NUM_THREADS",
    "NUMEXPR_NUM_THREADS",
):
    os.environ[key] = "1"

from collections import Counter, defaultdict
import itertools
import json
import math
import random

import numpy as np
from scipy.special import expit
from training import check_coherent_choice as swap
from training.atelier_values import features
from training.check_atelier import width


FULL = tuple(swap.CONTEXT)
OBSERVED = tuple(
    "nav display dark headline span align weight body "
    "button icon label height round bar active tabSize inset".split()
)
GROUPS = {
    "type": ("align", "weight", "body"),
    "buttons": ("button", "icon", "label", "height", "round"),
    "tabs": ("bar", "active", "tabSize", "inset"),
}
FIXED = ("medium", "nav", "display", "dark", "headline", "span", "form", "place", "action")
SEED = 8923


def stress(record, replacements):
    """Targets only. No width, string, box or stress label enters the learner."""
    s, b = record["style"], record["boxes"]
    lines = [
        (record["status"], s["body"], b["S"][2] - 2, 15),
        (
            record["action"],
            s["label"],
            b["A"][2] - 30 - (s["label"] + 12 if s["icon"] != "none" else 0),
            16,
        ),
    ]
    if s["display"] != "icons":
        lines.append(
            (max(record["tabs"], key=lambda t: width(t, 100)), s["tabSize"], s["tabWidth"] - 6, 13)
        )
    train = test = transfer = 0
    for slot, (text, size, available, floor) in enumerate(lines):
        assert width(text, size) <= available
        # Do not award extra room for shrinking type below these local floors.
        size = max(size, floor)
        train += sum(width(text + "가" * n, size) <= available for n in (1, 2, 3))
        test += sum(width(text, math.ceil(size * k / 100)) <= available for k in (110, 120, 130))
        # Separate diagnostic with other whole, unmodified Korean strings.
        transfer += sum(width(words[slot], size) <= available for words in replacements)
    return train / (3 * len(lines)), test / (3 * len(lines)), transfer / (len(lines) * len(replacements))


def variants(row, original, samples, rng, replacements):
    """One alternative per family where possible, with frozen scene and copy."""
    src = features(original)
    for group, keys in GROUPS.items():
        for donor in rng.sample(samples, len(samples)):
            if original is donor:
                continue
            ds = donor["style"]
            if group == "tabs" and any(ds[k] != src[k] for k in ("nav", "display")):
                continue
            if group == "type":
                # The numeric size of the hero title is already committed.
                donor = dict(donor, style=dict(ds, heading=original["style"]["heading"]))
            proposal = swap.transplant(row, original, donor, group)
            if proposal is None:
                continue
            z = features(proposal)
            assert all(src[k] == z[k] for k in FIXED)
            if src["icon"] != "none" and z["icon"] != "none":
                z["icon"] = src["icon"]  # The planner collapses both into leading.
            changes = [k for k in keys if src[k] != z[k]]
            if changes:
                key = rng.choice(changes)
                yield (group, z, dict(src, **{key: z[key]}), stress(proposal, replacements))
                break


def corpus():
    rng = random.Random(SEED)
    specs, labels, product, pools = [], [], [], []
    supervised, siblings, families = [], [], []
    palettes = {}
    anchors = []
    source = list(swap.train_only())
    transfers = defaultdict(dict)
    for pid, (row, samples) in enumerate(source):
        group = samples[0]["pool"]
        transfers[group][pid] = (row[8], row[9], max(row[10].split("|"), key=lambda t: width(t, 100)))
    for pid, (row, samples) in enumerate(source):
        pool = samples[0]["pool"]
        replacements = [texts for other, texts in transfers[pool].items() if other != pid]
        assert len(replacements) == 32
        for r in samples:
            s = r["style"]
            palette = s["bg"], s["ink"], s["accent"]
            assert palettes.setdefault(palette, pool) == pool
            first = len(specs)
            anchors.append(first)
            specs.append(features(r))
            labels.append(stress(r, replacements))
            others = []
            for family, valid, altered, y in variants(row, r, samples, rng, replacements):
                n = len(specs)
                supervised.append((first, n, n + 1))
                families.append(family)
                others.append(n)
                specs.extend([valid, altered])
                labels.extend([y, (np.nan, np.nan, np.nan)])
            # Held-out comparison: two valid transplants. Neither is the original.
            siblings.extend(itertools.combinations(others, 2))
        product.extend([pid] * (len(specs) - len(product)))
        pools.extend([pool] * (len(specs) - len(pools)))
    assert len(set(product)) == 231 and set(pools) == set(range(7))
    return (
        specs,
        np.asarray(labels),
        np.asarray(product),
        np.asarray(pools),
        np.asarray(supervised).T,
        np.asarray(siblings).T,
        np.asarray(families),
        np.asarray(anchors),
    )


def value(row, key, mode):
    return int(row[key] != "none") if mode == OBSERVED and key == "icon" else row[key]


def design(specs, ids, fields):
    # No corpus vocabulary or moments shared across product/style splits.
    columns = {}
    for i in ids:
        for key in fields:
            columns.setdefault((key, value(specs[i], key, fields)), len(columns))
    x = np.zeros((len(specs), len(columns) + 1), dtype=np.float32)
    for k in fields:
        j = [columns.get((k, value(s, k, fields)), len(columns)) for s in specs]
        x[np.arange(len(x)), j] = 1.0
    x[:, -1] = 0.0
    return x


def train(x, left, right, target, seed):
    """Same capacity and schedule for all comparisons; never feed pair direction."""
    rng = np.random.default_rng(seed)
    w = [
        rng.normal(0, 0.14, (x.shape[1], 24)).astype("f"),
        np.zeros(24, dtype="f"),
        rng.normal(0, 0.15, 24).astype("f"),
    ]
    m = [np.zeros_like(a) for a in w]
    v = [np.zeros_like(a) for a in w]
    step = 0
    for epoch in range(10):
        order = rng.permutation(len(left))
        for start in range(0, len(order), 384):
            ids = order[start : start + 384]
            z = x[np.r_[left[ids], right[ids]]]
            h = np.maximum(0, z @ w[0] + w[1])
            a, b = np.split(h @ w[2], 2)
            err = (expit(a - b) - target[ids]) / len(ids)
            deriv = np.r_[err, -err].astype("f")
            dh = deriv[:, None] * w[2] * (h > 0)
            step += 1
            for weight, first, second, grad in zip(
                w, m, v, (z.T @ dh, dh.sum(0), h.T @ deriv), strict=True
            ):
                first *= 0.9
                first += 0.1 * grad
                second *= 0.999
                second += 0.001 * grad * grad
                weight -= (
                    0.003 * (first / (1 - 0.9**step)) / (np.sqrt(second / (1 - 0.999**step)) + 1e-7)
                )
    return np.maximum(0, x @ w[0] + w[1]) @ w[2]


def cross_validation(specs, y, products, pools, triples):
    first, valid, simple = triples
    assert np.all(products[triples] == products[first])
    methods = {
        "A": (FULL, simple, False),
        "B": (FULL, valid, False),
        "C": (OBSERVED, valid, False),
        "D": (OBSERVED, valid, True),
    }
    out = {k: np.full(len(specs), np.nan) for k in methods}
    for fold in range(7):
        fit = pools[first] != fold
        held = pools == fold
        assert not set(products[first[fit]]) & set(products[held])
        for fields in (FULL, OBSERVED):
            x = design(specs, np.unique(triples[:, fit]), fields)
            for name, (mode, right, weak) in methods.items():
                if mode != fields:
                    continue
                tr = first[fit]
                partner = right[fit]
                target = (1 + np.sign(y[tr, 0] - y[partner, 0])) / 2 if weak else np.ones(len(tr))
                assert np.all(np.isfinite(target))
                out[name][held] = train(x, tr, partner, target, SEED + fold)[held]
    assert all(np.isfinite(z).all() for z in out.values())
    # A deliberate shortcut baseline. This is diagnostic, not a suggested policy.
    out["small"] = -np.array(
        [r["body"] + r["label"] + (r["tabSize"] if r["display"] != "icons" else 0) for r in specs],
        dtype=float,
    )
    return out


def product_mean(values, products):
    counts = np.bincount(products, minlength=231)
    sums = np.bincount(products, weights=values, minlength=231)
    return np.divide(sums, counts, out=np.full(len(sums), np.nan), where=counts > 0)


def summarize(predictions, y, products, pools, triples, siblings, families):
    first, valid, simple = triples
    print(
        "Training-only products", len(set(products)), "feasible pairs", dict(Counter(families.tolist()))
    )
    print("Training target ties", round(float(np.mean(y[first, 0] == y[valid, 0])), 4))
    print(
        "Product means: original over one edit, original over valid, original if tied,"
        " tied with absolute gap >= ln(4)"
    )
    for name, s in predictions.items():
        tied = y[first, 1] == y[valid, 1]
        rates = [
            round(100 * float(np.nanmean(product_mean(swap.wins(s[a] - s[b]), products[a]))), 2)
            for a, b in [(first, simple), (first, valid), (first[tied], valid[tied])]
        ]
        if name != "small":
            large = np.abs(s[first[tied]] - s[valid[tied]]) >= math.log(4)
            rates.append(round(100 * float(np.nanmean(product_mean(large, products[first[tied]]))), 2))
        print(name, rates)
    for subset, (a, b) in [("all", (first, valid)), ("siblings", siblings)] + [
        (g, (first[families == g], valid[families == g])) for g in GROUPS
    ]:
        assert np.all(products[a] == products[b])
        mask = y[a, 1] != y[b, 1]
        left, right = a[mask], b[mask]
        pid = products[left]
        target = np.sign(y[left, 1] - y[right, 1])
        assert np.all(np.isfinite(target))
        wins = {n: swap.wins((s[left] - s[right]) * target) for n, s in predictions.items()}
        stats = {n: round(float(np.nanmean(product_mean(w, pid))) * 100, 2) for n, w in wins.items()}
        print(
            subset,
            "informative/total",
            len(left),
            len(a),
            "products",
            len(set(pid)),
            json.dumps(stats, sort_keys=True),
        )
        if subset in ("all", "siblings"):
            for baseline in ("A", "C", "small"):
                gain = wins["D"] - wins[baseline]
                per_fold = [
                    round(
                        100
                        * float(np.nanmean(product_mean(gain[pools[left] == j], pid[pools[left] == j]))),
                        1,
                    )
                    for j in range(7)
                ]
                print("D minus", baseline, "pp [95%]", swap.interval(gain, pid), "fold gains", per_fold)


def adoption(scores, specs, y, triples, anchors, products):
    """Compare one selection per original, including ties and unchanged slots."""
    choices = defaultdict(list)
    for i, j in zip(*triples[:2], strict=True):
        choices[i].append(j)

    def sizes(k):
        s = specs[k]
        return s["body"], s["label"], s["tabSize"] if s["display"] != "icons" else 0

    def shrink(i, j):
        return any(b < a for a, b in zip(sizes(i), sizes(j)))

    def icon_changed(i, j):
        return (specs[i]["icon"] == "none") != (specs[j]["icon"] == "none")

    print("All anchors", len(anchors), "[swapped, any size reduced, icon changed, scaled fit, copy fit]")
    original = y[anchors, 1:].mean(0)
    print("Original fit", np.round(100 * original, 3))
    for name, score in scores.items():
        for guard in (False, True):
            selected = []
            for i in anchors:
                eligible = [
                    j for j in choices[i] if not guard or not (shrink(i, j) or icon_changed(i, j))
                ]
                j = max([i, *eligible], key=score.__getitem__)
                j = i if score[j] - score[i] <= 1e-6 else j
                selected.append((i != j, shrink(i, j), icon_changed(i, j), y[j, 1], y[j, 2]))
            if guard:
                assert not np.any(np.asarray(selected)[:, 1:3])
            means = np.asarray(selected).mean(0)
            print(name, "guard" if guard else "open", np.round(100 * means, 3))
            if name == "D":
                changed = np.asarray(selected)[:, 3:] - y[anchors, 1:]
                print("D vs keep, pp [95%]", [swap.interval(d, products[anchors]) for d in changed.T])


def main():
    specs, y, products, pools, triples, siblings, families, anchors = corpus()
    scores = cross_validation(specs, y, products, pools, triples)
    summarize(scores, y, products, pools, triples, siblings, families)
    adoption(scores, specs, y, triples, anchors, products)


if __name__ == "__main__":
    main()
