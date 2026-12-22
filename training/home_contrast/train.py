"""Group validation of a pre-paint predictor of colour-agnostic edge overlap."""
import json
from pathlib import Path
import sys
import csv

import numpy as np
from scipy.stats import spearmanr
from sklearn.linear_model import Ridge
from sklearn.model_selection import GroupKFold

here = Path(__file__).resolve().parent
with (here / 'pairs.csv').open(encoding='utf8') as table:
    rows = list(csv.DictReader(table))
names = list(rows[0])[5:]
X = np.array([[float(r[k]) for k in names] for r in rows])
y = np.array([float(r['target']) for r in rows])
group = np.array([r['group'] for r in rows])
old = np.array([[float(r['legacy'])] for r in rows])
for key in set(group):
    assert {(int(r['a']), int(r['b'])) for r in rows if r['group']==key} == {
        (i,j) for i in range(1,9) for j in range(i+1,10)}
assert len(set(group)) == 63 and len(X) == 2268
base = np.empty_like(y)
pred = np.empty_like(y)
model = Ridge(alpha=3.)
for train, valid in GroupKFold(7).split(X,y,group):
    assert set(group[train]).isdisjoint(set(group[valid]))
    base[valid] = model.fit(old[train],y[train]).predict(old[valid])
    f = model.fit(X[train],y[train])
    pred[valid] = np.clip(X[valid] @ f.coef_.round(7) + round(f.intercept_,7),0,1)

def top_members(scores):
    # Split remaining slots evenly across a tie at the cut-off.
    cutoff = sorted(scores, reverse=True)[4]
    higher = scores > cutoff
    tied = scores == cutoff
    return higher + tied * ((5 - higher.sum()) / tied.sum())

def metrics(scores):
    groups = sorted(set(group))
    return dict(mae=float(np.abs(scores-y).mean()),
                rank=float(np.mean([spearmanr(y[group==g],scores[group==g]).statistic for g in groups])),
                top5=float(np.mean([top_members(scores[group==g]) @ top_members(y[group==g]) / 5
                                    for g in groups])))

ref,new = metrics(base),metrics(pred)
print('Old distance + linear calibration',ref,'\nNew',new)
model.fit(X,y)
out = dict(offset=round(float(model.intercept_),7),
           weights=dict(zip(names,model.coef_.round(7).tolist())))
if '--write' in sys.argv:
    if not (new['mae']<ref['mae'] and new['rank']>ref['rank'] and new['top5']>ref['top5']):
        sys.exit('No promotion')
    Path('src/composed/contrast.json').write_text(json.dumps(out,indent=2)+'\n',encoding='utf8')
    report = dict(source='5023df2fef155a82941868335d264bf496d4fd291448641b9b145d6b6324b096',apps=63,pairs=len(rows),folds=7,previous=ref,fit=new)
    Path('training/home_contrast/report.json').write_text(json.dumps(report,indent=2)+'\n',encoding='utf8')
