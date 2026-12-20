"""Fit a small conditional graphical model of visual relationships.

Use counts with partial pooling. Contexts and candidate parent sets are fixed
before evaluation. Never infer approval from a synthetic training sample.
"""
import sys
import hashlib
import json
from pathlib import Path

import numpy as np

from training.atelier_values import GROUPS, features
from training.atelier_data import briefs, build, COUNT, split_digest

ROOT=Path(__file__).resolve().parents[1]
WEIGHTS=ROOT/"server"/"atelier.json"
CACHE=ROOT/".local"/"atelier"
# Each outcome can depend only on earlier factors. Conditional information
# selects the parents, so the chosen graph is acyclic by construction.
PARENTS = {
    "medium":"task",
    "shot":"task medium",
    "light":"task medium shot",
    "form":"medium task shot light",
    "dark":"medium light form task",
    "nav":"medium form dark task",
    "display":"nav medium dark form task",
    "headline":"medium form dark nav display",
    "align":"form headline dark nav display medium",
    "bodyAlign":"align form headline",
    "weight":"headline align dark form medium",
    "body":"headline align weight nav display",
    "place":"form headline align medium",
    "action":"form headline place align task",
    "span":"action form headline align display",
    "actionAlign":"action span form align",
    "button":"dark nav display headline align span medium",
    "icon":"button span display align form",
    "label":"button icon body headline span",
    "height":"button label span icon body",
    "round":"button icon height label form align",
    "bar":"nav display dark button round",
    "active":"bar display nav button round dark",
    "inset":"bar active nav display",
    "tabSize":"display bar active nav body label",
    "hue":"dark medium light button",
    "chroma":"dark hue button medium",
    "bgTone":"dark hue chroma light",
    "buttonTone":"dark button hue chroma",
    "tabTone":"bar dark buttonTone",
    "selectionTone":"active bar dark buttonTone tabTone",
}
def encode(rows):
    fields=["task",*PARENTS]
    values={k:sorted({r[k] for r in rows}) for k in fields}
    lookup={k:{v:i for i,v in enumerate(vs)} for k,vs in values.items()}
    x={k:np.asarray([lookup[k][r[k]] for r in rows]) for k in fields}
    return values,x


def information(a,b):
    cols=b.max()+1
    counts=np.bincount(a*cols+b,minlength=(a.max()+1)*cols).reshape(-1,cols)
    p=counts/len(b)
    q=p.sum(0)*p.sum(1)[:,None]
    good=p>0
    # Miller-Madow first-order correction penalizes wide parent vocabularies.
    penalty=(np.count_nonzero(q.sum(0))-1)*(np.count_nonzero(q.sum(1))-1)/(2*len(b))
    return float((p[good]*np.log(p[good]/q[good])).sum()-penalty)


