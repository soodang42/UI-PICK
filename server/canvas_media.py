"""Offline editorial photo plates. The planner sees content, never URLs or pixels."""
import re

# These are subjects, not scenes or domain / layout rules. The model may use
# them as small supporting content or full-bleed artwork, or omit them entirely.
PLATES = {
    "sea": ("비취색 바다 유리", "물속 유리 조각", "노을 스테인드글라스", "해변 항공뷰", "코발트 유리", "유리공예 달밤", "일몰에 든 유리", "유리 수집함", "파도 판화"),
    "sport": ("축구 선수", "풋살화와 공", "주황 코트", "승리한 축구팀", "검은 배경 축구공", "야간 풋살장", "붉은 유니폼 질주", "축구 판화", "골망"),
    "daily": ("하늘 위 비행기", "햇살과 책", "잠든 고양이", "달리는 사람", "화분", "연어 덮밥", "보라 헤드폰", "도자 공방", "은하수", "등산", "비오는 도시", "흰 강아지", "저금통", "테니스", "카페와 빵", "튤립"),
}
AVAILABLE = {f"{group}{i}" for group, names in PLATES.items() for i,_ in enumerate(names, 1)}
INDEX = " / ".join(", ".join(f"{group}{i}={name}" for i,name in enumerate(names,1)) for group,names in PLATES.items())
MARK = re.compile(r"@([a-z]{2,12}[0-9]{1,3})(?::([0-9]{1,3}):([0-9]{1,3}))?$")
PLAIN = re.compile(r"사진\s*(?:금지|없이|빼|쓰지|제외)|일러스트만|no photos?", re.I)


DRAWN = re.compile(r"일러스트|손그림|삽화|수채화|유화|드로잉|판화|만화|그림책|illustration|drawings? only", re.I)
NO_IMAGE = re.compile(r"(?:이미지|그림|원화|삽화).{0,4}(?:금지|없이|빼|쓰지|제외|없게)|텍스트만|글씨만|no (?:images?|artwork|illustrations?)",re.I)


def art_inventory(req):
    if PLAIN.search(req.text) or NO_IMAGE.search(req.text):
        return ""
    return f"""
사용 가능한 사진 목록. {INDEX}.
주제에 정확히 맞는 사진이 있다면 일부 안은 촬영 장면, 기록, 표지 등을 시각 중심으로 과감히 설계하고 subject에 고른 소재명과 식별자를 괄호 안에 명시한다. 같은 사진은 한 번만. 다른 안은 활자와 자체 제작 그래픽, 조작 도구를 중심에 둔다. 주제와 관련된 사진이 없으면 소재를 억지로 쓰지 않는다. 그때는 실루엣, 재질, 빛의 방향과 공간 깊이가 분명한 자체 일러스트나 데이터 시각화, 특수 조작부를 설계한다.
"""


def project_key(req):
    index = req.galleryIndex if req.galleryIndex is not None else req.direction
    if NO_IMAGE.search(req.text) or (PLAIN.search(req.text) and not DRAWN.search(req.text)):
        return None
    if getattr(req,"projectPalette",None) and index is not None and 0 <= index < 9:
        return f"art{index+1}"
    return None


def photo_hint(req):
    key = project_key(req)
    if key:
        return f"""
이 프로젝트 전용 원화를 새로 그렸다. artwork.scene의 장면과 실제로 측정한 세 색(명암·강조)을 보고 배경과 활자를 조색한다. 이번 안에서는 이 작품을 반드시 한 번 사용한다. 화면 속 의미에 맞게 큼직한 주인공, 조절 도구의 바탕, 콜라주, 원형 인쇄물, 하단에서 올라오는 면 너머의 풍경 등으로 재해석하라. 다른 안의 프레임과 요소 순서를 따르지 않는다. 중앙 크롭되는 정사각형이다. 사진 레이어 label은 '그림설명@{key}:0:0', size=0, icon="", paths=[]가 필수다. 사진 위에 직접 글을 배치하면 ':위쪽:아래쪽' 검정 농도를 해당 영역에 70~95로 설정하고 fill="#161616", 글자는 흰색. 글과 아이콘은 사진 레이어 다음에 별도 조작으로. 외부 소재나 사진을 대체하는 임시 그림은 쓰지 않는다. 사진은 사용자 과업을 돕는 한 요소다. 사진을 가려도 무슨 앱이고 다음에 무엇을 할지 읽혀야 한다. 업무 도구가 중요한 안은 원화를 조작부 안의 작은 부분이나 보조 정보에 배치하고, 기능을 그리는 벡터 선은 별도 레이어에서 자유롭게 사용한다. 이 지침은 일반 그리기 지침보다 우선한다.
"""

    if PLAIN.search(req.text) or NO_IMAGE.search(req.text):
        return ""
    used=set(re.findall(r"@([a-z]+[0-9]+)", " ".join(req.avoid)))
    index=", ".join(f"{key}={name}" for group,names in PLATES.items() for i,name in enumerate(names,1)
                    if (key:=f"{group}{i}") not in used)
    return f"""
사용 가능한 실사 소재가 있다. {index}. 의뢰에서 이 목록의 사진 ID가 지정되면 해당 사진 레이어를 포함한다.
의뢰와 일치하는 피사체가 있다면 그것을 묘사할 때 손그림보다 이 사진을 우선 사용한다. 연관 없는 소재, 단순 장식은 넣지 않는다. 정보나 실제 도구가 핵심이면 도구를 직접 그려라. 정사각형 사진은 중앙 기준 잘림. 한 장은 size=0, icon="", paths=[]인 레이어, label은 '소재명@아이디:상단검정농도:하단검정농도'로 작성한다. 숫자는 0~100. 글을 겹치지 않으면 0:0, 사진 아래쪽에 흰 글씨를 얹으면 0:82, fill에는 글자 뒤의 예상 바탕색을 쓴다. 글과 조작은 별도 레이어. 사진을 반복하지 말고 쓰임에 맞게 크롭과 시점을 달리하라.
"""


def apply_photo(plane, label, req):
    custom=project_key(req)
    marker=MARK.search(label)
    if not marker and "@" in label:
        # Handle a reversed ID and caption in an otherwise complete plate.
        key,caption=label.split("@",1)
        if key in AVAILABLE or key == custom:
            name,sep,tail=caption.partition(":")
            label=f"{name}@{key}{sep}{tail}"
            marker=MARK.search(label)
    if not marker:
        return label
    name=label[:marker.start()].strip() or "사진"
    key,top,bottom=marker.groups()
    if custom and re.fullmatch("art[1-9]",key):
        # This drawing request sees a single commissioned image.
        key=custom
    if ((key!=custom if custom else key not in AVAILABLE) or (not custom and PLAIN.search(req.text)) or NO_IMAGE.search(req.text) or plane["size"] or
            plane["paths"] or plane["icon"] or min(plane["w"],plane["h"])<18):
        return name
    shade=[min(100,int(v or 0)) for v in (top,bottom)]
    plane.update(photo=key, shade=shade)
    if plane["fill"]=="none":
        plane["fill"]="#17222f" if max(shade)>=40 else "#d6dce2"
    if custom:
        return "프로젝트 원화" if name==custom else name
    return PLATES[re.match("[a-z]+",key)[0]][int(re.search("[0-9]+",key)[0])-1] if name in AVAILABLE else name
