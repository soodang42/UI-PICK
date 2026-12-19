"""Translate observed spatial groupings into direction for a fresh generation.

There are no stored pages. Each brief supplies all destinations, objects and
content. Only a bounded set of relationships is compiled into editable blocks.
"""
import re
from .designer_diversity import profile
from .palette import INTENT

# These are rendering affordances. The learned group selects a hierarchy.
# Illustration mediums can change independently of spatial grouping.
HIERARCHY = (
    "하나의 사건에서 다음 사건으로 이어지는 세로 흐름을 설계. 날짜나 장소별 실제 활동을 최근순으로 배치하고 작은 삽화와 다음 행동을 엮는다. recent 세 건에 서로 다른 시점과 제목.",
    "동시에 확인할 가치가 있는 서로 다른 상태를 모듈로 구성. 핵심 내용을 담은 그림 한 면, 그 옆에 두 개의 짧은 수치/바로가기, 이어지는 두 기능을 한 쌍으로. stat과 shortcut은 값이나 동사 위주.",
    "제일 먼저 할 행동을 위한 큰 조작부가 화면을 이끈다. 첫 action에 주요 행동을 동사로, detail은 짧게. 바로 아래에 그 행동의 결과나 최근 상태를 시각화한 작은 그림과 관련된 내용.",
    "내용을 탐색하며 고르는 전시형 구성. 나란히 비교할 서로 다른 실제 콘텐츠 둘을 각각 그림이 있는 feature와 story로 그린다. 주인공의 모양·색·실루엣을 다르게 하고 각각에 이름과 경로를 준다.",
    "하나의 상징을 중심으로 모은다. 현재 사용자 상태를 이 제품만의 둥근 조형물과 수치나 한 단어로 시각화한다. 짧은 feature, 서로 다른 2개 shortcut, 보조 상태. 서두 제목은 생략.",
    "활자 중심 편집면. 짧고 강한 headline, 시선을 끄는 한 가지 발견을 작은 삽화가 있는 가로 기사로 구성. 작은 행에 각기 다른 후속 내용 3개, 장소와 시간. 긴 설명과 두꺼운 버튼을 피한다.",
    "첫 문구가 이미지처럼 강한 비대칭 포스터. 헤드라인 6~10자와 그에 어울리는 별개의 실루엣을 넓게, 그 아래 한 가지 구체적 행동과 보조 정보. 강한 색면과 작은 글씨를 대비.",
    "최근에 하던 일의 실제 진행 장면이나 완성 중인 결과를 크게 그린다. 화면 아래쪽에 이어서 할 수 있는 중요한 작동부와 보조 도구를 모은다. 그림을 설명하는 카피를 줄인다.",
    "경험 속으로 들어온 듯한 몰입형 전면 작품. 맨 처음 poster의 한 장면을 구성한다. 소재가 놓인 환경, 겹치는 전경과 먼 배경까지 크게 그린다. 작품 이름과 한 가지 행동을 아래에 둔다. 상단 소제목 생략."
)
MEDIUM = (
    "스튜디오 정물. 부드러운 볼륨과 매끈한 반사, 섬세한 내부 디테일",
    "오린 종이를 겹친 부조. 서로 다른 색의 유기적인 덩어리와 분명한 단차",
    "얇은 펜의 세밀화. 음영은 옅게, 형태를 설명하는 내부선과 교차선",
    "절단면이 선명한 각진 입체. 기하학적 색면이 서로 맞물리는 빛과 그림자",
    "한정된 두세 색 잉크의 실크스크린. 대담한 크롭과 넓은 색면",
    "그래픽 만화의 생동감 있는 동작. 선명한 외곽, 단순하고 개성 강한 표정과 색면",
    "입체적인 에나멜 장식. 가운데에 상징을 놓고 정교한 테두리, 깊은 음영",
    "야간 장면. 어두운 배경과 빛나는 테두리, 반사광과 빛의 잔상",
    "색연필과 과슈의 풍경. 자연스러운 곡선, 부드러운 반음과 빛이 밴 종이"
)
MATERIALS = (2, 3, 5, 1, 6, 4, 8, 0, 7)
CONSTRAINT = re.compile(r"위치 고정|배치 유지|그대로 배치|정렬 고정|레이아웃 고정|고정된 위치|fixed layout", re.I)


def enabled(req):
    return (req.phase == 'render' and req.homeFirst and req.showcase and req.galleryIndex is not None
            and req.direction is not None and not req.continuity)


