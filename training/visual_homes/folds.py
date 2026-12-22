"""Calibrate available vertical space on actual 318 x 612 gallery phones.

Each row is the predicted cumulative height up to the button plus the
remaining measured space in unscaled CSS pixels. No prompt, brand or image is
needed at inference time. Validate on other applications, not sibling styles.
"""
from collections import defaultdict
import csv
from pathlib import Path
import json
import math

SOURCE = Path(__file__).with_suffix(".csv")
OUTPUT = SOURCE.parents[2] / "src/composed/limits.json"
Q = 0.04


def fit(data):
    groups = defaultdict(list)
    for app, lead, room in data:
        for key in ["*", lead[0], lead]:
            groups[key].append(room)
    # Pool sparse cohorts by whether a separate heading is present.
    return {k: sorted(values)[math.floor(Q * len(values))]
            for k, values in sorted(groups.items()) if len(values) >= 12}


def error(y, level):
    return (y-level) * (Q if y >= level else Q-1)


def validate(data):
    scores = []
    for held in sorted(set(app for app, _, _ in data)):
        model = fit([r for r in data if r[0] != held])
        for app, lead, room in data:
            if app != held:
                continue
            chosen = model.get(lead, model[lead[0]])
            scores.append([error(room, bound) for bound in [495, 452, model["*"], chosen]])
    return [round(sum(s) / len(s), 4) for s in zip(*scores)]


if __name__ == "__main__":
    with SOURCE.open(encoding="utf8") as stream:
        rows = [(r["app"], r["lead"], int(r["room"])) for r in csv.DictReader(stream)]
    assert len(rows) == 567 and len(set(k for k, _, _ in rows)) == 63
    scores = validate(rows)
    print("Held-out pinball loss (495, 452, pooled, conditional)", scores)
    print(fit(rows))
    if scores[-1] >= min(scores[:-1]):
        raise ValueError("Leave the runtime unchanged")
    OUTPUT.write_text(json.dumps(fit(rows), separators=(",", ":")) + "\n", encoding="utf8")
