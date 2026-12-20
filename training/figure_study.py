"""Fit conditional figure-ground, type and action relationships.

python -m training.figure_study [<reference result.json> ...]
Retain only numeric observations. No screen IDs, copy, artwork or labels.
"""
import argparse
import json
from pathlib import Path
from statistics import mean, median

from training.visual_brief import fit

DATA = Path(__file__).with_suffix(".json")
OUT = Path(__file__).resolve().parents[1] / "server" / "figure_study.json"


def observe(variant):
    blocks = variant["pages"][0]["blocks"]
    planes = [b["plane"] for b in blocks if b["plane"]["y"] < 540]
    visible = [p for p in planes if p["size"] or p["icon"]]
    words = [p for p in visible if p["size"]]
    area = lambda p: p["w"]*p["h"]
    fields = [p for p in planes if not p["size"] and not p["icon"]
              and (p.get("photo") or p["paths"] or p["fill"] != "none")
              and 9800 < area(p) < 360*495]
    if not words or not fields:
        return None
    hero = max(fields, key=area)
    display = max(words, key=lambda p:p["size"])
    cy = lambda p: p["y"]+p["h"]/2

    def inside(p):
        return (hero["x"] <= p["x"]+p["w"]/2 <= hero["x"]+hero["w"]
                and hero["y"] <= cy(p) <= hero["y"]+hero["h"])

    # Cap repeated marks so a busy chart cannot dominate the tiny corpus.
    rows = []
    for p in sorted(visible, key=cy):
        if not rows or cy(p)-cy(rows[-1][0]) > 11:
            rows.append([p])
        else:
            rows[-1].append(p)
    paired = sum(any(a["x"]+a["w"] <= b["x"]+3 for a in row for b in row if a is not b)
                 for row in rows)
    actions = [b["plane"] for b in blocks if b.get("items") and b["plane"]["y"] < 540]
    buttons = [p for p in actions if p["size"] and p["h"]>=44 and p["fill"]!="none"]
    length = median(len("".join(b["label"].split())) for b in blocks if b["plane"]["size"]
                    and b["plane"]["y"] < 540)
    return [hero["w"], hero["h"], cy(hero), int(inside(display)),
            min(5,sum(map(inside,visible))), min(4,paired),
            min(2,sum(bool(p["icon"]) and not p["size"] for p in actions)),
            max((p["w"] for p in buttons),default=0),
            length, min(4,sum(bool(p["icon"]) for p in visible))]


def observations(files):
    for file in files:
        result = json.loads(file.read_text(encoding="utf8"))
        for v in result["variants"]:
            row = observe(v)
            if row is not None:
                yield row


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("references", nargs="*", type=Path)
    parser.add_argument("--compare", nargs="+", type=Path)
    args = parser.parse_args()
    rows = list(observations(args.references)) if args.references else json.loads(DATA.read_text(encoding="utf8"))
    if len(rows) < 10:
        parser.error("At least 10 observable mobile homes are required.")
    if args.references:
        DATA.write_text(json.dumps(rows,indent=1)+"\n",encoding="utf8")
    model = fit(rows)
    OUT.write_text(json.dumps(model,indent=1)+"\n",encoding="utf8")
    print(model["n"], "references", [round(x,2) for x in model["mean"]])
    if args.compare:
        other = list(observations(args.compare))
        print(len(other), "excluded from fit", [round(mean(xs),2) for xs in zip(*other)])
