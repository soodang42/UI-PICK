"""Offline corruption experiment on archived, pre-evaluation UI PICK generations.

Run with python -B -m training.visibility_model --export. Only the optional
--review process can read look-rating captures. It cannot fit or export a model.
"""
import argparse
import json
from pathlib import Path
import random

from server.visibility_model import examples,obscured

ROOT=Path(__file__).resolve().parents[1]
CAPTURES=ROOT/'.local'/'glass'
OUTPUT=ROOT/'server'/'visibility_model.json'
# Same purpose, revisions and all its siblings belong to exactly one split.
SETS=(
 ('coast-sea','look-sea','open-sea','sea','open-match','look-match',
  'look-scent','plate-recheck','press-scent','print-scent','salon-scent'),
 ('look-trail','print-trail','salon-trail','plate-ice'),
 ('plate-before','plate-after','plate-tool','plate-loft'))
KINDS=('image','text','duplicate')


def load(names):
    for name in names:
        data=json.loads((CAPTURES/name/'result.json').read_text(encoding='utf8'))
        for index,v in enumerate(data['variants'],1):
            yield name,index,v['pages'][0]['blocks']


def synthetic(cases,kind,seed,n=1000):
    """Offline box interventions. No new screen, image, content or design."""
    rng=random.Random(seed)
    blocks=[b for _,_,bs in cases for b in bs]
    images=[b for b in blocks if b['plane'].get('photo')]
    words=[b for b in blocks if b['plane']['size']]
    tools=[b for b in blocks if b['items'] and b['plane']['paths']
           and not b['plane']['size'] and not b['plane']['icon']
           and b['plane']['fill']!='none']
    anchors=dict(image=images,text=words,duplicate=tools)[kind]
    assert anchors and tools
    for i in range(2*n):
        positive=i%2
        back=rng.choice(anchors)
        p=back['plane']
        w,h=p['w'],p['h']
        if kind=='text':
            tool=rng.choice(tools)
            W,H=tool['plane']['w'],tool['plane']['h']
            if positive:
                dx=rng.uniform(.15,.85)*w-W/2
                dy=h/2-rng.uniform(.2,.8)*H
            else:
                dx=rng.uniform(-.5*W,.9*w)
                dy=h*rng.uniform(.76,1)
        else:
            tool=back
            spread=.065 if kind=='duplicate' else .14
            W,H=w*rng.uniform(1-spread,1+spread),h*rng.uniform(1-spread,1+spread)
            offset=.055 if kind=='duplicate' else .12
            dx,dy=(w-W)*.5+rng.uniform(-offset,offset)*w,(h-H)*.5+rng.uniform(-offset,offset)*h
            if not positive:
                # Include close calls: a nested hot region or a different
                # stacked action partly sharing a destination.
                if rng.random()<.6:
                    width=.2 if kind=='duplicate' else .36
                    if rng.random()<.5:
                        dx=rng.uniform(width,.75)*w
                    else:
                        dy=rng.uniform(width,.75)*h
                else:
                    W,H=W*rng.uniform(.45,.82),H*rng.uniform(.45,.82)
                    dx,dy=(w-W)*.5,(h-H)*.5
        if kind=='duplicate':
            back=dict(back,plane=dict(p,paths=[],fill='none'))
        q=dict(tool['plane'],x=round(p['x']+dx),y=round(p['y']+dy),
               w=max(1,round(W)),h=max(1,round(H)))
        front=dict(tool,plane=q)
        if kind=='image':
            front['items']=[]
            q.pop('photo')
        row=next(examples([back,front]),None)
        # Missing intersections are handled identically by the scorer.
        assert (row and row[0]==kind) or (not row and not positive)
        yield (row[1] if row else (0.,)*6),positive


def check(cases,models):
    flagged=[]
    for source,index,blocks in cases:
        for kind,values in examples(blocks):
            rule=models[kind]
            if rule['bias']+sum(x*w for x,w in zip(values,rule['weights']))>=rule['cut']:
                flagged.append((source,index,kind))
                break
    print('raw',len(cases),'flagged',flagged)
    return len(flagged)


