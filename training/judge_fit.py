"""Learn a small antisymmetric preference model from human UI comparisons.

No generative calls. Pairwise evaluation is repeat-balanced and all linked
comparisons are kept together when calibrating or estimating uncertainty.
"""
from training import discern_fit as corpus
from training.discern_fit import np,LOCAL,expit,sha256
from sklearn.model_selection import GroupKFold
from scipy.optimize import minimize_scalar
from threadpoolctl import threadpool_limits
import json
import argparse

STORE=LOCAL/"ordered-pairs-v1"
LOCK=STORE/"sealed.json"
RESULT=STORE/"confirm.json"
COEF=STORE/"pair-choice.npz"
REV="193d23a72ec6ec50dd2b7bc7a54c8c4e9c4d3331"
GROUPS={"image":(0,1),"middle":(2,3,4),"last":(5,6),"pooled":tuple(range(7))}
LAM=(.5,4.,32.)
SLICES=("all","phone","sameMobile")


def read(split,info):
    pairs=corpus.pairset(*info[:4],split)
    x=np.column_stack([pairs["a"],pairs["b"]])
    edges,inv=np.unique(x,axis=0,return_inverse=True)
    if not np.array_equal(inv,pairs["key"]):
        raise ValueError("Unexpected edge order")
    rows=[]
    for edge in edges:
        a,b=edge
        with np.load(STORE/split/f"{a}-{b}.npz",allow_pickle=False) as z:
            if (str(z["revision"])!=REV or str(z["signature"])!=info[4] or
                str(z["split"])!=split or not np.array_equal(z["edge"],edge)):
                raise ValueError("Encoder version mismatch")
            rows.append((z["hidden"],z["logits"],z["mass"]))
    h,s,m=(np.stack(q).astype(float) for q in zip(*rows))
    raw=s[:,:,0]-s[:,:,1]
    disagree=raw[:,0]*raw[:,1]>0
    stats=dict(choices=len(s),first=round(float((raw>0).mean()),5),ties=round(float((raw==0).mean()),5),
               flip=round(float(disagree.mean()),5),both=round(float((raw[:,0]*raw[:,1]<0).mean()),5),
               pAB=round(float(m.mean()),6))
    # Subtract the paired representations before learning any weights.
    # Reversing presentation exactly negates every predictor.
    features=(h[:,0]-h[:,1])[inv]
    prior=((raw[:,0]-raw[:,1])/2)[inv]
    if not np.isfinite(features).all():
        raise ValueError("Nonfinite descriptor")
    return pairs,features,prior,stats


def denominator(h):
    return np.mean((h**2).sum(-1),axis=0).clip(1e-8)**.5


def matrices(h,d):
    z=h/d[None,:,None]
    for name,levels in GROUPS.items():
        yield name,z[:,levels].reshape(len(z),-1)/(len(levels)**.5)


def models(data,subset):
    pairs,h,prior,_=data
    d=denominator(h[subset])
    wt=np.sqrt(pairs["w"][subset])
    target=2*pairs["y"][subset]-1
    out={"frozen":(prior,())}
    for tag,z in matrices(h,d):
        x=z[subset]*wt[:,None]
        gram=x@x.T
        val,vec=np.linalg.eigh(gram)
        coeff=vec@(((vec.T@(target*wt))[:,None])/(val[:,None].clip(0)+np.array(LAM)[None,:]))
        weights=x.T@coeff
        for j in range(len(LAM)):
            out[tag+"-"+str(j)]=(z@weights[:,j],(weights[:,j],d))
    return out


def aggregate(pair,pred):
    stats=corpus.rates(pair,pred)
    return np.mean([np.average(stats["loss"][m],weights=pair["w"][m])
                  for k,m in corpus.bands(pair).items() if k in SLICES])


