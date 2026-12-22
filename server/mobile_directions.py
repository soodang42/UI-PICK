"""Internal design reference retrieval. Only derived visual properties can leave this module."""
from functools import lru_cache
from pathlib import Path
import json
import math
import re


@lru_cache(maxsize=1)
def trained():
    return json.loads(Path(__file__).with_suffix(".json").read_text(encoding="utf-8"))


def _matches(text, model=None):
    model = model or trained()
    scores = [0] * len(model["groups"])
    seen = set()
    for run in re.findall("[가-힣a-z0-9]+", text.lower()):
        for n in (2,3,4):
            for i in range(len(run)-n+1):
                token = run[i:i+n]
                if token in seen:
                    continue
                row = model["weights"].get(token)
                if row:
                    seen.add(token)
                    for j in range(0,len(row),2):
                        scores[row[j]] += row[j+1]
    return scores if seen else []


def rank(text, model=None):
    scores = _matches(text, model)
    return sorted(range(len(scores)), key=lambda i: -scores[i])


STYLE = {
    "c": "미니멀|심플|깔끔|정갈|절제|minimal|clean",
    "s": "부드러|포근|귀여|아늑|파스텔|말랑|cute|soft",
    "e": "잡지|종이|에디토리얼|아날로그|고전|빈티지|감성|editorial",
    "b": "선명|강렬|비비드|대담|활기|bold",
    "d": "어두|다크|블랙|야간|dark|night",
}


def recommend(text, limit=9):
    """Max marginal relevance in topic, intent, colour and measured screen appearance."""
    scores = _matches(text)
    if not scores:
        return []
    request = {label for label, cue in STYLE.items() if re.search(cue, text, re.I)}
    peak = max(scores)
    candidates = []
    for i, group in enumerate(trained()["groups"]):
        for j, ref in enumerate(group["refs"]):
            mood = (2.4 if ref["style"] in request else -.75) if request else 0
            candidates.append((scores[i]/peak*5 + mood - j*.08, {**ref, "key": group["key"], "id": i*3+j}))

    chosen = []

    def utility(entry):
        score, ref = entry
        nearest = 1.3
        controls = .90
        for r in chosen:
            nearest = min(nearest, math.dist(r["form"]["z"], ref["form"]["z"])/100)
            controls = min(controls, math.dist(r["structure"],ref["structure"])/100)
            score -= (1.1*(r["family"] == ref["family"]) +
                      .27*(not request and r["style"] == ref["style"]) +
                      1.8*(r["accent"].lower() == ref["accent"].lower()) +
                      .45*(r["key"] == ref["key"]))
        return score - max(0, 1.15-nearest)*2.3 - (.90-controls)*1.1

    for _ in range(min(limit, len(candidates))):
        entry = max(candidates, key=utility)
        chosen.append(entry[1])
        candidates.remove(entry)
    return chosen


MOODS = dict(s="부드러운 색면과 둥근 세부", e="잡지처럼 절제된 강약", c="명료한 활자와 얇은 구분선",
             b="굵은 그래픽과 선명한 대비", d="깊은 배경에 정교한 하이라이트")
HINTS = dict(spatial="위치 관계를 보여 주고 세부는 시트에", control="직접 조작할 대상과 즉시 바뀌는 값",
             compare="두 상태의 차이가 한눈에 보이는 균형", schedule="시간 순서와 지금 할 일",
             index="항목을 빠르게 훑고 골라서 접근", progress="현재 상태와 이어 할 행동",
             collection="대표 콘텐츠와 작은 미리보기의 대비", action="핵심 동사와 짧은 입력",
             editorial="구체적인 한 장면과 다음 행동의 연결")


