"""Pick review questions learned from component-level human critiques."""
import json
from pathlib import Path
import re

from . import designer, design_learning

REVIEW = json.loads(Path(__file__).with_suffix(".json").read_text(encoding="utf8"))["review"]
COMPONENTS = {
    "button": ("주요 동작", r"버튼|신청|주문|시작|결제|추가|저장|작성|button|order|pay"),
    "headline": ("제목", r"읽|소식|첫 화면|홈|정보|헤드|뉴스|기사|소개|home|article"),
    "navigation": ("메뉴", r"목적지|탭|메뉴|이동|탐색|메인|홈|내비|navigation|menu"),
    "list": ("목록", r"목록|기록|보관|카드|피드|리스트|일지|list|feed"),
    "field": ("입력", r"검색|입력|로그인|가입|작성|search|input|form"),
    "selection": ("선택", r"설정|선택|옵션|조절|토글|필터|switch|choice|select"),
}
# Human-readable editorial advice is written here, not a source quotation.
GUIDANCE = {
    "type":"제목과 실제 콘텐츠가 다른 목소리로 읽히도록 굵기와 행 길이에 대비를 준다.",
    "focus":"행동 하나만 시선의 주인공으로 만들고 다른 조작은 조용히 둔다.",
    "color":"그림 속 주조색과 행동 색을 연결하고 강조색이 뜻하는 역할을 일정하게 만든다.",
    "contrast":"그림 위의 문구나 작은 단위도 배경에 묻히지 않게 한다.",
    "surface":"카드 테두리를 반복하기보다 표면과 그림에 일관된 재질을 준다.",
    "symbol":"작게 봐도 각 역할이 구분되는 실루엣과 같은 계열의 아이콘을 쓴다.",
    "art":"주제 고유의 실루엣과 깊이를 표현하고 시선이 향하는 곳에 의미 있는 내용을 둔다.",
    "identity":"제품의 성격이 드러나는 고유한 활자와 그래픽 리듬을 정한다.",
    "composition":"무관한 항목을 한 상자에 넣지 말고 콘텐츠의 관계가 보이도록 묶는다.",
    "density":"모든 정보를 같은 강도로 드러내지 말고 읽을 순서를 정한다.",
}
TASTE = {
    "light":"밝은 바탕","dark":"어두운 바탕","vivid":"선명한 색","muted":"절제한 색",
    "warm":"따뜻한 색조","cool":"차분한 푸른 색조","bold":"명암 대비가 뚜렷한 화면",
    "soft":"부드러운 톤","quiet":"여유로운 정보량","rich":"정보가 풍부한 화면",
    "graphic":"그림 중심","words":"활자 중심","round":"둥근 모서리","square":"각진 윤곽",
    "balanced":"좌우의 시각적 균형","asymmetric":"비대칭 구도",
    "spot":"한곳에 모은 색","wash":"넓게 펼친 색",
    "top":"위쪽에 모인 디테일","bottom":"아래쪽에 모인 디테일",
    "columns":"나란히 배치","stacked":"세로로 배치",
    "wide":"넓은 영역","compact":"작게 나눈 영역",
    "display":"큰 제목","modest":"작은 제목",
    "heavy":"두꺼운 글자","fine":"가는 글자",
    "scale":"크기 차이가 큰 글자","steady":"고른 글자 크기",
    "center":"가운데 정렬","start":"왼쪽 정렬",
    "stretch":"넓은 버튼","fit":"작은 버튼",
    "pill":"둥근 버튼","boxy":"각진 버튼",
    "filled":"채운 버튼","outline":"가벼운 버튼",
    "thick":"굵은 아이콘","slim":"가는 아이콘",
    "solid":"면 아이콘","line":"선 아이콘",
    "caption":"글자가 있는 메뉴","symbol":"아이콘 메뉴",
    "float":"떠 있는 메뉴","flush":"화면에 붙은 메뉴"
}


