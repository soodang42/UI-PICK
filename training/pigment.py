"""Estimate how professional illustrators vary hue toward the shaded stop."""
import json
import re
from pathlib import Path
from xml.etree import ElementTree as ET
import numpy as np
from vector_lighting import sources, REV, DIGEST

OUT=Path(__file__).resolve().parents[1]/"src/composed/pigment.json"


def rgb(s):
    return np.array(list(bytes.fromhex(s[1:])),float)/255


def collect(raw):
    if b"<!" in raw.upper():
        raise ValueError("DTD unsupported")
    elements=ET.fromstring(raw)
    pairs=set()
    for item in elements.iter():
        if not item.tag.endswith("linearGradient"):
            continue
        stops=[s for s in item if s.tag.endswith("stop")]
        if len(stops)<2 or any(float(s.get("stop-opacity","1"))<.98 for s in stops):
            continue
        a,b=[s.get("stop-color","").lower() for s in [stops[0],stops[-1]]]
        if not all(re.fullmatch(r"#[0-9a-f]{6}",s) for s in (a,b)):
            continue
        difference=(rgb(a)-rgb(b))@np.array([.2126,.7152,.0722])
        if .06<abs(difference)<.56:
            pairs.add((a,b) if difference>0 else (b,a))
    return sorted(pairs)


def basis(v):
    r,g,b=v.T
    return np.column_stack([np.ones(len(r)),r,g,b,r*g,r*b,g*b,r*r,g*g,b*b])


def train():
    samples=[collect(data) for data in sources(False)]
    # No identical endpoint pair crosses the partition.
    seen={pair for icon in samples[:220] for pair in icon}
    valid=[[p for p in icon if p not in seen] for icon in samples[220:]]
    def rows(icons):
        rows=[(rgb(a),rgb(b),1/len(icon),i) for i,icon in enumerate(icons) for a,b in icon]
        return tuple(map(np.array,zip(*rows)))
    x,y,w,_=rows(samples[:220])
    # Fit a common intensity multiplier to the training data, then learn the
    # hue-specific residual separately. Do not use identity, paths or labels.
    scale=(x*y*w[:,None]).sum()/(x*x*w[:,None]).sum()
    A=basis(x)
    B=A.T*w
    coef=np.linalg.solve(B@A+np.diag([.01]+[.7]*9),B@(y-scale*x))
    X,Y,W,I=rows(valid)
    # Match the browser's greyscale guard when scoring the learned colour.
    chroma=np.minimum(1,9*np.ptp(X,axis=1))[:,None]
    pred=np.clip(scale*X+chroma*(basis(X)@coef),0,1)
    errors=np.stack([((scale*X-Y)**2).mean(1),((pred-Y)**2).mean(1)]).T
    grouped=np.array([errors[I==i].mean(0) for i in sorted(set(I))])
    base,after=np.sqrt(grouped.mean(0))
    gains=grouped[:,0]-grouped[:,1]
    confidence=np.quantile(np.random.default_rng(170).choice(gains,(5000,len(gains))).mean(1),[.025,.975])
    return dict(revision=REV,digest=DIGEST,train=len(x),heldout=len(X),testIcons=len(gains),
                baseline=round(float(base),7),rmse=round(float(after),7),interval=confidence.round(8).tolist(),
                enabled=bool(len(gains)>=65 and after<base*.97 and confidence[0]>0),
                scale=round(float(scale),7),residual=coef.round(7).tolist())


if __name__=='__main__':
    result=train()
    print({k:v for k,v in result.items() if k!="residual"})
    OUT.write_text(json.dumps(result,allow_nan=False,indent=2)+"\n",encoding="utf8")
