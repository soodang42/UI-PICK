"""Turn learned spatial samples into constraints for a single design job."""
import re
from .spatial import proposals

SPATIAL = """
spatial은 이 요청의 동작으로부터 새로 추정한 화면의 구도다. 사용자 지시가 우선이다. focusX·focusY는 첫 화면에서 주로 시선이 머무는 위치(0 왼쪽/위, 1 오른쪽/아래), area는 주된 콘텐츠 면적 비율, toolsY는 첫 조작의 높이, density는 정보 밀도다. 좌표를 문자로 쓰지 말고 실제 조작 요소의 순서, 크기, 묶음에 반영한다.
첫 장면을 설계할 때 작업을 수행하는 물체와 조작 구조를 먼저 정한다. 상단에 늘 앱명이나 안내문을 붙이지 않는다. 안내문만 다른 동일한 큰 그림·슬라이더·저장 버튼 묶음을 반복하지 않는다. 타이포그래피나 수치, 목록이 중심이 될 수도 있다. 손으로 조작 가능한 도구와 선택 전후의 차이를 살린다. 장소, 거리, 시점, 대상의 물성이나 그려지는 원리가 달라야 다른 일러스트다. 기존 그림의 외곽선과 부품 위치를 재사용하지 않는다. 주제 자체가 같아도 다른 맥락에서 보여라. 사용자가 요청한 팩트와 입력값은 모든 안에 유지한다.
"""
PLAN = """
spatial의 각 항목으로 처음 진입했을 때의 과업과 그 중심 대상을 구체화한다. 세 명의 서로 다른 디자이너에게 첫 장의 스케치를 맡기는 상황이다. 각 directions 첫 문장에 '처음 보이는 구체적 대상, 그것을 직접 다루는 방식, 다음에 드러나는 것'을 짧고 독립적으로 정한다. 세 안의 첫 화면이 같은 대상을 같은 시점에서 그리면 처음부터 고쳐라. 공통 bindings에는 데이터와 계산 규칙만 적고 공통 그림, 재료, 구도, UI 외형과 색상을 고정하지 마라.
"""
SHORT = """
제작 복구. brief와 기획은 그대로 유지하고 요청받은 화면 하나에 집중한다. 같은 문자열을 반복하지 않는다. 길고 복잡한 작도나 줄을 줄이고 반복은 repeat로 합친다. journey 4항목은 각각 짧은 문장. 현재 화면의 핵심 동작, 다른 화면과의 연결, 접근 가능한 문구를 빠뜨리지 않는다. layout은 한 줄마다 깊이|종류|표시문구|속성의 정확히 4칸, 내부에 추가 | 금지. 한 화면에 layout 하나, 필요한 전문 블록만 추가한다. 0|col||gap=12 다음 1단계부터 도구를 둔다. stage 안은 한 단계 아래 mark만 둔다. 일반 버튼은 items에 정확한 도착 화면명 하나, layout 내부 button은 target=도착 화면명. 규칙에 없는 아이콘·도구는 생략하고 지원하는 기능으로 표현한다.
"""


def positions(req):
    if req.direction is None:
        return proposals(req.text, req.surface, 3)
    # Extra directions don't cycle back to the first three. A failed duplicate
    # can also ask for a fresh sample without changing the user's requirements.
    slot = req.direction if not req.explore else max(3, len(req.avoid))
    if req.problem == "repeat":
        slot = max(3, len(req.avoid)) + req.repair
    seed = req.text
    if req.explore and len(req.avoid) >= 12:
        seed += "\n" + " ".join(d.split(" #")[0] for d in req.avoid)
    return [proposals(seed, req.surface, slot + 1)[slot]]


def frame_input(req):
    hints = positions(req)
    return hints if req.direction is None else hints[0]