def advice(text, has_navigation=False, direction=0):
    if REVIEW["brier"] >= REVIEW["base_brier"]:
        return []
    relevant=[k for k,(_,rx) in COMPONENTS.items() if re.search(rx,text,re.I)]
    if has_navigation and "navigation" not in relevant:
        relevant.append("navigation")
    if not relevant:
        relevant=["headline","button"]
    ranked=[]
    for part in relevant:
        if REVIEW["samples"][part]<50:
            continue
        for i,topic in enumerate(REVIEW["topics"]):
            rate=REVIEW["rates"][part][i]
            lift=rate-REVIEW["prior"][i]
            if lift>0:
                ranked.append((lift,rate,part,topic))
    # Rotate among supported suggestions without presenting frequencies as
    # probabilities that the user's new design is flawed.
    pool=sorted(ranked,reverse=True)[:6]
    chosen={}
    used=set()
    start=direction%min(3,len(pool)) if pool else 0
    for _,_,part,topic in pool[start:]+pool[:start]:
        if part in chosen or topic in used:
            continue
        chosen[part]=COMPONENTS[part][0]+" · "+GUIDANCE[topic]
        used.add(topic)
        if len(chosen)==2:
            break
    return list(chosen.values())


DIRECTIONS=json.loads(Path(__file__).with_name("art_direction.json").read_text(encoding="utf8"))["groups"]


def art_direction(req):
    """Choose diverse centroids of highly rated training sites for web design."""
    hints=set(req.tasteHints)
    text=req.text
    def preference(axis,positive,negative,p,n):
        if re.search(positive,text,re.I):
            return axis
        if re.search(negative,text,re.I):
            return -axis
        return (.6*axis if p in hints else -.6*axis if n in hints else 0)
    def score(row):
        v=row["center"]
        return (row["score"]+.003*row["n"]+
                preference(v[0],"밝은|화이트|light mode","어두|다크|dark mode","light","dark")+
                preference(v[2],"선명|알록|화려|vivid","무채|차분|절제|muted","vivid","muted")+
                preference(v[5],"많은 정보|현황|통계|데이터","간결|담백|여백|미니멀","rich","quiet"))
    chosen=[]
    for _ in range(3):
        def rank(row):
            v=row["center"]
            distance=min((sum((x-y)**2 for x,y in zip(v,c["center"]))**.5 for c in chosen),default=0)
            return score(row)+distance*.22
        chosen.append(max((r for r in DIRECTIONS if r not in chosen),key=rank))
    def line(row):
        v=row["center"]
        tone="짙은 무대" if v[0]<-1 else "밝고 부드러운 표면" if v[0]>.5 else "명암이 갈리는 화면"
        lighting="위에서 아래로 밝아짐" if v[6]<-.4 else "위가 밝고 아래가 깊어짐" if v[6]>.45 else "중간에 명암의 중심"
        color="상단에 색을 집중" if v[12]>.5 else "하단에 색의 무게" if v[12]<-.4 else "전체의 색조를 통일"
        detail="세부 묘사를 위쪽에" if v[9]>.5 else "세부 묘사를 아래쪽에" if v[9]<-.5 else "시선이 양쪽으로 흐르는 정보 배치"
        return " · ".join([tone,lighting,color,detail])
    if req.phase=="plan":
        return [line(r) for r in chosen]
    return line(chosen[req.direction or 0])


def enrich(data,req):
    if req.phase=="single" or not req.homeFirst:
        return ""
    goals=" ".join(s["name"] for s in data.get("requested",[]))
    data["review"]=advice(req.text+" "+goals,bool(data.get("tabs")),req.direction or 0)
    if req.surface=="web":
        data["webLighting"]=art_direction(req)
    if req.tasteHints:
        data["taste"]=[TASTE[t] for t in dict.fromkeys(req.tasteHints)]
    return design_learning.enrich(data, req) + designer.advise(data,req) + ("\nreview는 디자인 비평에서 학습한 요소별 점검 기준이다. 제출 전 해당하는 부분의 "
            "위계·시각 언어를 직접 개선한다. webLighting은 높은 평점을 받은 웹의 명암과 구성 참고값이다. taste는 사용자가 선택으로 알려 준 약한 취향 단서다. "
            "이번 요청과 화면의 목적이 항상 우선이다. 단서를 그대로 문구로 쓰거나 시안마다 같은 구성을 반복하지 않는다.")
