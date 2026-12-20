"""Matched corruption stress test, training pools only; no writes or rendering.

An original is not objectively better than a second legal composition. Here
"win" means the published ranker preferred the record we started with.
"""

from collections import Counter
import json
import math
import os

for key in ("OMP_NUM_THREADS", "OPENBLAS_NUM_THREADS", "MKL_NUM_THREADS", "BLIS_NUM_THREADS"):
    os.environ[key] = "1"

from training import choice_energy as energy
from training import atelier_data as scenes, atelier_tones as tones
from training.atelier_values import features
from training.check_atelier import verify
from training.context_fit import CONTEXT, SIZES
from training.choice_calibration import logits
from server.choice_energy import OUT
import numpy as np


SEED = 472104
TIMES = 2
BATCH = 24
PUBLISHED = {
    "original": "558388250b37f0786eecf0e6d115897ec6fbfcabf9d94f0eab0d96e13527b2eb",
    "context": "7ebb2e1d1436eafbce8ac47e5245a001a6b686826f24de60fe26f6646ef27406",
}
BUTTON = "button icon radius height label".split()
MENU = "nav display bar active inset tabSize".split()
DERIVED = {
    "buttons": ["buttonTone", "tabTone", "selectionTone"],
    "tabs": ["tabTone", "selectionTone"],
    "type": ["bodyAlign"],
    "layout": ["bodyAlign", "actionAlign"],
}
VOCAB = [{v: i for i, v in enumerate(energy.data.VALUES[k])} for k in CONTEXT]


def encode(record):
    values = features(record)
    return np.array([v.get(values[k], 255) for k, v in zip(CONTEXT, VOCAB, strict=True)])