def fit(train,values,x,parents):
    model={}
    for k,allowed in PARENTS.items():
        y=x[k][train]
        width=len(values[k])
        counts=np.bincount(y,minlength=width)+.5
        prior=counts/sum(counts)
        selected=[]
        ctx=np.zeros(len(y),dtype=int)
        tables=[]
        for step in range(parents):
            scores=[]
            for p in allowed.split():
                if p in selected:
                    continue
                raw=ctx*len(values[p])+x[p][train]
                score=information(raw,y)-information(ctx,y)
                scores.append((score,p,raw))
            if not scores:
                break
            score,p,raw=max(scores,key=lambda v:v[0])
            if score<=.003:
                break
            selected.append(p)
            ctx=raw
            table={}
            for c in np.unique(ctx):
                hist=np.bincount(y[ctx==c],minlength=width)
                base=prior if not tables else tables[-1][str(c//len(values[p]))]
                # Sparse observations shrink to their parent distribution.
                probs=(hist+np.asarray(base)*12)/(sum(hist)+12)
                table[str(c)]=probs.round(7).tolist()
            tables.append(table)
        model[k]=[selected,prior.round(7).tolist(),tables]
    return model


def predicted(model,values,x,ids):
    result={}
    for name,(parents,prior,tables) in model.items():
        p=np.tile(prior,(len(ids),1))
        keys=np.zeros(len(ids),dtype=int)
        for parent,table in zip(parents,tables):
            keys=keys*len(values[parent])+x[parent][ids]
            for key in np.unique(keys):
                if str(key) in table:
                    p[keys==key]=table[str(key)]
        result[name]=p[np.arange(len(ids)),x[name][ids]]
    return result


def loss(probs):
    return float(-np.log(np.maximum(probs,1e-9)).mean())


def report(probs):
    return {g:round(float(np.mean([loss(probs[k]) for k in fields])),6)
            for g,fields in {"all":list(probs),**GROUPS}.items()}


def select(values,x,fold):
    # Tune independently by attribute on seven source-group folds.
    # No one CTA family or palette is shared between training and validation.
    predictions=[]
    ids=np.arange(len(fold))
    for i in range(7):
        train,valid=ids[(fold!=i)&(fold!=7)],ids[fold==i]
        predictions.append([predicted(fit(train,values,x,n),values,x,valid)
                            for n in range(4)])
    choices={}
    for k in PARENTS:
        def merit(depth,mix):
            losses=[loss((1-mix)*p[0][k]+mix*p[depth][k]) for p in predictions]
            return np.mean(losses)+.003*depth
        candidates=[(0,0.)]+[(d,w) for d in range(1,4) for w in (.25,.5,.75,1.)]
        choices[k]=min(candidates,key=lambda pair:merit(*pair))
    return choices


def combine(train,values,x,choices):
    models=[fit(train,values,x,n) for n in range(4)]
    chosen={}
    for k,(d,w) in choices.items():
        edges,base,table=models[d][k]
        chosen[k]=[edges,base,[{key:(np.array(base)*(1-w)+np.array(probs)*w).round(7).tolist()
                              for key,probs in level.items()} for level in table]]
    return chosen


def evaluate(records):
    values,x=encode([features(r) for r in records])
    ids=np.arange(len(records))
    fold=np.array([r["pool"] for r in records])
    train,test=ids[fold!=7],ids[fold==7]
    choices=select(values,x,fold)
    baseline=predicted(fit(train,values,x,0),values,x,test)
    actual=predicted(combine(train,values,x,choices),values,x,test)
    metrics={"split":[len(train)//COUNT,len(test)//COUNT],
             "marginal":report(baseline),"joint":report(actual),"choices":choices}
    if metrics["joint"]["all"]>=metrics["marginal"]["all"]:
        raise ValueError("No held-out gain; previous file preserved.")
    return values,combine(train,values,x,choices),metrics


def compatibility(records):
    """Bounds for visually coupled roles, independently of the smoothed graph.

    Small unseen edits inside a range are allowed. No product names, saved
    designs or validation groups enter the ranges.
    """
    contexts={"buttonTone":["button","dark"], "tabTone":["bar","dark"],
              "tabSize":["display"], "selectionTone":["active","tabTone"]}
    limits={k:[fields,{}] for k,fields in contexts.items()}
    for row in records:
        if row["pool"]==7:
            continue
        values=features(row)
        for k,(parents,table) in limits.items():
            key="|".join(str(values[field]) for field in parents)
            v=values[k]
            lo,hi=table.get(key,[v,v])
            table[key]=[min(v,lo),max(v,hi)]
    return limits


def main():
    rows=briefs()
    CACHE.mkdir(exist_ok=True,parents=True)
    with (CACHE/"train-specs.jsonl").open("w",encoding="utf8",newline="") as out:
        records,digest=build(rows,out)
    from training.check_atelier import audit
    check=audit(CACHE/"train-specs.jsonl",COUNT)
    if not check["ok"] or digest!=check["sha256"]:
        raise ValueError("Design corpus did not pass independent audit")
    values,model,metrics=evaluate(records)
    unique={tuple(tuple(r["boxes"][k]) for k in "MTSA") for r in records}
    if len(unique)!=len(records) or len(records)!=len(rows)*COUNT:
        raise ValueError("duplicate layouts")
    source={"n":len(records),"products":len(rows),"sha256":digest,
            "order_signatures":len({r["signature"][1:] for r in records}),
            "structures":len({r["signature"] for r in records})}
    source["partition"]=split_digest(rows)
    limits=compatibility(records)
    source["base"]=hashlib.sha256(json.dumps([source,values,model,GROUPS,limits],separators=(",",":")).encode()).hexdigest()
    payload={"schema":1,"sources":source,"metrics":metrics,"values":values,"model":model,"limits":limits}
    temp=CACHE/"atelier.json"
    temp.write_text(json.dumps(payload,separators=(",",":"),ensure_ascii=False)+"\n",encoding="utf8")
    print(source,metrics,sep="\n")
    if "--export" in sys.argv:
        WEIGHTS.write_bytes(temp.read_bytes())
        from training.atelier_daily import frequencies
        validation=frequencies(features(r) for r in records if r["pool"]==7)
        bench=dict(base=source["base"],groups=GROUPS,counts=validation)
        WEIGHTS.with_name("atelier_bench.json").write_text(json.dumps(bench,separators=(",",":"))+"\n",encoding="utf8")


if __name__=="__main__":
    main()
