"""Fit a primary action above the mobile dock without scaling text or controls."""


def fit(blocks):
    def bottom(p):
        return p["y"] + p["h"]

    def blank(b):
        p = b["plane"]
        return not (b["items"] or p["size"] or p.get("icon") or p.get("paths") or p.get("photo"))

    def backdrop(b):
        p = b["plane"]
        return blank(b) and p["x"] == p["y"] == 0 and p["w"] == 360 and p["h"] >= 536

    rows = [b for b in blocks if not backdrop(b)]
    planes = [b["plane"] for b in rows]
    buttons = [p for b in rows if b["items"] and (p := b["plane"])["fill"] != "none"
               and 12 <= p["size"] <= 24 and p["w"] >= 144 and 36 <= p["h"] <= 84]
    if not buttons or max(map(bottom, planes)) > 760:
        return blocks
    action = min(buttons, key=bottom)
    if bottom(action) <= 536:
        return blocks

    # A horizontal strip can be removed only where it crosses no layer.
    # Moving every layer below the cut together keeps aligned columns intact.
    need = bottom(action) - 528
    edge = 0
    gaps = []
    for p in sorted(planes, key=lambda q: q["y"]):
        if p["y"] > action["y"]:
            break
        if edge and p["y"] - edge > 14:
            gaps.append((p["y"] - edge - 14, p["y"]))
        edge = max(edge, bottom(p))
    cuts = []
    for space, y in sorted(gaps, reverse=True):
        if not need:
            break
        take = min(space, need)
        cuts.append((y, take))
        need -= take

    # Only crop the lower edge of a large image. Preserve overlays, including
    # controls intentionally crossing the image boundary, or decline the edit.
    crop = set()
    if need:
        hero = max((p for p in planes if p.get("photo") and p["w"] >= 200
                    and not p["size"] and not p.get("icon") and bottom(p) <= action["y"]),
                   key=lambda p: p["h"], default=None)
        if not hero or hero["h"] - need < 166 or need * 4 > hero["h"]:
            return blocks
        end = bottom(hero)
        for b in rows:
            p = b["plane"]
            if p is hero or (blank(b) and p["y"] == hero["y"] and bottom(p) == end
                              and p["fill"] == "none" and not p.get("edge")):
                crop.add(id(p))
            elif p["y"] < end and bottom(p) > end - need - 8:
                return blocks
        cuts.append((end, need))

    def adjust(b):
        if backdrop(b):
            return b
        p = b["plane"]
        shift = sum(n for y, n in cuts if p["y"] >= y)
        return dict(b, plane=dict(p, y=p["y"] - shift, h=p["h"] - (need if id(p) in crop else 0)))

    return [adjust(b) for b in blocks]
