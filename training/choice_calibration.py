"""Freeze a calibrated ensemble before opening the additional audit sources."""
import training.choice_energy as e
from training import night_train as night
from server import atelier_online as data
import numpy as np

FROZEN=night.OUT/"choice-frozen.json"


def logits(x,model,fields=e.FIELDS):
    w=np.vstack([model["input"][k] for k in fields])
    pre=e.onehot(x,np.array([len(data.VALUES[k]) for k in fields]))@w+np.asarray(model["bias"])
    return np.maximum(pre,0)@np.asarray(model["output"])


def calibrate(graph,net,family):
    baseline=e.evaluate(graph,family)
    options=[]
    for g in np.arange(0,1.11,.10):
        for b in np.arange(.05,1.21,.05):
            metrics=e.evaluate(graph*g+net*b,family)
            if all(metrics[k]["nll"]<=baseline[k]["nll"]+.006 for k in e.GROUPS):
                options.append((metrics["all"]["nll"],round(float(g),3),round(float(b),3)))
    if not options:
        raise ValueError("Reject ensemble")
    return min(options)[1:]


def freeze():
    if FROZEN.exists():
        raise ValueError("Candidate already frozen")
    examples=e.matrices(night.OUT/"matrix")
    seeds=(177,463,647)
    fits=[e.train(examples,seed,steps=36,width=40) for seed in seeds]
    weights=[np.concatenate(items,axis=-1) for items in zip(*(w for w,n in fits))]
    weights[2]/=len(fits)
    net=e.pack(weights)
    a,b,groups=e.pairs(e.validation(),np.random.default_rng(3598),times=12)
    graph=e.graph(a)-e.graph(b)
    nn=logits(a,net)-logits(b,net)
    alpha,beta=calibrate(graph,nn,groups)
    metrics=e.evaluate(alpha*graph+beta*nn,groups)
    observed=e.evaluate(graph,groups)
    candidate=dict(base=data.BASE,fields=e.FIELDS,trainingRows=len(examples),validated=False,
                   trainingPairs=sum(n for w,n in fits),alpha=alpha,beta=beta,seeds=seeds,
                   digest=e.sha256(examples.tobytes()).hexdigest(),**net)
    if metrics["all"]["nll"]>=observed["all"]["nll"] or metrics["all"]["accuracy"]<=observed["all"]["accuracy"]:
        raise ValueError("Reject uncompetitive challenger")
    night.save(FROZEN,candidate)
    night.save(night.OUT/"choice-dev.json",dict(graph=observed,model=metrics))
    print(night.stable(dict(frozen=night.sha(candidate),alpha=alpha,beta=beta,
                            pairs=candidate["trainingPairs"],development=metrics)))


if __name__=="__main__":
    freeze()