def fit(export):
    import numpy as np
    from sklearn.linear_model import LogisticRegression
    cases=[list(load(names)) for names in SETS]
    def key(blocks):
        return tuple((p['x'],p['y'],p['w'],p['h']) for p in (b['plane'] for b in blocks))
    sets=[{key(bs) for _,_,bs in group} for group in cases]
    assert not any(sets[k]&sets[i] for i in range(len(sets)) for k in range(i))
    models={}
    for j,kind in enumerate(KINDS):
        data=[tuple(map(np.array,zip(*synthetic(group,kind,904+j*100+i))))
              for i,group in enumerate(cases)]
        model=LogisticRegression(alpha=1,max_iter=500).fit(*data[0])
        x,y=data[1]
        # Validation chooses a conservative cutoff from near misses, with
        # a minimum of equal odds. Do not use the real 10 ratings to tune.
        cut=max(0.,float(np.quantile(model.decision_function(x[y==0]),.99)))
        x,y=data[2]
        logits=model.decision_function(x)
        hit=logits>=cut
        fp=int(hit[y==0].sum())
        tp=int(hit[y==1].sum())
        print(kind,'tp',tp,'fp',fp)
        if tp<850 or fp>50:
            raise ValueError('Held-out synthetic gate failed')
        rule=dict(weights=model.coef_[0].round(10).tolist(),bias=float(model.intercept_[0]),
                  cut=cut,test_tp=tp,test_fp=fp)
        assert np.array_equal(hit,x@np.array(rule['weights'])+rule['bias']>=cut)
        models[kind]=rule
    raw=[(len(group),check(group,models)) for group in cases]
    if raw[2][1]>len(cases[2])*.35:
        raise ValueError('Too many raw holdout alarms')
    if export:
        OUTPUT.write_text(json.dumps(dict(models=models,per_class=1000,raw=raw),indent=2)+'\n',
                          encoding='utf8')


def stress():
    """Diagnostic only. Continuous offsets near boundaries, not the training generator."""
    rng=random.Random(417)
    rows=[b for _,_,blocks in load(SETS[2]) for b in blocks]
    tools=[b for b in rows if b['items'] and b['plane']['paths'] and not b['plane']['size']
           and not b['plane']['icon'] and b['plane']['fill']!='none']
    sources={'image':[b for b in rows if b['plane'].get('photo')],
             'text':[b for b in rows if b['plane']['size']],'duplicate':tools}
    for kind in KINDS:
        counts=[0]*4
        for _ in range(5000):
            base=rng.choice(sources[kind])
            p=base['plane']
            w,h=p['w'],p['h']
            tool=rng.choice(tools) if kind=='text' else base
            W,H=[max(1,round(tool['plane'][a]*rng.uniform(.5,1.5))) for a in ('w','h')]
            r=.25 if kind=='duplicate' else .8
            dx=round((w-W)/2+rng.uniform(-r,r)*w)
            dy=round((h-H)/2+rng.uniform(-r,r)*h)
            q=dict(tool['plane'],x=p['x']+dx,y=p['y']+dy,w=W,h=H)
            if kind=='image':
                q.pop('photo')
                tool={'items':[]}
            if kind=='duplicate':
                base=dict(base,plane=dict(p,paths=[],fill='none'))
            got=obscured([base,dict(tool,plane=q)])
            iw=max(0,min(dx+W,w)-max(dx,0))
            ih=max(0,min(dy+H,h)-max(dy,0))
            area=iw*ih
            # Proxies only. No claim that these reflect an individual human judgement.
            actual={'image':area>=w*h*(2/3),
                    'text':dy<=h/2<=dy+H and iw>=.2*w,
                    'duplicate':area>=.68*(w*h+W*H-area)}[kind]
            counts[2*int(actual)+int(got)]+=1
        print(kind,'TN FP FN TP',counts)


def review():
    for name,index,blocks in load([f'look-rating{i:02d}' for i in range(1,11)]):
        if index==1:
            print(name,obscured(blocks),[kind for kind,x in examples(blocks)])


if __name__=='__main__':
    parser=argparse.ArgumentParser()
    mode=parser.add_mutually_exclusive_group()
    mode.add_argument('--review',action='store_true')
    mode.add_argument('--stress',action='store_true')
    mode.add_argument('--export',action='store_true')
    args=parser.parse_args()
    if args.review:
        review()
    elif args.stress:
        stress()
    else:
        fit(args.export)
