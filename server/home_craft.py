"""Small paired preference model on whole-home typography and control geometry.

Numbers are relative scores, not ratings or probabilities. No subject, palette,
asset ID, copy, layer paths, or gallery slot is passed to the model.
"""
from __future__ import annotations

import json
from pathlib import Path
from statistics import median


FIELDS = ("body", "small_share", "head_weight", "body_weight", "edge",
          "edge_spread", "density", "vertical_gap", "action_height", "action_type")
_FILE = Path(__file__).with_suffix(".json")
MODEL = json.loads(_FILE.read_text(encoding="utf8")) if _FILE.exists() else {}


def _mid(values, default):
    return median(values) if values else default


def _button(b):
    p = b["plane"]
    return (b["items"] and 0 < p["size"] <= 24 and p["fill"] != "none"
            and p["w"] >= 112 and p["h"] >= 32)


def _gap(a, b):
    # Vertical clearance between printed lines sharing horizontal space.
    if min(a["x"]+a["w"], b["x"]+b["w"])-max(a["x"], b["x"]) < 12:
        return None
    return b["y"]+b["h"]/2 - a["y"]-a["h"]/2 - .55*(a["size"]+b["size"])


def features(blocks):
    text = [b["plane"] for b in blocks if b["plane"]["size"]]
    body = [p for p in text if p["size"] <= 22] or text
    lead = max((p["size"] for p in text), default=0)
    edges = [x for p in text for x in (p["x"], 360-p["x"]-p["w"]) if 8 <= x <= 34]
    edge = _mid(edges, 20)
    gaps = []
    for p in text:
        lower = [_gap(p, q) for q in text if q["y"]+q["h"]/2 > p["y"]+p["h"]/2]
        closest = min((v for v in lower if v is not None), default=100)
        if closest <= 50:
            gaps.append(max(0, closest))
    buttons = [b["plane"] for b in blocks if _button(b)]
    tallest = max((p["h"] for p in buttons), default=0)
    action_size = _mid([p["size"] for p in buttons if p["h"] == tallest], 0)
    height = max(520, max((p["y"]+p["h"] for p in text), default=0))
    row = [_mid([p["size"] for p in body], 0),
           sum(p["size"] < 14 for p in text)/max(1,len(text)),
           _mid([p["weight"] for p in text if p["size"] == lead], 0),
           _mid([p["weight"] for p in body], 0),
           edge, _mid([abs(x-edge) for x in edges], 0),
           len(text)*540/height, _mid(gaps, 16), tallest, action_size]
    return [round(float(x), 4) for x in row]


def score(row, model):
    # Bound extrapolation outside a tiny, heterogeneous development cohort.
    return sum(w*min(2.5,max(-2.5,(x-c)/s)) for w,x,c,s in
               zip(model["weights"], row, model["center"], model["scale"]))


def principles():
    if not MODEL:
        return ""
    p = MODEL["targets"]
    return (f"\n직접 편집한 홈에서 구한 360폭 기준 참고 수치다. 본문 {p['body']}px, 주요 버튼 "
            f"{p['action_type']}px·높이 {p['action_height']}, 외곽 정렬선 {p['edge']}, "
            f"같은 열에서 인접한 글줄 사이 세로 간격 {p['vertical_gap']}, 높이 540당 글 묶음 약 "
            f"{p['density']}개. 정보가 많아도 작게 줄여 꽉 채우지 말고 후속 내용은 아래로 잇는다. "
            "고정 규격이 아니며 각 의뢰의 용도·밀도·사용자 요청을 우선한다.")


