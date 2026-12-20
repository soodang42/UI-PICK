"""Vary only repetitive menu sketches, before generation and user editing."""
import json
import random
import re
from collections import Counter
from pathlib import Path

MODEL = json.loads(Path(__file__).with_suffix(".json").read_text(encoding="utf8"))
FIXED = re.compile(
    r"탭(?!댄스)|메뉴|내비|네비|하단\s*바|상단\s*바|바텀|플로팅|고정 바|기호만|아이콘만|"
    r"같은 (?:배치|구성|레이아웃)|\b(?:nav(?:igation)?|menus?|tabs?|tabbar|dock|toolbar|sidebar|bottom bar)\b",re.I)


def _sample(sketch, rng, flags=()):
    observed = (*sketch.focus[2:],sketch.typeBox[2],*flags)
    z, output = [], []
    for i,(mu,row) in enumerate(zip(MODEL["mean"],MODEL["lower"])):
        center = mu+sum(a*b for a,b in zip(row,z))
        value = ((max(0,min(540,observed[i]))-center)/row[i] if i<len(observed)
                 else rng.gauss(0,.8))
        z.append(max(-2,min(2,value)))
        output.append(center+row[i]*z[-1])
    return output[3:]


def refine(req,plan):
    drafts, tabs = plan.sketches, plan.tabs
    if not drafts or not tabs or len(tabs)<2 or FIXED.search(req.text):
        return
    # A deliberately mixed strip has separate per-tab semantics. Do not
    # override a planner that used more than one display format per row.
    if sum(len(set(d.display))>1 for d in drafts)>=4:
        return
    # Treat label+icon variants as one family when most of a deck has the
    # same placement. A deliberate, already varied menu remains unchanged.
    family = Counter((bool(s.bar[0]),any(d!=0 for d in s.display)) for s in drafts)
    if max(family.values()) < 6:
        return
    rng = random.Random(req.text)
    scores = [_sample(s,rng) for s in drafts]
    # Match the learned proportions, ranking by affinity rather than a fixed
    # slot. Keep text visible even when the references used icons alone.
    def choose(column,available):
        # Shrink predicted frequency towards sample prevalence so a single
        # unusual brief can vary the mix without collapsing it again.
        predicted = sum(s[column]>=.5 for s in scores)
        count = round(.65*len(drafts)*MODEL["mean"][3+column]+.35*predicted)
        count = max(1,min(5,len(available)-1,count))
        return set(sorted(available,key=lambda i:-scores[i][column])[:count])
    tops = choose(0,range(len(drafts)))
    icons = choose(1,[i for i in range(len(drafts)) if i not in tops])
    for i,draft in enumerate(drafts):
        if len(set(draft.display))>1:
            continue
        flags = (int(i in tops),int(i in icons))
        _,_,height,inset,bottom,radius = (round(v) for v in _sample(draft,rng,flags))
        inset = max(0,min(24,inset))
        if inset < 4:
            inset = 0
        short = max(len(tab.label) for tab in tabs)*13+42 <= (360-2*inset)/len(tabs)
        # Inline requires room for both icon and label. Stacked controls need
        # sufficient height. Never invent a raised or selected action.
        display = (3 if short and height < 57 else 2) if i in icons else 0
        height = min(72,max(58 if display==2 else 48,height))
        bottom = max(0,min(14,bottom)) if inset and i not in tops else 0
        radius = max(0,min(height//2,radius)) if inset else 0
        draft.bar = [flags[0],height,inset,bottom,radius,*draft.bar[5:]]
        draft.display = [display]*len(tabs)
