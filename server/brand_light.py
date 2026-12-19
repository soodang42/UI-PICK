"""Project a requested visual direction onto measured light and colour relationships."""
import json
from pathlib import Path
import re

from .open_palette import contrast, to_lab
from .palette import INTENT

FIELDS = ["light","contrast","chroma","hueFocus","colorFocus","detailFocus","silhouette","vertical"]
GRAPHIC = re.compile(r"그림|사진|일러스트|포스터|캐릭터|삽화|전시|포트폴리오|화보|표지|브랜드|작품|갤러리|"
                     r"photo|image|illustrat|graphic|poster|gallery|portfolio|cover|mascot",re.I)
NO_ART = re.compile(r"(?:그림|삽화|캐릭터|일러스트|이미지|사진|포스터).{0,9}(?:제외|없이|빼|말고|금지|싫|않|없게)|"
                    r"(?:텍스트|글자|글씨|활자|타이포|목록|글)(?:\s*위주|만|\s*중심)|"
                    r"(?:no|without)\s+(?:photos?|images?|illustrations?|artwork)|text.only",re.I)
COLOR_FIXED = re.compile(r"야간|밝은|라이트|다크|어둡|어두|하얗|검정|순백|색상|배경색|단색|색깔|흰\s*배경|"
                         r"검은|흰색|그대로|보존|유지|고정|브랜드\s*컬러|dark|light|neutral|muted|contrast",re.I)


def load():
    try:
        model=json.loads(Path(__file__).with_suffix(".json").read_text(encoding="utf8"))
        ok=model["validation"]
        if (model["fields"]!=FIELDS or model["version"]!=1 or model["count"]<30 or
                not ok["accepted"] or ok["interval"][0]<=.25 or ok["explained"]<=.35 or
                len(model["axes"])!=2 or len(model["radii"])!=2 or len(model["limits"])!=2):
            return None
        for values in (model["center"], model["scale"], *model["axes"], *model["limits"]):
            if len(values)!=8 or any(type(x) not in (float,int) or not -5<=x<=5 for x in values):
                return None
        if not all(0 < r < 4 for r in model["radii"]) or min(model["scale"])<=0:
            return None
        return model
    except (ValueError, TypeError, KeyError, IndexError, OSError):
        return None


MODEL=load()


def direction(req, slot=None):
    if req.phase!="render" or req.direction is None or not req.outline:
        return ""
    i=req.direction if slot is None else slot
    return req.outline.directions[i] if i < len(req.outline.directions) else ""


def profile(req, shape, slot=None):
    """Keep the supplied direction as anchor. Never roll a random style for a new brief."""
    if not MODEL or NO_ART.search(req.text) or "words" in req.tasteHints:
        return None
    current=direction(req,slot)
    if not (shape["artArea"]>.25 or "graphic" in req.tasteHints or GRAPHIC.search(req.text+" "+current)):
        return None
    # Interpret existing art direction in relative terms across different media.
    # We don't transfer absolute luminance from a square ad to phone/web chrome.
    def choose(high,low,fallback):
        for source in (req.text,current):
            pos=bool(re.search(high,source,re.I))
            neg=bool(re.search(low,source,re.I))
            if pos!=neg:
                return 1. if pos else -1.
        return fallback
    bold=choose("선명|강렬|대담|웅장|실루엣|역광|bold|dramatic|silhouette",
                "부드|잔잔|포근|은은|따뜻|수채|여린|soft|gentle|subtle",
                .8 if "bold" in req.tasteHints else (shape["contrast"]-.11)*9)
    focus=choose("절제|고요|정갈|차분|섬세|최소|미니멀|차가운|minimal|refined",
                 "발랄|화려|풍성|생기|활기|즐거|장난|playful|lively|vivid",
                 .8 if "quiet" in req.tasteHints else (.047-shape["chroma"])*20)
    base=[(shape["light"]-.45)*1.5,bold,-focus,-focus*.5,focus,-bold*.5,bold,(shape["focusY"]-.5)*2]
    radii=MODEL["radii"]
    coords=[max(-r,min(r,sum(x*y for x,y in zip(base,axis)))) for axis,r in zip(MODEL["axes"],radii)]
    result={}
    for i,name in enumerate(FIELDS):
        value=sum(axis[i]*c for c,axis in zip(coords,MODEL["axes"]))
        z=min(MODEL["limits"][1][i],max(MODEL["limits"][0][i],value))
        result[name]=MODEL["center"][i]+MODEL["scale"][i]*z
    return result


