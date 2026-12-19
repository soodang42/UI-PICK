"""Learn first-use element profiles. Offline inputs from designer_elements.mjs."""
from collections import defaultdict
import json
import numpy as np
from designer import service, designs, collect, direct, measured, LOCAL, ROOT, DOMAINS


# Fixed natural scales. Missing attributes are unsupported rather than zero.
GROUPS = {
    "heading": dict(headingSize=100, bodySize=24, headingWeight=900),
    "type": dict(fontGroups=12, weightGroups=5, small=1),
    "layout": dict(centered=1, aligned=1),
    "controls": dict(buttons=10, buttonHeight=80, buttonRound=1, buttonGlyph=1, buttonFill=1),
    "symbols": dict(icons=10, iconSize=56, iconGroups=5),
    "surfaces": dict(panels=20, panelRound=32, elevated=1),
}


def compare(matrix, domains, scale):
    """Leave a whole product out, including all stages. One vote per product."""
    delta=[]
    for i, domain in enumerate(domains):
        train=np.arange(len(matrix))!=i
        similar=train & (domains==domain)
        if np.any(np.isfinite(matrix[similar]).sum(axis=0)<3):
            continue
        def loss(rows):
            return np.nanmean(((matrix[i]-np.nanmean(matrix[rows],axis=0))/scale)**2)
        delta.append((loss(train),loss(similar)))
    result=dict(products=len(delta), accepted=False)
    if len(delta)<8:
        return result
    pooled, specific=np.asarray(delta).T
    gain=pooled-specific
    # Stress test the direction of the mean gain under product resampling.
    low=np.quantile(np.random.default_rng(2026).choice(gain,(10000,len(gain))).mean(axis=1),.1)
    wins=int((gain>0).sum())
    result.update(pooled=round(float(pooled.mean()),6), conditioned=round(float(specific.mean()),6),
                  wins=wins, lower=round(float(low),6),
                  accepted=bool(low>0 and wins>len(gain)/2 and specific.mean()<.9*pooled.mean()))
    return result


def profiles(items, selected, raw):
    products=defaultdict(list)
    for k in selected:
        products[service(items[k])].append(k)
    domains=np.array([items[keys[0]]["domain"] for keys in products.values()])
    report={}
    serving={d:{} for d in sorted(DOMAINS)}
    for family,units in GROUPS.items():
        def avg(keys,col):
            valid=[raw[k][col] for k in keys if raw[k][col] is not None]
            return np.mean(valid) if valid else np.nan
        matrix=np.array([[avg(keys,c) for c in units] for keys in products.values()])
        test=compare(matrix,domains,list(units.values()))
        report[family]=test
        if test["accepted"]:
            for d, row in serving.items():
                values=np.nanmean(matrix[domains==d],axis=0)
                row[family]=dict(zip(units,values.round(4).tolist()))
    return dict(selected=len(selected),products=len(products),evaluation=report,profiles=serving)


def main():
    items=designs()
    labels,_,scores,_=collect(items)
    raw=json.loads((LOCAL/"elements.json").read_text(encoding="utf8"))
    obs=measured(items)
    votes=defaultdict(list)
    for (_,a,b),answers in labels.items():
        votes[a].append(np.mean(answers))
        votes[b].append(1-np.mean(answers))
    selected=[k for k in obs if np.mean(votes[k])>.5 and np.mean(list(scores[k].values()))>=3.5]
    result=profiles(items,selected,raw)
    # Fixed zero for absence in the control experiment, no global imputation.
    scales={"bodyLeading":2,"headingLeading":2,"labels":20}
    for units in GROUPS.values():
        scales.update(units)
    extra={k:np.r_[v,[(raw[k][c] or 0)/scales[c] for c in sorted(raw[k])]] for k,v in obs.items()}
    result.update(baseline=direct(items,labels,obs),extended=direct(items,labels,extra))
    output=json.dumps(result,ensure_ascii=False,indent=2,allow_nan=False)
    print(output)
    (ROOT/"server"/"designer_elements.json").write_text(output+"\n",encoding="utf8")


if __name__=="__main__":
    main()
