"""Fit a weak geometry-only prior using human aesthetic scores on mobile screens."""
import csv
from collections import defaultdict
from hashlib import sha256
import json
import math
import os
from pathlib import Path
import sys

for key in ('OMP_NUM_THREADS', 'OPENBLAS_NUM_THREADS', 'MKL_NUM_THREADS'):
    os.environ[key] = '1'

import numpy as np
from scipy.stats import spearmanr
from sklearn.linear_model import Ridge
from sklearn.model_selection import RepeatedKFold

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from learning.layout.train import BOX

CLASSES = ['button', 'image', 'row', 'field', 'text', 'icon']
TAGS = {'BUTTON':'button', 'IMAGE':'image', 'MAP':'image', 'VIDEO':'image',
        'LIST_ITEM':'row', 'TEXT_INPUT':'field', 'CHECKBOX':'field', 'RADIO_BUTTON':'field',
        'SWITCH':'field', 'SLIDER':'field', 'TEXT':'text', 'LABEL':'text', 'PICTOGRAM':'icon'}
COLUMNS = ['count','area','maxArea','width','height','maxWidth','maxHeight','x','y']
TAIL = ['leftAlign','rightAlign','widthRepeat','heightRepeat','coverage','top','bottom','imbalance']
NAMES = [k+'.'+v for k in ['all']+CLASSES for v in COLUMNS] + TAIL
SOURCE = ROOT/'.local/aesthetics/uicrit_public.csv'


