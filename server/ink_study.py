"""Generate joint print colours for a brief from aggregate Oklab statistics."""
import bisect
import itertools
import json
import math
import random
import re
from pathlib import Path

from .brand_light import COLOR_FIXED, NO_ART
from .open_palette import rgb
from .palette import INTENT

MODEL = json.loads(Path(__file__).with_suffix(".json").read_text(encoding="utf8"))
CDF = list(itertools.accumulate(MODEL["mass"]))
SPECIFIED = re.compile(
    r"(?:색|컬러|톤)(?:로|으로|을|만|감|계열|을\s*주로)|"
    r"빨갛|노랗|파랗|빨간|붉은|노란|파란|푸른|초록|분홍|따뜻|차갑|차가운|따스|웜톤|쿨톤|흰색|진홍|노을빛|살몬|와인색|먹색|"
    r"\b(?:warm|cool|colour|color|sepia|coral|turquoise|ivory|peach|indigo|lime|mint)\b",re.I)


def _swatch(rng, hue):
    observed = (100*math.cos(hue),100*math.sin(hue))
    z, values = [], []
    for i,(mu,row) in enumerate(zip(MODEL["mean"],MODEL["lower"])):
        center = mu+sum(v*a for v,a in zip(z,row))
        epsilon = (observed[i]-center)/row[i] if i<2 else rng.gauss(0,.76)
        z.append(max(-1.65,min(1.65,epsilon)))
        values.append(center+row[i]*z[-1])
    _,_,l,c,amount,*tones = values
    # Bound absolute lightness in miniature drawings and gently harmonize
    # outlier colours with the accent. Preserve most of each measured cast.
    def cast(t, low, high, cap):
        level,a,b = t
        gain = min(.8,cap/max(.001,math.hypot(a,b)))
        return (max(low,min(high,level)),a*gain+math.cos(hue),b*gain+math.sin(hue))
    dark = cast(tones[:3],16,34,6)
    sky = cast(tones[3:6],67,82,5)
    light = cast(tones[6:],max(91,sky[0]+13),98,3)
    chroma = max(11,min(17,c))
    # Maintain golden light in warm yellows at small sizes.
    floor = 48+23*max(0,math.sin(hue))**4
    accent = (max(floor,min(78,l)),chroma*math.cos(hue),chroma*math.sin(hue))
    def hex_value(p):
        return "#%02X%02X%02X" % rgb([v/100 for v in p])
    return (*(hex_value(p) for p in (dark,sky,accent,light)),max(20,min(75,round(amount))))


def propositions(brief):
    rng = random.Random(brief)
    # Stratify in the learned density, then shuffle. No universal first colour.
    proposals = []
    for i in range(9):
        value = (i+rng.uniform(.18,.82))*CDF[-1]/9
        k = min(len(CDF)-1,bisect.bisect(CDF,value))
        start = CDF[k-1] if k else 0
        theta = (k-.5+(value-start)/(CDF[k]-start))*2*math.pi/len(CDF)
        proposals.append(_swatch(rng,theta))
    rng.shuffle(proposals)
    return proposals


def guidance(req):
    index = req.galleryIndex if req.galleryIndex is not None else req.direction
    if index is None or not 0 <= index < 9:
        return ""
    if (INTENT.search(req.text) or COLOR_FIXED.search(req.text) or SPECIFIED.search(req.text)
            or NO_ART.search(req.text)
            or {"light","dark","cool","warm","words","vivid","muted"} & set(req.tasteHints or [])):
        return ""
    dark,sky,accent,light,coverage = propositions(req.text)[index]
    return (f"\n삽화가 어울리면 그림자{dark}·밝은 면{sky}·강조{accent}·반사광{light}, "
            f"어두운 면 약 {coverage}%. 사용자나 의뢰에 색 지정이 있으면 이 제안은 무시한다.\n")
