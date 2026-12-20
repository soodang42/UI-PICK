"""Learn image, display text and interaction relationships from annotated screens.

Use the existing, licensed Screen Annotation CSV splits in .local/screenai.
Only aggregate parameters are exported. Validation determines model capacity.
"""
import csv
import json
import os
from pathlib import Path

for key in ('OMP_NUM_THREADS', 'OPENBLAS_NUM_THREADS', 'MKL_NUM_THREADS'):
    os.environ[key] = '1'
import numpy as np
from sklearn.mixture import GaussianMixture
from learning.layout.train import BOX

ROOT = Path(__file__).resolve().parents[1]
DIRECTORY = ROOT / '.local' / 'screenai'
OUTPUT = ROOT / 'server' / 'scene_relation.json'


def sample(text):
    """Normalized visible geometry only. No text, ids or app labels."""
    boxes = [(k, int(l), int(r), int(t), int(b)) for k,l,r,t,b in BOX.findall(text)]
    photos, titles, actions = [], [], []
    for k,l,r,t,b in boxes:
        w,h = r-l,b-t
        if w < 24 or h < 15 or t > 903 or b < 58:
            continue
        if k in ('IMAGE','MAP','VIDEO') and w >= 215 and 103 <= h < 890 and 37000 <= w*h < 785000:
            photos.append((w*h,l,r,t,b))
        if k in ('TEXT','LABEL') and 20 <= h <= 125 and w >= 75 and t >= 45:
            titles.append((h*min(w,360)**.3,l,r,t,b))
        if k in ('BUTTON','TEXT_INPUT','SLIDER','SWITCH','CHECKBOX','RADIO_BUTTON') and 36 <= h <= 160 and w >= 70 and t >= 90 and b < 928:
            # A fixed header/footer tab is not a primary task control.
            if not any(kind in ('NAVIGATION_BAR','TOOLBAR','TAB_BAR') and left <= (l+r)/2 <= right and
                       top <= (b+t)/2 <= bottom for kind,left,right,top,bottom in boxes):
                actions.append((h*w,l,r,t,b))
    if not photos or not titles or not actions:
        return
    _,l,r,t,b = max(photos)
    _,a,c,d,e = max(actions)
    candidates = [q for q in titles if not (a <= (q[1]+q[2])/2 <= c and d <= (q[3]+q[4])/2 <= e)]
    if not candidates:
        return
    _,x,X,y,Y = max(candidates)
    row = (r-l,b-t,(l+r)/2,(t+b)/2,(x+X)/2,(y+Y)/2,X-x,(a+c)/2,(d+e)/2,c-a)
    return tuple(round(n/1000,4) for n in row)


def splits():
    seen=set()
    for part in ('train','valid','test'):
        rows=[]
        with (DIRECTORY/(part+'.csv')).open(encoding='utf-8-sig',newline='') as handle:
            for item in csv.DictReader(handle):
                row=sample(item['screen_annotation'])
                if not row:
                    continue
                signature=tuple(round(x*50) for x in row)
                if signature in seen:
                    continue
                seen.add(signature)
                rows.append(row)
        yield np.asarray(rows)


def train(rows, n, diagonal=False):
    return GaussianMixture(n_components=n, covariance_type='diag' if diagonal else 'full',
                           reg_covar=.0025,n_init=5,random_state=37,max_iter=150).fit(rows)


def measure(model,rows):
    # Compare the real combination with the same elements reassigned between
    # held-out screens. No aesthetics or user-preference label is implied.
    rng=np.random.default_rng(321)
    true=model.score_samples(rows)
    scores=[]
    for _ in range(30):
        x=rows.copy()
        x[:,4:7]=rows[rng.permutation(len(rows)),4:7]
        x[:,7:]=rows[rng.permutation(len(rows)),7:]
        diff=true-model.score_samples(x)
        scores.append(np.mean((diff>0)+.5*(diff==0)))
    return {'log_density':round(true.mean().item(),4),'pair_fraction':round(np.mean(scores).item(),4)}


def fit():
    training,valid,test=splits()
    assert len(training)>350 and len(valid)>40 and len(test)>40
    models=[train(training,k) for k in (1,2,4,6,8,12,16,24) if k*55<len(training)]
    scores=[round(float(m.score(valid)),5) for m in models]
    best=models[int(np.argmax(scores))]
    independent=train(training,1,True)
    metric={'splits':list(map(len,(training,valid,test))),
            'validation':{m.n_components:v for m,v in zip(models,scores)},
            'independent':measure(independent,test),'joint':measure(best,test)}
    print(metric)
    print('Selected',best.n_components,'components')
    assert metric['joint']['log_density']>metric['independent']['log_density']
    assert metric['joint']['pair_fraction']>.55
    modes=[]
    for weight,mu,cov in zip(best.weights_,best.means_,best.covariances_):
        lower=np.linalg.cholesky(cov)
        modes.append([round(float(weight),7),mu.round(6).tolist(),
                      [row[:i+1].round(6).tolist() for i,row in enumerate(lower)]])
    OUTPUT.write_text(json.dumps({'metrics':metric,'modes':modes},separators=(',',':'))+'\n',encoding='utf8')


if __name__ == '__main__':
    fit()