def features(rectangles):
    # Each tuple is (type, left, right, top, bottom) with integer endpoints 0..999.
    boxes = {(k,l,r,t,b) for k,l,r,t,b in rectangles if r-l >= 20 and b-t >= 10}
    boxes = sorted(z for z in boxes if z[0] != 'image' or ('icon', *z[1:]) not in boxes)
    result = []
    for key in ['all']+CLASSES:
        group = [box for box in boxes if key == 'all' or box[0] == key]
        n = len(group)
        if not n:
            result.extend([0.]*len(COLUMNS))
            continue
        width = [(r-l)/999 for _,l,r,t,b in group]
        height = [(b-t)/999 for _,l,r,t,b in group]
        areas = [w*h for w,h in zip(width,height)]
        result.extend([min(1.,math.log1p(n)/math.log(65)), min(1.,sum(areas)), max(areas),
                       sum(width)/n, sum(height)/n, max(width), max(height),
                       sum(l+r for _,l,r,t,b in group)/(1998*n), sum(t+b for _,l,r,t,b in group)/(1998*n)])
    for values in [[l for _,l,r,t,b in boxes], [r for _,l,r,t,b in boxes],
                   [r-l for _,l,r,t,b in boxes], [b-t for _,l,r,t,b in boxes]]:
        result.append(1-len({v//20 for v in values})/len(values) if values else 0.)
    occupied = {(i,j) for _,l,r,t,b in boxes for i in range(l//50,(r-1)//50+1)
                for j in range(t//25,(b-1)//25+1)}
    result.extend([len(occupied)/800, sum(j<10 for i,j in occupied)/200,
                   sum(j>=30 for i,j in occupied)/200,
                   abs(sum(1 if i<10 else -1 for i,j in occupied))/400])
    return result


def labels():
    ratings = defaultdict(list)
    with SOURCE.open(encoding='utf-8-sig', newline='') as f:
        for row in csv.DictReader(f):
            ratings[row['rico_id']].append(float(row['aesthetics_rating']))
    return {k:sum(v)/len(v) for k,v in ratings.items()}


def load(split, targets, used):
    path = ROOT/'.local/screenai'/(split+'.csv')
    x, y = [], []
    with path.open(encoding='utf-8-sig', newline='') as f:
        for row in csv.DictReader(f):
            uid = row['screen_id']
            if uid not in targets:
                continue
            if uid in used:
                raise ValueError('Duplicate RICO ID')
            used.add(uid)
            x.append(features((tag, *map(int, coords)) for token,*coords in BOX.findall(row['screen_annotation'])
                              if (tag := TAGS.get(token))))
            y.append(targets[uid])
    return np.asarray(x), np.asarray(y), sha256(path.read_bytes()).hexdigest()


def fit(x, y, alpha):
    center = x.mean(0)
    scale = np.maximum(x.std(0), .04)
    inputs = np.clip((x-center)/scale, -4, 4)
    model = Ridge(alpha=alpha, solver='cholesky').fit(inputs,y)
    return {'center':center.round(9).tolist(), 'scale':scale.round(9).tolist(),
            'bias':round(float(model.intercept_),9), 'weights':model.coef_.round(9).tolist()}


def infer(model, x):
    return np.clip((x-model['center'])/model['scale'], -4, 4)@model['weights']+model['bias']


def evaluate(y, pred, baseline):
    a,b = np.triu_indices(len(y),1)
    distinct = np.abs(y[a]-y[b])>1e-8
    agreement = np.sign(y[a]-y[b])*np.sign(pred[a]-pred[b])
    return dict(n=len(y), rho=round(float(spearmanr(y,pred).statistic),5),
                pairs=int(distinct.sum()), concordance=round(float((agreement[distinct]+1).mean()/2),5),
                rmse=round(float(np.sqrt(np.mean((y-pred)**2))),5),
                baseline=round(float(np.sqrt(np.mean((y-baseline)**2))),5))


def train():
    used, targets = set(), labels()
    x, y, train_hash = load('train',targets,used)
    cv = {}
    for strength in (10, 50, 250, 1000, 5000):
        estimates = np.zeros(len(y))
        for tr,va in RepeatedKFold(n_splits=5,n_repeats=5,random_state=42).split(x):
            estimates[va] += infer(fit(x[tr], y[tr], strength),x[va])/5
        cv[strength] = evaluate(y,estimates,y.mean())
    alpha = min(cv, key=lambda k:cv[k]['rmse'])
    model = fit(x,y,alpha)
    pred = infer(model,x)
    model.update(names=NAMES, alpha=alpha, mean=round(float(pred.mean()),9), sd=round(float(pred.std()),9))
    vx, vy, valid_hash = load('valid',targets,used)
    valid = evaluate(vy,infer(model,vx),y.mean())
    # Fix this availability rule before evaluating on test.
    enabled = all(r['rho']>.10 and r['concordance']>.5 and r['rmse']<r['baseline']
                  for r in (cv[alpha], valid)) and model['sd']>1e-6
    print('cv',cv,'alpha',alpha,'valid',valid,'enabled',enabled)
    if '--development' in sys.argv:
        return
    tx, ty, test_hash = load('test',targets,used)
    test = evaluate(ty,infer(model,tx),y.mean())
    print('test',test,'mean',model['mean'],'sd',model['sd'])
    model.update(enabled=bool(enabled), metrics=dict(train=len(y),cv=cv,valid=valid,test=test),
                 hashes=dict(train=train_hash,valid=valid_hash,test=test_hash,
                             ratings=sha256(SOURCE.read_bytes()).hexdigest()))
    (ROOT/'src/composed/mobile-appeal.json').write_text(json.dumps(model,indent=1)+'\n',encoding='utf8')
    # Synthetic fixture for cross-language parity. Do not bundle real UI coordinates.
    fixture = [(k,20+i*10,930-i*60,60+i*110,140+i*110) for i,k in enumerate(CLASSES)]
    fixture[-1] = ('icon',70,130,610,690)
    fixture += [('icon',20,55,62,92), ('button',20,930,60,140), ('image',20,55,62,92)]
    coords = features(fixture)
    score = (infer(model,np.asarray(coords))-model['mean'])/model['sd']
    print('parity', [round(n,8) for n in coords], round(float(score),8))


if __name__ == '__main__':
    train()
