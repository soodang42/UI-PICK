"""Optional statistics for a new mobile home, prior to generation only.

Inference has no access to the training scenes, copy, coordinates or user
projects. It never calls a generator, paints a layer or edits a saved canvas.
"""
from contextvars import ContextVar
import random
import re

from . import atelier_intent, atelier_art, menu_study, choice_energy, visible_components
from .atelier_online import INDEX, MODEL, VALUES, SCALE
from .design_learning import CURRENT

OMIT_EXTRA=ContextVar('omit_atelier_hints',default=False)
MEDIUM=("photo","print","craft","3d","drawing","data")
DISPLAY=("icons","text","both")
TASK={"capture":"기록","explore":"탐색","monitor":"상태 확인","create":"제작","organize":"정리","connect":"교류"}
SHOT={"detail":"세부","diagram":"도해","landscape":"전경","macro":"접사","overhead":"수직 시점","portrait":"세로 초상"}
LIGHT={"day":"낮빛","diffuse":"확산광","dusk":"해질녘","ink":"잉크의 농담","night":"야간광","studio":"스튜디오광"}
ALIGN={"left":"왼쪽","center":"가운데","right":"오른쪽","wide":"넓게"}
FACE={"tint":"옅은 면","ink":"본문색 면","solid":"강조색 면","outline":"윤곽선"}
BAR={"plain":"바탕 연결","island":"분리된 면","inverse":"반전","line":"가는 경계"}
MARK={"pill":"둥근 선택면","line":"밑줄","block":"선택 칸"}
TYPE_FIXED=re.compile(r"정렬|글자|폰트|서체|타이포|글씨|제목.{0,8}(?:크|작)|[0-9]+\s*(?:pt|px)|typograph|align|font",re.I)
CTA_FIXED=re.compile(r"버튼|단추|아이콘|모서리|테두리|윤곽선|둥글|각지|radius|button|icon|outline",re.I)
SHOT_FIXED=re.compile(r"접사|풍경|탑뷰|조감|조명|역광|광원|시점|야경|가로 사진|클로즈업|portrait|overhead|macro",re.I)


def intent(text):
    probabilities=atelier_intent.probabilities(text)
    best=max(probabilities,key=probabilities.get)
    return TASK[best] if probabilities[best]>.35 else ""


def likelihood(name,context):
    parents,prior,conditional=MODEL["model"][name]
    key=0
    for parent,table in zip(parents,conditional):
        if parent not in context:
            break
        key=key*len(VALUES[parent])+VALUES[parent].index(context[parent])
        prior=table.get(str(key),prior)
    else:
        pos=INDEX.get((name,str(key)))
        update=(CURRENT.get() or {}).get("atelier")
        if pos is not None and update:
            return [p/SCALE for p in update["rows"][pos]]
    return prior


def nearest(k,x):
    return min(VALUES[k],key=lambda n:abs(n-x))


def _evidence(row):
    w,h,y,t,font,L,_,_,over,aw,ay,_,_,_,medium,nav,side=row
    # Infer relative order from the independent continuous geometry study.
    # These observations are evidence, never a preassigned template number.
    def role(pos):
        if pos<y-h/2:
            return "before"
        if pos>y+h/2:
            return "after"
    evidence=dict(dark=int(L<50),medium=MEDIUM[medium],nav=("top","bottom")[side],
                  display=DISPLAY[nav],headline=nearest("headline",font),span=nearest("span",aw))
    if role(t):
        evidence["place"]=role(t)
    elif over or w==360:
        evidence["place"]="on"
    if role(ay):
        evidence["action"]=role(ay)
    return evidence


def _sample(rng,row,lighting):
    known=_evidence(row)
    # Condition the latent composition on already observed relations. This
    # avoids giving the planner contradictory orders from two independent fits.
    states=known.copy()
    for field in MODEL["model"]:
        if field in known:
            continue
        weights=likelihood(field,states)
        domain=VALUES[field]
        if field=="light" and lighting:
            weights=[w*(.8+.2*len(domain)*lighting.get(k,0)) for k,w in zip(domain,weights)]
        if field in MODEL["limits"]:
            parents,table=MODEL["limits"][field]
            pair=table.get("|".join(str(states[k]) for k in parents))
            if pair:
                lo,hi=pair
                weights=[w if lo<=v<=hi else 0 for v,w in zip(domain,weights)]
        if field=="actionAlign":
            # Resolve the 260px boundary using the unrounded action width.
            wide=row[9]>=260
            weights=[w if (v=="wide")==wide else 0 for v,w in zip(domain,weights)]
        if field=="form":
            adjusted=[]
            for candidate,weight in zip(domain,weights):
                proposed={**known,"form":candidate}
                for k in ("headline","dark","display","place","action"):
                    if k in known:
                        weight*=max(.01,likelihood(k,proposed)[VALUES[k].index(known[k])])**.65
                adjusted.append(weight)
            weights=adjusted
        states[field]=rng.choices(domain,weights)[0]
    return states


