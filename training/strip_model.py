"""Inputs observable at planning time; no renderer, content lookup or templates."""


def clipped(value, end):
    return min(1.0, abs(value) / end)


def label_span(text):
    return sum(0.28 if c.isspace() else 0.62 if ord(c) < 128 else 0.93 for c in text)


def dimensions(row, labels):
    side, h, pad, gap, r, mode = row
    n = len(labels)
    room = (360 - 2 * pad) / n
    spans = [label_span(t) for t in labels]
    goal = 15 if mode == 0 else 13
    text = min(goal, (room - 6) / max(1.0, max(spans)))
    # Approximate only the format forced by available space. The target
    # observations come separately from live DOM boxes at other widths.
    present = sum(room >= w * text + 35 for w in spans)
    aligned = mode == 3 and room >= max(spans) * text + 37
    single = mode == 3 and not aligned and present > 0
    stack = mode == 2 or mode == 3 and not aligned and not single
    return (
        side,
        h,
        pad,
        gap,
        r,
        mode,
        text,
        int(stack),
        int(aligned),
        int(single),
        h + gap + min(gap, 7),
        h >= 64 and r >= 16 and stack,
        n,
        room,
    )


def fields(a, b):
    side = a[0] != b[0]
    fmt = (a[5] == 0) != (b[5] == 0)
    horizontal = (a[8] or a[9]) != (b[8] or b[9])
    equal = not side and not fmt and not horizontal
    w = clipped(a[2] - b[2], 24)
    r = clipped(a[4] - b[4], 24)
    h = clipped(a[1] - b[1], 20)
    gap = clipped(a[3] - b[3], 12)
    size = clipped(a[6] - b[6], 4)
    total = clipped(a[10] - b[10], 24)
    return (
        side,
        fmt,
        horizontal,
        a[7] != b[7],
        a[8] != b[8],
        a[9] != b[9],
        a[11] != b[11],
        fmt and horizontal,
        fmt and not horizontal,
        w,
        w * w,
        r,
        r * r,
        h,
        h * h,
        gap,
        gap * gap,
        size,
        total,
        total * total,
        abs(min(a[4], 10) - min(b[4], 10)) / 10,
        clipped(a[13] - b[13], 20),
        equal * w,
        equal * r,
        equal * h,
        equal * total,
    )


def predict(a, b, coef):
    return max(0.0, min(1.0, sum(w * t for w, t in zip(coef, fields(a, b), strict=True))))
