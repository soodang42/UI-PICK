"""Offline-trained visibility risk. Read-only on compiled candidate planes."""
from functools import lru_cache
import json
from pathlib import Path


@lru_cache(maxsize=1)
def _model():
    return json.loads(Path(__file__).with_suffix('.json').read_text(encoding='utf8'))


def _empty(p):
    return not (p.get('photo') or p.get('size') or p.get('icon') or p.get('paths'))


def examples(blocks):
    """Represent layer pairs. A region may be intentionally left as a hot area."""
    for i,front in enumerate(blocks):
        q=front['plane']
        if q.get('photo') or q.get('icon') or q.get('size'):
            continue
        solid=q.get('fill','none')!='none'
        button=bool(front.get('items') and q.get('paths'))
        if not (button or (solid and _empty(q) and not front.get('items'))):
            continue
        for j in range(i):
            back=blocks[j]
            p=back['plane']
            if button and _empty(p) and back.get('items') and back['items']==front['items']:
                kind='duplicate'
            elif button and solid and p.get('size'):
                kind='text'
            elif not button and p.get('photo'):
                kind='image'
            else:
                continue
            w,h,W,H=p['w'],p['h'],q['w'],q['h']
            if min(w,h,W,H)<=0:
                continue
            dx,dy=q['x']-p['x'],q['y']-p['y']
            iw=max(0,min(w,dx+W)-max(0,dx))
            ih=max(0,min(h,dy+H)-max(0,dy))
            inter=iw*ih
            if not inter:
                continue
            cover=inter/(w*h)
            iou=inter/(w*h+W*H-inter)
            yield kind,(cover,iw/w,ih/h,iou,inter/(W*H),
                        max(0,1-abs(dx*2+W-w)/w)*max(0,1-abs(dy*2+H-h)/h))


def obscured(blocks):
    """Flag a likely defective composition; never move or delete elements."""
    for kind,values in examples(blocks):
        rule=_model()['models'][kind]
        if rule['bias']+sum(w*x for w,x in zip(rule['weights'],values,strict=True)) >= rule['cut']:
            return True
    return False
