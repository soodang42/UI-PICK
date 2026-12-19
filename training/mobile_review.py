"""Predict which regions human UI reviewers marked, not overall beauty."""
import ast
from collections import defaultdict
import csv
from hashlib import sha256
import json
import math
import re
import sys
from mobile_appeal import ROOT, SOURCE, BOX, CLASSES, TAGS
import numpy as np
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import average_precision_score

TARGET = ROOT/'src/preference/mobile-review.json'
NAMES = CLASSES + ['logArea','logArea2','width','height','left','top','right','bottom',
                   'areaRank','widthRank','heightRank','sameType','sameSize','leftAlign',
                   'rightAlign','sameRow','nearby','inside','contains','count']


def regions():
    """Keep only critiques with an unambiguous human author and localized markup."""
    result = defaultdict(list)
    with SOURCE.open(encoding='utf-8-sig', newline='') as f:
        for row in csv.DictReader(f):
            notes = ast.literal_eval(row['comments'])
            authors = ast.literal_eval(row['comments_source'])
            if len(notes) != len(authors):
                continue
            for note, author in zip(notes, authors):
                if author != 'human' or not isinstance(note,str):
                    continue
                found = re.findall(r'Bounding Box:\s*\[([^]]+)\]',note)
                if len(found) != 1:
                    continue
                l,t,r,b = map(float,found[0].split(','))
                if 0 <= l < r <= 1 and 0 <= t < b <= 1 and (r-l)*(b-t)<=.5:
                    result[row['rico_id']].append((999*l,999*r,999*t,999*b))
    return result


def iou(mark,box):
    l,r,t,b = mark
    _,x,y,u,v = box
    area = max(0,min(r,y)-max(l,x))*max(0,min(b,v)-max(t,u))
    return area/((r-l)*(b-t)+(y-x)*(v-u)-area)


def features(boxes):
    result = []
    for i,(kind,l,r,t,b) in enumerate(boxes):
        w,h = r-l,b-t
        area = math.log(w*h/(999**2))
        counts = [0]*11
        for j,(k,x,y,u,v) in enumerate(boxes):
            if i == j:
                continue
            a,d = y-x,v-u
            hits = [a*d>w*h,a>w,d>h,k==kind,abs(a-w)<15 and abs(d-h)<10,
                    abs(x-l)<15,abs(y-r)<15,abs(u+v-t-b)<25,
                    max(x-r,l-y)<50 and max(u-b,t-v)<25,
                    x<=l and y>=r and u<=t and v>=b,x>=l and y<=r and u>=t and v<=b]
            for index,hit in enumerate(hits):
                counts[index] += hit
        result.append([float(k==kind) for k in CLASSES]+[area,area*area,w/999,h/999,
                       l/999,t/999,(999-r)/999,(999-b)/999]+[math.log1p(n) for n in counts+[len(boxes)]])
    return result


def read(name,targets,used):
    path = ROOT/'.local/screenai'/(name+'.csv')
    x,y,groups = [],[],[]
    marks = matched = 0
    with path.open(encoding='utf-8-sig',newline='') as f:
        for row in csv.DictReader(f):
            uid = row['screen_id']
            if uid not in targets:
                continue
            if uid in used:
                raise ValueError('Screen leakage')
            used.add(uid)
            raw = {(tag,*map(int,coords)) for token,*coords in BOX.findall(row['screen_annotation'])
                   if (tag := TAGS.get(token))}
            boxes = sorted((k,l,r,t,b) for k,l,r,t,b in raw if r-l>=20 and b-t>=10 and
                           not (k=='image' and ('icon',l,r,t,b) in raw))
            if not boxes:
                continue
            labels = [0]*len(boxes)
            for mark in targets[uid]:
                scores = [iou(mark,box) for box in boxes]
                marks += 1
                best = max(scores)
                if best>=.3:
                    matched += 1
                    for i,score in enumerate(scores):
                        if score == best:
                            labels[i] = 1
            x.extend(features(boxes))
            y.extend(labels)
            groups.extend([uid]*len(boxes))
    print(name,len(set(groups)),'screens',len(y),'elements',sum(y),'positive',matched,'/',marks,'marks')
    return (np.array(x),np.array(y),np.array(groups),
            dict(screens=len(set(groups)),elements=len(y),positive=sum(y),matched=matched,marks=marks,
                 sha256=sha256(path.read_bytes()).hexdigest()))


def fit(data,size):
    x,y = data[:2]
    x = x[:,:size]
    mean,scale = x.mean(0),np.maximum(x.std(0),.04)
    model = LogisticRegression(alpha=10,max_iter=1000).fit(np.clip((x-mean)/scale,-4,4),y)
    return dict(center=mean.round(8).tolist(),scale=scale.round(8).tolist(),
                bias=round(float(model.intercept_[0]),8),weights=model.coef_[0].round(8).tolist())


def scores(model,x):
    z = np.clip((x[:,:len(model['weights'])]-model['center'])/model['scale'],-4,4)
    return 1/(1+np.exp(-z@model['weights']-model['bias']))


def metric(y,groups,pred):
    hits = []
    for group in np.unique(groups):
        mask = groups == group
        p,target = pred[mask],y[mask]
        cutoff = np.sort(p)[-min(2,len(p))]
        first = p>cutoff
        hits.append(target[first].sum()+target[p==cutoff].mean()*(min(2,len(p))-first.sum()))
    return dict(ap=round(float(average_precision_score(y,pred)),6),
                brier=round(float(np.mean((pred-y)**2)),6),hits2=round(float(np.mean(hits)),6)),np.array(hits)


def evaluate(data,models):
    x,y,groups,counts = data
    results = {**counts}
    hits = {}
    for key,model in models.items():
        results[key],hits[key] = metric(y,groups,scores(model,x))
    diff = hits['context']-hits['size']
    ci = np.quantile(np.random.default_rng(142).choice(diff,(4000,len(diff))).mean(1),[.025,.975])
    results['hitsDelta95'] = ci.round(5).tolist()
    print({k:v for k,v in results.items() if k in models or k=='hitsDelta95'})
    return results


def train():
    used,targets = set(),regions()
    training = read('train',targets,used)
    models = {key:fit(training,n) for key,n in [('type',6),('size',10),('context',len(NAMES))]}
    valid = evaluate(read('valid',targets,used),models)
    if '--development' in sys.argv:
        return
    test = evaluate(read('test',targets,used),models)
    def acceptable(report):
        return all(report['context']['ap'] > report[key]['ap'] and
                   report['context']['brier'] < report[key]['brier'] and
                   report['context']['hits2'] >= report[key]['hits2'] for key in ('type','size'))
    enabled = acceptable(valid) and acceptable(test)
    result = dict(enabled=enabled,names=NAMES,ratings=sha256(SOURCE.read_bytes()).hexdigest(),
                  metrics=dict(train=training[3],valid=valid,test=test),**models['context'])
    TARGET.write_text(json.dumps(result,indent=1)+'\n',encoding='utf8')
    print('enabled',enabled)
    sample = [(k,20+i*10,930-i*60,60+i*110,140+i*110) for i,k in enumerate(CLASSES)]
    sample[-1] = ('icon',70,130,610,690)
    print('synthetic parity',scores(result,np.array(features(sample))).round(8).tolist())


if __name__ == '__main__':
    train()
