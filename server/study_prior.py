"""Generate linked art direction attributes, without source screens or strings."""
import json
import math
import random
import re
from pathlib import Path

from . import structural_diversity, atelier, canvas_media, ink_study, menu_study, scene_relation
from .brand_light import COLOR_FIXED, NO_ART
from .palette import INTENT

MODEL = json.loads(Path(__file__).with_suffix(".json").read_text(encoding="utf8"))
MEDIA = ("실사 사진", "판화", "실물 공예", "3D 오브제", "드로잉", "정보 시각화")
NAV = ("아이콘", "글자", "아이콘과 글자")
SIDE = ("상단", "하단")
STYLE = re.compile(r"실사|사진만|사진 위주|사진 중심|만화|유화|스케치|3d|수묵|종이 공예|공예풍|미니멀|"
                   r"photoreal|photographic|photo only|illustrat|cartoon|sketch|typograph|minimal", re.I)


def _categories(rng, scores, counts):
    # Systematic sampling controls mode collapse. The latent affinity of each
    # candidate then determines which member gets each categorical value.
    quotas = [0]*len(counts)
    offset = rng.random()
    for j in range(len(scores)):
        x = (offset+j)*sum(counts)/len(scores)
        for k, count in enumerate(counts):
            x -= count
            if x < 0:
                quotas[k] += 1
                break
    assignment = [None]*len(scores)
    for _, i, k in sorted(((s,i,k) for i,row in enumerate(scores)
                           for k,s in enumerate(row)),reverse=True):
        if quotas[k] and assignment[i] is None:
            assignment[i] = k
            quotas[k] -= 1
    return assignment


def _draw(seed):
    """One stratified draw, retaining the rank dependence learned in training."""
    rng = random.Random(seed)
    lower = MODEL["lower"]
    columns = MODEL["quantiles"]
    draws = []
    for _ in range(9):
        z = [rng.gauss(0,1) for _ in lower]
        draws.append([sum(a*b for a,b in zip(row,z)) for row in lower])
    values = [[] for _ in draws]
    for col, distribution in enumerate(columns):
        n = len(distribution)-1
        for k,i in enumerate(sorted(range(9),key=lambda j:draws[j][col])):
            values[i].append(round(distribution[round((k+rng.random())*n/9)]))
    start = len(columns)
    for counts in MODEL["counts"]:
        end = start+len(counts)
        for row,code in zip(values,_categories(rng,[r[start:end] for r in draws],counts)):
            row.append(code)
        start = end
    return values


def sample(seed):
    if structural_diversity.WEIGHTS:
        return structural_diversity.choose([_draw(seed)]+[
            _draw("composition-set-"+str(i)+"/"+seed) for i in range(1,9)])
    return legacy(seed)


def legacy(seed):
    values=_draw(seed)
    columns=MODEL["quantiles"]
    def distance(a,b):
        w = [(a[j]-b[j])/max(1,q[-1]-q[0]) for j,q in enumerate(columns)]
        return sum(x*x for x in w) + sum(x!=y for x,y in zip(a[len(columns):],b[len(columns):]))
    deck = [values.pop()]
    while values:
        item = max(values,key=lambda a:min(distance(a,b) for b in deck))
        deck.append(item)
        values.remove(item)
    return deck


def active(req):
    return (getattr(req,"surface","app") in ("app","both")
            and not any(p.search(req.text) for p in
                        (NO_ART, canvas_media.PLAIN, canvas_media.NO_IMAGE, scene_relation.FIXED)))


def medium_free(req):
    return not (canvas_media.DRAWN.search(req.text) or STYLE.search(req.text)
                or "words" in req.tasteHints)


def seed(req):
    return req.text+"\n"+" ".join(req.tasteHints or [])


def proportions(req, base):
    """Preserve existing estimates for reading density and body type."""
    if not active(req) or set(req.tasteHints) & {"wide","compact","top","bottom","display","modest","columns","stacked"}:
        return base
    result = []
    for row, old in zip(sample(seed(req)),base):
        w,h,cy,ty,font = row[:5]
        h = min(h,math.floor(1.8*w),418)
        cy = max((h+1)//2,min(534-(h+1)//2,cy))
        font = min(69,font)
        ty = max((font+1)//2,min(510-(font+1)//2,ty))
        result.append([w,h,cy,ty,font,*old[5:]])
    return result


def copy_stats(req):
    if not re.search("[가-힣]",req.text) or re.search(
            "다국어|번역|외국어|영문|영어|혼용|일본어|중국어|한자|한국어 외|[一-鿿ぁ-ヿ]|multilingual",req.text,re.I):
        return {}
    n = MODEL["n"]
    return {role: [q,round(100*ko/n),round(100*han/n)]
            for role,(q,ko,han) in zip(("제목","상태","동작"),MODEL["copy"])}


def profiles(req, planning=False):
    if not active(req):
        return []
    fixed_color = (any(p.search(req.text) for p in (COLOR_FIXED,INTENT,ink_study.SPECIFIED))
                   or set(req.tasteHints) & {"dark","light","warm","cool","muted","vivid","bold","soft"})
    results = []
    rows = sample(seed(req))
    for row in rows:
        w,h,cy,ty,_,L,separation,contrast,overlay,aw,ay,radius,inset,status,medium,nav,side = row
        item = {}
        if not fixed_color:
            # All authored accents lie towards the opposite pole. Learning
            # distance avoids light-on-light pairs after an independent draw.
            accent = max(0,L-separation) if L>50 else min(100,L+separation)
            item["명도100점_배경_강조"] = [L,accent]
            item["색차_ab"] = contrast
        if not atelier.CTA_FIXED.search(req.text):
            if not set(req.tasteHints) & {"round","square"}:
                item["동작모서리"] = radius
            if not req.tasteHints:
                item["동작폭"] = aw
        if planning:
            if medium_free(req):
                item["시각매체"] = MEDIA[medium]
            if not menu_study.FIXED.search(req.text):
                item["탐색"] = [SIDE[side],NAV[nav],inset]
            if not req.tasteHints:
                item["상태가동작보다위"] = status < ay
                if abs(ty-cy)<h/2 and (overlay or w==360):
                    item["제목과주인공겹침"] = True
        results.append(item)
    atelier.enrich(req,rows,results,seed=seed(req),planning=planning,
                   color_fixed=fixed_color,medium_free=medium_free(req))
    return results
