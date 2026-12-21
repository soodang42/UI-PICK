"""Choose among renderable controls using learned geometry and prior proposals."""
import re
from .dock import predict

# The styles are implemented by the renderer. These profiles describe visible
# properties, not classes annotated by the screen dataset.
# (label coverage, density, span, family, visible behavior)
STYLES = {
    "classic":  (1., .75, .78, "stacked", "아이콘과 메뉴 이름을 함께 표시"),
    "segment":  (1., .52, .71, "stacked", "칸을 나누고 선택한 항목을 색으로 강조"),
    "focus":    (.25, .54, .72, "expand", "누른 메뉴가 옆으로 펼쳐지며 이름 표시"),
    "island":   (0., .62, .66, "icons", "작게 떠 있는 아이콘 바"),
    "underline":(1., .55, .74, "type", "아이콘 없이 글자와 밑줄로 이동"),
    "ribbon":   (.25, .50, .73, "leading", "첫 메뉴를 분리하고 나머지는 도구로 묶기"),
    "stack":    (.25, .38, .73, "icons", "선택한 아이콘 위에만 이름 띄우기"),
    "orbit":    (1., .38, .70, "separate", "각 메뉴를 별도 원형 아이콘과 이름으로 표시"),
    "split":    (.90, .66, .78, "stacked", "주요 도구를 들어 올린 원형 버튼으로 강조"),
}
EXPLICIT = (
    (r"(?:하단|탭|메뉴).{0,12}(?:글자만|텍스트만|밑줄)|아이콘\s*없이", "underline"),
    (r"(?:하단|탭|메뉴).{0,12}(?:아이콘만|글자\s*없이|텍스트\s*없이)", "island"),
    (r"(?:하단|탭|메뉴).{0,12}(?:중앙|가운데).{0,10}(?:버튼|강조)", "split"),
    (r"(?:하단|탭|메뉴).{0,12}말풍선", "stack"),
    (r"(?:하단|탭|메뉴).{0,12}(?:아이콘과 글자|아이콘 아래 글자)", "classic"),
)


def options(req):
    """A constrained shortlist for the generative model, in order of fit."""
    tabs = req.outline.tabs
    profile = predict(req.text)
    previous = [key for line in req.avoid for key in re.findall(r"\bdock=([a-z]+)\b", line) if key in STYLES]
    for pattern, name in EXPLICIT:
        if re.search(pattern, req.text):
            return [name]

    used = {STYLES[key][3] for key in previous[-2:]}
    labeled = re.search(r"어르신|고령|노년|저시력|큰\s*글[씨자]|가독성|시니어|senior",req.text,re.I)
    icons = [t.icon for t in tabs]
    ambiguous = len(set(icons)) < len(icons) or "grid" in icons
    prominent = bool(set(icons) & {"camera","mic","play","edit","plus","search","map"})
    names = list(STYLES)
    if labeled or (ambiguous and req.galleryIndex is None):
        names = [name for name in names if STYLES[name][0] >= .9]
    if len(tabs)<3 or (not prominent and req.galleryIndex is None):
        names.remove("split")

    def score(key):
        labels, density, span, family, _ = STYLES[key]
        # Scores are preferences over available controls, not probabilities.
        error = abs(labels - profile["labels"]) * .95
        error += abs(density - (profile["density"]*.65+(len(tabs)-3)*.175)) * .7
        error += abs(span-profile["span"]) * 1.25
        if key == "split" and prominent:
            error -= .29
        if key == "underline" and re.search(r"저널|읽기|기사|신문|독서|에세이|소설|잡지", req.text):
            error -= .55
        if key == "island" and re.search(r"몰입|감상|사진|영상|음악|그리기", req.text):
            error -= .28
        if key == "focus" and len(tabs) >= 4:
            error -= .12
        return (previous.count(key), family in used, error)

    names.sort(key=score)
    # Prefer different families, and avoid an exact repeat until all appropriate
    # layouts have been tried. Explicit accessibility needs outrank variety.
    chosen = score(names[0])[:2]
    return [key for key in names if score(key)[:2] == chosen][:3]


def add_contract(req, variant, data):
    keys = options(req)
    variant["properties"]["dockChoice"] = {"type":"string","enum":keys}
    variant["required"].append("dockChoice")
    data["dockOptions"] = {k: STYLES[k][-1] for k in keys}


def select(req, value):
    choices = options(req)
    if not isinstance(value,dict) or not isinstance(value.get("variants"),list) or not value["variants"]:
        return choices[0]
    variant = value["variants"][0]
    selected = variant.pop("dockChoice",None) if isinstance(variant,dict) else None
    return selected if selected in choices else choices[0]
