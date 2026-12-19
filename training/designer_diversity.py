"""Find and order nine composition neighbourhoods from annotated UI geometry."""
import csv
from collections import Counter
from hashlib import sha256
import json
import math
import os
from pathlib import Path
import re
import sys

for name in ("OMP_NUM_THREADS","OPENBLAS_NUM_THREADS","MKL_NUM_THREADS"):
    os.environ[name]="1"
import numpy as np
from sklearn.cluster import KMeans
from sklearn.linear_model import LogisticRegression

ROOT=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT))
from learning.layout.train import BOX, LEX

MEDIA={"IMAGE","VIDEO","MAP"}
TYPE={"TEXT","LABEL"}
CONTROL={"BUTTON","TEXT_INPUT","CHECKBOX","SWITCH","SLIDER","RADIO_BUTTON"}
KINDS=MEDIA | TYPE | CONTROL | {"PICTOGRAM","LIST_ITEM"}
FIELDS=("focusX","focusY","area","toolsY","density","media","type","rows","icons","controls",
        "horizontal","vertical","grid","asymmetry","wide","foot","cap")
SEED=12019
TAG=re.compile(r"(?:^|, |\()([A-Z_]{3,})(?= )")


def extract(description):
    """Normalize role masses, point-of-interest boxes and repetition only."""
    seen=set()
    boxes=[]
    for kind,*coords in BOX.findall(description):
        if kind not in KINDS:
            continue
        a,b,c,d=map(int,coords)
        key=kind,a,b,c,d
        w,h=(b-a)/999,(d-c)/999
        if key in seen or w<.02 or h<.01 or w*h>.90:
            continue
        seen.add(key)
        boxes.append((kind,(a+b)/1998,(c+d)/1998,w,h,w*h))
    if len(boxes)<3:
        return None
    mass=Counter()
    # Ignore nested list containers when finding dominant content.
    anchors=[q for q in boxes if q[0] not in CONTROL and q[0]!="LIST_ITEM"]
    if not anchors:
        return None
    focus=max(anchors,key=lambda b:b[-1])
    tools=[q for q in boxes if q[0] in CONTROL]
    controls=max(tools,key=lambda q:q[-1])[2] if tools else .5
    col,row=Counter(),Counter()
    centers=set()
    bottom=top=left=0
    for kind,x,y,w,h,area in boxes:
        mass[kind]+=area
        if kind=="LIST_ITEM":
            continue
        centers.add((round(x*12),round(y*24)))
        col[round((x-w/2)*16)]+=1
        row[round(y*24)]+=1
        left+=area*x
        bottom+=area*(y>=.67)
        top+=area*(y<.33)
    body=sum(mass.values())-mass["LIST_ITEM"]
    def share(kinds):
        return sum(mass[k] for k in kinds)/body
    repeatsX=sum(n>=3 for n in col.values())
    repeatsY=sum(n>=2 for n in row.values())
    return [focus[1],focus[2],focus[-1],controls,min(1,math.sqrt(len(centers)/42)),
            share(MEDIA),share(TYPE),min(1,mass["LIST_ITEM"]),share({"PICTOGRAM"}),share(CONTROL),
            min(1,(max(row.values())-1)/5), min(1,(max(col.values())-1)/7),
            min(1,(repeatsX*repeatsY)**.5/5),abs(left/body-.5)*2,focus[3],bottom/body,top/body]


def split(name,used):
    path=ROOT/".local/screenai"/(name+".csv")
    rows=[]
    n=0
    with path.open(encoding="utf-8-sig",newline="") as stream:
        for row in csv.DictReader(stream):
            uid=row["screen_id"]
            if not uid or uid in used:
                raise ValueError("Repeated screen")
            used.add(uid)
            n+=1
            desc=row["screen_annotation"]
            values=extract(desc)
            if values is None:
                continue
            caption=TAG.sub(" ",desc)
            rows.append(([int(bool(rx.search(caption))) for rx in LEX.values()],values))
    x,y=map(np.array,zip(*rows))
    if not np.isfinite(y).all() or y.min()<0 or y.max()>1.00001:
        raise ValueError("Unexpected geometry")
    return x,y,dict(total=n,usable=len(x),sha256=sha256(path.read_bytes()).hexdigest())


def round6(v):
    return np.round(v,6).tolist()


def main():
    used=set()
    x,y,meta=split("train",used)
    center=y.mean(axis=0)
    scale=y.std(axis=0).clip(min=.16)  # Do not inflate rare small effects.
    z=(y-center)/scale
    reference=KMeans(n_clusters=3,n_init=12,random_state=SEED).fit(z)
    clusters=KMeans(n_clusters=9,n_init=18,random_state=SEED).fit(z)
    labels=clusters.labels_
    gate=LogisticRegression(alpha=4,max_iter=400).fit(x,labels)
    counts=np.bincount(labels)
    prior=counts/len(labels)
    centers=clusters.cluster_centers_*scale+center
    for i,c in enumerate(centers):
        print(i,counts[i]," ".join(f"{k}={v:.2f}" for k,v in zip(FIELDS,c)))
    def metrics(name):
        features,targets,stats=split(name,used)
        directions=(targets-center)/scale
        nearest=clusters.predict(directions)
        prob=gate.predict_proba(features)
        def measure(mask):
            r=np.where(mask)[0]
            label=nearest[r]
            def nll(v):
                return round(float(-np.log(v).mean()),6)
            def agreement(v):
                return round(float((v==label).mean()),6)
            def error(model):
                return round(float(np.min(model.transform(directions[r])**2,axis=1).mean()/len(FIELDS)),6)
            return dict(n=len(r),mean=round(float((directions[r]**2).mean()),6),three=error(reference),
                        nine=error(clusters),baseline_loss=nll(prior[label]),model_loss=nll(prob[r,label]),
                        baseline_top1=agreement(prior.argmax()),model_top1=agreement(prob[r].argmax(axis=1)))
        combinations=set(map(tuple,x))
        new=[tuple(f) not in combinations and f.sum()>=2 for f in features]
        return dict(stats,all=measure(np.ones(len(features),bool)),unseen=measure(new))
    valid=metrics("valid")
    test=metrics("test")
    # Keep test scores for reporting only. The acceptance vote uses train/valid.
    accepted=bool(min(counts)>80 and valid["all"]["nine"]<valid["all"]["three"]<valid["all"]["mean"]
                and valid["all"]["model_loss"]<valid["all"]["baseline_loss"])
    out=dict(schema=1,fields=FIELDS,actions=list(LEX),train=meta,valid=valid,test=test,
             counts=counts.tolist(),centers=round6(centers),scale=round6(scale),
             weights=round6(gate.coef_),bias=round6(gate.intercept_),enabled=accepted)
    print(valid,test,accepted)
    (ROOT/"server/designer_diversity.json").write_text(json.dumps(out,indent=2,allow_nan=False)+"\n",encoding="utf8")


if __name__=="__main__":
    main()
