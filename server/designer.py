"""First-use art direction from preferred HCB work. No runtime labels or network."""
import json
from math import sqrt
from pathlib import Path
import re

from . import brand_light, mobile_art, studio_jury, web_art

HCB = json.loads(Path(__file__).with_suffix(".json").read_text(encoding="utf8"))
FDB = json.loads(Path(__file__).with_name("brief_rank.json").read_text(encoding="utf8"))
ELEMENTS = json.loads(Path(__file__).with_name("designer_elements.json").read_text(encoding="utf8"))
# Purely editorial wording. Evidence determines the priorities and treatment statistics.
REVIEW = {
    "layout_and_composition": "정보의 크기와 위치만 봐도 읽을 순서가 드러나게 한다.",
    "brand_identity": "이 서비스의 실제 소재에서 따온 모티프를 활자나 그림에 일관되게 쓴다.",
    "whitespace_and_spacing": "같은 그룹은 가까이, 다른 의미는 배경과 간격으로 나눈다.",
    "hierarchy": "먼저 읽어야 할 콘텐츠가 배경 장식보다 뚜렷하게 보이게 한다.",
    "action": "주요 행동과 그 결과가 한눈에 연결되게 한다.",
    "color": "같은 강조색은 같은 의미로 쓰고 그림과 조작부가 경쟁하지 않게 한다.",
}
POOL = [(domain,m["shape"]) for domain,b in HCB["directions"].items() for m in b["modes"]
        if m["services"]>=2 and m["n"]>=3]


def priorities(web):
    model=HCB["review"]
    hcb=[p["topic"] for p in model["priority"] if model["priority_supported"]
         and p["appeal_correlation"]>=.1 and p["topic"] in REVIEW]
    fdb=[k for k in FDB["guidance"] if k in REVIEW] if web else []
    return [REVIEW[k] for k in hcb[:2]+fdb]


def signals(v):
    return [v["light"], min(1,v["typeRatio"]/5), v["artArea"], v["asymmetry"]*8,
            min(1,v["edges"]*18),min(1,v["radius"]/20),v["focusY"]]


def treatments(req):
    """Match inferred visual needs and maximize separation without fixing a screen template."""
    text=req.text
    hints=set(req.tasteHints)
    def want(pos,neg,a,b):
        if re.search(pos,text,re.I):
            return 1
        if re.search(neg,text,re.I):
            return -1
        return .5*(int(a in hints)-int(b in hints))
    light=want("밝은|라이트 모드|화이트|light mode","어두|다크|dark mode","light","dark")
    art=want("일러스트|이미지 중심|그림 중심|사진 중심|포스터|화보|artwork|illustrat","활자|글자 위주|텍스트 중심|타이포|typograph","graphic","words")
    density=want("정보가 많|대시보드|데이터|통계|차트|비교|dashboard","간결|담백|미니멀|여백|minimal","rich","quiet")
    balance=want("비대칭|asymmetr","대칭|균형","asymmetric","balanced")
    web=req.surface=="web"
    editorial=bool(re.search("전시|매거진|잡지|포트폴리오|브랜딩|랜딩|editorial|portfolio",text,re.I))
    def match(item):
        domain,v=item
        affinity=.62 if (domain=="Landing Pages")==bool(editorial or (web and density<=0)) else 0.
        return (affinity+light*(v["light"]-.5)*1.35+art*v["artArea"]*1.6+
                density*(v["surfaceCount"]/8-v["typeRatio"]/6)+balance*v["asymmetry"]*10+
                .4*("round" in hints)*v["radius"]/32)
    selected=[]
    for _ in range(len(POOL)):
        def value(item):
            x=signals(item[1])
            distance=min((sqrt(sum((a-b)**2 for a,b in zip(x,signals(other[1]))))
                          for other in selected),default=0)
            return match(item)+distance*.72
        selected.append(max((r for r in POOL if r not in selected),key=value))
    return [v for _,v in selected]


def index(req):
    return max(len(req.avoid),3) if req.explore else (req.direction or 0)


def element_hints(v):
    """Translate supported service-level contrasts only. Never copy desktop sizes."""
    domain=next((name for name,shape in POOL if shape is v),None)
    profiles=ELEMENTS["profiles"]
    if domain not in profiles or len(profiles)!=2:
        return []
    here=profiles[domain]
    other=next(p for key,p in profiles.items() if key!=domain)
    def supported(group):
        return (ELEMENTS["evaluation"][group]["accepted"] and group in here and group in other)
    hints=[]
    if supported("layout"):
        hints.append("반복 항목의 이름과 수치, 조작부가 같은 기준선에서 읽히도록 정렬"
                     if here["layout"]["aligned"]>other["layout"]["aligned"] else
                     "제목과 설명은 한 묶음으로, 대표 소재와 보조 문구는 각기 다른 축으로 구성")
    if supported("surfaces"):
        hints.append("관련 조작부를 기능별로 묶고 떠야 하는 면에만 깊이 부여"
                     if here["surfaces"]["panels"]>other["surfaces"]["panels"] else
                     "카드로 잘게 나누지 말고 큰 면 위에 소재와 문구를 연결해 평면적으로 구성")
    return hints


def describe(v):
    # No colors, source identity, raw judgments or copied examples.
    emphasis=("그림의 실루엣이 화면을 이끌고 제목은 그림의 빈 면에 호응" if v["artArea"]>.4
              else "강한 활자 대비와 짧은 제호가 중심" if v["typeRatio"]>3
              else "실제 상태와 다음 행동을 한 덩어리로 강조" if v["focusY"]>.5
              else "실제 콘텐츠와 작은 조작부가 연결되는 밀도 있는 구성")
    return " · ".join([emphasis,
           "시각 중심을 한쪽으로 치우치게" if v["asymmetry"]>.03 else "균형 잡힌 시각 중심",
           "형태의 윤곽을 또렷하게" if v["radius"]<7 else "모서리와 면을 부드럽게",
           "과감한 명암 분할" if v["contrast"]>.12 else "차분한 바탕에 작은 강조점",
           *element_hints(v)])


