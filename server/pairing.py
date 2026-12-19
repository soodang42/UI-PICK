"""Low-weight palette hints from historical co-occurrence. No network or screen data."""
from functools import lru_cache
import json
from math import atan2, cos, dist, hypot
from pathlib import Path
import re


@lru_cache(maxsize=512)
def lab(color: str) -> tuple[float, float, float]:
    """sRGB hex to Oklab, using Björn Ottosson's published transform."""
    def linear(v):
        return v/12.92 if v <= .04045 else ((v+.055)/1.055)**2.4
    r,g,b = (linear(int(color[k:k+2],16)/255) for k in (1,3,5))
    l = (.4122214708*r+.5363325363*g+.0514459929*b)**(1/3)
    m = (.2119034982*r+.6806995451*g+.1073969566*b)**(1/3)
    s = (.0883024619*r+.2817188376*g+.6299787005*b)**(1/3)
    return (.2104542553*l+.793617785*m-.0040720468*s,
            1.9779984951*l-2.428592205*m+.4505937099*s,
            .0259040371*l+.7827717662*m-.808675766*s)


def features(a, b):
    p, q = lab(a), lab(b)
    l1,x1,y1 = p
    l2,x2,y2 = q
    c1,c2 = hypot(x1,y1), hypot(x2,y2)
    d = dist(p,q)
    dl,dc = abs(l1-l2),abs(c1-c2)
    angle = atan2(y1,x1)-atan2(y2,x2)
    strength = min(1., min(c1,c2)/.055)
    return [d,d*d,dl,dl*dl,dc,dc*dc,abs(x1-x2),abs(y1-y2),
            max(0.,.22-d),max(0.,.12-dl),max(0.,.35-dl),
            (l1-l2)*(c1-c2), (l1-l2)*(x1-x2), (l1-l2)*(y1-y2),
            strength*cos(angle),strength*cos(2*angle),strength*cos(3*angle),
            strength*cos(angle)*dl]


@lru_cache(maxsize=1)
def load():
    return json.loads(Path(__file__).with_suffix('.json').read_text(encoding='utf8'))


def suggest(accent: str, bg: str) -> list[str]:
    """Optional accent companions for decorative artwork, never text contrast guidance."""
    model = load()
    if not model['accepted'] or not all(isinstance(c,str) and re.fullmatch(r'#[0-9a-fA-F]{6}',c)
                                        for c in (accent,bg)):
        return []
    accent,bg = accent.lower(),bg.lower()
    def affinity(a,b):
        return sum(v*w for v,w in zip(features(a,b),model['weights']))+model['bias']
    candidates = [c for c in model['colors'] if dist(lab(c),lab(bg))>=.18
                  and dist(lab(c),lab(accent))>=.13 and hypot(*lab(c)[1:])>=.035]
    first = max(candidates, key=lambda c: affinity(accent,c), default=None)
    if not first:
        return []
    second = max((c for c in candidates if dist(lab(c),lab(first))>=.13),
                 key=lambda c: affinity(accent,c)+.5*affinity(first,c), default=None)
    return [first,second] if second else []
