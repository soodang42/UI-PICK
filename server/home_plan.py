"""Order service entry points without replacing a generated product workflow."""
import re
import unicodedata


HOME_PLAN_HINT = """
화면 기획 우선 규칙
사용자가 단일 화면을 원하거나 시작 화면·홈을 빼 달라고 했다면 그 지시를 먼저 지킨다.
그 외에는 앱(app) 및 앱+웹(both)에 '시작 화면', '홈', 그 서비스에 필요한 기능 화면들을 순서대로 둔다.
웹(web)은 '홈'에서 바로 시작하고 스플래시는 요청한 경우에만 둔다. 같은 역할의 메인이나 splash를 중복 생성하지 않는다.
시작 화면은 서비스 고유의 짧은 첫인상과 홈으로 넘어가는 흐름을 설계한다. 홈은 반복 사용의 출발점이다.
홈의 goal에는 해당 서비스에서 가장 자주 하는 구체적 행동, 처음 방문했을 때 바로 시작할 일, 다시 방문했을 때 이어 갈 대상과 해당 기능 화면으로 가는 경로를 적는다.
사용자가 직접 만들거나 조작할 기능 화면을 홈의 소개 문구나 버튼으로 대신하지 않는다. 수행할 일이 독립적이면 필요한 만큼 화면을 나눈다.
촬영과 결과 편집, 검색과 상세 보기, 저장과 보관함, 비교와 재사용은 해당 서비스에 필요한 경우에만 각각 처리할 과업과 이동 목적지를 정한다.
로그인·가입·설정 등은 과업에 필요하거나 요청했을 때만 넣는다. 한 번의 제작 묶음 크기는 전체 화면 수 제한이 아니다.
시작 화면과 홈을 넣느라 핵심 동작을 한 장에 몰거나 전체를 세 장에 맞추지 않는다. 기능 수를 채우기 위한 무관한 화면도 만들지 않는다.
"""

_SPLASH = "시작 화면"
_HOME = "홈"
_SPLASH_GOAL = "서비스를 상징하는 고유한 장면을 짧게 보여 주고 다음 화면으로 자연스럽게 이동한다."
_HOME_GOAL = ("이 서비스의 대표 기능을 바로 시작할 수 있게 한다. 처음에는 첫 행동을 제안하고 "
              "다시 방문하면 최근 기록이나 진행 상태를 요약해 이어서 작업할 화면으로 연결한다.")

_INTRO = r"(?:스플래시|스플레시|인트로)(?:\s*(?:스크린|화면|페이지))?|시작\s*(?:화면|페이지)|(?:splash|launch)(?:[ -]*screen)?"
_MAIN = r"(?:메인\s*홈|홈|메인)(?:\s*(?:스크린|화면|페이지))?|(?:home|main)(?:[ -]*(?:page|screen))?"
_ENTRY = re.compile(rf"(?<![\w])(?:(?P<splash>{_INTRO})|(?P<home>{_MAIN}))(?![a-z0-9_])")
_SEPARATOR = re.compile(r"\s*(?:,|/|·|와|과|및|이?랑|하고|이나|나|and|or)\s*")
_SKIP_BEFORE = re.compile(r"(?:\b(?:no|skip|omit|without|exclude|remove)\s+(?:(?:a|the|any)\s+)?|(?:제외|생략|삭제)\s*[:：]\s*)$")
_SKIP_AFTER = re.compile(
    r"^\s*(?:(?:은|는|을|를|이|가|도|만|둘\s*다|전부|모두|다|아예|따로|굳이|그냥)\s*){0,4}"
    r"(?:(?:빼|제거|생략|삭제|제외)(?!\s*(?:(?:하)?지\s*(?:마|말|않)|없이))"
    r"|없(?:이|애|었|어|는|게|고|도록|음)|필요\s*없|불필요|필요하지\s*않|원하지\s*않"
    r"|(?:만들|넣|보이|쓰|추가하|표시하|생성하|사용하)지\s*(?:마|말|않)"
    r"|안\s*(?:만들|넣|써|보이|필요|쓰|뜨|나오)|제공하지\s*(?:마|말|않))"
)
_SINGLE = re.compile(
    r"(?<!\w)(?:단일|원)\s*(?:페이지|스크린|화면)|\b(?:one|single)[ -]*(?:screen|page)\b"
    r"|(?<!\w)(?:한|1)\s*(?:개의?\s*)?(?:화면|페이지|스크린)\s*(?:만|짜리|으로|로|에\s*(?:모두|다|전부)|에서\s*(?:다|전부|모두|끝)|앱|웹|사이트|$)"
    r"|(?:화면|페이지|스크린)\s*(?:은|는|을|를)?\s*(?:하나|한\s*(?:장|개)|1\s*(?:장|개))\s*(?:만|로|으로|짜리|$)"
    r"|한\s*장짜리\s*(?:앱|웹|사이트)"
)


