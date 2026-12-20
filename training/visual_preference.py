"""Train from reference geometry and optional local, explicitly submitted feedback.
No source names, comments, identifiers, coordinates or images in runtime files.
"""
import argparse
import json
from pathlib import Path
import numpy as np
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import log_loss
from math import exp
from server import visual_preference as vp
from training.human_gate import read,reference,validate

ROOT=Path(__file__).resolve().parents[1]
GLASS=ROOT/'.local'/'glass'


def fit(rows,alpha=1.):
    x=np.array([r[0] for r in rows])
    y=np.array([r[1] for r in rows])
    w=np.array([r[2] for r in rows])
    m=LogisticRegression(alpha=alpha,max_iter=1000,tol=1e-9).fit(x,y,sample_weight=w)
    return dict(weights=m.coef_[0].round(9).tolist(),bias=round(float(m.intercept_[0]),9))


def geometry(row):
    """Normalized relationships only, independent of image, subject and colour."""
    x,y,w,h,tx,ty,tw,ax,ay,aw=row
    return (w/360,h/540,abs(180-x-w/2)/180,abs(tx-x)/360,
            abs((tx+tw/2)-(x+w/2))/360,tw/360,aw/360,
            abs(ax-x)/360,abs(ax+aw/2-180)/180,abs(ay-y-h)/540,
            abs(ty-y-h)/540,(ay-ty)/540)


def examples(topic):
    controls=[]
    scenes=[]
    for v in read(GLASS/f'editorial-{topic}'/'result.json')['variants']:
        blocks=v['pages'][0]['blocks']
        planes=[b['plane'] for b in blocks]
        graphic=[p for p in planes if p.get('photo')]
        titles=[p for p in planes if p['size']]
        actions=[b['plane'] for b in blocks if b['items'] and not b['plane'].get('photo')]
        buttons=[p for p in actions if min(p['w'],p['h'])>=40 and
                 (p['paths'] or p['icon'] or p['size'])]
        for p in buttons:
            controls.append((vp.control_features(p['w'],p['h']),int(p['size']>0),1/len(buttons)))
        if not graphic or not titles or not buttons:
            continue
        area=lambda p:p['w']*p['h']
        pic=max(graphic,key=area)
        title=max(titles,key=lambda p:p['size'])
        other=[p for p in buttons if p is not title and p['size']]
        if not other:
            continue
        c=max(other,key=area)
        scenes.append((pic['x'],pic['y'],pic['w'],pic['h'],title['x'],title['y'],title['w'],
                       c['x'],c['y'],c['w']))
    # Contrast real combinations with every re-pairing within this topic.
    pairs=[]
    for i,row in enumerate(scenes):
        for j,other in enumerate(scenes):
            if i==j:
                continue
            for r in (row[:4]+other[4:7]+row[7:],row[:7]+other[7:]):
                diff=np.subtract(geometry(row),geometry(r))
                pairs.extend([(diff,1,.5/(len(scenes)-1)),(-diff,0,.5/(len(scenes)-1))])
    return controls,pairs,len(scenes)


def cross(groups):
    result=[]
    for holdout in (0,1):
        m=fit(groups[1-holdout])
        y=[r[1] for r in groups[holdout]]
        z=[vp.logit(m,r[0]) for r in groups[holdout]]
        result.append(round(float(np.mean(.5+.5*(2*np.asarray(y)-1)*np.sign(z))),5))
    return result


def preference(path):
    manifest=read(ROOT/'training'/'round01'/'manifest.json')
    batch,keys=reference(manifest)
    labels=validate(read(path),batch,keys,set())
    if len(labels)!=10 or min(sum(labels.values()),10-sum(labels.values()))<2:
        raise ValueError('Need complete reviews and two cases per outcome')
    rows=[]
    from hashlib import sha256
    for case in manifest['cases']:
        key=case['id']
        folder=GLASS/f'look-rating{key}'
        if sha256((folder/'home-1.png').read_bytes()).hexdigest()!=keys[key]:
            raise ValueError('First capture differs')
        original=read(folder/'result.json')
        if original['idea']!=case['prompt'] or original['variants'][0]!=read(folder/'received.json')[0]['v']:
            raise ValueError('First response differs')
        blocks=original['variants'][0]['pages'][0]['blocks']
        widths=[p['w'] for b in blocks if b['items'] and (p:=b['plane']) and
                not p['size'] and not p.get('photo') and p['paths']]
        rows.append(([max(widths,default=0)/360],int(labels[key]),1.))
    pred=[];prior=[]
    for i,(x,y,_) in enumerate(rows):
        others=rows[:i]+rows[i+1:]
        pred.append(1/(1+exp(-vp.logit(fit(others),x))))
        prior.append(np.mean([r[1] for r in others]))
    labels=[r[1] for r in rows]
    a,b=log_loss(labels,prior),log_loss(labels,pred)
    print('leave-one-request-out log loss, training mean and candidate',round(a,5),round(b,5))
    # Hold out one positive and one negative together to keep the label
    # ratio constant when estimating pair agreement.
    pairs=[]
    for i,(x,ok,_) in enumerate(rows):
        for j,(z,other,_) in enumerate(rows):
            if ok and not other:
                sub=fit([r for k,r in enumerate(rows) if k not in (i,j)])
                pairs.append(.5+.5*np.sign(vp.logit(sub,x)-vp.logit(sub,z)))
    print('held-out pair fraction',len(pairs),float(np.mean(pairs)))
    m=fit(rows)
    if np.mean(pairs)>.5 and b<a and m['weights'][0]<0:
        return m


def train(feedback,export):
    groups=[examples(t) for t in ('sea','match')]
    data={}
    for i,label in enumerate(('role','composition')):
        sets=[x[i] for x in groups]
        result=cross(sets)
        counts=[len(x) for x in sets] if i==0 else [g[2] for g in groups]
        print(label,'counts',counts,'held-out topics',result)
        if label=='role' and min(result)>.5:
            data[label]=fit(sets[0]+sets[1])
            data[label].update(counts=counts,checks=result)
    if feedback:
        review=preference(feedback)
        if review:
            data['review']=review
    print('Eligible models',list(data))
    # Require both signals. Prevent a partial training run from silently dropping
    # local feedback or replacing the released predictor with an ablation.
    if export and set(data)=={'review','role'}:
        vp.FILE.write_text(json.dumps(data,allow_nan=False,indent=2)+'\n',encoding='utf8')


if __name__=='__main__':
    p=argparse.ArgumentParser()
    p.add_argument('--feedback',type=Path)
    p.add_argument('--export',action='store_true')
    args=p.parse_args()
    train(args.feedback,args.export)
