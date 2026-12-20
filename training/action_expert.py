"""Exploratory grouped button experiments. No final tests, networks or exports to server."""
from training import choice_energy as e,night_train as night
from training.context_fit import PICKS,SIZES,CONTEXT,posterior,PENDING,logits,OUT
import numpy as np

CORE="button icon label height round".split()
FAMILY=list(e.GROUPS).index("buttons")


def findings(a,b,gap):
    result={}
    for key in CORE:
        j=CONTEXT.index(key)
        d=gap[a[:,j]!=b[:,j]]
        result[key]=round(float(((d>1e-6)+.5*(np.abs(d)<=1e-6)).mean()),4)
    result["mean"]=round(float(((gap>1e-6)+.5*(np.abs(gap)<=1e-6)).mean()),4)
    result["nll"]=round(float(np.logaddexp(0,-gap).mean()),4)
    return result


def investigate():
    validation=e.validation(PICKS)
    a,b,groups=e.pairs(validation,np.random.default_rng(3598),times=12)
    a,b=a[groups==FAMILY],b[groups==FAMILY]
    g=e.graph(a)-e.graph(b)
    reference=posterior(a,b,g,night.read(PENDING if PENDING.exists() else OUT))
    results={"context":findings(a,b,reference)}
    x=e.matrices(night.OUT/"matrix",PICKS)
    train,split=night.sources()
    pool=np.concatenate([np.full(24*len(rows),i) for i,(rows,_) in enumerate(train+[split[0]])])
    pool=np.tile(pool,len(x)//len(pool))
    # Each network omits a different style family, with no dev styles in any fold.
    total=0
    for name,extra in (("surface","dark bgTone buttonTone body"),
                       ("placement","dark bgTone buttonTone body span actionAlign form place action headline")):
        inputs=CORE+extra.split()
        mask=np.array([k not in inputs for k in CONTEXT])
        m=x.copy()
        m[:,mask]=255
        left,right=a.copy(),b.copy()
        left[:,mask]=right[:,mask]=255
        votes=[]
        for i in range(8):
            weights,n=e.train(m[pool!=i],1870+i,steps=18,width=24,sizes=SIZES,targets={FAMILY})
            total+=n
            net=e.pack(weights,CONTEXT)
            votes.append(logits(left,net,CONTEXT)-logits(right,net,CONTEXT))
        # Fixed conservative mixture to avoid overconfident choice predictions.
        score=.5*reference+.33*np.mean(votes,axis=0)
        results[name]=findings(a,b,score)
    mask=[CONTEXT.index(k) for k in CORE+"dark buttonTone".split()]
    observed={tuple(r) for r in validation[:,mask]}
    ambiguous=sum(tuple(row) in observed for row in b[:,mask])
    results.update(pairs=total,withinDev=len(a),alsoObserved=ambiguous)
    night.save(night.OUT/"actions-dev.json",results)
    print(night.stable(results))


if __name__=="__main__":
    investigate()
