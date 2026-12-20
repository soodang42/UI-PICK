"""Offline design exercises. No rendering, app logs, provider calls or credentials.

The text files specify the editorial intent. A constraint solver builds a set of
role boxes and colour surfaces. Re-colouring a structure never adds a sample.
"""
from collections import Counter
import hashlib
import json
import math
from pathlib import Path
import random

from training.atelier_components import rows as ensembles
from training.study_data import _width
from server.open_palette import to_lab

HERE = Path(__file__).resolve().parent
TASKS = "capture explore monitor create organize connect".split()
MEDIA = "photo print craft 3d drawing data".split()
SHOTS = "macro overhead landscape portrait detail diagram".split()
LIGHTS = "day dusk night studio diffuse ink".split()
FORMS = "bleed inset split overlay medallion grid".split()
CHOICES = [TASKS, MEDIA, SHOTS, LIGHTS, FORMS]
COUNT = 24
REFERENCE = json.loads((HERE / "atelier_reference.json").read_text(encoding="utf8"))


def briefs():
    result = []
    for f in sorted((HERE/"atelier").glob("*.tsv")):
        for i,s in enumerate(f.read_text(encoding="utf-8-sig").splitlines(),1):
            r = s.split("\t")
            where = f"{f.name} line {i}"
            if (len(r)!=11 or not all(x.strip() for x in r)
                    or any(v not in labels for v,labels in zip(r[1:6], CHOICES))
                    or not 15<=len(r[6])<=50 or len(r[7])>8 or len(r[8])>17 or len(r[9])>8):
                raise ValueError(where)
            tabs = r[10].split("|")
            if not (3<=len(tabs)==len(set(tabs))<=5 and all(1<=len(t)<=5 for t in tabs)):
                raise ValueError("tabs "+where)
            result.append(r)
    for k in (0,6):
        if len({r[k] for r in result})!=len(result):
            raise ValueError("duplicate product or subject")
    return result


def light(hexcode):
    return round(100*to_lab(bytes.fromhex(hexcode[1:]))[0])


def width(text,size):
    return math.ceil(_width(text,size)/100)


def touches(a,b,gutter=0):
    x,y,w,h = a
    X,Y,W,H = b
    return min(x+w,X+W)+gutter>max(x,X) and min(y+h,Y+H)+gutter>max(y,Y)


def align(kind,width,left,right):
    if kind=="left":
        return left
    if kind=="right":
        return right-width
    return (left+right-width)//2


def label_width(row, style):
    pad = 30 + (0 if style["icon"]=="none" else style["label"]+12)
    return width(row[9],style["label"])+pad


