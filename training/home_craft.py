"""Fit a small home quality ranker without image, copy or subject features.

From repository root run python -m training.home_craft. Only --extract needs
private source captures. Folds always hold out an entire project, including
both its generated and art-directed screens. An anonymous group index selects
the fold; the model never receives that index.
"""
from __future__ import annotations

import argparse
import json
import sys
from math import exp
from pathlib import Path
from statistics import mean, median, pstdev

ROOT=Path(__file__).resolve().parents[1]
if __package__ in ("",None):
    sys.path.insert(0,str(ROOT))

from server.home_craft import FIELDS, features, score

DATA=ROOT/"training/home_craft_features.json"
MODEL=ROOT/"server/home_craft.json"
# Minimum natural scale per feature prevents tiny samples from assigning
# outsized leverage to near-constant values. No fitted external statistics.
MIN_SCALE=(1,.12,60,60,3,2,4,5,18,5)
PENALTY=.35


def extract():
    groups=[]
    for raw,curated in (("coast-sea","editorial-sea"),("open-match","editorial-match")):
        groups.append([])
        for name in (raw,curated):
            data=json.loads((ROOT/".local/glass"/name/"result.json").read_text(encoding="utf8"))
            rows=[features(v["pages"][0]["blocks"]) for v in data["variants"]]
            if len(rows)!=9:
                raise ValueError("Unexpected number of proof sheets")
            groups[-1].append(sorted(rows))
    return groups


def train(groups):
    # All cross-style comparisons within a product share total weight 1.
    # These are weak group labels; variants at the same index are not pairs.
    rows=[r for g in groups for cohort in g for r in cohort]
    cols=list(zip(*rows))
    center=[mean(c) for c in cols]
    scale=[max(s,pstdev(c)) for s,c in zip(MIN_SCALE,cols)]
    weights=[0.]*len(FIELDS)
    def transform(row):
        return [min(2.5,max(-2.5,(x-m)/s)) for x,m,s in zip(row,center,scale)]
    pairs=[[a-b for a,b in zip(transform(better),transform(worse))]
           for raw,curated in groups for better in curated for worse in raw]
    # L2-regularized pairwise logistic regression, fixed hyperparameters.
    for _ in range(240):
        gradient=[-PENALTY*w for w in weights]
        for delta in pairs:
            probability=1/(1+exp(sum(w*x for w,x in zip(weights,delta))))
            for j,x in enumerate(delta):
                gradient[j]+=x*probability/len(pairs)
        weights=[w+.07*g for w,g in zip(weights,gradient)]
    targets={}
    for j,k in enumerate(FIELDS):
        samples=[r[j] for _,curated in groups for r in curated
                 if r[j] or k not in ("action_type","action_height")]
        if k not in ("small_share","edge_spread"):
            targets[k]=round(median(samples))
    model=dict(weights=[round(v,8) for v in weights],center=[round(v,8) for v in center],
               scale=[round(v,8) for v in scale],targets=targets)
    model["keep_above"]=round(median(score(row,model) for _,better in groups for row in better),8)
    return model


def evaluate(groups):
    reports=[]
    for i,(raw,curated) in enumerate(groups):
        model=train(groups[:i]+groups[i+1:])
        a=[score(r,model) for r in curated]
        b=[score(r,model) for r in raw]
        wins=sum(x>y for x in a for y in b)
        ties=sum(x==y for x in a for y in b)
        reports.append(dict(held_out_group=i,held_out_screens=len(a)+len(b),wins=wins,ties=ties,
                            comparisons=len(a)*len(b)))
    return reports


def build(groups):
    if len(groups)!=2 or any(len(g)!=2 for g in groups) or any(
        len(c)!=9 or any(len(r)!=len(FIELDS) for r in c) for g in groups for c in g):
        raise ValueError("Expected two anonymous groups of nine raw and nine edited samples")
    return dict(version=1,fields=list(FIELDS),examples=36,supervision="art_direction_proxy",
                l2=PENALTY,holdout=evaluate(groups),**train(groups))


if __name__=="__main__":
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--extract",action="store_true",help="Read the original local proof sheets.")
    if parser.parse_args().extract:
        DATA.write_text(json.dumps(dict(fields=FIELDS,groups=extract()),separators=(",",":"))+"\n",encoding="utf8")
    dataset=json.loads(DATA.read_text(encoding="utf8"))
    if dataset["fields"]!=list(FIELDS):
        raise ValueError("Feature schema mismatch")
    model=build(dataset["groups"])
    MODEL.write_text(json.dumps(model,indent=2)+"\n",encoding="utf8")
    print(model["holdout"],model["targets"])
