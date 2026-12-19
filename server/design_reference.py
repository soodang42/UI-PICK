"""Select numerical design references for the *same* three visual directions.

Source, revisions and transformations: models/ui-pick-v1/NOTICE.txt.
Target feature vectors below are editorial retrieval hints, not training data.
Only 334 screens had UICrit ratings. Existing centre estimates can break a
near tie, but cannot predict preference for the generated design. We do not
reconstruct a regression formula, score the user or send scores to the LLM.
"""
import json
from pathlib import Path

from .visual import profiles


_ROOT = Path(__file__).resolve().parents[1] / "models" / "ui-pick-v1"


def _read(name, schema):
    data = json.loads((_ROOT / name).read_text(encoding="utf-8"))
    if data["schema"] != schema:
        raise ValueError(f"Unsupported reference model in {name}")
    return data


_LAYOUT = _read("visual.json", "screen-annotation-uicrit-v1")
_DESIGN = _read("design_reference.json", "ui-pick-design-v1")

# Normalized features in visual.json. The retrieval hints select a cluster,
# not an ordered list of screens or widgets.
_TARGETS = {
    "pulse": {"control_share": .38, "centered": .54, "text_share": .4},
    "grid": {"list_share": .18, "media_area": .36, "centered": .14},
    "panel": {"control_share": .22, "centered": .21, "list_share": .10},
    "story": {"text_share": .68, "left_alignment": .60, "list_share": .26},
    "folio": {"media_area": .46, "largest_area": .36, "list_share": .06},
}


def _family(cue):
    if any(word in cue for word in ("주 조작", "큰 조작", "입력과")):
        return "pulse"
    if any(word in cue for word in ("활동을 따라", "편집형", "단계별", "세로 구조")):
        return "story"
    if any(word in cue for word in ("다중 열", "나란히", "한눈에", "시간의 축")):
        return "grid"
    if any(word in cue for word in ("크게 보여", "공간 위")):
        return "folio"
    return "panel"


def _layout(family, chosen):
    target = _TARGETS[family]

    def distance(row):
        return sum(((row["layout"][key] - value) / _LAYOUT["scale"][key]) ** 2
                   for key, value in target.items()) / len(target)

    rows = [r for r in _LAYOUT["centers"] if r not in chosen]
    nearest = min(rows, key=distance)
    if not _LAYOUT["rank_by_rating"]:
        return nearest
    cutoff = distance(nearest) + .05
    return max((r for r in rows if distance(r) <= cutoff), key=lambda r: r["rating"])


def _tone(text, hint):
    light = .87 if "밝은 바탕" in hint else .21 if "어두운 바탕" in hint else .50
    if any(s in text.lower() for s in ("다크 모드", "다크모드", "어두운 배경", "dark mode")):
        light = .18
    elif any(s in text.lower() for s in ("라이트 모드", "라이트모드", "밝은 배경", "light mode")):
        light = .91
    coverage = .52 if "풍부한" in hint else .06
    contrast = .28 if "배경의 대비" in hint else .15
    tone = min(_DESIGN["tones"], key=lambda t:
               3*(t["luminance"]-light)**2 + (t["color_coverage"]-coverage)**2
               + (t["contrast"]-contrast)**2)
    palette = ("짙은 바탕" if tone["luminance"] < .35 else
               "밝은 바탕" if tone["luminance"] > .7 else "중간 명도")
    treatment = "넓은 색면" if tone["color_coverage"] > .35 else "한 곳에만 강조색"
    return f"{palette}, {treatment}"


def _reference(family, cue):
    """Read normalized box geometry using each family's own mode index."""
    kind, subject = {
        "grid": ("LIST_ITEM", "비교 항목"),
        "story": ("LIST_ITEM", "한 행"),
        "pulse": ("BUTTON", "주 조작"),
        "panel": ("BUTTON", "선택 동작"),
        "folio": ("IMAGE", "주 시각 요소"),
    }[family]
    if family == "folio" and "공간 위" in cue:
        kind, subject = "MAP", "공간"
    if family == "pulse" and "입력과" in cue:
        kind, subject = "TEXT_INPUT", "입력 영역"
    ref = _DESIGN["kinds"][kind]
    _, y, w, h = ref["modes"][ref["families"][family]["mode"]]
    band = "위쪽" if y < .35 else "아래쪽" if y > .65 else "가운데"
    return f"{band} {subject} 폭 {w:.0%}·높이 {h:.0%}"


def guidance(text: str, surface: str) -> list[str]:
    """Give one data-derived, advisory composition hint per visual direction."""
    results, chosen, used = [], [], set()
    canvas = {"app": "휴대폰", "web": "웹 본문", "both": "기기별 본문"}[surface]
    for hint in profiles(text):
        cue = hint.split(" · ", 1)[0]
        family = _family(cue)
        if family in used:
            family = next(k for k in ("panel", "story", "grid", "pulse", "folio") if k not in used)
        used.add(family)
        center = _layout(family, chosen)
        chosen.append(center)
        layout = center["layout"]
        align = "중앙 축" if layout["centered"] > .4 else "왼쪽 기준선"
        emphasis = ("핵심 대상 크게" if layout["largest_area"] > .2 else
                    "항목을 한 줄씩" if layout["list_share"] > .2 else "조작과 응답을 가깝게")
        inset = _DESIGN["structures"][family]["inset"]
        results.append(f"{canvas} 기준 참고. {align}, {emphasis}. {_reference(family, cue)}, "
                       f"좌우 여백 약 {inset:.1%}. {_tone(text, hint)}. 요청과 가독성을 우선.")
    return results
