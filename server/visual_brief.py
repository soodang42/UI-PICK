"""Generate a different family of correlated art directions for each project."""
import json
import random
import re
from pathlib import Path

MODEL=json.loads(Path(__file__).with_suffix(".json").read_text(encoding="utf8"))


def proposals(brief, count=9):
    # Keep the design stable during retries. Each project explores its own
    # continuous distribution, not one of the source layouts.
    rng=random.Random(brief)
    candidates=[]
    for _ in range(144):
        z=[rng.gauss(0,1) for _ in MODEL["mean"]]
        if sum(v*v for v in z)>12:
            continue
        values=[round(m+sum(a*b for a,b in zip(row,z))) for m,row in zip(MODEL["mean"],MODEL["lower"])]
        w,h,y,t,font,length,body=values
        w=max(114,min(360,w))
        h=max(94,min(418,h))
        y=max(h//2,min(534-(h+1)//2,y))
        t=max(25,min(470,t))
        font=max(24,min(69,font))
        length=max(5,min(16,length))
        body=max(14,min(23,body))
        candidates.append([w,h,y,t,font,length,body])
    def dist(a,b):
        return sum(((x-y)/s)**2 for x,y,s in zip(a,b,[132,153,124,170,39,14,16]))
    if not candidates:
        return []
    chosen=[min(candidates,key=lambda a:dist(a,MODEL["mean"]))]
    while len(chosen)<min(count,len(candidates)):
        chosen.append(max(candidates,key=lambda a:min(dist(a,b) for b in chosen)))
    rng.shuffle(chosen)
    return chosen


def study(req):
    from . import study_prior
    return study_prior.proportions(req, proposals(study_prior.seed(req)))


def rebalance(req,plan):
    """Correct a collapsed deck before drawing. Do not move finished UI layers."""
    sketches=plan.sketches
    if not sketches or re.search(r"상단 고정|같은 (구도|레이아웃|배치)|제목.{0,12}(맨 위|위쪽|상단)|top.aligned|same layout",req.text,re.I):
        return
    # The generator can disregard the numeric study and issue nine identical
    # header positions. In that case transfer joint proportions to *sketches*.
    ty=[s.typeBox[1] for s in sketches]
    fy=[s.focus[1]+s.focus[3]/2 for s in sketches]
    packed=lambda v:sum(1 for x in v if abs(x-sorted(v)[len(v)//2])<=62)>=6
    if not packed(ty) and not packed(fy):
        return
    for s,row in zip(sketches,study(req)):
        width,height,cy,t,fs,_,_=row
        x,y,w,h=s.focus
        target_w=max(104,min(360,round(.4*w+.6*width)))
        if target_w>=340:
            target_w=360
        target_h=max(90,min(405,round(.32*h+.68*height)))
        left=max(0,min(360-target_w,round(x+w/2-target_w/2)))
        top=max(0,min(525-target_h,round(cy-target_h/2)))
        s.focus=[left,top,target_w,target_h]
        tx,_,ts=s.typeBox
        size=max(23,min(62,round(.28*ts+.72*fs)))
        s.typeBox=[max(0,min(260,tx)),max(8,round(t-size/2)),size]


DIRECTION = """
studio는 참고 작업의 비례를 학습해 이 의뢰용으로 새로 추출한 연속 수치다. 각 행은 [주인공 폭, 높이, 중심 Y, 가장 큰 활자 중심 Y, 강조 글자 크기, 권장 글줄 수, 글자 평균 크기]. Y는 화면 위에서부터. 번호가 같은 행의 리듬을 참고해 이 앱만의 공간과 상호작용을 설계한다. 좌표는 제품 기능과 사용자 요청에 맞춰 바꾸며 잘리는 글이나 덩어리는 없게 한다.
"""
