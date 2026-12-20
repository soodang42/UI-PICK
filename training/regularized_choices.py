"""Bounded research sweep. Does not read final tests or publish a model."""
from training import choice_energy as e, night_train as night
from training.context_fit import PICKS,SIZES,CONTEXT,posterior,PENDING,logits,OUT
import numpy as np


def run():
    a,b,groups=e.pairs(e.validation(PICKS),np.random.default_rng(3598),times=12)
    g=e.graph(a)-e.graph(b)
    baseline=posterior(a,b,g,night.read(PENDING if PENDING.exists() else OUT))
    initial=e.evaluate(baseline,groups)
    print("Calibrated",night.stable(initial),flush=True)
    x=e.matrices(night.OUT/"matrix",PICKS)
    rows=[]
    # Prespecified regularisation levels. Only explore on the same development split.
    for index,(width,drop) in enumerate(((32,.08),(64,.16),(96,.28),(32,.32))):
        if (night.OUT/"STOP").exists():
            return
        total=0
        preds=[]
        for i in range(2):
            w,n=e.train(x,seed=711+29*i+index,steps=28,width=width,sizes=SIZES,drop=drop)
            net=e.pack(w,CONTEXT)
            total+=n
            preds.append(logits(a,net,CONTEXT)-logits(b,net,CONTEXT))
        # Fit temperature on development; scale does not affect accuracy.
        raw=np.mean(preds,axis=0)
        scale=min(np.arange(.2,1.41,.05),key=lambda v:np.logaddexp(0,-raw*v).mean())
        gap=.25*baseline+.75*scale*raw
        stats=e.evaluate(gap,groups)
        promising=(stats["all"]["accuracy"]>=initial["all"]["accuracy"]+.005
                   and stats["all"]["nll"]<=initial["all"]["nll"]-.005
                   and all(stats[k]["nll"]<=initial[k]["nll"]+.004 for k in e.GROUPS))
        result=dict(width=width,drop=drop,pairs=total,temperature=round(1/float(scale),5),
                    promising=promising,validation=stats)
        rows.append(result)
        print(night.stable(result),flush=True)
        night.save(night.OUT/"regularized-dev.json",dict(reference=initial,options=rows))


if __name__=="__main__":
    run()
