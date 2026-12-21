"""Offline geometric dissimilarity for corresponding mobile menu measurements.

Compare the same ordered labels at the same viewport width and selected tab.
Slot indices encode correspondence. There are no strings in the measurement
to verify it. Boxes are (left, top, width, height[, radius]) in a 360-wide
menu-local coordinate system. Only font size is in actual CSS pixels.

This is a bounded, symmetric training target, not a perceptual score or a
mathematical metric. It deliberately ignores color, copy, icon artwork, and
layout pressure. Scales and weights below are explicit measurement choices.
"""

from math import isfinite


def _count(r):
    n = len(r["hits"])
    if not n or n != len(r["words"]) or n != len(r["icons"]):
        raise ValueError("Expected corresponding hits, words and icons")
    if r["top"] not in (0, 1) or r["format"] not in ("text", "inline", "stack"):
        raise ValueError("Unknown menu position or format")
    return n


def _soft(delta, span):
    # Smoothstep from 0 to 1. A discrepancy of 1/10 of the scale contributes
    # only 0.028 of that feature's weight. Large outliers cannot take over.
    if not delta:
        return 0.0
    t = abs(delta) / span
    return 1.0 if t >= 1 else t * t * (3 - 2 * t)


def _shape(a, b, track):
    if a is None or b is None:
        return float(a is not b)
    x, y, w, h, radius = a
    u, v, s, t, rounding = b
    # Uniform circular CSS corners cannot exceed half the short dimension.
    r = min(2 * radius, w, h)
    q = min(2 * rounding, s, t)
    # Compare centers so symmetric width changes do not also count as shifts.
    return (
        .15 * _soft(x - u + .5 * (w - s), 24 if track else 32)
        + .20 * _soft(y - v + .5 * (h - t), 16)
        + .20 * _soft(w - s, 54 if track else 32)
        + .20 * _soft(h - t, 24 if track else 16)
        + .25 * _soft(r - q, 36 if track else 20)
    )


def _content(a, b, dx, dy, icon):
    if a is None or b is None:
        return float(a is not b)
    x, y, w, h = a
    u, v, s, t = b
    # Label and glyph centers relative to the hit center. Moving an entire
    # destination then contributes to slot placement only.
    return .25 * (
        _soft(x - u + .5 * (w - s) - dx, 18)
        + _soft(y - v + .5 * (h - t) - dy, 12)
        + _soft(w - s, 10 if icon else 16)
        + _soft(h - t, 10 if icon else 7)
    )


def _gap(a, b):
    # Positive clear space on the separating axis, negative for overlap.
    x, y, w, h = a
    u, v, s, t = b
    return max(x - u - s, u - x - w, y - v - t, v - y - h)


def distance(left, right):
    """Return [0, 1] dissimilarity. A top/bottom switch alone contributes 0.06."""
    n = _count(left)
    if n != _count(right):
        raise ValueError("Compare the same destinations")
    a, b = left["hits"], right["hits"]
    aw, bw = left["words"], right["words"]
    ai, bi = left["icons"], right["icons"]
    slots = words = icons = gaps = spaces = 0.0
    for j in range(n):
        x, y, w, h = a[j]
        u, v, s, t = b[j]
        dx = x - u + .5 * (w - s)
        dy = y - v + .5 * (h - t)
        slots += .25 * (_soft(dx, 24) + _soft(dy, 16) + _soft(w - s, 30) + _soft(h - t, 20))
        words += _content(aw[j], bw[j], dx, dy, False)
        icons += _content(ai[j], bi[j], dx, dy, True)
        if j:
            gaps += _soft(_gap(a[j-1], a[j]) - _gap(b[j-1], b[j]), 12)
        if aw[j] is not None and bw[j] is not None and ai[j] is not None and bi[j] is not None:
            spaces += _soft(_gap(aw[j], ai[j]) - _gap(bw[j], bi[j]), 8)

    # Fixed denominators keep the contribution of a lone glyph proportional
    # to its share of the menu. Missing features never redistribute weight.
    score = (
        .06 * (left["top"] != right["top"])
        + .15 * (left["format"] != right["format"])
        + .13 * _shape(left["track"], right["track"], True)
        + .03 * _soft(left["extent"] - right["extent"], 24)
        + .19 * _shape(left["marker"], right["marker"], False)
        + .04 * _soft(left["size"] - right["size"], 4)
        + (.13 * slots + .07 * words + .12 * icons + .04 * spaces) / n
        + .04 * gaps / max(n - 1, 1)
    )
    if not isfinite(score):
        raise ValueError("Nonfinite menu measurement")
    return min(float(score), 1.0)


def pressure(record, width):
    """Separate warning totals at the actual width, independent of distance.

    clip is the probe's label clipping total. touch counts hit rectangles
    under 44 CSS px in either dimension. overlap counts unordered hit-hit and
    ink-ink pairs (including word-icon within a slot). Deliberate nesting in
    hits, backgrounds and selected markers does not count as a collision.
    overflow counts boxes outside the viewport or the menu's vertical extent.
    Allow 0.05 CSS px for accumulated edge rounding in geometry comparisons
    and 0.01 CSS px on individual hit sizes. This is not accessibility proof.
    """
    _count(record)
    if not isfinite(width) or width <= 0:
        raise ValueError("Expected a positive viewport width")
    scale = width / 360
    eps = .05 / scale
    hits = record["hits"]
    ink = [r for key in ("words", "icons") for r in record[key] if r is not None]
    boxes = [record["track"], *hits, *ink]
    if record["marker"] is not None:
        boxes.append(record["marker"])
    height = record["extent"]
    clipped = record["clipped"]
    if not isfinite(height) or height < 0 or not isfinite(clipped) or clipped < 0:
        raise ValueError("Expected nonnegative menu extent and clipping count")
    if any(not all(map(isfinite, box)) for box in boxes):
        raise ValueError("Nonfinite box measurement")
    overflow = sum(
        x < -eps or x + w > 360 + eps or y < -eps or y + h > height + eps
        for x, y, w, h, *_ in boxes
    )
    overlap = sum(
        _gap(a, b) < -eps for layer in (hits, ink) for i, a in enumerate(layer) for b in layer[:i]
    )
    touch = sum(min(w, h) * scale < 44 - .01 for _, _, w, h in hits)
    return dict(clip=float(clipped), overlap=int(overlap), touch=int(touch),
                overflow=int(overflow))