def _normalized(text):
    return unicodedata.normalize("NFKC", text).strip().casefold()


def _role(name):
    # Match entire titles only. '홈 설정' or '촬영 시작' are tasks.
    name = re.sub(r"^\s*\d{1,3}[.):-]?\s+", "", _normalized(name))
    compact = re.sub(r"[\s\-_()·/]+", "", name)
    if re.fullmatch(rf"(?:{_INTRO}|시작|launchpage){{1,2}}", compact):
        return _SPLASH
    if re.fullmatch(rf"(?:{_MAIN}|메인대시보드|홈대시보드){{1,2}}", compact):
        return _HOME
    return None


def _preferences(text):
    """Scope a negation to an adjacent entry name or a coordinated pair."""
    tokens = list(_ENTRY.finditer(text))
    requested, omitted = set(), set()
    only = None
    i = 0
    while i < len(tokens):
        first = tokens[i]
        if i+1 < len(tokens) and _SEPARATOR.fullmatch(text[first.end():tokens[i+1].start()]):
            i += 1
        last = tokens[i]
        roles = {_SPLASH if t["splash"] else _HOME for t in (first, last)}
        after = text[last.end():last.end()+48]
        before = text[max(0, first.start()-32):first.start()]
        if _SKIP_BEFORE.search(before) or _SKIP_AFTER.match(after):
            omitted.update(roles)
        else:
            requested.update(roles)
            if first is last and re.match(r"\s*만\s*(?:만들|보여|필요|구성|제작|디자인|원해|나오|$)", after):
                only = next(iter(roles))
        i += 1
    return requested, omitted, only


def _join(parts):
    return " ".join(dict.fromkeys(part.strip() for part in parts if part.strip()))


def plan_screens(screens: list[dict], text: str, surface: str) -> list[dict]:
    """Handle validated AI screen goals. Do not mutate caller data or copy the brief."""
    brief = _normalized(text)
    requested, omitted, only = _preferences(brief)
    entry = {_SPLASH: [], _HOME: []}
    tasks = []
    for page in screens:
        role = _role(page["name"])
        if role:
            entry[role].append(page["goal"])
        else:
            tasks.append(dict(page))

    if only:
        return [{"name": only, "goal": _join(entry[only]) or (_SPLASH_GOAL if only == _SPLASH else _HOME_GOAL)}]
    if _SINGLE.search(brief):
        name = tasks[0]["name"] if tasks else (_HOME if _HOME not in omitted else "작업 화면")
        goals = [p["goal"] for p in tasks] or entry[_HOME] or ["요청한 핵심 기능을 한 화면에서 수행한다."]
        return [{"name": name, "goal": _join(goals)}]

    result = []
    if (surface in ("app", "both") or _SPLASH in requested) and _SPLASH not in omitted:
        result.append({"name": _SPLASH, "goal": _join(entry[_SPLASH]) or _SPLASH_GOAL})
    if _HOME not in omitted:
        home = _join(entry[_HOME])
        if _HOME_GOAL not in home:
            home = _join([home, _HOME_GOAL])
        result.append({"name": _HOME, "goal": home})
    if not tasks and _HOME in omitted:
        tasks.append({"name": "작업 화면", "goal": _join(entry[_HOME]) or "요청한 핵심 기능을 바로 사용한다."})
    return result + tasks
