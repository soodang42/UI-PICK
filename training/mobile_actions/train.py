"""Fit local editor action associations from the authored topic mapping.

Run from the repository root with python training/mobile_actions/train.py.
No API, external packages, test app prompts or human preference files needed.
"""
from collections import Counter
from itertools import permutations
from pathlib import Path
import hashlib
import json

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
SOURCE = ROOT / "learning/catalog/flows.tsv"
OUTPUT = ROOT / "src/composed/action-fit.json"
# Only kinds present in the local composer. No notification/calculation controls.
ACTIONS = dict(record="field", track="chart", search="search", map="map",
               schedule="calendar", compare="cards", capture="photo",
               share="invite", discuss="chat", checklist="checklist", vote="vote",
               timer="timer", save="list", order="cards", review="choice", play="audio")


def load():
    rows = []
    for line in SOURCE.read_text(encoding="utf8").splitlines():
        if not line or line.startswith("#"):
            continue
        actions = line.split("\t")[2].split()
        kinds = tuple(sorted({ACTIONS[a] for a in actions if a in ACTIONS}))
        if len(kinds) >= 2:
            rows.append(kinds)
    return rows


def fit(rows):
    counts = Counter(k for row in rows for k in row)
    pairs = Counter(pair for row in rows for pair in permutations(row, 2))
    # Maximum likelihood of a companion being present, given each visible kind.
    prob = {a: {b: n/counts[a] for (p, b), n in pairs.items() if p == a} for a in counts}
    return counts, prob


def evaluate(rows):
    # Identical action combinations can recur under different category names.
    # Remove them as a group, and count each unique group once in the score.
    groups = sorted(set(rows))
    results = {"popularity": [], "conditional": []}
    for held in groups:
        train = [row for row in rows if row != held]
        counts, model = fit(train)
        for hidden in held:
            visible = [k for k in held if k != hidden]
            choices = sorted({k for row in rows for k in row}.difference(visible))
            score = {k: sum(model.get(a, {}).get(k, 0) for a in visible) for k in choices}
            for key, values in (("popularity", counts), ("conditional", score)):
                order = sorted(choices, key=lambda k: (-values[k], k))
                results[key].append(order.index(hidden)+1)
    def summarize(ranks):
        n = len(ranks)
        return {"first": ranks.count(1), "top3": sum(r <= 3 for r in ranks),
                "mrr": round(sum(1/r for r in ranks)/n, 4)}
    return {"source": SOURCE.relative_to(ROOT).as_posix(),
            "sha256": hashlib.sha256(SOURCE.read_bytes()).hexdigest(),
            "rows": len(rows), "groups": len(groups),
            "masked": len(results["conditional"]),
            "validation": "leave out every copy of an action set, mask one member",
            **{name: summarize(ranks) for name, ranks in results.items()}}


if __name__ == "__main__":
    data = load()
    report = evaluate(data)
    _, model = fit(data)
    OUTPUT.write_bytes((json.dumps(model, sort_keys=True, separators=(",", ":"))+"\n").encode())
    (HERE / "metrics.json").write_bytes((json.dumps(report, indent=2)+"\n").encode())
    print(report)
