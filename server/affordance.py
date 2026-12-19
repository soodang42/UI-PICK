"""Optional secondary interaction suggestions. No screens, sample copy or provider calls."""
import json
from math import exp
from pathlib import Path
import re
import unicodedata

HERE = Path(__file__).resolve().parent
MODEL = json.loads((HERE/'affordance.json').read_text(encoding='utf8'))
ACTIONS = json.loads((HERE.parent/'src/learned/actions-model.json').read_text(encoding='utf8'))
EN = {key: re.compile(r'\b(?:'+value+r')\b', re.I) for key, value in MODEL['words'].items()}
# Suggestions describe a possible behavior. The planner must still decide relevance.
HINTS = {
    'rows': '반복 항목을 한 줄씩 훑고 선택한 항목의 세부 정보만 펼치기',
    'field': '직접 값을 입력하며 같은 자리에서 결과나 유효성 확인',
    'pick': '여러 대안 중 하나를 고르면 바뀌는 결과 비교',
    'switch': '변경 전후 상태를 바로 확인할 수 있는 켜기·끄기',
    'media': '대상을 크게 보여주고 선택·조정 결과를 바로 반영',
    'gallery': '여러 대상의 미리보기를 나란히 놓아 선택과 비교 지원',
    'dock': '입력을 마친 위치에 다음 동작 배치',
    'map': '위치가 중요할 때 지도에서 지점을 선택하고 상세 정보 확인',
    'checks': '완료한 항목을 개별 표시하고 남은 항목 구분',
}


def signals(text):
    """Use the trained Korean action vocabulary with the same binary n-grams as actions.ts."""
    normalized = unicodedata.normalize('NFKC', text).lower()
    if re.search(ACTIONS['deny'], normalized):
        kept = []
        for part in re.split(ACTIONS['split'], normalized):
            end = 0
            for match in re.finditer(ACTIONS['deny'], part):
                end = match.end()
            kept.append(part[end:])
        normalized = ' '.join(kept)
    clean = re.sub('[^가-힣a-z0-9]+', '', normalized)
    scores = [0]*len(ACTIONS['labels'])
    grams = {clean[i:i+n] for n in (2, 3, 4) for i in range(len(clean)-n+1)}
    for gram in grams:
        for code in ACTIONS['terms'].get(gram, ()):
            scores[code//10000] += code % 10000
    active = {key for key, score in zip(ACTIONS['labels'], scores) if score >= ACTIONS['threshold']}
    english = re.sub(r'\b(new|create|add) (an? )?(new )?(app|site|website|product)\b', '', normalized)
    return active | {key for key, rx in EN.items() if rx.search(english)}


def suggest(text: str) -> list[str]:
    if not text.strip():
        return []
    # Skip optional hints on negative briefs instead of reintroducing excluded UI.
    if re.search(ACTIONS['deny'], text) or re.search(r'\b(no|without|not|exclude)\b', text, re.I):
        return []
    active = signals(text)
    if not active:
        return []
    idx = [i for i, key in enumerate(MODEL['words']) if key in active]
    choices = []
    for name, coef, bias, prior in zip(MODEL['targets'], MODEL['weights'], MODEL['bias'], MODEL['prevalence']):
        if name == 'checks' and 'checklist' not in active:
            continue
        if name == 'map' and 'map' not in active:
            continue
        score = 1 / (1 + exp(-bias-sum(coef[i] for i in idx)))
        if score >= .09 and score >= prior*1.3:
            choices.append(((score-prior)/prior**.5, HINTS[name]))
    return [hint for _, hint in sorted(choices, reverse=True)[:3]]
