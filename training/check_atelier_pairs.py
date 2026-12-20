"""Offline single-factor swap diagnostic on synthetic pool 7.

Pairs compare consistency with a fitted distribution, not human preference.
Changing one encoded factor can break derived relationships or be equally
plausible. A donor is another specification for the same brief. No rendering,
fitting, or selection of examples by score takes place.
"""
from collections import Counter, defaultdict
from hashlib import sha256
import json
import math
from pathlib import Path
from statistics import mean

from training.atelier_values import features, GROUPS

ROOT = Path(__file__).resolve().parents[1]


def read_holdout(specs, model):
    digest = sha256()
    briefs = defaultdict(list)
    indices = {k: {v: i for i, v in enumerate(vals)} for k, vals in model["values"].items()}
    with specs.open("rb") as stream:
        for raw in stream:
            digest.update(raw)
            row = json.loads(raw)
            if row["pool"] == 7:
                x = features(row)
                briefs[row["brief"]].append({k: lookup[x[k]] for k, lookup in indices.items()})
    if digest.hexdigest() != model["sources"]["sha256"]:
        raise ValueError("Corpus does not match fitted weights")
    if len(briefs) != 33 or any(len(rows) != 24 for rows in briefs.values()):
        raise ValueError("Unexpected holdout partition")
    return briefs


def logp(model, row, key):
    parents, probs, tables = model["model"][key]
    idx = 0
    for parent, table in zip(parents, tables):
        idx = idx * len(model["values"][parent]) + row[parent]
        probs = table.get(str(idx), probs)
    return math.log(max(probs[row[key]], 1e-9))


def score_change(model, rows, key):
    # Conditional odds P(value | all other fields, task) cancel the normalizer
    # and every factor except this field and its immediate children.
    factors = [key] + [k for k, (parents, _, _) in model["model"].items() if key in parents]
    prior = model["model"][key][1]
    donors = Counter(row[key] for row in rows)
    if len(donors) < 2:
        return None
    pairs = wins = ties = baseline = 0
    for row in rows:
        original = row[key]
        real = sum(logp(model, row, k) for k in factors)
        for value, n in donors.items():
            if original == value:
                continue
            changed = dict(row, **{key: value})
            delta = real - sum(logp(model, changed, k) for k in factors)
            pairs += n
            wins += n * (delta > 1e-10)
            ties += n * (abs(delta) <= 1e-10)
            baseline += n * (1 if prior[original] > prior[value]
                             else .5 if prior[original] == prior[value] else 0)
    # Every directed swap also occurs in reverse, balancing prior frequency.
    if 2 * baseline != pairs:
        raise ValueError("Unbalanced pairs")
    return pairs, (wins + .5 * ties) / pairs, baseline / pairs, ties / pairs


def evaluate(weights=ROOT / "server/atelier.json", specs=ROOT / ".local/atelier/train-specs.jsonl"):
    model = json.loads(weights.read_bytes())
    briefs = read_holdout(specs, model)
    report = {}
    for name, fields in GROUPS.items():
        by_brief = []
        tested = set()
        pairs = 0
        for rows in briefs.values():
            values = []
            for field in fields:
                result = score_change(model, rows, field)
                if result:
                    tested.add(field)
                    pairs += result[0]
                    values.append(result[1:])
            if values:
                by_brief.append(tuple(map(mean, zip(*values))))
        if not by_brief:
            raise ValueError("No varying fields in group")
        score, base, tie = map(mean, zip(*by_brief))
        report[name] = dict(briefs=len(by_brief), fields=len(tested), pairs=pairs,
                            conditional=round(score, 5), prior=round(base, 5), ties=round(tie, 5),
                            improved_briefs=sum(v[0] > v[1] + 1e-10 for v in by_brief),
                            fixed=sorted(set(fields) - tested))
    return report


if __name__ == "__main__":
    print("Synthetic swap consistency only. Equal field then brief weights; ties count half.")
    for group, stats in evaluate().items():
        print(group, json.dumps(stats))
