"""Vary only repetitive menu sketches, before generation and user editing."""
import json
import math
import random
import re
from collections import Counter
from functools import lru_cache
from hashlib import sha256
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


def baseline(req,plan):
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
    for i,row in enumerate(_draw(drafts,tabs,req.text)):
        if row is not None:
            _apply(drafts[i],row,len(tabs))
    return True


def _apply(draft,row,n):
    draft.bar = [*row[:5],*draft.bar[5:]]
    draft.display = [row[-1]]*n


def _draw(drafts,tabs,seed):
    rng = random.Random(seed)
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
            yield None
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
        yield flags[0],height,inset,bottom,radius,display


@lru_cache(maxsize=1)
def _weights():
    try:
        path = Path(__file__)
        base = path.with_suffix(".json").read_text(encoding="utf8")
        data = json.loads(path.with_name("menu_distance.json").read_bytes())
        weights = data["weights"]
        if (data["version"] == 1 and data["approved"] is True
                and data["source"] == sha256(base.encode("utf8")).hexdigest()
                and len(weights) == 26 and 0 < sum(weights) < 4
                and all(type(t) in (float,int) and 0 <= t <= 2 and math.isfinite(t) for t in weights)):
            return tuple(weights)
    except (KeyError, TypeError, OverflowError, ValueError, OSError):
        pass
    return None


def _more_copies(rows, selected):
    def pairs(items):
        return sum(n*(n-1)//2 for n in Counter(items).values())
    return any(pairs(selected[:n]) > pairs(rows[:n]) for n in (3,6,9))


def refine_collection(req, plan):
    """Leave a designer's bespoke bars alone while treating identical siblings.

    The original all-or-none gate keeps legacy saved studies unchanged. For
    new folios a special menu should not lock eight other options in place.
    """
    drafts, tabs = plan.sketches, plan.tabs
    if (not drafts or len(drafts) != 9 or not tabs or len(tabs) < 2
            or FIXED.search(req.text) or req.tasteHints or req.continuity):
        return
    def family(s):
        return (int(bool(s.bar[0])), s.display[0])
    plain = [i for i, s in enumerate(drafts) if not s.bar[6] and len(set(s.display)) == 1]
    freq = Counter(family(drafts[i]) for i in plain)
    if max(freq.values(), default=0) < 5:
        return
    dominant = freq.most_common(1)[0][0]
    seen = set()
    options = [list(_draw(drafts, tabs, req.text + str(j))) for j in range(6)]
    for i, draft in enumerate(drafts):
        current = family(draft)
        if (i in plain and current == dominant and freq[current] > 3 and current in seen):
            candidates = [rows[i] for rows in options if rows[i] is not None]
            def cost(row):
                kind = (row[0], row[-1])
                return (kind in seen, freq[kind])
            if candidates:
                best = min(candidates, key=cost)
                if cost(best)[1] < freq[current] - 1:
                    freq[current] -= 1
                    _apply(draft, best, len(tabs))
                    freq[family(draft)] += 1
        seen.add(family(draft))
        if (i + 1) % 3 == 0:
            seen.clear()


def refine(req,plan):
    drafts,tabs = plan.sketches,plan.tabs
    if not drafts or not tabs or getattr(req,"surface","app") not in ("app","both"):
        return
    if getattr(req,"continuity","") or getattr(req,"tasteHints",None):
        return
    # A raised action, symbols-only tabs or per-destination styling are
    # intentional. Leave their relationship with the original sketch intact.
    if any(d.bar[6] or 1 in d.display or len(set(d.display))!=1 for d in drafts):
        return
    if not baseline(req,plan):
        return
    if len(drafts)!=9 or len(tabs) not in (3,4):
        return
    labels = [tab.label for tab in tabs]
    if any(not s.strip() or len(s)>5 for s in labels):
        return
    weights = _weights()
    if weights is None:
        return
    # These two portable inference modules only depend on the standard library.
    # Allow a server-only installation to keep using the original sampler.
    try:
        from training import strip_rank
    except ImportError:
        return
    rows = [(*d.bar[:5], d.display[0]) for d in drafts]
    candidates = [list(_draw(drafts,tabs,f"{req.text} | {j}"))
                  for j in range(1,strip_rank.SAMPLES+1)]
    selected = strip_rank.rank(rows,candidates,labels,weights)
    if _more_copies(rows,selected):
        return
    for draft,row in zip(drafts,selected,strict=True):
        _apply(draft,row,len(labels))
