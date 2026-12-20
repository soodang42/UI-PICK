"""Pairwise ranking experiment on constrained and perturbed layouts.

One-hidden-layer model trained on *pairs* from the same product. Negative
examples are plausible substitutions, not actual user rejections. Compare to
the full graphical-model likelihood rather than independent random guessing.
"""
import os
for k in ("OMP_NUM_THREADS","MKL_NUM_THREADS","OPENBLAS_NUM_THREADS"):
    os.environ[k]="1"

from hashlib import sha256
import numpy as np
from scipy.special import expit

from server import atelier_online as data
from server.choice_energy import FIELDS
from training import night_train as night
from training.fast_exercises import COLUMNS,block

SIZES=np.array([len(data.VALUES[k]) for k in FIELDS])
PICKS=[COLUMNS.index(k) for k in FIELDS]
GROUPS={"type":"align bodyAlign weight body","buttons":"button icon label height round",
        "tabs":"bar active tabSize inset","layout":"place action span headline"}
GROUPS={k:[FIELDS.index(v) for v in fields.split()] for k,fields in GROUPS.items()}


def unpack(raw,picks=PICKS):
    return np.frombuffer(raw,dtype=np.uint8).reshape(-1,len(COLUMNS))[:,picks].astype(np.int32)


def matrices(folder,picks=PICKS):
    batches=[]
    for file in sorted(folder.glob("batch-*.bin")):
        blob=file.read_bytes()
        if (blob[:32].hex()!=data.BASE or blob[32:64]!=sha256(blob[64:]).digest() or
                len(blob)!=64+len(COLUMNS)*7272):
            raise ValueError("Incorrect batch")
        batches.append(unpack(blob[64:],picks))
    if len(batches)<4:
        raise RuntimeError("Minimum four audited batches required")
    return np.vstack(batches)


def validation(picks=PICKS):
    _,split=night.sources()
    # Use only the 36 development briefs. Never use any release cohort.
    rows,styles=split[1]
    return unpack(block(0,rows,styles," / compatibility-dev")[2],picks)


def onehot(ids,sizes=SIZES):
    start=np.cumsum(np.r_[0,sizes[:-1]])
    raw=np.zeros((len(ids),sum(sizes)),dtype=np.float32)
    i,j=np.where(ids<sizes)
    raw[i,start[j]+ids[i,j]]=1.
    return raw


def pairs(x,rng,times=1,sample=None,targets=None):
    left=[];right=[];family=[]
    for group,cols in enumerate(GROUPS.values()):
        if targets is not None and group not in targets:
            continue
        i=np.repeat(np.arange(len(x)),times) if sample is None else rng.integers(len(x),size=sample)
        other=i//24*24+(i%24+rng.integers(1,24,size=len(i)))%24
        j=rng.choice(cols,size=len(i))
        valid=(x[i,j]!=x[other,j]) & (x[i,j]<SIZES[j]) & (x[other,j]<SIZES[j])
        i,j,other=i[valid],j[valid],other[valid]
        true=x[i]
        altered=true.copy()
        altered[np.arange(len(i)),j]=x[other,j]
        left.append(true);right.append(altered);family.extend([group]*len(i))
    return np.vstack(left),np.vstack(right),np.array(family)


def graph(x):
    total=np.zeros(len(x))
    for j,k in enumerate(FIELDS):
        parents,p0,levels=data.MODEL["model"][k]
        i=x[:,j]
        # A few new shades and widths can be outside the original vocabulary.
        seen=i<SIZES[j]
        columns=np.minimum(i,SIZES[j]-1)
        p=np.array(p0)[columns]
        index=np.zeros(len(x),dtype=np.int32)
        for parent,table in zip(parents,levels):
            if parent not in FIELDS:
                break
            q=FIELDS.index(parent)
            seen=seen & (x[:,q]<SIZES[q])
            index=index*SIZES[q]+x[:,q]
            for c,row in table.items():
                matched=seen & (index==int(c))
                p[matched]=np.array(row)[columns[matched]]
        total+=np.where(i<SIZES[j],np.log(np.maximum(p,1e-8)),0.)
    return total


