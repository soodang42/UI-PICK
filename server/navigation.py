"""Validate a generated navigation hierarchy and complete missing personal destinations."""
import re

from .home_plan import _normalized, _role, _SEPARATOR, _SINGLE, _SKIP_AFTER, _SKIP_BEFORE


ICONS = (
    "home", "search", "compass", "camera", "mic", "bookmark", "user", "chat", "map",
    "calendar", "chart", "bag", "heart", "bell", "edit", "play", "clock",
    "grid", "book", "settings", "music", "activity", "list", "wallet", "plus", "compare", "image", "scan", "location", "video",
    "box", "leaf", "moon", "star", "sun", "bolt", "shield", "check", "send", "timer",
)

NAV_HINT = """
앱 또는 앱+웹은 반복 방문할 최상위 목적지를 서비스에 맞게 골라 tabs에 {label, target, icon} 목록으로 준다.
홈을 맨 앞에 둔다. label은 한눈에 읽히는 짧은 메뉴명(한글 2~5자 권장), target은 screens의 정확한 화면 이름,
icon은 목적지를 가장 잘 설명하는 허용 키 하나다. 서로 다른 목적지에 같은 기호를 반복하지 않는다. 메뉴마다 다른 목적지를 지정한다. 보통 3~5개를 고르되 목적지가 부족하면 억지로 채우지 않는다.
소리를 녹음하는 동작은 mic, 사진 촬영은 camera, 동영상 촬영은 video, 듣기는 play로 구분한다.
시작·소개·로그인·권한·상세·결과·완료 같은 경유지는 탭에서 제외하고 관련 기능에서 연결한다.
홈의 goal에는 핵심 작업으로 바로 진입하는 동작과 다시 왔을 때 이어 볼 실제 내용, 각 탭과의 역할 차이를 담는다.
다시 꺼내 볼 자료가 쌓이면 보관함에 해당하는 화면을, 개인의 최근 활동·선호·설정을 관리할 필요가 있으면
내 공간에 해당하는 화면을 screens에도 설계한다. 게스트도 기기에 남긴 자료와 설정을 관리할 수 있다.
단순히 탭을 채우려고 로그인이나 무관한 기능을 만들지 않는다. 웹 단독, 단일 화면, 하단 메뉴 제외 요청은 빈 목록이다.
"""

_LIBRARY = (r"(?:(?:내|나의)\s*)?(?:보관함|저장함|저장\s*목록|저장한\s*(?:항목|목록|자료|콘텐츠)|"
            r"즐겨찾기|북마크|스크랩(?:북|함)?|아카이브|컬렉션|서재|찜\s*(?:목록|한\s*목록))|saved|favorites?|bookmarks?|library|archive")
_PERSONAL = (r"마이\s*(?:페이지|탭|공간)|(?:나의|내)\s*(?:정보|페이지|공간|계정|프로필|설정)|"
             r"프로필|계정\s*관리|개인\s*설정|my\s*(?:page|profile)|profile|account")
_BAR = (r"(?:하단|바텀)\s*(?:탭|메뉴|[내네]비(?:게이션)?|바)(?:\s*(?:바|메뉴))?|탭\s*바|"
        r"bottom[ -]*(?:navigation|nav|tabs?|bar)(?:[ -]*bar)?")
