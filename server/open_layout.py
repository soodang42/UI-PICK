"""Small aggregate-only composition model. No upstream strings enter a prompt."""
import json
import math
from pathlib import Path
import re

# Task grouping uses published categories, never code features or project history.
GROUPS = {
    "navigate": ("headers", "footers", "navbars", "toc"),
    "enter": ("inputs", "sliders", "dropzones", "contact", "authentication", "buttons"),
    "browse": ("article-cards", "app-cards", "carousels", "comments", "users"),
    "compare": ("stats", "tables", "dnd", "grids"),
    "present": ("hero", "features", "faq", "banners", "error-pages"),
}
FEATURES = ("row", "grid", "focused", "surface", "title", "visual", "detail", "status", "submit", "entry", "link", "secondary")
FAMILIES = {name for group in GROUPS.values() for name in group}


def predict(counts, task, omit=None):
    """Average families equally; the pooled prior counts as one extra family."""
    rows = {name: [x/counts[name][0] for x in counts[name][1:]]
            for name in sorted(counts) if name != omit}
    prior = [sum(col)/len(rows) for col in zip(*rows.values())]
    similar = [rows[name] for name in GROUPS[task] if name != omit]
    return [sum(col)/(1+len(similar)) for col in zip(prior,*similar)], prior


def brier(prediction, observed):
    """Average squared error for binary observations, from their sufficient statistics."""
    n = observed[0]
    return sum((k*(1-p)**2+(n-k)*p*p)/n for k,p in zip(observed[1:], prediction))/len(FEATURES)


def losses(train, observed):
    # Exclude all variants of the evaluation family on both sides of a comparison.
    for task, families in GROUPS.items():
        for family in families:
            conditioned, prior = predict(train, task, family)
            yield brier(prior, observed[family]), brier(conditioned, observed[family])


def fit(counts, revision, fingerprint):
    scores = list(losses(counts, counts))
    baseline, conditioned = (sum(x)/len(scores) for x in zip(*scores))
    metrics = dict(baseline=round(baseline,8), conditioned=round(conditioned,8),
                   gain=round(1-conditioned/baseline,8), wins=sum(b>a for b,a in scores))
    profiles = {k:dict(zip(FEATURES,[round(x,6) for x in predict(counts,k)[0]])) for k in GROUPS}
    return dict(version=1, revision=revision, sha256=fingerprint,
                samples=sum(row[0] for row in counts.values()), families=len(counts),
                evaluation=metrics, profiles=profiles, counts=counts)


def valid_model(data):
    """Reject unknown fields, implausible evidence, new text and unverifiable scores."""
    try:
        if (type(data) is not dict or set(data) != {
                "version","revision","sha256","samples","families","evaluation","profiles","counts"}
                or any(type(data[k]) is not int for k in ("version","samples","families"))
                or not 123 <= data["samples"] <= 600 or data["families"] != len(FAMILIES)
                or data["version"] != 1 or not re.fullmatch("[0-9a-f]{40}", data["revision"])
                or not re.fullmatch("[0-9a-f]{64}", data["sha256"])):
            return False
        counts, scores, profiles = data["counts"],data["evaluation"],data["profiles"]
        if (type(counts) is not dict or set(counts) != FAMILIES or type(scores) is not dict
                or set(scores) != {"baseline","conditioned","gain","wins"}
                or type(profiles) is not dict or set(profiles) != set(GROUPS)):
            return False
        for row in counts.values():
            if (type(row) is not list or len(row) != len(FEATURES)+1
                    or any(type(v) is not int for v in row) or not 1 <= row[0] <= 600
                    or any(not 0 <= v <= row[0] for v in row[1:])):
                return False
        for row in profiles.values():
            if (type(row) is not dict or set(row) != set(FEATURES)
                    or any(type(v) is not float or not 0 <= v <= 1 for v in row.values())):
                return False
        if (type(scores["wins"]) is not int or scores["wins"] < 16
                or any(type(scores[k]) is not float or not math.isfinite(scores[k])
                       for k in ("baseline","conditioned","gain"))
                or scores["gain"] < .1 or scores["conditioned"] > .18):
            return False
        if data != fit(counts, data["revision"], data["sha256"]):
            return False
        # A useful global average must not hide a worse task group.
        trials = losses(counts, counts)
        for group in GROUPS.values():
            gains = [b-a for b,a in (next(trials) for _ in group)]
            if sum(gains) <= 0:
                return False
        return True
    except (TypeError, KeyError, ValueError, ArithmeticError):
        return False