def train(x,seed,steps=28,width=48,sizes=SIZES,targets=None,drop=0.):
    rng=np.random.default_rng(seed)
    weights=[rng.normal(0,.15,(sum(sizes),width)).astype("f"),
             np.zeros(width,dtype="f"),rng.normal(0,.18,width).astype("f")]
    first=[np.zeros_like(w) for w in weights]
    second=[np.zeros_like(w) for w in weights]
    t=total=0
    for epoch in range(steps):
        a,b,_=pairs(x,rng,sample=12500,targets=targets)
        if drop:
            # Both members must lose identical context. Preserve the one
            # altered attribute, so no pair becomes a tie due to masking.
            hide=(a==b) & (rng.random(a.shape)<drop)
            a[hide]=255
            b[hide]=255
        ids=rng.permutation(len(a))
        for offset in range(0,len(ids),512):
            chunk=ids[offset:offset+512]
            z=onehot(np.concatenate((a[chunk],b[chunk])),sizes)
            m,bias,v=weights
            hidden=np.maximum(z@m+bias,0)
            pred=hidden@v
            n=len(chunk)
            # Symmetric logistic ranking objective. Shared layers on both sides.
            derivative=-expit(pred[n:]-pred[:n])/n
            g=np.r_[derivative,-derivative]
            grad_h=g[:,None]*v*(hidden>0)
            grads=(z.T@grad_h,grad_h.sum(axis=0),hidden.T@g)
            t+=1
            total+=n
            eta=.004*(1-.8*epoch/steps)
            for param,avg,var,grad in zip(weights,first,second,grads):
                avg*=.9;avg+=.1*grad
                var*=.999;var+=.001*grad*grad
                param*=1-eta*.003
                param-=eta*avg/(1-.9**t)/(np.sqrt(var/(1-.999**t))+1e-7)
    return weights,total


def evaluate(gap,family):
    def summary(v):
        return dict(n=len(v),accuracy=round(float(np.mean((v>1e-6)+.5*(np.abs(v)<=1e-6))),5),
                    nll=round(float(np.logaddexp(0,-v).mean()),5))
    return dict(all=summary(gap),**{k:summary(gap[family==i]) for i,k in enumerate(GROUPS)})


def pack(weights,fields=FIELDS):
    sizes=[len(data.VALUES[k]) for k in fields]
    start=np.cumsum(np.r_[0,sizes[:-1]])
    w,b,v=weights
    def store(x):
        return x.astype(float).round(6).tolist()
    return dict(input={k:store(w[lo:lo+n]) for k,lo,n in zip(fields,start,sizes)},
                bias=store(b),output=store(v))


def main():
    x=matrices(night.OUT/"matrix")
    # Freeze architecture, schedule and seed before looking at development.
    weights,n=train(x,15842)
    w,b,v=weights
    a,c,family=pairs(validation(),np.random.default_rng(3598),times=12)
    gap=np.maximum(onehot(a)@w+b,0)@v-np.maximum(onehot(c)@w+b,0)@v
    base=evaluate(graph(a)-graph(c),family)
    model=evaluate(gap,family)
    passed=(model["all"]["nll"]<base["all"]["nll"] and
            model["all"]["accuracy"]>base["all"]["accuracy"] and
            all(model[g]["nll"]<.69315 and model[g]["nll"]<base[g]["nll"]+.025 for g in GROUPS))
    print(night.stable(dict(rows=len(x),pairs=n,reference=base,model=model,passed=passed)))
    payload=dict(base=data.BASE,fields=FIELDS,validated=False,trainingRows=len(x),
                 digest=sha256(x.tobytes()).hexdigest(),**pack(weights))
    night.save(night.OUT/"choice-net.json",payload)
    night.save(night.OUT/"choice-eval.json",dict(rows=len(x),pairs=n,reference=base,model=model,passed=passed))


if __name__=="__main__":
    main()