_TERMS = re.compile(rf"(?<![a-z])(?:(?P<library>{_LIBRARY})|(?P<personal>{_PERSONAL})|(?P<bar>{_BAR}))(?![a-z])")
_DEEP = re.compile(
    r"스플래시|온보딩|첫실행|앱소개|로그인|회원가입|비밀번호|인증|권한|약관|동의|튜토리얼|상세|결과|"
    r"완료|성공|실패|확인|오류|팝업|모달|결제|체크아웃|수정|삭제|프로필편집|가입하기|"
    r"(?:안내|세부|가이드|설명|단계|정보)(?:화면|페이지)?$|"
    r"splash|onboarding|login|signin|signup|permission|detail|result|success|confirmation|checkout|error"
)
_ICONS = (
    ("비교|대조|compare", "compare", "비교"),
    ("앨범|갤러리|사진첩|album|gallery", "image", "앨범"),
    ("타이머|스톱워치|timer", "timer", "타이머"),
    ("촬영|스캔|카메라|capture|camera|scan", "camera", "촬영"),
    ("검색|찾기|search", "search", "검색"),
    ("탐색|둘러보|발견|추천|explore", "compass", "탐색"),
    ("채팅|대화|메시지|chat", "chat", "대화"),
    ("지도|위치|주변|map", "map", "지도"),
    ("달력|일정|예약|calendar", "calendar", "일정"),
    ("통계|분석|리포트|추이|stats", "chart", "통계"),
    ("장바구니|쇼핑|구매|cart", "bag", "쇼핑"),
    ("알림|소식|notification", "bell", "알림"),
    ("작성|편집|노트|메모|write", "edit", "작성"),
    ("재생|시청|동영상|play", "play", "재생"),
    ("기록|이력|최근|내역|history", "clock", "기록"),
    ("설정|settings", "settings", "설정"),
    ("음악|사운드|듣기|music", "music", "음악"),
    ("추가|만들기|등록|create", "plus", "추가"),
    ("목록|리스트|list", "list", "목록"),
)
_PLAIN = re.compile(r"[가-힣a-zA-Z0-9][가-힣a-zA-Z0-9 ]{0,5}")


def _key(value):
    return re.sub(r"[\s_-]+", "", _normalized(value)) if isinstance(value, str) else ""


def _kind(name):
    role = _role(name)
    if role:
        return "home" if role == "홈" else "deep"
    key = _key(name)
    if key in ("마이", "my", "me"):
        return "personal"
    if key == "찜":
        return "library"
    match = _TERMS.fullmatch(re.sub("(?:화면|페이지)$", "", key)) or _TERMS.fullmatch(key)
    if match:
        return match.lastgroup
    if _DEEP.search(key):
        return "deep"
    if key.endswith(("보관함", "저장함", "즐겨찾기", "북마크", "아카이브")):
        return "library"
    return "task"


def _preferences(brief):
    # Handle coordinated negative requests such as '보관함과 마이페이지 모두 빼 줘'.
    terms = list(_TERMS.finditer(brief))
    wanted, omitted = set(), set()
    i = 0
    while i < len(terms):
        start = i
        while i+1 < len(terms) and _SEPARATOR.fullmatch(brief[terms[i].end():terms[i+1].start()]):
            i += 1
        left = brief[max(0, terms[start].start()-32):terms[start].start()]
        right = re.sub(r"^\s*(?:화면|탭|메뉴)?\s*", "", brief[terms[i].end():terms[i].end()+48])
        negative = (_SKIP_BEFORE.search(left) or _SKIP_AFTER.match(right)
                    or re.match(r"(?:은|는|을|를)?\s*말고", right))
        (omitted if negative else wanted).update(t.lastgroup for t in terms[start:i+1])
        i += 1
    return wanted - omitted, omitted


# An action must actually start a capture. "녹음 파일 삭제", "녹음 다시 듣기"
# and an unqualified English "record" can all mean something else.
_RECORD = re.compile(
    r"(?:녹음|(?:소리|음성|오디오|목소리)(?:를)?(?:기록|채집|담기)|마이크(?:켜기|열기)?)"
    r"(?:시작|하기|시작하기|화면|실)?[!→]?$"
)
_EN_RECORD = re.compile(
    r"(?:record (?:audio|sound|voice)|(?:new |start )?(?:audio|sound|voice) record(?:ing)?|"
    r"start recording|microphone|voice input)"
)


def _recording(label):
    label = _normalized(label)
    if re.search(r"영상|촬영|카메라|사진|녹화|비디오|재생|듣기|중지|정지|종료|취소|video|camera|photo", label):
        return False
    return bool(_RECORD.search(_key(label)) or _EN_RECORD.fullmatch(label))


def generated_icon(icon, label, target=""):
    """Only repair a mismatched generated symbol. Never insert one into text-only content."""
    if icon not in {"camera", "video", "image", "scan", "grid", "activity", "compass"}:
        return icon
    if _recording(label) or (_key(label) in {"", "시작", "시작하기", "추가", "새로만들기", "start"} and _recording(target)):
        return "mic"
    return icon


