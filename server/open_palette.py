"""Data-only palette guidance. This module never fetches or executes a model."""
import json
import math
from pathlib import Path
import re

PATH = Path(__file__).with_suffix(".json")


def lab(lightness, chroma, hue):
    angle = math.radians(hue)
    return lightness, chroma * math.cos(angle), chroma * math.sin(angle)


def basis(canvas, accent):
    l, a, b = canvas
    p, u, v = accent
    return [1., float(l > .6), l, a*4, b*4, float(p > .64), p, u*2, v*2, math.hypot(u, v)*2]


def predict(weights, canvas, accent):
    x = basis(canvas, accent)
    return [sum(a*b for a, b in zip(row, x)) for row in weights]


def valid_model(data):
    """Only a fixed numeric matrix reaches prediction. Metadata is never interpolated."""
    def numeric(v, low, high):
        return type(v) in (float, int) and low <= v <= high
    if type(data) is not dict or set(data) != {"schema","version","sha512","source","metrics","weights"}:
        return False
    if type(data["schema"]) is not int or data["schema"] != 1 or data["source"] != "daisyui":
        return False
    for key, pattern in (("version", r"5\.[0-9]{1,5}\.[0-9]{1,5}"), ("sha512", r"[0-9a-f]{128}")):
        if type(data[key]) is not str or not re.fullmatch(pattern, data[key]):
            return False
    m, w = data["metrics"], data["weights"]
    if type(m) is not dict or set(m) != {"train","heldout","themes","rmse","baseline_rmse"}:
        return False
    if any(type(m[k]) is not int for k in ("train","heldout","themes")):
        return False
    return (35 <= m["themes"] <= 120 and m["heldout"] == 10 and m["train"] + 10 == m["themes"]
            and numeric(m["rmse"], .001, .15) and numeric(m["baseline_rmse"], .001, .35)
            and m["rmse"] < .95*m["baseline_rmse"]
            and type(w) is list and len(w) == 9
            and all(type(row) is list and len(row) == 10 and all(numeric(v, -4, 4) for v in row) for row in w))


def metrics(data):
    return dict(data["metrics"]) if valid_model(data) else {}


def load_model():
    try:
        data = json.loads(PATH.read_text(encoding="utf8"))
        return data if valid_model(data) else None
    except (ValueError, OSError, RecursionError):
        return None


DEFAULT = load_model()


def rgb(x):
    # Oklab to sRGB, Björn Ottosson's D65 matrices.
    L, a, b = x
    l = (L + .3963377774*a + .2158037573*b)**3
    m = (L - .1055613458*a - .0638541728*b)**3
    s = (L - .0894841775*a - 1.291485548*b)**3
    def channel(v):
        v = max(0., min(1., v))
        return round(255*(12.92*v if v <= .0031308 else 1.055*v**(1/2.4) - .055))
    return (channel(4.0767416621*l - 3.3077115913*m + .2309699292*s),
            channel(-1.2684380046*l + 2.6097574011*m - .3413193965*s),
            channel(-.0041960863*l - .7034186147*m + 1.707614701*s))


def linear(color):
    return tuple(v/12.92 if v <= .04045 else ((v+.055)/1.055)**2.4 for v in (n/255 for n in color))


def to_lab(color):
    r, g, b = linear(color)
    l = (.4122214708*r + .5363325363*g + .0514459929*b)**(1/3)
    m = (.2119034982*r + .6806995451*g + .1073969566*b)**(1/3)
    s = (.0883024619*r + .2817188376*g + .6299787005*b)**(1/3)
    return (.2104542553*l + .793617785*m - .0040720468*s,
            1.9779984951*l - 2.428592205*m + .4505937099*s,
            .0259040371*l + .7827717662*m - .808675766*s)


def contrast(a, b):
    def value(c):
        r, g, b = linear(c)
        return .05 + .2126*r + .7152*g + .0722*b
    x, y = value(a), value(b)
    return max(x, y)/min(x, y)


def readable(ink, *surfaces):
    def quality(c):
        return min(contrast(c, bg) for bg in surfaces)
    if quality(ink) >= 4.5:
        return ink
    return max(((0,0,0), (255,255,255)), key=quality)


def palette(model, canvas, accent):
    # Keep user colors intact. Constrain inferred surface tints and text contrast.
    bg = rgb(canvas)
    y = predict(model["weights"], canvas, to_lab(accent))
    surface = rgb([v + max(-.085, min(.085, p-v)) for v,p in zip(canvas, y[:3])])
    ink = readable(rgb(y[3:6]), bg, surface)
    if contrast(ink, surface) < 4.5:
        surface = bg
    return bg, surface, ink, accent, readable(rgb(y[6:]), accent)


def guidance(req, model=None):
    data = DEFAULT if model is None else model
    if not valid_model(data):
        return ""
    text = req.text.lower()
    dark = bool(re.search(r"다크|어두운|검은 배경|\bdark(?: mode)?\b", text))
    light = bool(re.search(r"밝은|화이트|흰 배경|\blight(?: mode)?\b", text))
    soft = bool(re.search(r"은은|차분|파스텔|\b(?:soft|muted)\b", text))
    color = re.search(r"#[0-9a-f]{6}(?![0-9a-f])", text)
    # Resolve literal accent requests only. Never infer a palette from project IDs
    # or a text hash. For ambiguous prompts leave hue and mode to the generator.
    hues = [(r"빨강|빨간|레드색|\bred\b",25), (r"주황|오렌지색|\borange\b",52),
            (r"노란|노랑|\byellow\b",92), (r"초록|녹색|그린색|\bgreen\b",151),
            (r"민트색|\bmint\b",175), (r"하늘색",224), (r"파랑|파란|블루색|\bblue\b",258),
            (r"보라색|퍼플색|\bpurple\b",298), (r"분홍|핑크색|\bpink\b",350)]
    matches = [h for rx,h in hues if re.search(rx,text)]
    neutral = re.search(r"흑백|무채|모노톤|제외|말고|않|싫|\b(?:avoid|except|without|no)\b",text)
    explicit = color and re.search(r"강조|포인트|버튼|accent|primary",text)
    if dark != light and not neutral and (explicit or len(matches) == 1 and not color):
        accent = (tuple(bytes.fromhex(color[0][1:])) if explicit else
                  rgb(lab(.78 if dark else .54, .09 if soft else .165, matches[0])))
        canvas = lab(.19 if dark else .978, .009, 0 if explicit else matches[0])
        return "배색 참고(바탕·표면·본문·강조·강조 위 글자) " + " ".join(
            "#%02X%02X%02X" % c for c in palette(data, canvas, accent))

    # No fixed colors. Average away chromatic orientation and foreground polarity,
    # retaining the learned surface interval and body-text hierarchy only.
    def relation(is_dark):
        l = .22 if is_dark else .97
        predictions = [predict(data["weights"], (l,0,0), lab(p,.12,h))
                       for p in (.50,.78) for h in (0,90,180,270)]
        def gap(index):
            mean = sum(y[index] for y in predictions)/len(predictions)
            return min(100,round(100*abs(mean-l)))
        return ("어두운" if is_dark else "밝은") + f" 바탕이면 표면 {gap(0)}·본문 {gap(3)}"
    modes = [dark] if dark != light and not neutral else [False, True]
    return "바탕과 OKLCH 명도차 참고(%p) " + " / ".join(relation(m) for m in modes)
