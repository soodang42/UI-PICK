"""Generate a different family of correlated art directions for each project."""
import json
import random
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
    return proposals(req.text+"\n"+" ".join(req.tasteHints or []))


DIRECTION = """
studio는 참고 작업의 비례를 학습해 이 의뢰용으로 새로 추출한 연속 수치다. 각 행은 [주인공 폭, 높이, 중심 Y, 가장 큰 활자 중심 Y, 강조 글자 크기, 권장 글줄 수, 글자 평균 크기]. Y는 화면 위에서부터. 번호가 같은 행의 리듬을 참고해 이 앱만의 공간과 상호작용을 설계한다. 좌표는 제품 기능과 사용자 요청에 맞춰 바꾸며 잘리는 글이나 덩어리는 없게 한다.
"""