def advise(data,req):
    if not req.homeFirst or req.phase=="single":
        return ""
    if req.phase=="render" and not req.showcase:
        return "\n선택한 홈의 고유한 조형 언어와 강조 방식은 유지하되 상세 과업에 맞게 정보 순서를 정한다."
    views=treatments(req)
    if not views:
        return ""
    data["craft"]={"check":priorities(req.surface in ("web","both")),
                   "inspiration":[describe(v) for v in views[:3]] if req.phase=="plan"
                   else describe(views[index(req)%len(views)])}
    # Choose a small number of relevant checks. Do not stack overlapping
    # recommendations, rank by a weak effect, or change an already selected home.
    if not req.continuity:
        checks=data["craft"]["check"]
        jury=studio_jury.guidance(req)
        visual=web_art.guidance(req) if req.surface=="web" else mobile_art.guidance(req)
        if jury:
            checks[:]=[k for k in checks if k!=REVIEW["hierarchy"]]
            checks.insert(0,jury)
        if visual:
            checks.insert(0,visual)
        if req.phase=="render" and req.direction is not None:
            light=brand_light.guidance(req,views,index(req)%len(views))
            if light:
                checks.insert(0,"그림이 필요할 때만 적용 · "+light)
        del checks[6:]
    return ("\ncraft는 디자이너 선호 자료로부터 얻은 참고 방향이다. 요청과 지정된 스타일, 기능이 우선이다. "
            "기획 시 각 안의 첫 시선, 정보의 묶음과 대표 소재를 다르게 잡는다. 제작 시 이 화면에 맞게 해석하고 "
            "check로 완성도를 확인한다. 각 안의 아이콘, 제목, 버튼과 목록을 같은 시각 언어로 설계하고 표면마다 강조점을 분명히 한다. 참고 문구를 화면에 쓰지 않는다.")


def craft(variant,req,shape):
    """Interpret explicit design language first, then fit the chosen visual hierarchy."""
    patterns={
        "duo":r"두\s*가지\s*톤|두\s*톤|투톤|듀오톤|duotone|two.tone",
        "solid":r"채운\s*(?:기호|아이콘)|볼드\s*아이콘|솔리드|면\s*아이콘|filled icons?|solid icons?",
        "cut":r"기하학|각진\s*(?:선|기호|아이콘)|geometric|angular",
        "line":r"가느다란\s*선|얇은\s*선|라인\s*아이콘|윤곽선|선형\s*아이콘|outline icons?|line icons?",
    }
    explicit=next((key for key,rx in patterns.items() if re.search(rx,req.text,re.I)),None)
    if explicit:
        return explicit
    direction=req.outline.directions[req.direction]
    score={"line":1-shape["contrast"]*2,"solid":.2+(variant["round"]>=18)*.6,
           "duo":shape["artArea"]+.18+shape["chroma"]*2,
           "cut":.32+.6*(variant["round"]<=7)+.34*(shape["typeRatio"]>4)}
    past=re.findall(r"\bcraft=(line|solid|duo|cut)\b"," ".join(req.avoid))
    for key,rx in patterns.items():
        score[key]+=(1.5 if re.search(rx,direction,re.I) else 0)-2*past.count(key)
    return max(score,key=score.get)


def refine(variant,req):
    """Apply bounded changes only to an initial AI home. Keep links, strings, order and edits intact."""
    if not (req.homeFirst and req.adaptive and req.phase=="render" and req.showcase and
            req.direction is not None and not req.continuity and POOL):
        return
    styles=treatments(req)
    v=styles[index(req)%len(styles)]
    variant["suggestedCraft"]=craft(variant,req,v)
    # Explicit layout instructions take priority over a reference population.
    fixed=re.search(r"좌측|우측|왼쪽|오른쪽|정중앙|가운데|중앙 정렬|[0-9]+\s*(px|%|단|열)|"
                    r"위치 고정|배치 유지|그대로|align|on the (?:left|right)|centered",req.text,re.I)
    if fixed:
        return
    brand_light.separate(variant,req,v)
    for block in variant["pages"][0]["blocks"]:
        frame=block.get("frame")
        if not frame:
            continue
        panel=block.get("panel") or {}
        role=panel.get("role")
        if role=="headline" and block["span"]=="full":
            # Scale relative to the local UI, never transplant desktop title sizes.
            if v["typeRatio"]>3 and v["artArea"]<.4 and len(block["label"])<=16:
                frame["area"]=max(.49,frame["area"])
                frame["density"]=min(.78,frame["density"])
            elif v["typeRatio"]<2 and not panel.get("detail") and len(block["label"])<=10:
                frame["area"]=min(.44,frame["area"])
        if role=="feature" and block["span"]=="full" and panel["art"]:
            if v["artArea"]>.4 and not re.search("가로형|작은 그림|목록형|compact",req.text,re.I):
                frame["area"]=max(.5,frame["area"])
            elif v["focusX"]<.45 and frame["area"]<=.47:
                frame["focusX"]=min(.36,frame["focusX"])
        if block["kind"]=="layout" and req.surface=="web":
            # The free layout width variable affects the visual area, not task controls.
            if any("|stage|" in s or "|photo|" in s for s in block["items"]):
                frame["area"]=round(.8*frame["area"]+.2*min(.9,.2+v["artArea"]),4)
