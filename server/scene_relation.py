"""Continuous spatial suggestions conditioned on the planner's own sketches.

The learned density has no per-screen records. The brief and subject seed each
draw. A repeated request for direction 8 needs no paid generations of 1..7.
"""
import json
import math
from pathlib import Path
import random
import re
from itertools import combinations
from statistics import median

from . import scene_rank, placement_signals

MODEL=json.loads(Path(__file__).with_suffix('.json').read_text(encoding='utf8'))
FIXED=re.compile(r"같은\s*(구도|배치|레이아웃)|(?:제목|버튼|그림|사진|이미지|상단|중앙|하단).{0,12}"
                 r"(?:고정|옆에|오른쪽|왼쪽|상단에|하단에|위쪽에|아래쪽에)|(?:상단|하단)에.{0,8}(?:그림|제목|버튼)|"
                 r"(?:same|fixed) layout|fixed position|텍스트만|이미지 없이|글씨만",re.I)
MIX=[mode[0] for mode in MODEL['modes']]


def _draw(rng):
    _,mu,lower=rng.choices(MODEL['modes'],weights=MIX,k=1)[0]
    noise=[rng.gauss(0,1) for _ in mu]
    return [u+sum(x*z for x,z in zip(row,noise)) for u,row in zip(mu,lower)]


def _bound(n,a,b):
    return min(b,max(a,round(n)))


def _proposal(s,draw):
    # Map normalized visible bounds to a 360-wide content area. Keep native
    # font scale. Give illustration and headline a soft tether to user intent.
    w,h,x,y,tx,ty,tw,ax,ay,aw=draw
    l,t,W,H=(_bound(n,0,540) for n in s.focus)
    _,T,F=(_bound(n,0,540) for n in s.typeBox)
    w=_bound(.43*W+.57*360*w,100,360)
    h=_bound(.49*H+.51*540*h,98,414)
    if w>333:
        w=360
    h=_bound(h,max(96,math.ceil(w/2.2)),min(414,math.floor(1.8*w)))
    cx=.4*(l+W/2)+.6*360*x
    cy=.45*(t+H/2)+.55*540*y
    left=_bound(cx-w/2,0,360-w)
    top=_bound(cy-h/2,0,532-h)
    if min(left,360-w-left)<13:
        left=0 if left*2<=360-w else 360-w
    # Reserve enough room for an actual localized action. A short action
    # can operate on the object itself instead of requiring an extra row.
    aw=_bound(aw*360,68,320)
    ax=_bound(ax*360-aw/2,18,342-aw)
    ay=_bound(ay*540-26,10,470)
    size=_bound(F,24,62)
    tw=_bound(tw*360,100,316)
    tx=_bound(tx*360-tw/2,22,338-tw)
    ty=_bound(.40*(T+F/2)+.60*ty*540-size/2,12,500-size)
    if min(tx+tw,ax+aw)>max(tx,ax) and ty+size+12>ay and ay+64>ty:
        return
    return (left,top,w,h,tx,ty,tw,ax,ay,aw)


def _signature(r):
    x,y,w,h,tx,ty,tw,ax,ay,aw=r
    inside=lambda X,Y: x<=X<x+w and y<=Y<y+h
    return (w/130,h/145,(x+w/2)/115,(y+h/2)/170,(tx+tw/2)/125,ty/142,tw/175,
            (ax+aw/2)/110,ay/160,aw/145,1.3*inside(tx+tw/2,ty+20),
            1.2*inside(ax+aw/2,ay+26),int(ay<ty),int(ty+20<y))


def propose(brief,sketches,*,offers=None):
    result=[]
    signatures=[]
    for s in sketches:
        rng=random.Random(json.dumps([brief,s.subject,s.snapshot],ensure_ascii=False))
        candidates=[p for _ in range(104) if (p:=_proposal(s,_draw(rng)))]
        if not candidates:
            return []
        X,Y,W,H=(_bound(n,0,540) for n in s.focus)
        T=_bound(s.typeBox[1],0,510)
        def merit(row):
            x,y,w,h,tx,ty,tw,ax,ay,aw=row
            signature=_signature(row)
            separation=min((math.dist(signature,z) for z in signatures),default=0.)
            anchor=math.hypot((X+W/2-x-w/2)/110,(Y+H/2-y-h/2)/115,
                              (W-w)/140,(H-h)/120,(T-ty)/145)
            # Keep enough usable space for the planned work. A single high
            # score never forces the same image/button ordering across a deck.
            excess=max(0, min(y,ty,ay)-82)/48
            return min(3.6,separation)-.76*anchor-excess,separation
        # The same generated candidates and existing constraints stay in force.
        # A bounded neural score only distinguishes closely ranked alternatives.
        shortlist=sorted(((merit(row),row) for row in candidates),
                         key=lambda pair:pair[0][0],reverse=True)[:8]
        font=_bound(s.typeBox[2],24,62)
        # Keep the previous distance floor for the baseline. The neural
        # alternatives are compared at every displayed gallery size below.
        floor=shortlist[0][0][1]
        scores=[(value[0]+.35*scene_rank.compatibility(row,font),row)
                for value,row in shortlist]
        legacy=max((pair for pair,(value,_) in zip(scores,shortlist) if value[1]>=floor),
                   key=lambda candidate:candidate[0])
        best=legacy[1]
        if offers is not None:
            offers.append(placement_signals.alternatives(s,scores,legacy))
        result.append(best)
        signatures.append(_signature(best))
    return result


