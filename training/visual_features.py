"""Extract layout statistics from Screen Annotation. Never retain OCR or captions."""
import math
import re
from statistics import median

# Coordinates are left, right, top, bottom on the 0..999 grid. Split at known
# element boundaries so that commas and numbers in captions cannot become boxes.
KINDS = ("TEXT LABEL IMAGE MAP VIDEO BUTTON TEXT_INPUT CHECKBOX RADIO_BUTTON SWITCH "
         "SLIDER PICTOGRAM LIST_ITEM TOOLBAR NAVIGATION_BAR PAGER_INDICATOR KEYBOARD").split()
# Unknown box types still delimit the previous element. Otherwise their
# trailing coordinates could be mistaken for the previous element's position.
START = re.compile(r"(?:^|, |\()(" + "|".join(KINDS) +
                   r"|[A-Z_]{3,}(?= (?:\d{1,3} ){3}\d{1,3}(?:[, )]|$))) ")
END = re.compile(r"(?:^| )(\d{1,3}) (\d{1,3}) (\d{1,3}) (\d{1,3})\)*\s*$")
IGNORE = {"TOOLBAR", "NAVIGATION_BAR", "PAGER_INDICATOR", "KEYBOARD"}
CONTROLS = {"BUTTON", "TEXT_INPUT", "CHECKBOX", "RADIO_BUTTON", "SWITCH", "SLIDER"}


def boxes(annotation, *, include_chrome=False):
    tokens = list(START.finditer(annotation))
    result = set()
    for i, token in enumerate(tokens):
        kind = token[1]
        if kind not in KINDS or (kind in IGNORE and not include_chrome):
            continue
        stop = tokens[i+1].start() if i+1 < len(tokens) else len(annotation)
        coords = END.search(annotation[token.end():stop])
        if coords:
            left, right, top, bottom = map(int, coords.groups())
            if right-left >= 10 and bottom-top >= 6:
                result.add((kind, left, right, top, bottom))
    return tuple(sorted(result))


def features(items):
    # List parents overlap their children. Count them but measure only content.
    content = [item for item in items if item[0] != "LIST_ITEM"]
    n = len(content)
    if n < 3:
        return None
    text = []
    controls = []
    areas = []
    margins = []
    anchors = []
    gaps = []
    # Bit masks give the union of overlapping boxes at a resolution of 1/60.
    rows = [0] * 60
    media = 0
    for kind, l, r, t, b in content:
        area = (r-l)*(b-t)/1e6
        areas.append(area)
        margins.append(min(l, 999-r))
        anchors.append(l)
        if kind in ("TEXT", "LABEL"):
            text.append(b-t)
        if kind in CONTROLS:
            controls.append(b-t)
        if kind in ("MAP", "IMAGE", "VIDEO"):
            media += area
        x = l*60//1000
        mask = ((1 << (math.ceil(r*60/1000)-x))-1) << x
        for y in range(t*60//1000, math.ceil(b*60/1000)):
            rows[y] |= mask
        # Nearest non-overlapping element in the same column.
        gap = min((top-b for _, a, z, top, _ in content
                   if top >= b and min(r,z)-max(l,a) >= 10), default=None)
        if gap is not None:
            gaps.append(gap)
    bands = [sum(v.bit_count() for v in rows[i:i+20])/1200 for i in (0,20,40)]
    alignment = max(sum(abs(x-a) <= 15 for x in anchors) for a in anchors)
    return dict(
        log_count=math.log1p(n),
        text_share=len(text)/n,
        control_share=len(controls)/n,
        list_share=min(1, (len(items)-n)/n),
        media_area=min(1, media),
        largest_area=max(areas),
        text_height=median(text)/1000 if text else 0,
        text_range=(max(text)-min(text))/1000 if text else 0,
        control_height=median(controls)/1000 if controls else 0,
        left_alignment=alignment/n,
        centered=sum(abs(l+r-999) <= 60 for _,l,r,_,_ in content)/n,
        margin=median(margins)/1000,
        vertical_gap=median(gaps)/1000 if gaps else 0,
        top=bands[0], middle=bands[1], bottom=bands[2],
    )


if __name__ == "__main__":
    raise SystemExit("Run python training/fit_visual.py --download for the licensed annotations.")
