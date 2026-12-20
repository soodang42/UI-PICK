"""Condition secondary composition on a fresh sketch, without any screen templates."""
import json
import math
import random
from pathlib import Path

MODEL = json.loads(Path(__file__).with_suffix(".json").read_text(encoding="utf8"))
SCALE = [max(.001,math.sqrt(sum(x*x for x in row))) for row in MODEL["lower"]]
LIMITS = [(0,5), (0,4), (0,2), (0,330), (3,8), (0,4)]


def _draw(sketch, rng):
    x,y,w,h = sketch.focus
    tx,ty,size = sketch.typeBox
    overlaps = int(y <= ty+size//2 <= y+h and tx < x+w and tx+3*size > x)
    observed = (w,h,y+h//2,overlaps)
    # Conditional Gaussian via triangular solve. Preserve the artist's geometry,
    # only varying the correlated figure-ground and control relationships.
    z = []
    outputs = []
    for i,(mu,row) in enumerate(zip(MODEL["mean"],MODEL["lower"])):
        center = mu+sum(v*a for v,a in zip(z,row))
        if i < len(observed):
            # Sketch numbers can be out of range. Clamp ahead of float math.
            value = max(0,min(540,observed[i]))
            z.append(max(-2,min(2,(value-center)/row[i])))
        else:
            lo,hi = LIMITS[len(outputs)]
            z.append(max(-1.6,min(1.6,rng.gauss(0,1))))
            outputs.append(max(lo,min(hi,round(center+row[i]*z[-1]))))
    return outputs


def _distance(a,b):
    return sum(((x-y)/std)**2 for x,y,std in zip(a,b,SCALE[4:]))


def profiles(brief, sketches):
    # Commission-specific seeds make retries stable, without binding a style
    # to gallery position. Select for variety *within* plausible nearby samples.
    result = []
    for draft in sketches:
        rng = random.Random(json.dumps([brief,draft.subject],ensure_ascii=False))
        options = [_draw(draft,rng) for _ in range(24)]
        expected = [sum(xs)/len(xs) for xs in zip(*options)]
        def merit(candidate):
            separation = min((_distance(candidate,other) for other in result),default=0.)
            return separation-.55*_distance(candidate,expected)
        result.append(max(options,key=merit))
    return result


def guidance(req, *, has_interaction=False):
    index = req.galleryIndex if req.galleryIndex is not None else req.direction
    sketches = req.outline.sketches if req.outline else None
    if not sketches or index is None or not 0 <= index < len(sketches):
        return ""
    layers,pairs,shortcuts,button,length,icons = profiles(req.text,sketches[:index+1])[-1]
    # Respond to learned continuous relations, not a style category or app name.
    action = ("주요 동작은 첫 장면의 대상 자체와 결합해 누를 곳을 명확히 한다. 하단 긴 단추는 생략한다."
              if button < 90 else
              f"주요 동작은 폭 {round(button/8)*8} 안팎으로 두고 보조 동작과 형태와 강약을 달리한다.")
    if has_interaction:
        action = "주요 동작의 위치와 길이는 interaction을 따른다."
    figure = (f"주인공 여백에 짧은 정보나 기호 약 {layers}개를 얹는다. 피사체는 가리지 말고 명암을 보강한다."
              if layers else "주인공에 별도 장식을 얹지 말고 가장자리를 따라 기능과 정보를 배치한다.")
    rows = (f"관련 정보끼리 좌우에 나란히 읽는 줄을 약 {pairs}개 만든다."
            if pairs else "가로 분할을 줄이고 한 번에 한 가지 정보에 집중시킨다.")
    marks = (f"메뉴 밖 기호 약 {max(icons,shortcuts)}개 중 단독 바로가기는 {shortcuts}개 정도."
             if icons or shortcuts else "메뉴 바깥은 기호보다 활자로 동작을 표현한다.")
    return (
        f"\n시안별 편집 연구치다. 사용자 지시와 artDirection이 우선이다. {figure} "
        f"{rows} "
        f"설명문 대신 실제 기록의 짧은 값과 단위로, 문구 중간 길이는 약 {length}자. "
        f"{marks} "
        f"{action} 목적지가 없거나 공간이 모자라면 부가 요소는 덜어낸다.\n"
    )
