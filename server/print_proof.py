"""Check picture stacking, labels and scrims without changing the subject."""
from copy import deepcopy


def _flat(block):
    p=block["plane"]
    return not (block["items"] or p["paths"] or p["icon"] or p["size"] or p.get("photo"))


def protect(blocks):
    """A navigation hit, a stroke, and a solid backdrop have different roles."""
    if not any(b["plane"].get("photo") for b in blocks):
        return blocks
    out=deepcopy(blocks)
    for picture in [b for b in out if b["plane"].get("photo")]:
        art=picture["plane"]
        x,y=art["x"],art["y"]
        w,h=art["w"],art["h"]
        # A solid page fill supplied after the painting shouldn't conceal it.
        for back in out[out.index(picture)+1:]:
            q=back["plane"]
            if (_flat(back) and q["fill"]!="none" and q["x"]<=x and q["y"]<=y
                    and q["x"]+q["w"]>=x+w and q["y"]+q["h"]>=y+h):
                out.remove(back)
                out.insert(0,back)
        overlay=[]
        for i in range(out.index(picture)+1,len(out)):
            p=out[i]["plane"]
            if not p["size"] and not p["icon"] or p["fill"]!="none" or p["paths"]:
                continue
            cx=p["x"]+p["w"]/2
            cy=p["y"]+p["h"]/2
            if not x<=cx<=x+w or not y<=cy<=y+h:
                continue
            if any(q["fill"]!="none" and q["x"]<=cx<=q["x"]+q["w"] and q["y"]<=cy<=q["y"]+q["h"]
                   for q in (b["plane"] for b in out[out.index(picture)+1:i])):
                continue
            overlay.append((p,(cy-y)/h))
        if not overlay:
            continue
        # The browser samples fill for its contrast test. Use the actual
        # scrim polarity instead of the model's guess at the unshaded image.
        top,bottom=art.get("shade",(0,0))
        for p,k in overlay:
            if k<=.42:
                top=max(top,87)
            elif k>=.58:
                bottom=max(bottom,87)
            else:
                top,bottom=max(top,59),max(bottom,59)
            p["color"]="#ffffff"
        art.update(fill="#191d23",end="none",shade=[top,bottom])
    return out
