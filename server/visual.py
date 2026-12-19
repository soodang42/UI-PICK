"""Turn learned mobile layout prototypes into three server planning suggestions."""
import json
import math
from pathlib import Path

MODEL = json.loads(Path(__file__).with_suffix(".json").read_text(encoding="utf8"))
if MODEL.get("schema") != "screen-annotation-uicrit-v1":
    raise ValueError("Expected the Screen Annotation / UICrit visual model")
DESIGN = json.loads(Path(__file__).with_name("design_reference.json").read_text(encoding="utf8"))
if DESIGN.get("schema") != "ui-pick-design-v1":
    raise ValueError("Expected UI PICK placement and tone profiles")

# Editorial targets for matching requests to learned prototypes. These are
# preferences for the reference layout, never fixed element counts in the UI.
TARGETS = {
    "overview": dict(log_count=math.log(23), list_share=.20, left_alignment=.40, top=.46),
    "direct": dict(log_count=math.log(9), control_share=.27, centered=.58, media_area=.04),
    "explore": dict(log_count=math.log(21), media_area=.44, list_share=.16, left_alignment=.30),
    "sequence": dict(log_count=math.log(18), list_share=.30, text_share=.52, left_alignment=.50),
    "content": dict(text_share=.55, largest_area=.20, control_share=.10, left_alignment=.46),
}


def directions(text):
    options = [
        ('overview','상태 추이 진행 목표 통계 관리 기록 운동 가계부 분석','전체 현황에서 한 항목으로 좁혀 가는 다중 열 구성'),
        ('overview','계획 일정 루틴 시간 예약 달력 집중 습관','시간의 축을 따라 항목과 조작을 배치하는 연속 구조'),
        ('direct','입력 작성 등록 설정 계산 예약 신청','입력과 바뀌는 결과를 붙여 놓은 작업대'),
        ('direct','제어 집중 타이머 측정 스캔 촬영 기록','한 가지 큰 조작을 중심에 두고 보조 정보를 가장자리에 배치'),
        ('explore','발견 지도 위치 여행 이동 찾기 관측','공간 위에 대상을 배치하고 선택한 항목의 세부 도구를 아래에 노출'),
        ('explore','탐색 비교 쇼핑 추천 검색 사진 목록','대상을 나란히 비교한 후 하나를 선택하는 분할 구성'),
        ('sequence','루틴 공부 과정 완료 단계 주문 진행 준비','당장 할 일부터 보여주고 다음 조작을 단계별로 펼치는 구조'),
        ('sequence','공유 친구 팀 소통 채팅 모임','사람과 최근 활동을 따라 필요한 행동으로 진입하는 흐름'),
        ('content','콘텐츠 일기 책 독서 음악 영상 사진 글','콘텐츠 자체를 크게 보여주고 하단에 도구를 모으는 구성'),
        ('content','기록 글 메모 노트 정보 정리','큰 제목과 인라인 조작, 세로로 읽히는 편집형 구성')
    ]
    options=[r for r in options if any(w in text for w in r[1].split())]+[
        ('direct','','하나의 주 조작과 그 결과를 가까이 배치한 구성'),
        ('overview','','핵심 정보를 묶어 한눈에 비교하고 필요한 곳을 여는 구성'),
        ('content','','사용자가 다루는 대상을 크게 보여주고 주변에 조작을 배치'),
        ('sequence','','우선순위대로 내용을 읽으며 그 자리에서 조작하는 세로 구조'),
        ('explore','','대상을 고르는 영역과 세부 내용을 구분한 구성')
    ]
    # "기록" alone is less specific than the subject of the record.
    options.sort(key=lambda row: sum(.5 if w == "기록" else 1
                                     for w in row[1].split() if w in text), reverse=True)
    chosen = {}
    for family, _, cue in options:
        chosen.setdefault(family, cue)
        if len(chosen) == 3:
            break
    return chosen.items()


def rating_adjustment(center):
    if not MODEL["rank_by_rating"]:
        return 0
    # The held-out gain is small. Restrict the rating to a near-tie adjustment.
    delta = center["rating"] - MODEL["regression"]["mean"]
    return max(-.03, min(.03, delta * .4))


def select(text):
    centers = MODEL["centers"]
    scale = MODEL["scale"]
    chosen = []

    def distance(a, b):
        return math.sqrt(sum(((a[k]-b[k])/s)**2 for k, s in scale.items()) / len(scale))

    for family, cue in directions(text):
        target = TARGETS[family].copy()
        if family == "content" and any(w in text for w in ("독서", "책", "일기", "문서", "기사", "메모")):
            target.update(text_share=.68, left_alignment=.58, largest_area=.10)
        if family == "explore" and any(w in text for w in ("지도", "위치", "길찾기")):
            target.update(media_area=.70, largest_area=.60, list_share=.05)
        if any(w in text for w in ("간결", "미니멀", "차분", "단순", "여유")):
            target.update(log_count=math.log(10), vertical_gap=.05)

        def rank(index):
            center = centers[index]
            c = center["layout"]
            mismatch = sum(abs(c[k]-v)/scale[k] for k, v in target.items()) / len(target)
            separation = min((distance(c, centers[i]["layout"]) for i in chosen), default=1.)
            return -mismatch + .25*min(1., separation) + rating_adjustment(center)

        best = max((i for i in range(len(centers)) if i not in chosen), key=rank)
        chosen.append(best)
        yield family, cue, centers[best]["layout"]