def _default():
    try:
        data = json.loads(Path(__file__).with_suffix(".json").read_text(encoding="utf8"))
        return data if valid_model(data) else None
    except (OSError, ValueError):
        return None


MODEL = _default()

# Request routing is editorial, distinct from the learned feature probabilities.
TASKS = {
    "enter": ("입력", r"로그인|회원\s*가입|가입하기|비밀번호|인증|입력|문의|작성|신청|등록|결제|업로드|편집|login|sign.?up|\bform\b|checkout"),
    "compare": ("비교", r"통계|비교|지표|내역|추이|분석|대시보드|정렬|관리자|리포트|보고서|dashboard|stats|report"),
    "navigate": ("탐색", r"탐색|탐방|목차|바로가기|전체 메뉴|분류|카테고리|설정|탭 구성|navigation|settings|categories"),
    "present": ("소개", r"시작 화면|스플래시|첫인상|소개|랜딩|홍보|대표 문구|포트폴리오|온보딩|전시|자주 묻|landing|portfolio|onboarding|faq"),
    "browse": ("열람", r"열람|조회|추천|둘러|갤러리|게시물|프로필|카탈로그|상품|목록|피드|매거진|보관함|컬렉션|gallery|feed|catalog|browse"),
}
CUES = {
    "row":"관련된 항목은 하나의 읽기 축에 나란히",
    "grid":"같은 속성끼리 한눈에 대조되도록 행과 열의 기준선 공유",
    "focused":"핵심 메시지가 머무는 하나의 시각 중심",
    "surface":"독립적으로 선택할 단위에만 명확한 경계",
    "title":"짧은 핵심 문장을 가장 강한 활자 단계로",
    "visual":"이미지와 그에 딸린 식별 정보를 밀접하게",
    "detail":"설명보다 먼저 읽힐 핵심 내용을 한 단계 강조",
    "status":"상태와 그 대상의 라벨을 같은 위치에",
    "submit":"가장 중요한 행동 하나에 시각적 무게 집중",
    "entry":"입력값과 피드백이 같은 자리에서 읽히게",
    "link":"이동할 목적지가 내용과 구분되게",
    "secondary":"부차적인 동작은 해당 항목 가까이에 작게",
}


def guidance(req, model=None):
    """Optional, task-scoped hints. Never prescribe controls or invent a missing goal."""
    if model is None:
        model = MODEL
    elif not valid_model(model):
        return ""
    if not model:
        return ""
    text = getattr(req, "text", "")
    plan = getattr(req, "outline", None)
    if getattr(req, "phase", "") == "render" and plan:
        ix = getattr(req, "offset", 0)
        pages = plan.screens[ix:ix+getattr(req, "batch", 1)]
        if not pages:
            return ""
        text = " ".join(p.name+" "+p.goal for p in pages)
        if getattr(req, "showcase", False):
            text = pages[0].name + " " + pages[0].goal + " " + req.text
    hits = []
    for key,(_,pattern) in TASKS.items():
        m = re.search(pattern, text, re.I)
        if m:
            hits.append((m.start(), key))
    profiles = model["profiles"]
    notes = []
    for _,task in sorted(hits)[:2]:
        # Select the most distinctive measured features against all other task types.
        scores = {f:p-sum(row[f] for row in profiles.values())/len(profiles)
                  for f,p in profiles[task].items() if p >= .35}
        ranked = sorted(scores, key=lambda f:(-scores[f], f))
        cues = [CUES[f] for f in ranked if scores[f] > .1][:2]
        if cues:
            notes.append(TASKS[task][0]+" 장면은 "+", ".join(cues))
    return "요청과 맞는 부분만 참고. "+" / ".join(notes) if notes else ""