# The model sets the strength of each cue. The wording is written for the generator.
# The same mood can be expressed through light, material, or the shape of the subject.
CUES=(
    ("silhouette",1,"소재의 독특한 외곽선을 큰 명암 덩어리로 잡고 겹치는 곳에만 가는 반사광을 넣는다"),
    ("silhouette",-1,"소재의 가장자리를 부드럽게 풀고 한 지점의 세밀한 결로 원근감을 만든다"),
    ("detailFocus",1,"큰 면은 부드럽게 잇고, 소재를 알아볼 질감은 한 군데에 모은다"),
    ("detailFocus",-1,"주인공과 배경에 같은 조형 모티프를 크기를 달리해 반복하되 외곽선을 분명히 한다"),
    ("contrast",1,"빛을 받는 면과 그늘의 경계를 과감하게 잘라 주인공의 움직임을 살린다"),
    ("contrast",-1,"종이를 겹친 듯 작은 명암 차이로 면을 쌓고 가장 가까운 사물에만 선을 살린다"),
    ("vertical",1,"아래에서 올라오는 빛으로 주요 소재의 하단 윤곽을 떠오르게 한다"),
    ("vertical",-1,"위쪽에 빛이 고이는 면을 남기고 아래로 갈수록 재질의 깊이를 더한다"),
    ("colorFocus",1,"넓은 저채도 면에 작은 색의 초점을 두고, 그 색이 닿은 곳에만 반사광을 남긴다"),
    ("chroma",1,"주조색의 넓은 면을 중심으로 같은 계열의 빛과 그림자를 이어 입체감을 준다"),
)


def guidance(req, shapes, selected):
    """Use a different, supported property for each of the first concepts."""
    if not MODEL or req.phase!="render":
        return ""
    used=set()
    for i,shape in enumerate(shapes[:selected+1]):
        slot=i if i<selected else None
        primary=req.text+" "+direction(req,slot)
        fixed=INTENT.search(primary) or COLOR_FIXED.search(primary) or "muted" in req.tasteHints
        v=profile(req,shape,slot)
        if not v:
            continue
        ranked=[]
        for key,sign,phrase in CUES:
            if fixed and key in ("colorFocus","chroma"):
                continue
            k=FIELDS.index(key)
            strength=sign*(v[key]-MODEL["center"][k])/MODEL["scale"][k]
            if strength>.035:
                ranked.append((strength,phrase))
        if not ranked:
            continue
        ranked.sort(reverse=True)
        phrase=next((msg for _,msg in ranked if msg not in used),ranked[0][1])
        if i==selected:
            return phrase
        used.add(phrase)
    return ""


def rgb(value):
    return tuple(bytes.fromhex(value[1:]))


def separate(variant, req, shape):
    """A narrow guard for an almost invisible newly drawn silhouette on repeated tints."""
    primary=req.text+" "+direction(req)
    if (req.surface=="web" or INTENT.search(primary) or COLOR_FIXED.search(primary) or
            {"dark","light","muted"} & set(req.tasteHints)):
        return
    v=profile(req,shape)
    if not v:
        return
    blocks=variant["pages"][0]["blocks"]
    if sum((b.get("panel") or {}).get("tone")=="tint" for b in blocks)<2:
        return
    for block in blocks:
        panel=block.get("panel") or {}
        if (block["span"]!="full" or panel.get("role") not in {"feature","poster"}
                or panel.get("tone")!="tint" or len(panel["art"])<3):
            continue
        colors={rgb(layer.split("|")[0]) for layer in panel["art"]
                if re.fullmatch(r"#[0-9a-fA-F]{6}",layer.split("|")[0])}
        if len(colors)<2:
            continue
        bg,ink,accent=(rgb(variant[k]) for k in ("bg","ink","accent"))
        tint=tuple(round(.91*a+.09*b) for a,b in zip(bg,accent))
        if contrast(ink,bg)<5 or max(contrast(tint,c) for c in colors)>=1.95:
            continue
        # Demand a larger gain for a dramatic silhouette. Preserve a softer
        # treatment if reversing a panel would overwhelm a subtle illustration.
        delta=min(abs(to_lab(ink)[0]-to_lab(c)[0]) for c in colors)
        if (min(contrast(ink,c) for c in colors)>=3 and delta>=v["contrast"]*1.55
                and v["silhouette"]>=MODEL["center"][FIELDS.index("silhouette")]):
            panel["tone"]="ink"
            return
