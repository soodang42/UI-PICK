"""Offline diagnostics on paired API runs. Do not infer beauty from geometry."""
from itertools import combinations
import json
from pathlib import Path
from statistics import median
import sys


def stats(variants):
    centers=[]
    widths=[]
    positions=[]
    for v in variants:
        planes=[b["plane"] for b in v["pages"][0]["blocks"] if b["items"]
                and b["plane"]["size"]>0 and b["plane"]["fill"]!="none" and b["plane"]["h"]>=36]
        if not planes:
            continue
        # The first filled action is an observable proxy, not an assertion
        # about the most important action. A clickable illustration may precede it.
        action=min(planes,key=lambda p:p["y"])
        centers.append(action["y"]+action["h"]/2)
        widths.append(action["w"])
        positions.append((action["x"]+action["w"]/2,centers[-1],action["w"]))
    distances=[sum((x-y)**2 for x,y in zip(a,b))**.5 for a,b in combinations(positions,2)]
    return dict(homes=len(variants),withAction=len(centers),
                rowsFilled=len({int(y//135) for y in centers if 0<=y<540}),
                belowFold=sum(y>=540 for y in centers),
                longButtons=sum(w>=270 for w in widths),
                medianActionDistance=round(median(distances),1) if distances else None)


if __name__=="__main__":
    pair=[json.loads(Path(f).read_text(encoding="utf8")) for f in sys.argv[1:]]
    if len(pair)!=2 or pair[0]["idea"]!=pair[1]["idea"] or pair[0]["plan"]!=pair[1]["plan"]:
        raise ValueError("Supply two runs with the same brief and plan.")
    for x in pair:
        print(stats(x["variants"]))
