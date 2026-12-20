"""One locked synthetic audit. Only use a fresh, untouched cohort for a new fit."""
import argparse
from io import BytesIO
from training import choice_energy as e, night_train as night
from training.choice_calibration import FROZEN, logits
from training.check_atelier import audit
from server.choice_energy import OUT
import numpy as np

COHORT=night.ROOT/"control_test"
LOCK="558388250b37f0786eecf0e6d115897ec6fbfcabf9d94f0eab0d96e13527b2eb"


def sources(replicate=False):
    data,components,tones=night.data,night.components,night.tones
    _,split=night.sources()
    previous=data.briefs()+[r for rows,_ in split for r in rows]
    titles={r[0] for r in previous}
    scenes={r[6] for r in previous}
    def palette(s):
        return tuple(s[k].upper() for k in ("bg","ink","accent"))
    used={palette(s) for s in list(components.rows())+[p for _,styles in split for p in styles]}
    rows=[]
    styles=[]
    folder=COHORT
    names=("care","orbit","nightlife")
    if replicate:
        earlier,paint=sources()
        titles.update(r[0] for r in earlier)
        scenes.update(r[6] for r in earlier)
        used.update(palette(s) for s in paint)
        folder=night.ROOT/"control_replica"
        names=("remote","movement","collection")
    for name in names:
        lines=(folder/(name+".tsv")).read_text(encoding="utf-8-sig").splitlines()
        designs=(folder/(name+".styles")).read_text(encoding="utf-8-sig").splitlines()
        if len(lines)!=24 or len(designs)!=12:
            raise ValueError("Incomplete comparison cohort")
        for line in lines:
            r=line.split("\t")
            if (len(r)!=11 or r[0] in titles or r[6] in scenes or
                    any(v not in valid for v,valid in zip(r[1:6],data.CHOICES))):
                raise ValueError("Duplicate or invalid product in "+name)
            rows.append(r)
            titles.add(r[0])
            scenes.add(r[6])
        for line in designs:
            s={k:int(v) if k in components._NUMERIC else v
               for k,v in zip(components._FIELDS,line.split(),strict=True)}
            s.update(tones.resolve(s))
            if palette(s) in used or not tones.validate(s):
                raise ValueError("Duplicate or invalid palette in "+name)
            used.add(palette(s))
            s.update(L=data.light(s["bg"]),accentL=data.light(s["accent"]))
            styles.append(s)
    return rows,styles


def evaluate(net):
    if night.sha(net)!=LOCK:
        raise ValueError("Do not evaluate a new model on this cohort")
    rows,styles=sources()
    raw,_,blob=e.block(0,rows,styles," / choice-holdout-01")
    audit_result=audit(BytesIO(raw),night.BATCH)
    if not audit_result["ok"] or audit_result["lines"]!=1728:
        raise ValueError(audit_result["issues"])
    products=e.unpack(blob).reshape(len(rows),night.BATCH,-1)
    # Preserve unknown categories as missing for both estimators. The
    # pair sampler never substitutes an unobserved bin.
    blanks=int((products>=e.SIZES).sum())
    tests=[e.pairs(x,np.random.default_rng(i+83021),times=12) for i,x in enumerate(products)]
    a,b,groups=[np.concatenate(z) for z in zip(*tests)]
    base=e.graph(a)-e.graph(b)
    hybrid=net["alpha"]*base+net["beta"]*(logits(a,net)-logits(b,net))
    reference=e.evaluate(base,groups)
    model=e.evaluate(hybrid,groups)
    # Resample whole products. Variations and perturbations are not independent.
    delta=np.logaddexp(0,-base)-np.logaddexp(0,-hybrid)
    avg=np.array([d.mean() for d in np.split(delta,np.cumsum([len(t[2]) for t in tests])[:-1])])
    samples=np.random.default_rng(4132).choice(avg,(10000,len(avg))).mean(axis=1)
    ci=np.quantile(samples,[.025,.975]).round(6).tolist()
    passed=(ci[0]>0 and model["all"]["accuracy"]>reference["all"]["accuracy"]
            and model["all"]["nll"]<reference["all"]["nll"] and
            all(model[k]["nll"]<=reference[k]["nll"]+.01 for k in e.GROUPS))
    return dict(frozen=LOCK,source=audit_result["sha256"],products=len(rows),
                synthetic=True,unseenBins=blanks,baseline=reference,combined=model,lossGain95=ci,
                improvedProducts=int((avg>0).sum()),passed=passed)


if __name__=="__main__":
    parser=argparse.ArgumentParser()
    parser.add_argument("--export",action="store_true")
    args=parser.parse_args()
    retained=night.ROOT/"choice-original.json"
    net=night.read(retained if retained.exists() else FROZEN if FROZEN.exists() else OUT)
    net["validated"]=False
    result=evaluate(net)
    print(night.stable(result))
    if args.export:
        if not result["passed"]:
            raise SystemExit("Keep the existing selector")
        night.save(night.ROOT/"choice_audit.json",result)
        if not retained.exists():
            night.save(OUT,dict(net,validated=True))
