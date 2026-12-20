"""Offline Korean brief-to-art classification with out-of-file testing."""
import argparse
import json
import math
import os
from pathlib import Path
import re
import unicodedata
import zlib

for key in ("OMP_NUM_THREADS","OPENBLAS_NUM_THREADS","MKL_NUM_THREADS"):
    os.environ[key] = "1"

import numpy as np
from sklearn.linear_model import LogisticRegression
from sklearn.model_selection import LeaveOneGroupOut,StratifiedKFold
from training.atelier_data import HERE,briefs,MEDIA,SHOTS,LIGHTS,FORMS

LABELS = dict(medium=MEDIA,shot=SHOTS,light=LIGHTS,form=FORMS)
MODES = ((.55,1.,.45),(0.,1.,.75))
TARGET = HERE.parent/"server"/"atelier_art.json"
SEED = 3429


def grams(text,weights):
    # No filenames, task annotations, headings or visual directions as inputs.
    words = re.findall(r"[^\W_]+",unicodedata.normalize("NFKC",text).casefold())
    x = {}
    for word in words:
        for k,weight in enumerate(weights,1):
            if weight:
                for i in range(len(word)-k+1):
                    x[zlib.crc32(word[i:i+k].encode("utf8"))] = weight
    return x


def columns(texts,weights):
    vectors = [grams(s,weights) for s in texts]
    hashes = sorted({k for v in vectors for k in v})
    return np.array(hashes),np.array([[v.get(k,0.) for k in hashes] for v in vectors])


def scale(x,tr):
    # The outer feature index is just an addressing table. Only document
    # frequencies computed on this training partition affect the classifier.
    df = np.count_nonzero(x[tr],axis=0)
    kept = (df>=3)&(df<len(tr)*.6)
    x = x[:,kept]
    return kept,x/np.maximum(1e-10,np.linalg.norm(x,axis=1)[:,None])


def learn(x,y,tr,alpha):
    model = LogisticRegression(alpha=alpha,max_iter=300,tol=1e-6).fit(x[tr],y[tr])
    assert np.array_equal(model.classes_,np.arange(6))
    # Use identical quantization during testing and final inference.
    return np.round(model.coef_,4),np.round(model.intercept_,5)


def score(x,y,te,params):
    w,b = params
    z = x[te]@w.T+b
    prob = np.exp(z-z.max(axis=1,keepdims=True))
    return prob/prob.sum(axis=1,keepdims=True)


def loss(y,p):
    return -np.log(p[np.arange(len(y)),y]).mean()


def select(matrices,y,tr):
    folds = StratifiedKFold(3,shuffle=True,random_state=SEED)
    errors = np.zeros((len(matrices),3))
    for t,v in folds.split(tr,y[tr]):
        train,val = tr[t],tr[v]
        for i,(_,full) in enumerate(matrices):
            _,x = scale(full,train)
            for j,alpha in enumerate((.5,2.,8.)):
                pred = score(x,y,val,learn(x,y,train,alpha))
                errors[i,j] += loss(y[val],pred)
    i,j = np.unravel_index(errors.argmin(),errors.shape)
    return int(i),(.5,2.,8.)[j]


def fit(matrices,y,tr):
    i,alpha = select(matrices,y,tr)
    ids,raw = matrices[i]
    keep,x = scale(raw,tr)
    params = learn(x,y,tr,alpha)
    return x,params,ids[keep],i


def metrics(y,p):
    correct = np.argmax(p,axis=1)==y
    return np.array([correct.mean(),np.mean([correct[y==c].mean() for c in range(6)]),loss(y,p)])


def assess(matrices,y,splits):
    out = np.zeros((len(y),6))
    marginal = np.zeros_like(out)
    folds = []
    for tr,te in splits:
        counts = np.bincount(y[tr],minlength=6)
        marginal[te] = counts/counts.sum()
        x,params,_,_ = fit(matrices,y,tr)
        out[te] = score(x,y,te,params)
        folds.append([metrics(y[te],q[te]) for q in (marginal,out)])
    assert np.allclose(out.sum(axis=1),1)
    pooled = np.array([metrics(y,q) for q in (marginal,out)])
    macro = np.mean(folds,axis=0)
    print("base and learned [top1, class macro, log loss]",pooled.round(6).tolist(),
          "fold macro",macro.round(6).tolist(),flush=True)
    # Require improvements pooled and equally weighting each fold.
    return all(a[1,0]>a[0,0] and a[1,1]>a[0,1] and a[1,2]<a[0,2] for a in (pooled,macro))


def train():
    rows = briefs()
    texts = [r[0] for r in rows]
    sources = np.array([i for i,f in enumerate(sorted((HERE/"atelier").glob("*.tsv")))
                        for _ in f.read_text(encoding="utf-8-sig").splitlines()])
    assert len(rows)==len(sources)==264 and len(set(sources))==4
    assert len(set(re.sub(r"[\W_]","",s) for s in texts))==len(rows)
    matrices = [columns(texts,w) for w in MODES]
    models = {}
    for column,(name,labels) in enumerate(LABELS.items(),2):
        y = np.array([labels.index(r[column]) for r in rows])
        print(name,"source holdout")
        cross = assess(matrices,y,LeaveOneGroupOut().split(y,y,sources))
        print(name,"pooled stratified")
        pooled = assess(matrices,y,StratifiedKFold(5,shuffle=True,random_state=SEED).split(y,y))
        print(name,"accepted" if cross and pooled else "withheld",flush=True)
        if cross and pooled:
            _,(w,b),ids,i = fit(matrices,y,np.arange(len(y)))
            models[name] = dict(labels=labels,mode=MODES[i],bias=b.tolist(),
                                weights={str(k):row for k,row in zip(ids,np.rint(w.T*10000).astype(int).tolist())})
    return models


if __name__=="__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--export",action="store_true")
    args = parser.parse_args()
    result = train()
    packed = (json.dumps(result,separators=(",",":"))+"\n").encode("utf8")
    assert len(packed)<=150000
    if args.export and result:
        TARGET.write_bytes(packed)
        print("Exported bytes",len(packed))
