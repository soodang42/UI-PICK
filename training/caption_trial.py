"""Synthetic dev replay. Run python -B -m training.caption_trial.

Measures the potential of a pass *once actual labels are known*. The plan's
subject and snapshot are never substituted for the absent final labels.
Use the same synthetic headlines, actions, art opportunities and menu setup
as reading_transfer. No provider, user records, stored plans or training.
"""

from dataclasses import dataclass, replace
import json
import math
from types import SimpleNamespace

import numpy as np

from server import atelier, atelier_release, canvas, menu_study, scene_relation
from server.design_learning import CURRENT
from training import caption_width as font, reading_distance as data, reading_transfer as transfer


@dataclass(frozen=True)
class Box:
    x: int
    y: int
    w: int
    h: int


@dataclass(frozen=True)
class Hints:
    photo: Box
    title: Box
    action: Box
    heading: int
    weight: int
    label: int
    symbol: bool


def room(box, size, symbol):
    """Painted action's text room at 360 units, mirroring CanvasLayer."""
    pad = min(15, box.w*.08, box.h*.32)
    mark = min(box.h*.7, size*1.25, box.w*.28) if symbol else 0
    return box.w - 2*pad - mark - min(9, box.w*.06, mark*.34)


def separated(a, b, xgap=1, ygap=1):
    return (a.x+a.w+xgap <= b.x or b.x+b.w+xgap <= a.x or
            a.y+a.h+ygap <= b.y or b.y+b.h+ygap <= a.y)


def photo_relation(b, p):
    if separated(b, p):
        return "outside"
    if (p.x < b.x and p.y < b.y and b.x+b.w < p.x+p.w and b.y+b.h < p.y+p.h):
        return "inside"
    return "edge"


def safe(hints):
    # Content coordinates already exclude the tab strip. Use the tighter
    # bounds of scene_relation, including twelve vertical units of separation.
    a, t = hints.action, hints.title
    return (a.x >= 18 and a.x+a.w <= 342 and a.y >= 10 and a.y+a.h <= 522 and
            min(a.w, a.h) >= 44 and t.x >= 22 and t.x+t.w <= 338 and
            t.y >= 12 and t.y+t.h <= 500 and separated(a, t, 1, 12))