def render_guide(req):
    notes = SPATIAL if req.showcase else ""
    if req.direction is not None and req.showcase:
        notes += "\n이번 안의 배치 초점. " + positions(req)[0]["brief"]
    if req.avoid and req.showcase:
        notes += "\n앞선 안의 대표 그림 종류와 첫 동작이 avoid에 있다. 이미 반복된 주 피사체와 도구를 다른 관점으로 해석한다. 실제 작업을 보여주고 컨셉을 문구로 설명하지 마라."
    notes += """
화면 탐색기는 시스템이 그리므로 전체 페이지로 가는 버튼들을 다시 나열하지 않는다. 각 장면에는 필요한 이동만 남겨라. 주요 도구를 작동하기 전에 결과를 이해할 수 있는 구체적인 예시 상태로 시작한다. 설명 문구나 빈자리로 기능을 대체하지 않는다. 입력이나 조작이 없는 빈 read와 채울 수 없는 required 필드는 금지한다. 모든 픽커는 실제 선택에 따른 변화가 있어야 한다.
화면마다 시각적 주제와 표현 기법을 정한다. 의도적인 크롭, 디테일을 갖춘 큰 형태와 보조선, 일관된 서체 위계, 소재에 어울리는 명암과 투명도, 인쇄 질감이나 깊이를 설계한다. 아무 의미 없는 곡선·빈 사각형·원을 중심 소재로 쓰지 않는다. 인터랙션과 무관한 장식을 덧붙이지 말고 피사체를 구체적으로 묘사한다. 예상 길이는 화면당 1200~2300토큰, 반복하는 패턴은 repeat 사용.
"""
    if req.repair:
        notes += SHORT
        if req.repair == 2:
            notes += "\n가장 단순한 유효한 표현으로 다시 작성한다. 한 레이아웃 18행 안팎, 블록 4개 안팎. 긴 경로 대신 단순 도형과 명확한 컨트롤을 우선한다."
        if req.problem == "repeat":
            notes += "\n바로 전 구도가 기존 후보와 충돌했다. 첫 화면의 읽는 방향, 주 도구 종류와 대표 그림의 형태를 모두 바꾸어 새로 설계한다."
    if req.homeFirst and req.showcase and len(req.outline.screens) > 2:
        return notes
    if re.search(r"촬영|찍어서|사진을?\s*(?:찍|등록|선택|올리)|앨범|사진으로", req.text):
        notes += "\n사용자가 사진을 찍거나 불러오는 기능이 필요한 페이지에는 layout 안에 1|photo|사진 촬영| 또는 1|photo|앨범에서 선택| 도구를 사용한다. set이나 그림으로 대체하지 않는다. 선택은 각각 1|pick|옵션명|key=공통필드명 value=옵션명. 구체적인 결과를 text와 when으로 표시한다. 설명만 쓰거나 빈 값은 피한다. 이미지 인식과 서버 처리는 journey.external에 필요하다고 명시하고 후보 직접 선택을 지원한다."
    if not req.outline.subjects and re.search(r"사진|촬영|이미지|스캔|앨범", req.text) and re.search(r"후보|인식|식별|분류|품목|판별|분석|감별|진단", req.text):
        notes += """
사진 판별은 연동 전 체험이다. 사진은 기기에서만 미리 본다. 사진 입력 화면의 layout에 '체험용 후보' 표시 후 2~4개의 실제 대상 이름을 명시한 pick을 배치하라. 모두 key=subject value=짧은대상명. 여기에 쓰인 동일한 value로 결과 화면에 1|text|구체적인 내용|when=subject:짧은대상명 을 대상별로 만들어 선택할 때 다른 세부 결과를 표시한다. 안내는 일반적인 예시임을 밝혀라. 저장할 때는 key=history fields=subject 로, 목록은 log key=history. 이전에 저장한 subject를 불러오면 결과가 재현된다. 비어 있는 read 대신 구체적인 문구를 사용한다. 실제 인식이나 검사에 성공한 것처럼 표시하지 않는다.
"""
    return notes