def hint(ref, palette=True, text=""):
    # Reuse the editor's existing request guards. Soft defaults must never
    # compete with the user's chosen palette, composition or menu.
    from . import atelier, brand_light, canvas_media, ink_study, menu_study
    from .palette import INTENT
    f = ref["form"]
    fixed = (not palette or any(p.search(text) for p in
             (brand_light.COLOR_FIXED, INTENT, ink_study.SPECIFIED))
             or re.search(r"#[0-9a-fA-F]{3,8}|다크|단색|흑백|밝은|파스텔|백자색|청록|색상|모노톤", text))
    notes = [HINTS[ref["family"]]]
    if not fixed:
        notes.extend([MOODS[ref["style"]], f"바탕 {ref['bg']} 글 {ref['ink']} 강조 {ref['accent']}"])
    if not any(pattern.search(text) for pattern in (canvas_media.NO_IMAGE, canvas_media.PLAIN, brand_light.NO_ART)):
        notes.append("시각물 중심" if f["media"] >= 32 else "정보 중심" if f["media"] < 12 else "콘텐츠와 정보의 균형")
    # Learned distribution of contrast, not a required layout or a target for eye movement.
    if f.get("balance") and not re.search(r"배치|정렬|구도|레이아웃|왼쪽|가운데|상단|하단|오른쪽|중앙|고정|구성|영역|위쪽|아래쪽", text):
        peak, width, center, strength = f["balance"]
        emphasis = "큰 정보 하나" if strength >= 121 else "관련 정보 몇 개의 균형"
        shape = "넓게" if width >= 5 else "왼쪽에" if center < 47 else "가운데에"
        place = "상단" if peak <= 2 else "중단" if peak <= 5 else "하단 메뉴 위"
        notes.append(f"{place}에 {shape} 강조 · {emphasis}")
    if not menu_study.FIXED.search(text):
        notes.append({"edge":"가장자리 메뉴", "float":"여백 둔 메뉴", "top":"상단 탐색"}[f["menu"]])
    if not re.search(r"글자|글씨|글꼴|서체|폰트|활자|px|가독성|typeface", text, re.I):
        notes.append(f"제목 {f['head']}px/{f['weight']}·본문 {f['body']}px")
    if not atelier.CTA_FIXED.search(text) and not re.search(r"모서리|둥글|각진|곡률|버튼|px", text, re.I):
        notes.append(f"주요 버튼 높이 {f['button']}px·곡률 {ref['round']}px")
    return " / ".join(notes)


def direct_hint(idx, text=""):
    return ("스마트폰에서 매일 쓰는 앱의 실제 사용 화면으로 구성한다. 사용자가 지정한 기능·스타일을 최우선으로 한다. "
            "기기에서 추천한 시각 방향을 주제에 어울릴 때만 참고한다. "
            + hint(trained()["groups"][idx//3]["refs"][idx%3], text=text)
            + ". 첫 화면에 실제 내용과 바로 쓸 핵심 동작을 보여 준다. 기능 소개 문단과 반복 카드를 피한다. "
            "주제에 맞는 탐색과 조작 피드백을 제공하고 아이콘은 일관된 선과 면으로 그린다. "
            "390px 안에서 한국어 줄바꿈과 하단 안전 영역을 확인하고 외부 리소스를 요청하지 않는다.")


def advise(req, output):
    if (req.surface != "app" or getattr(req, 'continuity', '') or (req.phase == "render" and not req.showcase)):
        return output
    slot = req.galleryIndex if req.galleryIndex is not None else req.direction
    single = slot is not None and req.phase != "plan"
    count = (slot % 9) + 1 if single else 3
    refs = recommend(req.text, count)
    if not refs:
        return output
    if single:
        refs = refs[-1:]
    prompt, text, shape = output
    guide = ("\n앱 전용 추천 방향(사용자의 취향·기능과 앞서 정한 구도 우선, 해당하는 원리만 참고). "
             + " / ".join(hint(ref, not (req.projectPalette or getattr(req, 'tasteHints', None)), req.text) for ref in refs)
             + ". 같은 소개 배너를 반복하지 말고 시안마다 첫 행동과 탐색 구조를 달리한다. "
             "편집 가능한 실제 내용, 핵심 조작과 그 결과를 먼저 보여 준다.")
    return prompt+guide, text, shape
