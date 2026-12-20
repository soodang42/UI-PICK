"""Calibrate a layout-change measure on grouped mobile studies, offline."""
from collections import defaultdict
from itertools import combinations
import json
from pathlib import Path
import random

import numpy as np
from scipy.optimize import minimize
from sklearn.metrics import roc_auc_score

from server.structural_diversity import features
from training.study_data import read_rows
from training.study_prior import features as design

FILE=Path(__file__).resolve().parents[1]/"server"/"structural_diversity.json"


def compare(rows):
    groups=defaultdict(list)
    for r in rows:
        groups[r[0]].append(design(r))
    rng=random.Random(10447)
    pairs=[]
    for key in sorted(groups):
        # Existing studies offer different experiences for the same service.
        # Counterexamples keep the content order and alter scale / padding.
        for a,b in combinations(groups[key],2):
            for _ in range(12):
                delta=rng.uniform(-72,72)
                amount=rng.uniform(.76,1.24)
                tmp=list(a)
                for i in (2,3,10,13):
                    tmp[i]=(a[i]-260)*amount+260+delta+rng.uniform(-23,23)
                for i in (0,1,9):
                    tmp[i]*=rng.uniform(.7,1.3)
                pairs.append((key,features(a,b),features(a,tmp)))
    return pairs


def fit(pairs):
    diff=np.asarray([np.subtract(y,n) for _,y,n in pairs])
    def objective(w):
        return np.logaddexp(0,-diff@w).mean()+.012*(w@w)
    fit=minimize(objective,np.zeros(diff.shape[1]),bounds=[(0,None)]*diff.shape[1])
    if not fit.success or sum(fit.x)<=0:
        raise ValueError("Invalid metric fit")
    return (fit.x/sum(fit.x)).round(8).tolist()


def train():
    pairs=compare(read_rows())
    names=sorted({k for k,_,_ in pairs})
    random.Random(13021).shuffle(names)
    scores=[]
    for i in range(5):
        held=set(names[i::5])
        w=fit([p for p in pairs if p[0] not in held])
        test=[p for p in pairs if p[0] in held]
        y=[np.dot(a,w) for _,a,b in test]
        n=[np.dot(b,w) for _,a,b in test]
        scores.append(round(float(roc_auc_score([1]*len(y)+[0]*len(n),y+n)),5))
    if min(scores)<=.5:
        raise ValueError("No transfer")
    return dict(products=len(names),distinct_pairs=len(pairs)//12,
                perturbations=len(pairs),auc=scores,weights=fit(pairs))


if __name__=="__main__":
    result=train()
    FILE.write_text(json.dumps(result,separators=(",",":"))+"\n",encoding="utf8")
    print(result)