def _room(blocks, layer, proposed):
    """Allow a box to move/grow only into unoccupied space."""
    def intersects(a, b):
        return (min(a["x"]+a["w"],b["x"]+b["w"]) > max(a["x"],b["x"])
                and min(a["y"]+a["h"],b["y"]+b["h"]) > max(a["y"],b["y"]))
    if min(proposed["x"],proposed["y"]) < 0 or proposed["x"]+proposed["w"] > 360 or proposed["y"]+proposed["h"] > 1800:
        return False
    for other in blocks:
        q = other["plane"]
        if q is layer or not intersects(proposed, q):
            continue
        # A stationary backdrop must still contain the complete proposed box.
        if (not other["items"] and not q["size"] and not q["icon"]
                and q["x"] <= proposed["x"] and q["y"] <= proposed["y"]
                and q["x"]+q["w"] >= proposed["x"]+proposed["w"]
                and q["y"]+q["h"] >= proposed["y"]+proposed["h"]):
            continue
        return False
    return True


def _fits(b, size):
    p = b["plane"]
    # Conservative bound for a one-line label with the real component's
    # icon gap and padding. The browser still measures loaded fonts.
    width = sum(.34 if c.isspace() else .7 if ord(c)<128 else 1 for c in b["label"])
    inset = 2*min(15,p["w"]*.08,p["h"]*.32) if p["fill"]!="none" or p["edge"] else 0
    return ("\n" not in b["label"] and (width+(1.85 if p["icon"] else 0))*size+inset+3 <= p["w"]
            and size*1.27 <= p["h"])


def _variant(blocks, operation, t):
    out = [dict(b, plane=dict(b["plane"])) for b in blocks]
    lead = max(b["plane"]["size"] for b in out)
    for b in out:
        p=b["plane"]
        s=p["size"]
        if not s or p["paths"] or p.get("photo"):
            continue
        if operation=="weight":
            # Retain loud display styles and deliberate light type. Pull
            # heavier running text a single step closer to the proof sheets.
            goal=t["head_weight"] if s==lead else t["body_weight"]
            if p["weight"]>goal+35:
                p["weight"]=max(goal,p["weight"]-60)
        elif operation=="type" and s<=18:
            goal=t["action_type"] if _button(b) else t["body"]
            size=min(s+2,goal)
            if s<size and _fits(b,size):
                p["size"]=size
        elif operation=="rail" and p["fill"]=="none" and not p["edge"] and p["align"]!="c":
            x=t["edge"] if p["align"]=="l" else 360-p["w"]-t["edge"]
            if 0<abs(p["x"]-x)<=3 and _room(out,p,dict(p,x=x)):
                p["x"]=x
        elif operation=="button" and _button(b) and p["h"]>=38:
            d=min(4,(t["action_height"]-p["h"])//2)
            if d>0 and _room(out,p,dict(p,h=p["h"]+2*d,y=p["y"]-d)):
                if p["radius"]*2>=p["h"]:
                    p["radius"]=min(180,p["radius"]+d)
                p["h"]+=2*d
                p["y"]-=d
                size=min(t["action_type"],s+2)
                if s<size and _fits(b,size):
                    p["size"]=size
        elif operation=="spacing" and p["fill"]=="none" and not b["items"] and s<=18 and not p["icon"] and not p["edge"]:
            previous=[_gap(x["plane"],p) for x in out if x["plane"]["size"]
                      and x["plane"]["y"]<p["y"] and x["plane"]["y"]+x["plane"]["h"]<=p["y"]]
            gap=min((v for v in previous if v is not None),default=100)
            if 0<gap<min(8,t["vertical_gap"]*.5) and _room(out,p,dict(p,y=p["y"]+2)):
                p["y"]+=2
    return out


def direct(blocks):
    """Keep the original unless a modest, collision-guarded edit scores better."""
    if not MODEL or sum(bool(b["plane"]["size"]) for b in blocks)<3:
        return blocks
    current = score(features(blocks), MODEL)
    # Avoid repeatedly homogenising work that already ranks above a typical
    # art-directed example. No distribution of reference scores is shipped.
    if current>=MODEL["keep_above"]:
        return blocks
    for op in ("button","type","weight","rail","spacing"):
        candidate = _variant(blocks,op,MODEL["targets"])
        if candidate==blocks:
            continue
        value = score(features(candidate), MODEL)
        if value > current+.005:
            blocks,current=candidate,value
    return blocks
