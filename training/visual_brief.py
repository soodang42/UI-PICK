"""Fit a joint prior over art direction, never a list of deployable screens."""
import argparse
import json
import math
from pathlib import Path
from statistics import mean

ROOT=Path(__file__).resolve().parents[1]
DATA=Path(__file__).with_suffix(".json")
OUT=ROOT/"server"/"visual_brief.json"

def observe(variant):
    planes=[b["plane"] for b in variant["pages"][0]["blocks"]]
    words=[p for p in planes if p["size"]]
    title=max(words,key=lambda p:p["size"])
    # First reading, media field, dominant type, density. No app-specific keys,
    # samples, drawing or copy are used during inference.
    fields=[p for p in planes if (p.get("photo") or p["paths"] or
            p["fill"]!="none" and not p["size"]) and 9800<p["h"]*p["w"]<178200]
    focus=max(fields or [title],key=lambda p:p["h"]*p["w"])
    return [focus["w"],focus["h"],focus["y"]+focus["h"]/2,title["y"]+title["h"]/2,
            title["size"],len(words),mean(p["size"] for p in words)]

def fit(rows):
    m=len(rows)
    mu=[mean(col) for col in zip(*rows)]
    d=len(mu)
    centered=[[x-u for x,u in zip(row,mu)] for row in rows]
    cov=[[sum(row[i]*row[j] for row in centered)/(m-1) for j in range(d)] for i in range(d)]
    # Shrink the small-sample covariance 35% toward the diagonal.
    lower=[[0.0]*d for _ in range(d)]
    for i in range(d):
        for j in range(i+1):
            a=cov[i][j]*(1 if i==j else .65)-sum(lower[i][k]*lower[j][k] for k in range(j))
            lower[i][j]=math.sqrt(max(.001,a)) if i==j else a/lower[j][j]
    return dict(n=m,mean=mu,lower=lower)

if __name__=="__main__":
    parser=argparse.ArgumentParser()
    parser.add_argument("--extract",type=Path,nargs="+")
    args=parser.parse_args()
    if args.extract:
        rows=[observe(v) for file in args.extract for v in json.loads(file.read_text(encoding="utf8"))["variants"]]
        DATA.write_text(json.dumps(rows,indent=1)+"\n",encoding="utf8")
    result=fit(json.loads(DATA.read_text(encoding="utf8")))
    OUT.write_text(json.dumps(result,indent=1)+"\n",encoding="utf8")
    print(result["n"],result["mean"])