def _stack(rng,row,s,form):
    # Pack flow units into the content viewport. No slot coordinates are
    # copied from a source screen. The navigation has its own viewport.
    gap = rng.choice((12,16,20,24))
    pad = rng.choice((18,20,22,24,28))
    usable = 360-2*pad
    heading,body = s["heading"],s["body"]
    while width(row[7],heading)>usable-6:
        heading -= 1
    s["heading"] = heading
    weight = s["weight"]
    if weight>800 and heading>48:
        s["weight"] = 800
    th = math.ceil(heading*1.28)
    sh = math.ceil(body*1.45)
    bh = s["height"]
    if heading<24 or width(row[8],body)>usable-2:
        return
    bw = label_width(row,s)
    if bw>usable:
        return
    action_align = rng.choice((s["align"],"center","left","right"))
    choice = rng.random()
    bw = usable if choice<.41 else min(usable,bw+rng.choice((0,12,24,40,60)))
    order = list("TS")
    if rng.random()<.29:
        order.reverse()
    if form=="split":
        # A vertical object occupies one side, opposite a title or action.
        side = rng.choice(("left","right"))
        fw = rng.randrange(136,197,4)
        other = 360-fw-pad-gap
        if side=="left":
            mx, left = 0,fw+gap
        else:
            mx, left = 360-fw,pad
        fh = rng.randrange(220,min(346,int(1.8*fw)),4)
        if rng.random()<.45 and bw<=other:
            short = "A"
            stack = order
            sy = (fh-bh)//2
            unit = [left,sy,bw,bh]
            low = th+sh+10
        else:
            nf = min(heading,round(heading*other/(width(row[7],heading)+8)))
            if nf<24 or width(row[7],nf)>other-4:
                return
            s["heading"] = nf
            th = math.ceil(nf*1.28)
            short = "T"
            unit = [left,(fh-th)//2,other,th]
            stack = ["S","A"]
            low = sh+bh+gap
        if fh+low+gap>504 or fh+low<338:
            return
        top = rng.choice((True,False))
        y = rng.choice((0,16,24)) if top else 540-fh
        unit[1] += y
        boxes = {"M":[mx,y,fw,fh],short:unit}
        cursor = y+fh+gap if top else max(18,y-low-gap-12)
        for k in stack:
            w,h = {"T":(usable,th),"S":(usable,sh),"A":(bw,bh)}[k]
            boxes[k] = [align(action_align,w,pad,360-pad),cursor,w,h]
            cursor += h+(gap if short=="T" else 10)
        return boxes
    if form=="overlay":
        # Only captions fully within a protected strip may cross the image.
        overlay = rng.choice(("T","TS","ST"))
        inside = th+(sh+6 if len(overlay)>1 else 0)
        outside = bh+(sh+gap if len(overlay)==1 else 0)
        fh = rng.randrange(288,416,4)
        if fh+outside+gap>518 or inside+32>fh*.52:
            return
        edge = rng.choice((0,16,20))
        below = rng.random()<.81
        my = edge if below else 540-fh
        y = my+rng.choice((20,fh-inside-24))
        boxes = {"M":[edge,my,360-2*edge,fh]}
        for k in overlay:
            h = th if k=="T" else sh
            boxes[k] = [pad+edge,y,usable-2*edge,h]
            y+=h+6
        y = my+fh+gap if below else 24
        if len(overlay)==1:
            boxes["S"]=[pad,y,usable,sh]
            y+=gap+sh
        boxes["A"]=[align(action_align,bw,pad,360-pad),y,bw,bh]
        return boxes
    # Allocate the hero and primary action to passages in the reading order.
    order.insert(rng.choice((0,1,2,2)),"M")
    order.insert(rng.choice((0,1,2,3,3,3)),"A")
    if form=="bleed":
        fw = 360
    elif form=="medallion":
        fw = rng.randrange(188,min(280,usable),4)
    else:
        fw = usable
    gaps = [8 if {a,b}=={"S","T"} else gap for a,b in zip(order,order[1:])]
    top = 0 if order[0]=="M" and fw==360 else rng.choice((16,20,24,30))
    avail = 540-top-th-sh-bh-sum(gaps)-16
    if form=="medallion":
        fh = fw = min(fw,avail)
    else:
        fh = avail-rng.choice((0,8,16,24,32,52,68))
    if fh<180 or fw>fh*2.05:
        return
    boxes = {}
    y = top
    for k,d in zip(order,gaps+[0]):
        w,h = {"M":(fw,fh),"T":(usable,th),"S":(usable,sh),"A":(bw,bh)}[k]
        boxes[k] = [align(action_align if k=="A" else "center",w,0 if k=="M" else pad,
                          360 if k=="M" else 360-pad),y,w,h]
        y += h+d
    return boxes


def geometry_ok(row, s, boxes, form):
    if not boxes or set(boxes)!=set("MTSA"):
        return False
    for k,(x,y,w,h) in boxes.items():
        if x<0 or y<0 or w<=0 or h<=0 or x+w>360 or y+h>540:
            return False
        if k=="T" and width(row[7],s["heading"])>w-3:
            return False
        if k=="S" and width(row[8],s["body"])>w-2:
            return False
        if k=="A" and (label_width(row,s)>w or h<48):
            return False
        if k!="M" and touches(boxes[k],boxes["M"]):
            if form!="overlay" or k=="A":
                return False
            a,b,c,d = boxes["M"]
            if x<a+14 or x+w>a+c-14 or y<b+12 or y+h>b+d-12:
                return False
    if max(y+h for x,y,w,h in boxes.values())<374:
        return False
    if any(touches(boxes[a],boxes[b],6) for a,b in ("TS","SA","TA")):
        return False
    return True


def code(boxes, form, s):
    # Robust to recolouring, swapping nav/typographic ornament, or small jitter.
    m,t,a,z = (boxes[k] for k in "MTAS")
    def rel(p,q):
        if p[1]+p[3]<=q[1]:
            return "up"
        if p[1]>=q[1]+q[3]:
            return "down"
        if p[0]+p[2]<=q[0]:
            return "left"
        if p[0]>=q[0]+q[2]:
            return "right"
        return "over" if p[1]+p[3]/2<q[1]+q[3]/2 else "under"
    return (form,rel(t,m),rel(a,m),rel(z,m),rel(a,t),rel(z,t),rel(a,z),
            "wide" if a[2]>=260 else "left" if a[0]+a[2]/2<145 else
            "right" if a[0]+a[2]/2>215 else "center")


def layout(rng,row,s,form):
    boxes = _stack(rng,row,s,form)
    if not geometry_ok(row,s,boxes,form):
        return
    tabs = row[10].split("|")
    nav_w = (360-2*s["inset"])//len(tabs)
    if s["display"]!="icons" and max(width(t,s["tabSize"]) for t in tabs)+6>nav_w:
        return
    bar_h = max(48,s["tabSize"]+46) if s["display"]=="both" else 50
    # Establish the reading edge on the actual content boxes. Do not
    # right-align an entire long paragraph because its numeral is on the right.
    t,z,a=boxes["T"],boxes["S"],boxes["A"]
    if form=="medallion" and rng.random()<.74:
        s["align"]="center"
    elif form=="overlay" or (s["align"]=="right" and width(row[7],s["heading"])>190):
        s["align"]="left"
    elif form=="split" and t[2]<206:
        s["align"]="left" if t[0]<110 else "right"
    edge=s["align"]
    if abs(z[0]-t[0])>36 and abs(z[2]-t[2])>36:
        edge="left"
    if width(row[8],s["body"])>z[2]*.84:
        edge="left"
    s["bodyAlign"]=edge
    s["actionAlign"]=("wide" if a[2]>=260 else "left" if a[0]+a[2]/2<145 else
                      "right" if a[0]+a[2]/2>215 else "center")
    s["navHeight"]=bar_h
    s["tabWidth"]=nav_w
    s["tabCount"]=len(tabs)
    # Two or more separately accessible media tiles in grid studies.
    x,y,w,h=boxes["M"]
    cols,rows = rng.choice(((2,1),(2,2),(3,2))) if form=="grid" else (1,1)
    m=8
    tw,th=(w-(cols-1)*m)//cols,(h-(rows-1)*m)//rows
    s["tiles"]=[[x+c*(tw+m),y+r*(th+m),tw,th] for r in range(rows) for c in range(cols)]
    if min(tw,th)<64:
        return
    s["navSlots"]=[[s["inset"]+i*nav_w,0,nav_w,bar_h] for i in range(len(tabs))]
    return boxes


def attributes():
    from training.atelier_tones import resolve, validate
    out = []
    for raw in ensembles():
        d = {**raw, **resolve(raw)}
        if not validate(d):
            raise ValueError("contrast failed")
        d["L"] = light(d["bg"])
        d["accentL"] = light(d["accent"])
        out.append(d)
    return out


def reference_score(boxes,style):
    # Distance to a *set* of observed quantitative relationships, never a
    # pixel match. Missing actions in the reference have no impact.
    _,y,w,h=boxes["M"]
    _,ty,_,th=boxes["T"]
    values = (w,h,y+h/2,ty+th/2,style["heading"],style["weight"],style["body"],
              style["L"],style["accentL"],int(style["align"]=="center"),style["height"],
              style["radius"],style["label"],int(style["nav"]=="top"),
              int(style["display"]!="text"),style["inset"],style["navHeight"],style["tabSize"])
    scales=(120,150,166,170,28,180,5,45,40,2,24,22,6,2,2,24,22,6)
    return _dist(values,scales)


def _dist(values,scales):
    def distance(r):
        return sum(((a-b)/span)**2 for a,b,span in zip(values,r,scales) if b is not None)
    return min(map(distance,REFERENCE))


def compose_style(rng,styles):
    # Recombine typography, action, navigation and paint independently inside
    # one split. Keep ergonomic frame constraints and recompute all surfaces.
    from training.atelier_tones import resolve
    s=rng.choice(styles).copy()
    typography,action,menu=(rng.choice(styles) for _ in range(3))
    for keys,source in (("heading weight body align",typography),
                        ("button height label icon radius",action),
                        ("nav display bar active tabSize inset",menu)):
        for k in keys.split():
            s[k]=source[k]
    # Explore sizes independent of a single parent typeface. Bound the
    # hierarchy so text remains within the measured width after recombination.
    reference=rng.choice(REFERENCE)
    s["heading"]=max(25,min(60,round(.68*s["heading"]+.32*reference[4])+rng.randrange(-3,4)))
    s["weight"]=round(.55*s["weight"]+.45*reference[5])
    s["body"]=max(14,min(18,s["body"]+rng.choice((-1,0,0,1))))
    s["label"]=max(15,min(18,round((s["body"]+s["label"]+1)/2)))
    s["height"]=min(62,max(48,round((s["height"]+3.4*s["label"])/4)*2))
    s["radius"]=min(s["radius"],s["height"]//2)
    if s["display"]=="both":
        s["tabSize"]=min(13,s["tabSize"])
    s.update(resolve(s))
    return s


def assemble(row,styles,count=COUNT,occupied=None,epoch=""):
    """Search alternatives, reject incompatible elements, then diversify."""
    rng=random.Random("atelier-v1 / "+row[0]+epoch)
    task,medium,shot,light,form = row[1:6]
    # Subject and event are preserved. Presentation can change around them.
    candidates={}
    for _ in range(320):
        shape = form if rng.random()<.28 else rng.choice(FORMS)
        s = compose_style(rng,styles)
        boxes = layout(rng,row,s,shape)
        if not boxes:
            continue
        geom=tuple(tuple(boxes[k]) for k in "MTSA")
        if occupied is not None and geom in occupied:
            continue
        key = code(boxes,shape,s)
        quality = (-reference_score(boxes,s) + 1.4*(s["medium"]==medium)
                   + (s["tone"]==light) + .5*(shape==form))
        if key not in candidates or quality>candidates[key][0]:
            candidates[key]=(quality,boxes,s)
    if len({k[1:] for k in candidates})<count:
        raise ValueError(f"insufficient distinct compositions for {task} ({len(candidates)})")
    used=Counter()
    def score(key):
        q,_,s=candidates[key]
        return q-1.5*used[key[0]]-1.4*used[s["accent"]]-used[s["active"]]*.3
    for _ in range(count):
        key=max(candidates,key=score)
        quality,boxes,s=candidates[key]
        candidates={k:v for k,v in candidates.items() if k[1:]!=key[1:]}
        if occupied is not None:
            occupied.add(tuple(tuple(boxes[k]) for k in "MTSA"))
        used.update([key[0],s["accent"],s["active"]])
        yield {"brief":row[0],"task":task,"medium":medium,"shot":shot,"light":light,
               "form":key[0],"subject":row[6],"title":row[7],"status":row[8],
               "action":row[9],"tabs":row[10].split("|"),"style":s,
               "boxes":boxes,"signature":key,"selection":round(quality,4)}


def partition(rows, styles):
    # Train/validation/test can be divided by BOTH style ancestry and
    # product. Every control and colour donor of a scene is from one pool.
    random.Random(876).shuffle(styles)
    groups=sorted(r[0] for r in rows)
    random.Random(417).shuffle(groups)
    pools={g:i%8 for i,g in enumerate(groups)}
    return pools,styles


def split_digest(rows):
    pools,styles=partition(rows,list(ensembles()))
    assignments=[[[r for r in rows if pools[r[0]]==i],styles[i::8]] for i in range(8)]
    data=json.dumps([assignments,REFERENCE,COUNT],sort_keys=True,separators=(",",":"))
    return hashlib.sha256(data.encode()).hexdigest()


def build(rows, out=None, *, epoch="", training_only=False):
    pools,styles=partition(rows,attributes())
    digest=hashlib.sha256()
    records=[]
    occupied=set()
    for row in rows:
        group=pools[row[0]]
        if training_only and group==7:
            continue
        for item in assemble(row,styles[group::8],occupied=occupied,epoch=epoch):
            item["pool"]=group
            raw=json.dumps(item,separators=(",",":"),ensure_ascii=False,sort_keys=True)+"\n"
            digest.update(raw.encode("utf8"))
            if out:
                out.write(raw)
            records.append(item)
    return records,digest.hexdigest()
