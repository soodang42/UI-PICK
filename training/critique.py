"""Learn which reported visual problems coincide with lower scores by other raters."""
import ast
from collections import Counter, defaultdict
import csv
from hashlib import sha256
import json
from pathlib import Path
import re

import numpy as np
from scipy.stats import spearmanr
from sklearn.linear_model import Ridge
from sklearn.model_selection import GroupKFold

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / ".local/aesthetics/uicrit_public.csv"
# Themes and matching rules are authored. Only weights are learned.
TERMS = {
    "color": r"\bcolou?r(?:ful|s|ing)?\b|palette|hue|vibran|saturat",
    "contrast": r"contrast|legib|readab|hard to read|difficult to read",
    "type": r"typograph|font|typeface|text style|text weight|letter spacing",
    "focus": r"hierarch|dominant|attention|emphasi|focus|focal|prominen|highlight|stand out",
    "art": r"photo|illustrat|imagery|\bimages?\b|pixelated|blurr|distort|graphic|resolution|aspect ratio",
    "identity": r"brand|logo|personality|outdated|modern|professional",
    "symbol": r"icons?|symbols?|pictogram",
    "density": r"clutter|too many|overload|overwhelm|crowd|dense|distract|busy|too much information",
    "composition": r"balance|align|layout|group|whitespace|white space|visual structure",
    "surface": r"consisten|cohesi|uniform|styles?|shadow|border|rounded|corner",
}
MATCH = [re.compile(s,re.I) for s in TERMS.values()]


# A separate task uses the component being critiqued to predict which visual
# topics the author raised. Do not use a topic keyword as the component signal.
COMPONENTS={
    "button": r"\bbuttons?\b|call.to.action|\bCTA\b",
    "navigation": r"\btabs?\b|navigation|bottom bar|app bar|menu bar",
    "headline": r"heading|headline|title|header",
    "list": r"\brows?\b|\blists?\b|\btable\b|\bcards?\b|list item",
    "field": r"input|search|textfield|text field|form field|placeholder|drop.?down",
    "photo": r"thumbnails?|avatar|banners?|carousel|gallery|profile picture|hero",
    "panel": r"dialog|pop.?up|sheet|modal|overlay",
    "selection": r"toggle|checkbox|radio button|switch|check box",
}
COMP_MATCH = [re.compile(s,re.I) for s in COMPONENTS.values()]


def features():
    screens = defaultdict(list)
    comments=[]
    counts = Counter()
    with DATA.open(encoding="utf-8-sig",newline="") as f:
        for r in csv.DictReader(f):
            counts["ratings"]+=1
            notes = ast.literal_eval(r["comments"])
            source = ast.literal_eval(r["comments_source"])
            kept = []
            if len(notes)==len(source):
                kept = [t for t,s in zip(notes,source) if s=="human" and isinstance(t,str)]
            else:
                counts["unmatched_rows"]+=1
            counts["human_comments"]+=len(kept)
            for note in kept:
                topics=[float(bool(rx.search(note))) for rx in MATCH]
                targets=[int(bool(rx.search(note))) for rx in COMP_MATCH]
                if any(targets):
                    comments.append((r["rico_id"],targets,topics))
            # One vote per theme per author, regardless of verbosity.
            vector = [float(any(rx.search(t) for t in kept)) for rx in MATCH] if kept else None
            screens[r["rico_id"]].append((vector,float(r["aesthetics_rating"])))
    counts["screens"]=len(screens)
    pairs = []
    for uid, rows in sorted(screens.items()):
        if len(rows)<2:
            continue
        for i,(x,_) in enumerate(rows):
            if x is None:
                continue
            others = [y for j,(_,y) in enumerate(rows) if i!=j]
            pairs.append((uid,x,np.mean(others)))
    ids,x,y = zip(*pairs)
    return np.array(ids), np.array(x), np.array(y),dict(counts),comments


def fit(x,y,ids,alpha):
    groups=Counter(ids)
    return Ridge(alpha=alpha).fit(x,y,sample_weight=[1/groups[i] for i in ids])


def stats(ids,y,pred,baseline):
    weights = np.unique(ids,return_counts=True,return_inverse=True)
    w=1/weights[2][weights[1].ravel()]
    mse = lambda p:round(float(np.average((y-p)**2,weights=w)),6)
    return dict(screens=len(set(ids)),rows=len(y), mse=mse(pred),mean_mse=mse(baseline),
                spearman=round(float(spearmanr(y,pred).statistic),5))


def train():
    ids,x,y,counts,comments=features()
    test = np.array([int(sha256(("critique:"+i).encode()).hexdigest(),16)%5==0 for i in ids])
    group,u,v = ids[~test],x[~test],y[~test]
    preds = {}
    baseline=np.zeros_like(v)
    for alpha in (5,20,80,320):
        oof = np.zeros_like(v)
        for a,b in GroupKFold(5).split(u,v,group):
            oof[b] = fit(u[a],v[a],group[a],alpha).predict(u[b])
            baseline[b]=fit(u[a]*0,v[a],group[a],alpha).intercept_
        preds[alpha]=stats(group,v,oof,baseline)
    alpha=min(preds,key=lambda a:preds[a]["mse"])
    model=fit(u,v,group,alpha)
    prior=fit(u*0,v,group,alpha).intercept_
    held=stats(ids[test],y[test],model.predict(x[test]),prior)
    result=dict(source=sha256(DATA.read_bytes()).hexdigest(),counts=counts,
                alpha=alpha,cv=preds[alpha],heldout=held,mean=round(float(prior),6),
                bias=round(float(model.intercept_),6),
                weights=dict(zip(TERMS,model.coef_.round(6).tolist())))
    cid, targets, themes=map(np.asarray,zip(*comments))
    check=np.isin(cid,ids[test])
    # Beta-binomial shrinkage with 24 prior examples per component.
    x0,y0=targets[~check],themes[~check]
    means=y0.mean(axis=0)
    occ=x0.sum(axis=0)
    probability=(x0.T@y0+24*means)/(occ[:,None]+24)
    pred=targets[check]@probability/targets[check].sum(axis=1)[:,None]
    def brier(values):
        return round(float(np.square(values-themes[check]).mean()),7)
    result["review"]=dict(train=len(y0),heldout=len(pred),base_brier=brier(means),brier=brier(pred),
        topics=list(TERMS),prior=means.round(5).tolist(),
        rates=dict(zip(COMPONENTS,probability.round(5).tolist())),
        samples=dict(zip(COMPONENTS,occ.tolist())))
    (ROOT/"server/critique.json").write_text(json.dumps(result,indent=2)+"\n",encoding="utf8")
    print({k:v for k,v in result["review"].items() if k!="rates"})


if __name__=="__main__":
    train()
