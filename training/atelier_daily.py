"""Train a new batch of component combinations without a provider or a renderer."""
from pathlib import Path
import re
from tempfile import TemporaryDirectory

from server import atelier_online as online
from training.atelier_data import briefs,build,COUNT,split_digest
from training.atelier_values import features
from training.check_atelier import audit


def frequencies(encoded):
    counts=[[0]*len(row) for row in online.INITIAL]
    indexes={k:{v:i for i,v in enumerate(values)} for k,values in online.VALUES.items()}
    for item in encoded:
        for k,(parents,_,_) in online.MODEL["model"].items():
            if not parents or item[k] not in indexes[k]:
                continue
            code=0
            for parent in parents:
                if item[parent] not in indexes[parent]:
                    break
                code=code*len(indexes[parent])+indexes[parent][item[parent]]
            else:
                i=online.INDEX.get((k,str(code)))
                if i is not None:
                    counts[i][indexes[k][item[k]]]+=1
    return counts


def update(previous,run):
    if not re.fullmatch("[1-9][0-9]{0,17}",run):
        raise ValueError("invalid training batch")
    if previous and not online.valid(previous):
        raise ValueError("invalid base")
    rows=briefs()
    if split_digest(rows)!=online.MODEL["sources"]["partition"]:
        raise ValueError("training partitions changed, rebuild the base model")
    with TemporaryDirectory() as work:
        path=Path(work)/"designs.jsonl"
        with path.open("w",encoding="utf8",newline="") as f:
            samples,digest=build(rows,f,epoch=" / "+run,training_only=True)
        result=audit(path,COUNT)
        if (not result["ok"] or result["sha256"]!=digest or
            any(r["pool"]==7 for r in samples) or
            result["briefs"]!=online.MODEL["metrics"]["split"][0]):
            raise ValueError("training batch rejected")
        counts=frequencies(map(features,samples))
    old=previous["rows"] if previous else online.INITIAL
    candidate=[]
    for prior,anchor,obs,ok in zip(old,online.INITIAL,counts,online.supported(),strict=True):
        if not ok or not sum(obs):
            candidate.append(prior)
            continue
        # Smooth rare contexts towards the initial model. Keep at least
        # 82% of the original reference contribution, even after many runs.
        n=sum(obs)
        rate=.18*n/(n+32)
        blended=[.5*p+.5*((1-rate)*a+rate*online.SCALE*b/max(n,1))
                 for p,a,b in zip(prior,anchor,obs)]
        candidate.append(online.quantize(blended))
    packet={"base":online.BASE,"run":run,"rows":candidate}
    if not online.valid(packet):
        raise ValueError("invalid probabilities")
    before,after=online.losses(old),online.losses(candidate)
    # Keep a complete family together, never pick individual test cells.
    for group,names in online.benchmark()["groups"].items():
        if after[group]>=before[group]-1e-5:
            for i,(name,_) in enumerate(online.ROWS):
                if name in names:
                    candidate[i]=old[i]
    accepted=online.improved(previous,packet)
    stats=dict(records=len(samples),products=result["briefs"],batch=digest,
               before=before,after=online.losses(candidate),accepted=accepted)
    return (packet if accepted else previous),stats