def treatment(req):
    index = req.galleryIndex
    sample = profile(index % 9, req.text)
    if not sample:
        return None
    style = sample["id"]
    # Vary illustration emphasis in later sets without repeating the first nine.
    edition = (MATERIALS[style] + index // 9) % 9
    return style, edition, sample


def guide(req, data, panels):
    choice = treatment(req)
    if not choice:
        return ""
    style, edition, sample = choice
    # Additional galleries must not inherit one of the three initial palettes.
    # When there is a hard user constraint, always keep it ahead of a suggestion.
    data["spatial"] = {k: v for k, v in sample.items() if k != 'id'}
    data["artDirection"] = MEDIUM[edition]
    data["composition"] = HIERARCHY[style]
    if panels:
        data.pop("visual", None)
        data.pop("direction", None)
        if req.galleryIndex < 3:
            data["initialConcept"] = req.outline.directions[req.direction]
    colors = ""
    if not INTENT.search(req.text) and not re.search(r"다크|화이트|라이트 모드|밝은 배경|어두운 배경|dark mode", req.text, re.I):
        colors = ("시각적 명암은 " + ("깊고 어두운 바탕과 밝은 전경" if style in (4, 7, 8)
                   else "나른한 햇빛처럼 따뜻한 종이색과 어두운 글자" if style in (0, 3, 5)
                   else "명료한 밝은 바탕과 색을 확실히 쓴 주연") + "으로. 주제와 어울리는 포인트 색을 직접 고른다.")
    return """
composition은 이번 화면의 구도, artDirection은 그에 맞춘 표현 기법이다. brief에 명시된 기능과 디자인을 먼저 지키고, 나머지는 초기 제안 initialConcept보다 이 두 지시를 우선한다. 과거 시안 avoid의 주인공과 다른 시점, 자료, 행동을 찾아 새로운 사물과 장면부터 설계한다. 단순한 같은 조각, 같은 기록, 같은 카드의 변주에 그치지 않는다. 구도 이름이나 미술 용어를 사용자 문구로 내보내지 않는다. """ + ("""
대표 장면에 꼭 필요한 도형을 art에 직접 그린다. 피사체는 넓게, 적어도 한 블록의 경로에 주제의 특징이 분명하게 드러나게 한다. 선만 그릴 때는 none|#색상|2|M... 형태이며 맨 마지막 면이 기존 채색을 통째로 덮지 않게 한다. 큰 배경 사각형을 그리지 않는다. 소재를 작게 여러 번 복사하지 않는다. 대상이 다른 두 그림이 필요하면 각각 별개로 디자인한다. 단, 사용자가 그림을 원하지 않으면 생략한다.
""" if panels else "") + colors


def apply(variant, req):
    choice = treatment(req)
    if not choice:
        return
    style, edition, sample = choice
    blocks = variant["pages"][0]["blocks"]
    variant["artEdition"] = edition
    if not all(b.get("panel") for b in blocks) or CONSTRAINT.search(req.text):
        return
    variant["compositionId"] = style
    # Preserve actual elements, their labels, target links and art. Choose lead,
    # action and supporting pieces by content before resolving their neighbours.
    def role(b):
        return b["panel"]["role"]
    def has_art(b):
        return bool(b["panel"]["art"])
    available = list(blocks)
    def take(predicate):
        for idx, b in enumerate(available):
            if predicate(b):
                return available.pop(idx)
    title = take(lambda b: role(b) in ("headline","section") and not has_art(b))
    lead = take(has_art) or take(lambda b: role(b) in ("feature","poster","story","stat","recent"))
    if lead is None:
        return
    action = take(lambda b: role(b) in ("action","shortcut","search") and b["kind"]=="button" and not has_art(b))
    action = action or take(lambda b: b["kind"]=="button" and not has_art(b))
    second = take(has_art)
    unit = []
    def place(b, zone, tone="clean", half=False):
        if b is None:
            return
        b["span"]="half" if half else "full"
        b["panel"].update(zone=zone, tone=tone)
        b["frame"]={k: sample[k] for k in ("focusX","focusY","area","toolsY","density")}
        unit.append(b)
    # Use the natural grouping of the generated data. No invented figures,
    # commands or placeholder links when a composition has less content.
    def pair(a, b, color="tint", other="paper", zone="control"):
        place(a,zone,color,b is not None)
        place(b,"secondary",other,a is not None)
    def extra():
        return take(lambda b: role(b) not in ("section","headline"))
    if style in (0,1,3,5,6):
        place(title,"title")
    if style==0:
        place(lead,"lead")
        place(second,"secondary")
        place(action,"control","solid")
    elif style==1:
        side = action or second or extra()
        pair(lead,side,"solid","tint","lead")
        pair(second if side is not second else extra(),extra(),"paper","ink","item")
    elif style==2:
        place(action,"control","solid")
        place(lead,"lead")
        place(title,"title")
        place(second,"secondary","tint")
    elif style==3:
        pair(lead,second or extra(),"tint","paper","lead")
        place(action,"control","ink")
    elif style==4:
        place(lead,"lead")
        pair(action,extra(),"solid","tint")
        place(title,"title")
        place(second,"secondary")
    elif style==5:
        place(lead,"lead")
        place(second,"secondary")
        place(action,"control")
    elif style==6:
        place(lead,"lead")
        place(action,"control","ink")
        place(second,"secondary")
    elif style==7:
        place(lead,"lead")
        place(action,"control","solid")
        place(title,"title")
        place(second,"secondary","tint")
    else:
        place(lead,"lead")
        place(action,"control","tint")
        place(second,"secondary")
        place(title,"title")
    for item in available:
        place(item,"item","tint" if style==1 else "clean")
    assert sorted(map(id,unit))==sorted(map(id,blocks))
    if style == 0:
        for pos, row in enumerate((b for b in unit if b["panel"]["zone"] not in ("title", "control")), 1):
            row["panel"]["ordinal"]=pos
    blocks[:]=unit
