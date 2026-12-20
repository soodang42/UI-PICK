"""Numerical daily refinements. Only probability rows may cross the boundary."""
from functools import lru_cache
import json
import math
from pathlib import Path
import re

MODEL=json.loads(Path(__file__).with_name("atelier.json").read_text(encoding="utf8"))
VALUES=MODEL["values"]
BASE=MODEL["sources"]["base"]
# Stable categorical indices. Runtime strings, instructions, field names,
# allowed values and graph structure can only come from the repository.
ROWS=[(k,str(c)) for k,(parents,prior,tables) in MODEL["model"].items()
      if tables for c in sorted(tables[-1],key=int)]
INDEX={key:i for i,key in enumerate(ROWS)}
SCALE=10000


def quantize(values):
    norm=sum(values)
    out=[max(1,round(SCALE*v/norm)) for v in values]
    out[out.index(max(out))]+=SCALE-sum(out)
    return out


INITIAL=[quantize(MODEL["model"][k][2][-1][c]) for k,c in ROWS]


@lru_cache(maxsize=1)
def benchmark():
    bundle=json.loads(Path(__file__).with_name("atelier_bench.json").read_text(encoding="utf8"))
    if bundle["base"]!=BASE or len(bundle["counts"])!=len(ROWS):
        raise ValueError("Unmatched calibration corpus")
    return bundle


@lru_cache(maxsize=1)
def supported():
    bench=benchmark()
    included={k for keys in bench["groups"].values() for k in keys}
    return tuple(k in included and sum(row)>0
                 for (k,_),row in zip(ROWS,bench["counts"],strict=True))


def valid(packet):
    if (type(packet) is not dict or set(packet)!={"base","run","rows"} or
            packet["base"]!=BASE or type(packet["run"]) is not str or
            not re.fullmatch("[1-9][0-9]{0,17}",packet["run"])):
        return False
    rows=packet["rows"]
    if type(rows) is not list or len(rows)!=len(INITIAL):
        return False
    for line,anchor,verified in zip(rows,INITIAL,supported(),strict=True):
        if (not verified and line!=anchor) or (type(line) is not list or len(line)!=len(anchor)
                or any(type(v) is not int or v<1 or v>SCALE for v in line)
                or sum(line)!=SCALE or sum(abs(v-u) for v,u in zip(line,anchor))>4000):
            return False
    return True


def losses(rows):
    bench=benchmark()
    result={}
    for group,names in bench["groups"].items():
        error=0.
        count=0
        for (k,_),predicted,targets in zip(ROWS,rows,bench["counts"],strict=True):
            if k in names:
                error-=sum(n*math.log(p/SCALE) for p,n in zip(predicted,targets,strict=True))
                count+=sum(targets)
        result[group]=error/max(count,1)
    return result


def improved(previous,packet):
    if not valid(packet) or (previous and packet["run"]==previous["run"]):
        return False
    old=losses(previous["rows"] if previous else INITIAL)
    new=losses(packet["rows"])
    return (all(new[k]<=old[k]+1e-9 for k in new)
            and sum(old.values())-sum(new.values())>1e-5)