def with_art(s):
    return bool(s.art and s.art.strip().lower() not in ("","none","없음"))


def spread(sketches,rows):
    """Protect variation even if only the first few proposals are used."""
    points=[]
    counts=[]
    for idx,(sketch,row) in enumerate(zip(sketches,rows,strict=True),1):
        if with_art(sketch):
            points.append(_signature(row))
        if len(points)>1 and (idx%3==0 or idx==len(rows)):
            distances=[math.dist(a,b) for a,b in combinations(points,2)]
            counts.extend((min(distances),median(distances),len(set(points))))
    return counts


def calibrated(brief,sketches):
    # Reproduce the entire deterministic shortlist from the same plan.
    # No requests for unrendered screens, no saved examples.
    offers=[]
    original=propose(brief,sketches,offers=offers)
    if not original:
        return []
    floor=spread(sketches,original)
    # A good proposal can bring the next two sketches closer together.
    # Evaluate short combinations at every user-visible gallery length.
    paths=[(0.,[])]
    for n,options in enumerate(offers,1):
        variants=[(0.,original[n-1])]
        if with_art(sketches[n-1]):
            variants.extend(options)
        expanded=[]
        for gain,rows in paths:
            for extra,value in variants:
                candidate=rows+[value]
                if n%3==0 or n==len(sketches):
                    actual=spread(sketches[:n],candidate)
                    if any(v<lo for v,lo in zip(actual,floor)):
                        continue
                expanded.append((gain+extra,candidate))
        paths=sorted(expanded,reverse=True)[:16]
        if not any(gain==0. for gain,_ in paths):
            paths.append((0.,original[:n]))
    return paths[0][1]


def advice(req,index):
    sketches=req.outline.sketches
    if (not sketches or index is None or not 0<=index<len(sketches) or
            not with_art(sketches[index])
            or FIXED.search(req.text)):
        return None
    rows=calibrated(req.text,sketches)
    if not rows:
        earlier=propose(req.text,sketches[:index+1])
        return earlier[-1] if earlier else None
    return rows[index]


def interaction(relation,font,profile):
    """Resolve learned geometry and button treatment to a single suggestion.

    The relation model was evaluated at a fixed nominal height. Keep its
    original center when using the learned height. If that enlargement would
    crowd the headline or exceed the content limits, preserve the evaluated
    geometry. The incoming profile belongs to this request only.
    """
    _,_,_,_,tx,ty,tw,x,y,w=relation
    height=52
    if not profile or "동작" not in profile or "동작폭" not in profile:
        return [x,y,w,height]
    style=list(profile["동작"])
    learned=style[1]
    top=y+round((height-learned)/2)
    crowded=(min(x+w,tx+tw)>max(x,tx) and ty+_bound(font,24,62)+12>top and top+learned+12>ty)
    if 10<=top and top+learned<=522 and not crowded:
        height=learned
        y=top
    profile["동작폭"]=w
    style[1]=height
    # Use the learned horizontal placement to describe the same button in
    # both prompt fields. No additional layout or control is created here.
    center=x+w/2-180
    style[3]=("넓게" if w>=260 else "가운데" if abs(center)<=18
              else "왼쪽" if center<0 else "오른쪽")
    profile["동작"]=style
    if "동작모서리" in profile:
        profile["동작모서리"]=min(profile["동작모서리"],height//2)
    return [x,y,w,height]


GUIDE="""
headlineWidth는 가장 큰 문구에 쓸 수 있는 권장 폭이다. interaction은 실제 화면의 그림·주요 문구·조작부 관계를 학습해 이 안에 제안한 주요 동작의 [x,y,너비,높이]다. 의뢰에 맞는 가장 중요한 행동을 이 위치 부근에서 시작할 수 있게 한다. 그림 위라면 소재를 가리지 않도록 그림의 일부를 누르거나 작은 조작부를 결합한다. 그림 밖이면 주위 콘텐츠와 한 묶음으로 디자인한다. 옆 여유가 큰 경우 수치나 보조 기능을 나란히 둔다. 사용자가 지정한 위치, 읽기 쉬운 글자와 동작의 의미가 우선이다.
상태 표시줄과 메뉴바는 이미 별도로 그려진다. layers에 메뉴바나 탭을 복제하거나 빈 공간을 예약하지 않는다. 배경 외 첫 내용은 y=0~48에 시작한다. 가장 큰 문구와 다음 조작 사이에 최소 12 여백을 확보한다.
"""
