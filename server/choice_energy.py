"""Compact non-linear compatibility signal. No example lookup or rendering."""
import json
import math
from pathlib import Path
from . import atelier_online as data

FIELDS="form nav display dark headline place action span align bodyAlign weight body button icon label height round bar active tabSize inset".split()
CONTEXT=FIELDS+"actionAlign bgTone buttonTone tabTone selectionTone".split()
OUT=Path(__file__).with_suffix(".json")


def load():
    if not OUT.exists():
        return None
    net=json.loads(OUT.read_bytes())
    return net if net["base"]==data.BASE and net["fields"] in (FIELDS,CONTEXT) and net["validated"] else None


NET=load()


def merit(profile, likelihood):
    """Compatibility within one set of observations, never a human quality rating."""
    if NET is None:
        return 0.
    graph=sum(math.log(max(1e-8,likelihood(k,profile)[data.VALUES[k].index(profile[k])]))
              for k in FIELDS)
    return NET["alpha"]*graph+NET["beta"]*score(profile)


def score(profile,net=None):
    weights=net or NET
    if weights is None:
        return 0.
    h=weights["bias"][:]
    for k in weights["fields"]:
        if profile[k] not in data.VALUES[k]:
            continue
        delta=weights["input"][k][data.VALUES[k].index(profile[k])]
        h=[v+x for v,x in zip(h,delta)]
    return sum(v*max(x,0.) for v,x in zip(weights["output"],h))


def coverage(rows,distance):
    """For each prefix preserve the closest pair and three kinds of variation."""
    buttons,menus,types=set(),set(),set()
    closest=math.inf
    for i,p in enumerate(rows):
        for j in range(i):
            closest=min(closest,distance(p,rows[j]))
        buttons.add((p["button"],p["icon"],p["actionAlign"]))
        menus.add((p["bar"],p["active"],p["display"],p["nav"]))
        types.add((p["align"],p["bodyAlign"],p["weight"],p["headline"]))
        if i:
            yield closest,len(buttons),len(menus),len(types)


def refine(rows,alternatives,likelihood,distance):
    """An improvement is ineligible if any earlier deck size loses variety."""
    guard=list(coverage(rows,distance))
    for i,proposals in enumerate(alternatives):
        original=rows[i]
        for choice in sorted(proposals,key=lambda x:merit(x,likelihood),reverse=True):
            if choice is original:
                rows[i]=original
                break
            rows[i]=choice
            comparison=coverage(rows,distance)
            if all(a>=b for current,minimum in zip(comparison,guard)
                   for a,b in zip(current,minimum)):
                break
        else:
            rows[i]=original
