"""Learned same-screen compatibility. Pure Python, no raw examples needed."""
from functools import lru_cache
import json
import math
from pathlib import Path


def features(row):
    """Single feature implementation for both training and inference."""
    w,h,x,y,tx,ty,tw,ax,ay,aw=row
    out=list(row)
    for u,v,b in ((tx,ty,tw),(ax,ay,aw)):
        dx,dy=u-x,v-y
        out.extend((dx,dy,abs(dx),abs(dy),abs(abs(dy)-h/2),abs(dy)-h/2,
                    abs(dx)-(b+w)/2,abs(dx)-(w-b)/2,
                    abs(dx+(w-b)/2),abs(dx-(w-b)/2),abs(b-w)))
    out.extend((abs(tx-ax),ty-ay,abs(ty-ay),abs(tw-aw),
                abs(tx-ax+(tw-aw)/2),abs(tx-ax-(tw-aw)/2),
                abs(tx-ax)-(tw+aw)/2,abs(tx-.5),abs(ax-.5),abs(x-.5)))
    return out


@lru_cache(maxsize=1)
def model():
    data=json.loads(Path(__file__).with_suffix('.json').read_text(encoding='utf8'))
    if data['schema']!='scene-rank-v1' or data['report']['accepted'] is not True:
        raise ValueError('Unverified scene rank weights')
    return data


def score(row, weights=None):
    """Log odds in the training comparison, not a rating of a design."""
    p=model() if weights is None else weights
    z=[(v-m)/s for v,m,s in zip(features(row),p['mean'],p['scale'],strict=True)]
    for i,(matrix,bias) in enumerate(p['layers']):
        if i:
            z=[math.tanh(v) for v in z]
        z=[b+sum(x*w for x,w in zip(z,a,strict=True)) for a,b in zip(matrix,bias,strict=True)]
    return z[0]


def compatibility(candidate,font_size):
    x,y,w,h,tx,ty,tw,ax,ay,aw=candidate
    row=(w/360,h/540,(x+w/2)/360,(y+h/2)/540,(tx+tw/2)/360,
         (ty+font_size/2)/540,tw/360,(ax+aw/2)/360,(ay+26)/540,aw/360)
    return 1/(1+math.exp(max(-40,min(40,-score(row)))))
