"""Column encoding shared by offline training and the isolated daily runner."""
import math

from server.open_palette import to_lab

GROUPS={"art":("medium","shot","light","form"),
        "type":("headline","weight","body","align","bodyAlign"),
        "geometry":("place","action","span","actionAlign"),
        "buttons":("button","icon","label","height","round"),
        "tabs":("nav","display","bar","active","inset","tabSize"),
        "colours":("dark","hue","chroma","bgTone","buttonTone","tabTone","selectionTone")}


def features(rec):
    s=rec["style"]
    b=rec["boxes"]
    mx,my,mw,mh=b["M"]
    def position(p):
        x,y,w,h=p
        if y+h<=my: return "before"
        if y>=my+mh: return "after"
        if x+w<=mx: return "left"
        if x>=mx+mw: return "right"
        return "on"
    def lab(key):
        return to_lab(bytes.fromhex(s[key][1:]))
    def tone(k):
        return round(10*lab(k)[0])*10
    _,a,c=lab("accent")
    result={k:rec[k] for k in ("task","medium","shot","light","form")}
    result.update({k:s[k] for k in ("nav","display","align","bodyAlign","actionAlign","body","button","label",
                                      "icon","height","bar","active","tabSize")})
    result.update(dark=int(s["L"]<50),headline=round(s["heading"]/4)*4,
                  weight=round(s["weight"]/50)*50,
                  place=position(b["T"]),action=position(b["A"]),
                  span=round(b["A"][2]/40)*40,round=round(s["radius"]/4)*4,
                  inset=round(s["inset"]/4)*4,hue=round(math.degrees(math.atan2(c,a))/30)%12*30,
                  chroma=round(math.hypot(a,c)*25)*4,bgTone=tone("bg"),
                  buttonTone=tone("buttonFill"),tabTone=tone("navFill"),
                  selectionTone=tone("activeFill"))
    return result
