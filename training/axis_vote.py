"""Portable decoder for an ensemble trained on public geometry only.

Every terminal is a smoothed summary of several applications. No app IDs,
training examples, text, color or media tokens enter the inference object.
"""

from training import anchor_decode as decode
from training.anchor_math import vector


def traverse(tree, attrs):
    at = 0
    for _ in range(len(tree)):
        item = tree[at]
        if len(item) == 1:
            return item[0]
        j, cut, left, right = item
        at = left if attrs[j] <= cut else right
    raise ValueError("Invalid condition tree")


def vote(sketch, bank, bins):
    attrs = vector(sketch.focus, sketch.typeBox)
    out = [[0.0] * bins for _ in range(4)]
    if not bank:
        raise ValueError("Missing trees")
    for tree in bank:
        histogram = traverse(tree, attrs)
        if len(histogram) != 4:
            raise ValueError("Missing coordinate summaries")
        for row, packed in zip(out, histogram, strict=True):
            if len(packed) != bins or min(packed) < 0:
                raise ValueError("Invalid coordinate summary")
            scale = sum(packed)
            if scale <= 0:
                raise ValueError("Empty distribution")
            for j, v in enumerate(packed):
                row[j] += v / scale / len(bank)
    return out


def probabilities(sketch, model):
    outputs = []
    for entry in model["experts"]:
        if entry["kind"] == "neural":
            output = decode.probabilities(sketch, entry["model"])
        else:
            output = vote(sketch, entry["model"], model["bins"])
        outputs.append((entry["weights"], output))
    return [[sum(w[i] * a[i][j] for w, a in outputs) for j in range(model["bins"])] for i in range(4)]
