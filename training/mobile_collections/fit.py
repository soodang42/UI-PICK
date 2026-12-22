"""Compare left-to-right and stacked choices from locally authored app homes."""
import json
from collections import defaultdict
from pathlib import Path
from inspect import signature
import sys

import numpy as np
from sklearn.linear_model import LogisticRegression
from sklearn.model_selection import GroupKFold
from sklearn.metrics import brier_score_loss,balanced_accuracy_score

HERE = Path(__file__).parent
src = HERE / "samples.json"


def collect():
    homes = json.loads(Path('.local/visual-home-corpus/regions.json').read_text('utf8'))
    forms = json.loads((HERE.parent / 'visual_homes/profiles.json').read_text('utf8'))
    examples = []
    for home in homes:
        form = forms[home['id']]
        regions = home['regions']
        children = defaultdict(list)
        for r in regions:
            children[r['parent']].append(r)

        def inside(root):
            for r in children.get(root['key'],()):
                yield r
                yield from inside(r)

        for parent, group in children.items():
            elements = [b for b in group if b['kind'] in ('button','card') and b['w']>=74
                        and b['h']>=38 and b['y']<620 and b['visibleRatio']>.9]
            if not 2 <= len(elements) <= 4:
                continue
            # Ignore menus, mixed sizes and partially measured carousels.
            if parent is None or any(b['kind']=='nav' for b in regions if b['key']==parent):
                continue
            if any(b['kind']!=elements[0]['kind'] for b in elements):
                continue
            a,b = elements[:2]
            side = abs(a['y']-b['y'])<6 and b['x']>=a['x']+a['w']-2
            stack = abs(a['x']-b['x'])<6 and b['y']>=a['y']+a['h']-2
            if not side and not stack:
                continue
            parts = [list(inside(e)) for e in elements]
            labels = [[t for t in p if t['kind']=='text' and t['fontSize']>0] for p in parts]
            if not all(labels):
                continue
            # Text extent in em, no positions, box size or pixels of the row as inputs.
            lengths = [sum(t['w']/t['fontSize'] for t in item) for item in labels]
            x = dict(count=len(elements),mean=round(float(np.mean(lengths)),2),longest=round(max(lengths),2),
                     details=sum(len(item)>1 for item in labels)/len(labels),
                     art=int(any(t['kind'] in ('image','graphic') for p in parts for t in p)),
                     body=form['body'],head=form['head'],curve=form['curve'],weight=form['weight'],
                     center=int(form['center']),media=form['media'])
            examples.append(dict(app=home['appId'],side=int(side),x=x))
    return examples


def fit(rows):
    keys = list(rows[0]['x'])
    x = np.array([[r['x'][k] for k in keys] for r in rows])
    y = np.array([r['side'] for r in rows])
    g = np.array([r['app'] for r in rows])
    print('samples',len(x),'apps',len(set(g)),'side',y.sum())
    def weights(ids, cols):
        features = x[ids,:cols]
        scale = features.std(axis=0).clip(min=.01)
        m = LogisticRegression(**({'alpha':4.} if 'alpha' in signature(LogisticRegression).parameters else {'C':.25})).fit((features-features.mean(axis=0))/scale,y[ids])
        coef = m.coef_[0]/scale
        return coef, m.intercept_[0]-features.mean(axis=0)@coef
    def measure(cols):
        prediction = np.zeros(len(y))
        for train,val in GroupKFold(6).split(x,y,g):
            if not cols:
                prediction[val] = y[train].mean()
                continue
            coef,bias = weights(train,cols)
            prediction[val] = 1/(1+np.exp(-(x[val,:cols]@coef+bias)))
        return dict(brier=brier_score_loss(y,prediction),balanced_accuracy=balanced_accuracy_score(y,prediction>=.5))

    # One-split classifier with balanced loss. Learn the cut in em on the
    # training apps only, and apply the resulting branch to each held-out app.
    def cut(ids):
        return max(range(2,24),key=lambda v:balanced_accuracy_score(y[ids], x[ids,2]<v))
    side = np.zeros(len(y))
    thresholds = []
    for train,val in GroupKFold(6).split(x,y,g):
        assert set(g[train]).isdisjoint(set(g[val]))
        thresholds.append(cut(train))
        side[val] = x[val,2]<thresholds[-1]
    metrics = {k:measure(n) for k,n in (('prevalence',0),('lengths',3),('content',5),('style',len(keys)))}
    score = float(balanced_accuracy_score(y,side))
    print(metrics,score,thresholds)
    if '--write' in sys.argv:
        if score < max(v['balanced_accuracy'] for v in metrics.values()):
            sys.exit('Check model selection')
        report = dict(groups=len(set(g)),examples=len(y),side=int(y.sum()),
                      thresholds=thresholds,baselines=metrics,balanced_accuracy=score)
        limit = cut(np.arange(len(y)))
        (HERE/'report.json').write_text(json.dumps(report,indent=2)+'\n',encoding='utf8')
        (HERE.parents[1]/'src/composed/collection-fit.json').write_text(json.dumps({'limitEm':limit})+'\n',encoding='utf8')


if __name__=='__main__':
    if '--collect' in sys.argv:
        src.write_text('[\n'+',\n'.join(json.dumps(e) for e in collect())+'\n]'+'\n',encoding='utf8')
    rows = json.loads(src.read_text('utf8'))
    fit(rows)
