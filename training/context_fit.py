"""Learn contrastive energies using surface relationships already visible at inference."""
from training import choice_energy as e, night_train as night
from training.choice_calibration import logits,calibrate,FROZEN
from server.choice_energy import CONTEXT,OUT
import numpy as np


PICKS=[e.COLUMNS.index(k) for k in CONTEXT]
SIZES=np.array([len(e.data.VALUES[k]) for k in CONTEXT])
PENDING=night.OUT/"context-frozen.json"


def posterior(a,b,g,model):
    fields=model["fields"]
    n=len(fields)
    return model["alpha"]*g+model["beta"]*(
        logits(a[:,:n],model,fields)-logits(b[:,:n],model,fields))


def fit():
    if PENDING.exists():
        raise ValueError("Candidate has already been locked")
    a,b,groups=e.pairs(e.validation(PICKS),np.random.default_rng(3598),times=12)
    graph=e.graph(a)-e.graph(b)
    first=night.read(FROZEN if FROZEN.exists() else OUT)
    old=e.evaluate(posterior(a,b,graph,first),groups)
    x=e.matrices(night.OUT/"matrix",PICKS)
    seeds=[769,827,1237]
    fits=[e.train(x,seed,steps=36,width=48,sizes=SIZES) for seed in seeds]
    weights=[np.concatenate(items,axis=-1) for items in zip(*(w for w,n in fits))]
    weights[2]/=len(fits)
    net=e.pack(weights,CONTEXT)
    nn=logits(a,net,CONTEXT)-logits(b,net,CONTEXT)
    alpha,beta=calibrate(graph,nn,groups)
    candidate=dict(base=e.data.BASE,fields=CONTEXT,trainingRows=len(x),validated=False,
                   trainingPairs=sum(n for w,n in fits),alpha=alpha,beta=beta,seeds=seeds,
                   digest=e.sha256(x.tobytes()).hexdigest(),**net)
    metrics=e.evaluate(alpha*graph+beta*nn,groups)
    print(night.stable(dict(prior=old,model=metrics)))
    if (metrics["all"]["nll"]>=old["all"]["nll"] or metrics["all"]["accuracy"]<=old["all"]["accuracy"]
            or any(metrics[k]["nll"]>old[k]["nll"]+.01 for k in e.GROUPS)):
        raise ValueError("Keep the original")
    night.save(PENDING,candidate)
    print(night.stable(dict(frozen=night.sha(candidate),pairs=candidate["trainingPairs"])))


if __name__=="__main__":
    fit()