def _task_tab(name):
    if _recording(name):
        return "mic", "녹음"
    key = _key(name)
    short = re.split(r"[·/\s,]+", name)[0]
    for pattern, icon, word in _ICONS:
        if re.search(pattern, key):
            return icon, word
    return "grid", short if _PLAIN.fullmatch(short) else ""


def plan_navigation(screens: list[dict], text: str, surface: str,
                    proposed: list[dict] | None) -> tuple[list[dict], list[dict]]:
    """Resolve suggested tabs to plan names and keep unlisted pages in the workflow."""
    pages = [dict(s) for s in screens]
    brief = _normalized(text)
    if surface not in ("app", "both") or len(pages) < 2 or _SINGLE.search(brief):
        return pages, []
    wanted, omitted = _preferences(brief)
    if "bar" in omitted:
        return pages, []

    roles = {s["name"]: _kind(s["name"]) for s in pages}
    names = {_key(name): name for name in roles}
    roots = {}
    for name, kind in roles.items():
        if kind in ("home", "library", "personal"):
            roots.setdefault(kind, name)
    suggestions = {}
    for tab in proposed or []:
        if not isinstance(tab, dict) or not isinstance(tab.get("target"), str):
            continue
        target = tab["target"].strip()
        name = target if target in roles else names.get(_key(target))
        kind = roles[name] if name else _kind(target)
        if kind in omitted or kind in ("bar", "deep"):
            continue
        if kind in roots:
            name = roots[kind]
        elif kind in ("library", "personal") and re.fullmatch(r"[가-힣A-Za-z0-9 ]{1,28}", target):
            roots[kind] = name = target
        if name:
            suggestions.setdefault(name, tab)

    tasks = [n for n, kind in roles.items() if kind == "task"]
    if "library" in wanted:
        roots.setdefault("library", "보관함")
    if "personal" in wanted or ("library" in roots and "library" not in omitted and tasks):
        roots.setdefault("personal", "내 정보")
    topic = tasks[0] if tasks else "주요 기능"
    goals = {
        "library": f"‘{topic}’에서 저장한 항목을 최근 순으로 모아 찾고 다시 열거나 보관을 해제한다. 비어 있으면 저장할 곳으로 안내한다.",
        "personal": f"로그인 없이도 이 기기의 ‘{topic}’ 이용 기록을 다시 보고 서비스에 맞는 선호와 설정을 관리한다.",
    }
    for kind, goal in goals.items():
        if kind in omitted or kind not in roots:
            continue
        name = roots[kind]
        if name not in roles:
            pages.append({"name": name, "goal": goal})
            roles[name] = kind

    tabs, labels = [], set()

    def add(name):
        kind = roles[name]
        tab = suggestions.get(name, {})
        if kind in omitted:
            return
        if kind == "home":
            label, icon = "홈", "home"
        else:
            icon, short = {"library": ("bookmark", "보관함"), "personal": ("user", "내 정보")}.get(kind, _task_tab(name))
            label = tab.get("label")
            choices = [label.strip() if isinstance(label, str) else "", name, short]
            label = next((v for v in choices if isinstance(v, str) and _PLAIN.fullmatch(v)
                          and _key(v) not in labels and _kind(v) in (kind, "task")), None)
            if not label:
                return
            if tab.get("icon") in ICONS and tab["icon"] != "home":
                icon = tab["icon"]
            if kind == "task":
                icon = generated_icon(icon, label, name)
        tabs.append({"label": label, "target": name, "icon": icon})
        labels.add(_key(label))

    if "home" in roots:
        add(roots["home"])
    personal = [roots[k] for k in ("library", "personal") if k in roots and k not in omitted]
    for name in suggestions:
        if roles[name] == "task" and len(tabs) + len(personal) < 5:
            add(name)
    if len(tabs) + len(personal) < 3 or not any(roles[n] == "task" for n in suggestions):
        for name in tasks:
            if len(tabs) + len(personal) >= 5:
                break
            if name not in suggestions:
                add(name)
    for name in personal:
        add(name)
    return pages, tabs if len(tabs) >= 3 else []
