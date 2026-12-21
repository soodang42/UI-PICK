"""Choose conditional menu samples only; no proposal is drawn here."""

from collections import Counter
from functools import lru_cache

from training.strip_model import dimensions, predict

SAMPLES = 24
PREFIX = (3, 6, 9)


def extent(row):
    # Upper estimate of the track envelope at 360, allowing floating margins.
    top, h, x, y, _, mode = row
    gap = max(5 if x else 0, min(y, 12))
    return max(57 if mode == 2 else 44, h) + gap + (4 if top else min(gap, 7))


def role(r):
    return r[0], r[-1]


def summary(rows, metric):
    total = 0.0
    closest = 1.0
    result = []
    seen = set()
    for i, row in enumerate(rows):
        seen.add(role(row))
        for j in range(i):
            d = metric(rows[j], row)
            total += d
            closest = min(closest, d)
        if i + 1 in PREFIX:
            result.append((closest, total * 2 / (i * (i + 1)), len(seen)))
    return result


def rank(original, alternatives, labels, coef, *, control=None):
    # Preserve each slot's own conditioning on focus and type dimensions.
    # No shuffling tabs or transplanting a strip from another draft.
    if len(original) != 9 or len(labels) not in (3, 4) or not alternatives:
        return original
    if any(len(deck) != 9 for deck in alternatives):
        return original
    if any(not s.strip() or len(s) > 5 for s in labels):
        return original

    @lru_cache(maxsize=256)
    def state(row):
        return dimensions(row, labels)

    @lru_cache(maxsize=1024)
    def score(a, b):
        if control is not None:
            return control(state(a), state(b))
        return predict(state(a), state(b), coef)

    bound = summary(original, score)
    ceiling = max(map(extent, original))
    budget = sum(map(extent, original))
    counts = Counter(map(role, original))

    def grade(deck):
        areas = list(map(extent, deck))
        if max(areas) > ceiling or sum(areas) > budget:
            return -1
        dist = Counter(map(role, deck))
        if any(abs(dist[k] - counts[k]) > 1 for k in counts.keys() | dist.keys()):
            return -1
        values = summary(deck, score)
        if any(a + 1.0e-10 < b for row, prev in zip(values, bound) for a, b in zip(row, prev)):
            return -1
        return sum(lo + mean for lo, mean, _ in values)

    # Consider full draws, then at most two coordinate sweeps. Fallback
    # remains a feasible incumbent for the entire search.
    best = list(original)
    gain = grade(best)
    for deck in alternatives:
        v = grade(deck)
        if v > gain + 1.0e-9:
            best, gain = list(deck), v
    for _ in range(2):
        before = gain
        for i in range(len(best)):
            choice = best[i]
            for option in dict.fromkeys([original[i], *(d[i] for d in alternatives)]):
                if option == choice:
                    continue
                best[i] = option
                v = grade(best)
                if v > gain + 1.0e-9:
                    choice, gain = option, v
            best[i] = choice
        if gain == before:
            break
    return best