def fit(train):
    pair=train[0]
    split=GroupKFold(5)
    out={}
    for use,val in split.split(pair["y"],groups=pair["groups"]):
        for tag,(scores,_) in models(train,use).items():
            out.setdefault(tag,np.zeros(len(pair["y"])))[val]=scores[val]
    def select(row):
        opt=minimize_scalar(lambda a:aggregate(pair,expit(row*a)),method="bounded",bounds=(0,5))
        return float(opt.fun),float(opt.x)
    costs={name:select(value) for name,value in out.items()}
    best=min((k for k in out if k!="frozen"),key=costs.get)
    blend={}
    for u in (.25,.5,.75,1.):
        evidence=costs[best][1]*u*out[best]+costs["frozen"][1]*(1-u)*out["frozen"]
        blend[u]=aggregate(pair,expit(evidence))
    alpha=min(blend,key=blend.get)
    slopes=[costs[best][1]*alpha,costs["frozen"][1]*(1-alpha)]
    return best,slopes,costs["frozen"][1],{k:[round(v,6) for v in vals] for k,vals in costs.items()}


def predict(data,settings):
    _,h,prior,_=data
    with np.load(COEF,allow_pickle=False) as z:
        tag=settings["chosen"].split("-")[0]
        x=dict(matrices(h,z["norm"]))[tag]
        margin=x@z["weight"]
    a,b=settings["slopes"]
    logit=a*margin+b*prior
    if not np.allclose(expit(-logit),1-expit(logit)):
        raise ValueError("Broken order invariance")
    return expit(logit),expit(prior*settings["baseSlope"])


def assess(data,settings):
    pair,h,prior,stats=data
    pred,base=predict(data,settings)
    result=dict(pairs=pair["counts"],order=stats,raw=corpus.score_rows(pair,expit(prior)),
                calibrated=corpus.score_rows(pair,base),learned=corpus.score_rows(pair,pred))
    for key,ref in (("overBase",base),("overChance",np.full(len(base),.5))):
        result[key]={name:corpus.compare(pair,pred,ref,mask)
                     for name,mask in corpus.bands(pair).items() if name in SLICES}
    return result


def write(path,report):
    with path.open("x",encoding="utf8") as f:
        json.dump(report,f,allow_nan=False,sort_keys=True)


def run(confirm):
    info=corpus.corpus()
    if not confirm:
        if LOCK.exists():
            print("Already sealed")
            return
        train=read("train",info)
        dev=read("validation",info)
        chosen,slopes,base,cv=fit(train)
        weight,norm=models(train,np.arange(len(train[0]["y"])))[chosen][1]
        with COEF.open("wb") as f:
            np.savez_compressed(f,weight=weight,norm=norm)
        settings=dict(chosen=chosen,slopes=slopes,baseSlope=base,cv=cv,
                     fingerprint=sha256(COEF.read_bytes()).hexdigest(),revision=REV,
                     partition=info[4],trainOrder=train[3])
        report=assess(dev,settings)
        settings["development"]=report
        settings["eligible"]=all(report["learned"][k]["hit"]>.5 and report["learned"][k]["loss"]<.25
                           for k in SLICES)
        write(LOCK,settings)
        print(chosen,slopes,"qualifies for further study",settings["eligible"],train[3])
    else:
        if RESULT.exists():
            print("Already confirmed")
            return
        settings=json.loads(LOCK.read_bytes())
        if not settings["eligible"] or settings["fingerprint"]!=sha256(COEF.read_bytes()).hexdigest() or (
                settings["partition"]!=info[4] or settings["revision"]!=REV):
            raise ValueError("Unverified configuration")
        report=assess(read("test",info),settings)
        report["evidence"]=all(report["overChance"][k]["hit"][0]>0 and report["overBase"][k]["loss"][0]>0
                              for k in SLICES)
        write(RESULT,report)
    print(report["order"])
    for k in SLICES:
        print(k,report["calibrated"][k],report["learned"][k],report["overChance"][k],flush=True)


if __name__=="__main__":
    p=argparse.ArgumentParser()
    p.add_argument("--confirm",action="store_true")
    args=p.parse_args()
    with threadpool_limits(limits=2):
        run(args.confirm)