def adjust(hints, headline, action, measure, *, allowed=False, reduce=False, widen=True):
    """Pure numeric adjustment for the two measured labels, never edited UI.

    Caller must explicitly allow changes to the authored geometry and
    guarantee that no other content occupies the extra space. The model can
    abstain on unsupported copy. Never infer text from a route or screenshot.
    """
    if not allowed or not safe(hints):
        return hints
    state = hints
    for item, field, text, weight, minimum in (
        ("action", "label", action, 650, 14),
        ("title", "heading", headline, state.weight, 24),
    ):
        box, size = getattr(state, item), getattr(state, field)
        if not text or size < minimum:
            continue
        relation = photo_relation(box, state.photo)
        margin = 18 if item == "action" else 22
        # Keep centers exactly fixed; do not turn a compact gesture into a
        # full-width bar or extend an existing edge-straddling composition.
        extra = min(box.x-margin, 360-margin-box.x-box.w, (259-box.w)//2)
        if not widen or relation == "edge" or box.w >= 260:
            extra = 0
        floor = max(minimum, math.ceil(.87*size)) if reduce else size
        for new_size in range(size, floor-1, -1):
            needed = measure(text, new_size, weight)
            if needed is None or not math.isfinite(needed) or needed <= 0:
                break
            # Keep nominal line/interaction height, baseline and tap geometry.
            accepted = None
            for grow in range(extra+1):
                moved = replace(box, x=box.x-grow, w=box.w+2*grow)
                if grow and photo_relation(moved, state.photo) != relation:
                    break
                trial = replace(state, **{item: moved, field: new_size})
                if not safe(trial):
                    break
                width = room(moved, new_size, state.symbol) if item == "action" else moved.w
                if width >= needed+1:
                    accepted = trial
                    break
            if accepted is not None:
                state = accepted
                break
    return state


ARMS = ("prior", "rule_width", "learned_width", "learned_fit", "preserve_spread", "budget_1pct")
ROLES = ("headline", "action")


def guard(req):
    return (req.surface == "app" and not req.tasteHints and not req.continuity
            and not any(pattern.search(req.text) for pattern in
                        (scene_relation.FIXED, atelier.TYPE_FIXED, atelier.CTA_FIXED,
                         atelier.SHOT_FIXED, menu_study.FIXED)))


def deck(product):
    req = SimpleNamespace(text=product[0], surface="app", tasteHints=[], continuity="")
    rows, draw = transfer.profiles(req, True)
    study = canvas.visual_brief.study(req)
    tabs = [SimpleNamespace(label=t) for t in product[10].split("|")]
    sketches = [transfer.sketch(product, i, study[i], p, len(tabs)) for i, p in enumerate(rows)]
    plan = SimpleNamespace(sketches=sketches, tabs=tabs)
    canvas.visual_brief.rebalance(req, plan)
    menu_study.refine(req, plan)
    positions = scene_relation.calibrated(req.text, sketches)
    if len(positions) != 9 or not all(map(scene_relation.with_art, sketches)):
        raise ValueError("Incomplete synthetic scene")
    for s, r, p, hint in zip(sketches, positions, rows, draw, strict=True):
        size = s.typeBox[2]
        active = scene_relation.interaction(r, size, hint)
        yield Hints(Box(*r[:4]), Box(*r[4:7], math.ceil(size*1.09)), Box(*active),
                    size, p["weight"], p["label"], p["symbol"]), guard(req)


def verify(old, new):
    if new == old:
        return
    if not safe(new) or new.photo != old.photo or new.symbol != old.symbol or new.weight != old.weight:
        raise ValueError("Changed protected geometry or style")
    for name in ("title", "action"):
        a, b = getattr(old, name), getattr(new, name)
        if (a.y != b.y or a.h != b.h or 2*a.x+a.w != 2*b.x+b.w or b.w < a.w or
                (a.w != b.w and (b.w >= 260 or photo_relation(a, old.photo) == "edge" or
                                 photo_relation(a, old.photo) != photo_relation(b, new.photo)))):
            raise ValueError("Shift, photo conflict or wide control")


def variants(old, allowed, row, model):
    def rule(text, size, weight):
        return font.rule(text, size, "canvas")

    def learned(text, size, weight):
        return font.estimate(model, text, size, weight)

    yield old
    for measure, reduce in ((rule, False), (learned, False), (learned, True)):
        new = adjust(old, row[7], row[9], measure, allowed=allowed, reduce=reduce)
        verify(old, new)
        if not allowed and new != old:
            raise ValueError("Protected style changed")
        yield new


def copies(row, hints):
    return [
        dict(label=row[7], weight=hints.weight, width=hints.title.w, size=hints.heading),
        dict(label=row[9], weight=650, size=hints.label,
             width=round(room(hints.action, hints.label, hints.symbol), 3)),
    ]


def signature(h):
    # The same geometry metric as the spatial generator. Normalize the
    # interaction center to its nominal height without moving any element.
    a, t, p = h.action, h.title, h.photo
    return scene_relation._signature((p.x, p.y, p.w, p.h, t.x, t.y, t.w,
                                      a.x, a.y+a.h/2-26, a.w))


def preserve_spread(original, headline, action, measure, *, allowed=False, ratio=1.):
    """Search subsets of adjustments, using predictions only.

    Protect both mean and closest distances at every requested prefix.
    A narrower fallback may keep the inherited size or box unchanged.
    """
    if not allowed or len(original) != 9:
        return list(original)
    if not .99 <= ratio <= 1.:
        raise ValueError("Unexpected spread budget")

    def merit(h, old):
        def fits(text, size, weight, width, compact):
            estimate = measure(text, size, weight, compact)
            return estimate is not None and estimate+1 <= width

        score = []
        for compact in (True, False):
            a = fits(action, h.label, 650, room(h.action, h.label, h.symbol), compact)
            t = fits(headline, h.heading, h.weight, h.title.w, compact)
            score.extend((int(a and t), int(a)+int(t)))
        return (*score, h.heading+h.label-old.heading-old.label,
                old.action.w+old.title.w-h.action.w-h.title.w)

    def choices(h):
        yield h
        for widen in (True, False):
            for title, label in ((headline, action), (headline, None), (None, action)):
                yield adjust(h, title, label, measure, allowed=True, reduce=True, widen=widen)

    base = [signature(h) for h in original]
    bounds = {}
    for n in (3, 6, 9):
        pairs = [math.dist(a, b) for i, a in enumerate(base[:n]) for b in base[:i]]
        bounds[n] = min(pairs)*ratio, sum(pairs)*ratio
    # Each path holds cumulative merits, closest distance, distance sum,
    # chosen hints, and their signatures. Keep the unchanged route feasible.
    paths = [((0,)*6, math.inf, 0., [], [])]
    for n, old in enumerate(original, 1):
        floor, total_floor = bounds[3*((n+2)//3)]
        expanded = []
        baseline = None
        for h in dict.fromkeys(choices(old)):
            v, utility = signature(h), merit(h, old)
            for score, near, total, items, signatures in paths:
                distances = [math.dist(v, p) for p in signatures]
                low = min([near, *distances])
                combined = total+sum(distances)
                if low+1e-9 < floor or (n % 3 == 0 and combined+1e-9 < total_floor):
                    continue
                next_score = tuple(a+b for a, b in zip(score, utility, strict=True))
                path = next_score, low, combined, items+[h], signatures+[v]
                if path[3] == original[:n]:
                    baseline = path
                expanded.append(path)
        if baseline is None:
            raise ValueError("Lost baseline path")
        paths = sorted(expanded, key=lambda p: p[:3], reverse=True)[:24]
        if baseline not in paths:
            paths.append(baseline)
    return paths[0][3]


def stats(values, draws):
    delta = values-values[:, :1]
    ci = np.quantile(delta[draws].mean(axis=1), [.025, .975], axis=0)
    return dict(mean=values.mean(0).round(6).tolist(),
                change=delta.mean(0).round(6).tolist(), band95=ci.round(6).tolist())


def summary(decks, texts, actual, n):
    # Axes are topic, position, arm, role. Only topics are resampled.
    shape = (len(decks), 9, len(ARMS), 2)
    observed = np.asarray([[d["lines"] > 1, d["width"]+1 > x["width"],
                            d["compactWidth"] > x["width"]+.5]
                           for x, d in zip(texts, actual, strict=True)])
    wraps, slack, compact = observed.T.reshape(3, *shape)[:, :, :n]
    rows = [v for deck in decks for group in deck[:n] for v in group]
    boxes = np.asarray([[v.title.w, v.action.w] for v in rows]).reshape(*wraps.shape)
    sizes = np.asarray([[v.heading, v.label] for v in rows]).reshape(*wraps.shape)
    spread = np.asarray([signature(v) for v in rows]).reshape(len(decks), n, len(ARMS), -1)
    i, j = np.triu_indices(n, 1)
    distances = np.linalg.norm(spread[:, i]-spread[:, j], axis=-1)
    for check_dist in (distances.min(1), distances.mean(1)):
        if np.any(check_dist[:, -2:] < check_dist[:, :1]*[1., .99]-1e-8):
            raise ValueError("Lost a prefix diversity floor")
    extra = boxes - boxes[:, :, :1]
    shrink = sizes[:, :, :1] - sizes
    draws = np.random.default_rng(202612).integers(len(decks), size=(3000, len(decks)))

    def counts(t):
        return t.sum(axis=(0, 1)).tolist()

    return dict(
        per_arm=len(rows)//len(ARMS),
        unsafe_prior=sum(not safe(d[0]) for deck in decks for d in deck[:n]),
        wrap=counts(wraps), one_px_short=counts(slack), compact_too_wide=counts(compact),
        new_wrap=counts(wraps & ~wraps[:, :, :1]),
        new_compact_failure=counts(compact & ~compact[:, :, :1]),
        either_wrap=counts(wraps.any(-1)), either_compact=counts(compact.any(-1)),
        both_wrap=counts(wraps.all(-1)), widen=counts(extra > 0), smaller=counts(shrink > 0),
        max_extra=extra.max((0, 1)).tolist(), max_shrink=shrink.max((0, 1)).tolist(),
        extra_px=counts(extra), smaller_px=counts(shrink),
        wrap_rate=stats(wraps.any(-1).mean(1), draws),
        nearest=stats(distances.min(1), draws), mean_distance=stats(distances.mean(1), draws),
        nearest_loss_topics=(distances.min(1) < distances.min(1)[:, :1]-1e-10).sum(0).tolist(),
    )


def run():
    font.check()
    model = json.loads((font.OUT / "model.json").read_bytes())
    if model.get("version") != 1 or model.get("coarse") is not False:
        raise ValueError("Unexpected calibration")
    subjects = data.products("dev")
    if len(subjects) != 33:
        raise ValueError("Development split changed")
    token = CURRENT.set(atelier_release.for_request(None))
    decks, texts = [], []

    def measure(text, size, weight, compact=False):
        return font.estimate(model, text, size, weight, compact)

    try:
        for product in subjects:
            font.check()
            groups = []
            cases = list(deck(product))
            # Sensitivity comparison, not a claim that 1% is optimal.
            alternatives = [
                preserve_spread([old for old, _ in cases], product[7], product[9], measure,
                                allowed=all(flag for _, flag in cases), ratio=ratio)
                for ratio in (1., .99)
            ]
            for (old, allowed), *options in zip(cases, *alternatives, strict=True):
                group = list(variants(old, allowed, product, model))
                for selected in options:
                    verify(old, selected)
                    group.append(selected)
                groups.append(group)
                for v in group:
                    texts.extend(copies(product, v))
            decks.append(groups)
    finally:
        CURRENT.reset(token)
    font.check()
    actual = data.probes("type", texts)
    font.check()
    return dict(
        split="synthetic-dev", topics=len(decks), arms=ARMS, roles=ROLES,
        note="Single-line pressure on known copy at 360 units before browser fit. No rendered app. "
             "Spatial distances compare proposal geometry only. CI paired over topics.",
        prefixes={n: summary(decks, texts, actual, n) for n in (3, 6, 9)},
    )


if __name__ == "__main__":
    print(json.dumps(run(), allow_nan=False))