def describe(c):
    regions = {"상단": c["top"], "중앙": c["middle"], "하단": c["bottom"]}
    focus = max(regions, key=regions.get)
    alignment = ("가운데 정렬" if c["centered"] > .45 else
                 "왼쪽 기준선에 맞춰 정렬" if c["left_alignment"] > .40 else "그룹별 기준선 구분")
    density = ("핵심 요소만 간결하게" if c["log_count"] < math.log(12) else
               "여러 항목을 촘촘한 묶음으로" if c["log_count"] > math.log(22) else "정보량을 적당히 분산")
    emphasis = ("넓은 시각 영역 중심" if c["media_area"] > .3 else
                "조작과 결과 중심" if c["control_share"] > .22 else
                "반복되는 행 중심" if c["list_share"] > .20 else "본문과 제목의 위계 중심")
    spacing = "그룹 사이를 넉넉하게" if c["vertical_gap"] >= .04 else "관련 요소를 가까이"
    return " · ".join([focus + "에 정보 집중", alignment, density, emphasis, spacing])


ELEMENTS = {
    "BUTTON": ("버튼", "버튼 타이머 시작 재생 저장"),
    "TEXT_INPUT": ("입력창", "입력 검색 작성"),
    "CHECKBOX": ("체크박스", "체크박스 체크리스트"),
    "SWITCH": ("스위치", "스위치 토글"),
    "RADIO_BUTTON": ("선택 버튼", "라디오버튼 단일선택"),
    "LIST_ITEM": ("목록 한 행", "목록 리스트 내역"),
    "PICTOGRAM": ("아이콘", "아이콘"),
    "IMAGE": ("이미지", "이미지 사진 표지"),
    "MAP": ("지도", "지도 길찾기"),
    "TEXT": ("글 영역", "본문 문단"),
    "TOOLBAR": ("도구 모음", "툴바 도구모음"),
    "NAVIGATION_BAR": ("탐색 막대", "탐색바 내비게이션 네비게이션"),
}


def placement(text, family):
    # A family narrows the context. Presence rates and preferred boxes are learned.
    context, candidates = {
        "overview": ("grid", ("LIST_ITEM", "PICTOGRAM", "IMAGE")),
        "direct": ("pulse", ("BUTTON", "TEXT_INPUT", "SWITCH", "RADIO_BUTTON", "CHECKBOX")),
        "explore": ("folio", ("MAP", "IMAGE", "PICTOGRAM")),
        "sequence": ("story", ("LIST_ITEM", "TEXT", "PICTOGRAM")),
        "content": ("panel", ("TEXT", "IMAGE", "TOOLBAR", "NAVIGATION_BAR")),
    }[family]
    kinds = DESIGN["kinds"]
    structure = DESIGN["structures"][context]

    def support(kind):
        return kinds.get(kind, {}).get("families", {}).get(context, {}).get("screens", 0)

    def priority(kind):
        requested = any(w in text for w in ELEMENTS[kind][1].split())
        return requested, support(kind) / structure["screens"]

    choices = [kind for kind in candidates if support(kind) >= 20]
    spacing = f'왼쪽 여백은 폭의 약 {structure["inset"]:.1%}, 세로 간격은 높이의 약 {structure["gap"]:.1%}'
    if not choices:
        return spacing
    kind = max(choices, key=priority)
    info = kinds[kind]
    x, y, width, height = info["modes"][info["families"][context]["mode"]]
    horizontal = "왼쪽" if x < .35 else "오른쪽" if x > .65 else "가운데"
    vertical = "상단" if y < .33 else "하단" if y > .67 else "중단"
    return (f"{ELEMENTS[kind][0]} 예시 {vertical} {horizontal}, 화면 폭의 {width:.0%} × 높이의 {height:.0%}"
            f" · {spacing}")


def tone(text, layout, index):
    # Keep explicit palette choices with the user. Match the remaining suggestions
    # to observed luminance, contrast, color coverage and hierarchy.
    dark = any(w in text for w in ("다크", "어두운", "어둡", "검정", "블랙", "야간"))
    calm = any(w in text for w in ("차분", "간결", "집중", "절제", "은은"))
    muted = calm or any(w in text for w in ("무채색", "흑백", "모노톤"))
    levels = (.16, .24, .30) if dark else (.92, .82, .74)
    vivid = any(w in text for w in ("선명", "화려", "다채", "쨍한"))
    coverage = .035 if muted else .65 if vivid else min(.45, .04 + layout["media_area"]*.6)
    bands = ("top", "middle", "bottom")
    focus = max(bands, key=layout.get)

    def difference(p):
        return (abs(p["luminance"] - levels[index]) + abs(p["color_coverage"]-coverage)*.5
                + abs(p["contrast"] - (.12 if calm else .22))*.4 - .1*p[focus+"_edges"])

    p = min(DESIGN["tones"], key=difference)
    light = "어두운" if p["luminance"] < .35 else "밝은" if p["luminance"] > .7 else "중간 명도의"
    accent = "색 면적을 작게" if p["color_coverage"] < .18 else "넓은 색 면 활용"
    result = f"{light} 바탕에 {accent}"
    palette = ("#", "색", "컬러", "톤", "파랑", "빨강", "초록", "노랑", "하양", "흰", "검정",
               "블루", "핑크", "오렌지", "민트", "그린", "레드", "브라운", "회색", "네이비")
    counts = p["hue_counts"]
    if not muted and max(counts) >= p["count"]*.10 and not any(w in text for w in palette):
        hues = ("주홍", "황금", "연두", "풀색", "초록", "민트", "하늘색", "파랑", "남보라", "보라", "자홍", "장미")
        result += ", 강조색 후보 " + hues[counts.index(max(counts))]
    return result


def profiles(text):
    return [" · ".join((cue, describe(layout), placement(text, family), tone(text, layout, i)))
            for i, (family, cue, layout) in enumerate(select(text))]


if __name__ == "__main__":
    import sys
    for i, profile in enumerate(profiles(" ".join(sys.argv[1:])), 1):
        print(i, profile)
