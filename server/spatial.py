"""CPU inference for the learned distribution of focal regions and tools."""
from hashlib import sha256
import json
from math import exp, sqrt
from pathlib import Path
from random import Random
import unicodedata

from .affordance import signals

MODEL = json.loads(Path(__file__).with_suffix(".json").read_text(encoding="utf8"))


def _add(weights, bias, active):
    return [b + sum(row[i] for i in active) for row, b in zip(weights, bias)]


def _bound(x, lo=0, hi=1):
    return min(hi, max(lo, x))


def _sample(component, active, rng):
    means = _add(component["weights"], component["bias"], active)
    noise = [_bound(rng.gauss(0, .68), -1.45, 1.45) for _ in means]
    x, y, w, h, tool, density = (
        m + sum(z*c for z, c in zip(noise, row))
        for m, row in zip(means, component["noise"]))
    w, h = _bound(w, .18, .98), _bound(h, .06, .86)
    return (_bound(x, w/2, 1-w/2), _bound(y, h/2, 1-h/2), w, h,
            _bound(tool, .08, .91), _bound(density, .15, .95))


def _distance(a, b):
    return sqrt(sum(((x-y)/s)**2 for x, y, s in zip(a, b, MODEL["scale"])))


def _shape(point):
    _, _, w, h, _, _ = point
    if w*h > .29:
        return "large"
    if w < .59:
        return "narrow"
    return "strip" if h < .19 else "wide"


def _describe(point, surface):
    x, y, w, h, tools, density = point
    side = "왼쪽" if x < .39 else "오른쪽" if x > .61 else "가운데"
    band = "상단" if y < .34 else "하단" if y > .64 else "중단"
    place = "위쪽" if tools < .34 else "아래쪽" if tools > .66 else "중간"
    spacing = "한 번에 한 대상" if density < .52 else "관련 항목을 함께" if density < .72 else "여러 항목을 촘촘히"
    layout = {
        "large": "작업 대상을 넓게 펼쳐 그 위에서 직접 조작",
        "narrow": "남은 폭에 세부 정보와 도구를 나란히" if surface == "web"
                  else "선택한 대상 곁에 관련 정보가 드러나게",
        "strip": "가로로 긴 항목을 훑고 필요한 부분만 펼치기",
        "wide": "넓은 결과면과 보조 정보를 다른 높이에 분리",
    }[_shape(point)]
    brief = f"{band} {side}에 중심 대상, {place}에 주 도구. {layout}. {spacing} 제시"
    return dict(brief=brief, focusX=round(x, 4), focusY=round(y, 4),
                area=round(w*h, 4), toolsY=round(tools, 4), density=round(density, 4))


def proposals(text: str, surface: str, count: int = 3) -> list[dict]:
    """Seed by brief, not count, to keep existing suggestions stable when extending."""
    if count <= 0:
        return []
    key = unicodedata.normalize("NFKC", text).strip().casefold()
    rng = Random(sha256((surface+"\n"+key).encode()).digest())
    actions = signals(key)
    active = [i for i, word in enumerate(MODEL["actions"]) if word in actions]
    logits = _add(**MODEL["gates"], active=active)
    weights = [exp(logit-max(logits)) for logit in logits]
    selected, output = [], []
    while len(output) < count:
        candidates = [(j, _sample(c, active, rng)) for j, c in enumerate(MODEL["components"])]
        while candidates and len(output) < count:
            def score(candidate):
                j, sample = candidate
                if not selected:
                    return weights[j]
                nearest = min(_distance(sample, q) for q in selected)
                return nearest * (.64 + .36 * sqrt(weights[j]))

            # Separate large focal planes, compact subjects, strips and wide
            # results before repeating a shape with a different tool location.
            occupied = {_shape(s) for s in selected}
            fresh = [pair for pair in candidates if _shape(pair[1]) not in occupied]
            best = max(fresh or candidates, key=score)
            candidates.remove(best)
            selected.append(best[1])
            output.append(_describe(best[1], surface))
    return output