def _difference(a,b):
    discrete=("align","bodyAlign","button","icon","bar","active","actionAlign")
    return sum(a[k]!=b[k] for k in discrete)+min(abs(a["headline"]-b["headline"])/16,1)


def select(rows,seed,light):
    """Keep a set diverse without changing order, scale or a real UI object."""
    rng=random.Random("composition / "+seed)
    results=[]
    alternatives=[]
    for row in rows:
        proposals=[_sample(rng,row,light) for _ in range(5)]
        def value(p):
            separation=min((_difference(p,q) for q in results),default=0.)
            return (min(separation,4.5),-sum(r["button"]==p["button"] and
                    r["bar"]==p["bar"] and r["active"]==p["active"] for r in results))
        results.append(max(proposals,key=value))
        alternatives.append(proposals)
    if choice_energy.NET:
        choice_energy.refine(results,alternatives,likelihood,_difference)
    return results


def enrich(req,rows,profiles,*,seed,planning,color_fixed,medium_free):
    # Preserve explicit taste decisions and layouts. For mixed requests,
    # suppress an entire family of soft proposals, not just the named value.
    if OMIT_EXTRA.get() or req.tasteHints or not profiles or getattr(req,"continuity",""):
        return
    light=atelier_art.probabilities(req.text).get("light",{}) if medium_free else {}
    initial=select(rows,seed,light)
    chosen=initial
    # Rerank component suggestions only for unconstrained requests. The art
    # direction and accent remain those of the first, compatible grouping.
    if (medium_free and not color_fixed and not any(rule.search(req.text)
            for rule in (TYPE_FIXED,CTA_FIXED,SHOT_FIXED,menu_study.FIXED))):
        chosen=visible_components.calibrated(rows,initial,seed,light,_sample,_difference,likelihood)
    for row,item,p,original in zip(rows,profiles,chosen,initial):
        if planning and medium_free and not SHOT_FIXED.search(req.text):
            item["시점과빛"]=[SHOT[original["shot"]],LIGHT[original["light"]]]
        if not TYPE_FIXED.search(req.text):
            item["활자"]=[p["weight"],ALIGN[p["align"]],p["body"],ALIGN[p["bodyAlign"]]]
        if not CTA_FIXED.search(req.text):
            item["동작모서리"]=min(p["height"]//2,round((p["round"]+row[11])/2))
            item["동작"]=[FACE[p["button"]],p["height"],p["label"],ALIGN[p["actionAlign"]],
                        "문구만" if p["icon"]=="none" else "앞 기호와 문구"]
        if not menu_study.FIXED.search(req.text):
            item["탭"]=[BAR[p["bar"]],MARK[p["active"]],p["tabSize"]]
            if planning and "탐색" in item:
                item["탐색"][2]=round((row[12]+p["inset"])/2)
        if not color_fixed and not CTA_FIXED.search(req.text) and not menu_study.FIXED.search(req.text):
            item["면명도"]=[p[k] for k in ("buttonTone","tabTone","selectionTone")]
            # An existing artwork palette is stronger evidence for hue.
            if planning:
                item["강조색상각과채도"]=[original["hue"],original["chroma"]]


LEGEND="""
활자는 제목 굵기·정렬, 본문 크기·정렬이다. 동작은 주요 버튼의 면·높이·문구 크기·가로 배치·표현이다. 탭은 바탕·선택 표시·글자 크기다. 면명도는 버튼·탭·선택면 순서이며 OKLCH L×100이다. 시점과빛, 강조색상각과채도(h도, C×100)는 원화와 명시한 취향을 우선한다. 학습값은 선택적 제안이다. 주어진 내용·가독성·동작·사용자 요구와 어긋나면 적용하지 않는다. 수치나 설명을 화면에 옮겨 적지 않는다.
"""