def controls(raw, body):
    """Reapply the original action donor transformation from compose_style."""
    label = max(15, min(18, round((body + raw["label"] + 1) / 2)))
    height = min(62, max(48, round((raw["height"] + 3.4 * label) / 4) * 2))
    return dict(
        button=raw["button"],
        icon=raw["icon"],
        label=label,
        height=height,
        radius=min(raw["radius"], height // 2),
    )


def action_donors(s, donors):
    matched = [raw for raw in donors if controls(raw, s["body"]) == {k: s[k] for k in BUTTON}]
    if not matched:
        raise ValueError("Missing action donor")
    return matched


def transplant(row, source, donor, group):
    """Swap one donor family inside a brief. Keep copy, paint and content.

    No searching by model score, no refitting and no relabelling of records.
    A fixed anchor that no longer fits disqualifies the pair.
    """
    s = source["style"].copy()
    other = donor["style"]
    form = source["form"]
    base = source
    if group == "tabs":
        s.update({key: other[key] for key in MENU})
    elif group == "type":
        s.update({key: other[key] for key in ("heading", "weight", "body", "align")})
    elif group == "layout":
        base = donor
        form = donor["form"]
        s["tiles"] = other["tiles"]
        s["heading"] = other["heading"]
    elif group != "buttons":
        raise ValueError(group)
    # Rounding can make two raw action sets identical before the swap but
    # different at the new font size. Leave out such ambiguous transplants.
    raw = (donor if group == "buttons" else source)["rawActions"]
    candidates = [controls(v, s["body"]) for v in raw]
    if any(v != candidates[0] for v in candidates):
        return None
    s.update(candidates[0])
    boxes = {k: v.copy() for k, v in base["boxes"].items()}
    title, status, action = (boxes[k] for k in "TSA")
    title[3] = math.ceil(1.28 * s["heading"])
    status[3] = math.ceil(1.45 * s["body"])
    action[3] = s["height"]
    if not scenes.geometry_ok(row, s, boxes, form):
        return None
    if s["heading"] > 48:
        s["weight"] = min(800, s["weight"])
    if form == "overlay" or (s["align"] == "right" and scenes.width(row[7], s["heading"]) > 190):
        s["align"] = "left"
    elif form == "split" and title[2] < 206:
        s["align"] = "left" if title[0] < 110 else "right"
    separate = abs(status[0] - title[0]) > 36 and abs(status[2] - title[2]) > 36
    long = scenes.width(row[8], s["body"]) > 0.84 * status[2]
    s["bodyAlign"] = "left" if separate or long else s["align"]
    signature = scenes.code(boxes, form, s)
    s["actionAlign"] = signature[-1]
    n = len(source["tabs"])
    w = (360 - 2 * s["inset"]) // n
    h = s["tabSize"] + 46 if s["display"] == "both" else 50
    s.update(
        tabWidth=w, tabCount=n, navHeight=h, navSlots=[[s["inset"] + i * w, 0, w, h] for i in range(n)]
    )
    s.update(tones.resolve(s))
    if not tones.validate(s):
        return None
    hybrid = dict(source, form=form, style=s, boxes=boxes, signature=list(signature))
    verify(hybrid)
    return hybrid


def train_only():
    rows = scenes.briefs()
    if scenes.split_digest(rows) != energy.data.MODEL["sources"]["partition"]:
        raise ValueError("Unexpected source partition")
    pools, styles = scenes.partition(rows, scenes.attributes())
    for row in rows:
        pool = pools[row[0]]
        if not 0 <= pool < 7:
            continue
        donors = styles[pool::8]
        samples = list(scenes.assemble(row, donors, epoch=" / donor-counterfactual-v1"))
        assert len(samples) == BATCH
        for r in samples:
            r.update(pool=pool, signature=list(r["signature"]))
            verify(r)
            r["rawActions"] = action_donors(r["style"], donors)
        yield row, samples


def sampled(x):
    """Reproduce the published sampler exactly while retaining donor indices."""
    rng = np.random.default_rng(SEED)
    recipients, donors, fields, family = [], [], [], []
    for g, columns in enumerate(energy.GROUPS.values()):
        i = np.repeat(np.arange(len(x)), TIMES)
        d = i // BATCH * BATCH + (i % BATCH + rng.integers(1, BATCH, size=len(i))) % BATCH
        j = rng.choice(columns, size=len(i))
        keep = (x[i, j] != x[d, j]) & (x[i, j] < SIZES[j]) & (x[d, j] < SIZES[j])
        recipients.extend(i[keep])
        donors.extend(d[keep])
        fields.extend(j[keep])
        family.extend([g] * int(keep.sum()))
    i, d, j, g = [np.asarray(v) for v in (recipients, donors, fields, family)]
    single = x[i].copy()
    single[np.arange(len(i)), j] = x[d, j]
    a, b, f = energy.pairs(x, np.random.default_rng(SEED), times=TIMES)
    assert np.array_equal(x[i], a) and np.array_equal(single, b) and np.array_equal(g, f)
    assert np.all(i // BATCH == d // BATCH)
    return i, d, j, g, single


def matched():
    rows, blocks = zip(*train_only(), strict=True)
    examples = [rec for block in blocks for rec in block]
    x = np.vstack([encode(r) for r in examples])
    assert len(rows) == 231
    i, d, j, g, single = sampled(x)
    totals = Counter()
    keep, frozen, rebuilt = [], [], []
    for k, (source, donor, field, family) in enumerate(zip(i, d, j, g, strict=True)):
        group = list(energy.GROUPS)[family]
        if np.any(x[[source, donor]] >= SIZES):
            totals["unseen"] += 1
            continue
        candidate = transplant(rows[source // BATCH], examples[source], examples[donor], group)
        if not candidate:
            totals["infeasible_or_ambiguous"] += 1
            continue
        y = encode(candidate)
        if np.any(y >= SIZES):
            totals["unseen"] += 1
            continue
        if y[field] != x[donor, field]:
            totals["primary_mismatch"] += 1
            continue
        # Keep *all* rebuilt variables except these computed side channels.
        # A sampled primary is always preserved, even if itself derived.
        stale = y.copy()
        for key in DERIVED[group]:
            col = CONTEXT.index(key)
            if col != field:
                stale[col] = x[source, col]
        assert y[field] == stale[field] == single[k, field] != x[source, field]
        keep.append(k)
        frozen.append(stale)
        rebuilt.append(y)
    idx = np.asarray(keep)
    assert len(idx) + sum(totals.values()) == len(i)
    print(
        "Training products", len(rows), "sampled", len(i), "retained", len(idx), "dropped", dict(totals)
    )
    return x, i, d, j, g, single, idx, np.vstack(frozen), np.vstack(rebuilt)


def energies(x):
    # Published estimators only. Do not load any validation or audit scores.
    values = {}
    for name, file in [("original", scenes.HERE / "choice-original.json"), ("context", OUT)]:
        model = json.loads(file.read_bytes())
        fields = model["fields"]
        if (
            energy.night.sha(model) != PUBLISHED[name]
            or model["base"] != energy.data.BASE
            or fields != CONTEXT[: len(fields)]
        ):
            raise ValueError("Unexpected estimator")
        values[name] = np.concatenate(
            [
                model["alpha"] * energy.graph(batch)
                + model["beta"] * logits(batch[:, : len(fields)], model, fields)
                for batch in np.array_split(x, math.ceil(len(x) / 4096))
            ]
        )
    return values


def wins(delta):
    return (delta > 1e-6).astype(float) + 0.5 * (np.abs(delta) <= 1e-6)


def interval(deltas, products):
    """Paired changes per product; descriptive, not a generalization claim."""
    n = np.bincount(products)
    means = np.bincount(products, weights=deltas)[n > 0] / n[n > 0]
    bootstrap = np.random.default_rng(SEED).choice(means, (5000, len(means))).mean(1)
    low, high = np.quantile(bootstrap, [0.025, 0.975])
    return np.round(100 * np.array([means.mean(), low, high]), 2).tolist()


def main():
    x, i, d, j, g, single, idx, stale, rebuilt = matched()
    parts = [x, single, stale, rebuilt]
    scores = energies(np.vstack(parts))
    changed = np.any(stale != rebuilt, axis=1)
    # Especially strict ablation: the published simple edit and the new
    # family-level edit are identical on *all* model features before repair.
    exact = np.all(stale == single[idx], axis=1) & changed
    groups = {"all": np.ones(len(idx), bool)}
    groups.update({name: g[idx] == k for k, name in enumerate(energy.GROUPS)})
    groups["single-identical"] = exact
    print(
        "Single-identical affected families",
        {name: int((exact & mask).sum()) for name, mask in groups.items()},
    )
    final = {}
    for model, raw in scores.items():
        a, b, c, e = np.split(raw, np.cumsum([len(part) for part in parts[:-1]]))
        full = a[i] - b
        print(model, "all simple edits", round(100 * wins(full).mean(), 2))
        gaps = [full[idx], a[i[idx]] - c, a[i[idx]] - e]
        final[model] = wins(gaps[-1])
        print(
            "family n changed / single stale coherent / paired stale-coherent pp [95%] / changed subset"
        )
        for group, mask in groups.items():
            m = changed & mask
            rates = [round(float(100 * wins(z[mask]).mean()), 2) for z in gaps]
            drop = wins(gaps[1][mask]) - wins(gaps[2][mask])
            affected = [round(float(100 * wins(z[m]).mean()), 2) for z in gaps[1:]]
            print(
                group,
                int(mask.sum()),
                int(m.sum()),
                rates,
                interval(drop, i[idx][mask] // BATCH),
                affected,
            )
        # Every unordered pair consists of two legitimate solver outputs.
        # There is no answer key. Report score separation, never accuracy.
        left, right = np.triu_indices(BATCH, 1)
        decks = a.reshape(-1, BATCH)
        distance = np.abs(decks[:, left] - decks[:, right])
        print(
            "Valid pairs",
            distance.size,
            "absolute gap >= log(4)",
            round(100 * np.mean(distance >= math.log(4)), 2),
            "%",
        )
    print(
        "Coherent preference shift from original to context, product mean pp [95%]",
        interval(final["context"] - final["original"], i[idx] // BATCH),
    )


if __name__ == "__main__":
    main()
