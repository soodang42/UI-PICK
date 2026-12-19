"""Estimate continuous graphic lighting axes from finished work. No source images are shipped."""
from hashlib import sha256
from io import BytesIO
import json
from pathlib import Path
import re
import urllib.request

import numpy as np
from PIL import Image
import pyarrow.parquet as pq


ROOT = Path(__file__).resolve().parents[1]
REVISION = "b2746943dbdaab5b819312be3b315c3d6973298c"
SOURCE = "contralabs/creative-ad-design-dataset"
HASH = "cf7e451823a314543703e75270fe5ee750d969f5c7409d3b708a2464618d881e"
PATH = ROOT / ".local/brand_art/data.parquet"
TARGET = ROOT / "server/brand_light.json"
FIELDS = ("light","contrast","chroma","hueFocus","colorFocus","detailFocus","silhouette","vertical")
DIM = 2


def load(download=False):
    if download and not PATH.exists():
        url = f"https://huggingface.co/datasets/{SOURCE}/resolve/{REVISION}/data.parquet"
        with urllib.request.urlopen(url,timeout=80) as remote:
            content = remote.read(126082757)
        if sha256(content).hexdigest() != HASH:
            raise ValueError("Unexpected archive")
        PATH.parent.mkdir(exist_ok=True,parents=True)
        PATH.write_bytes(content)
    if sha256(PATH.read_bytes()).hexdigest() != HASH:
        raise ValueError("Unexpected data")
    return pq.read_table(PATH,columns=["brand","ad_creative","personality"]).to_pylist()


def features(data):
    with Image.open(BytesIO(data)) as im:
        if max(im.size)>4600 or min(im.size)<540:
            raise ValueError("Unexpected image size")
        im=im.convert("RGBA")
        white=Image.new("RGBA", im.size, "white")
        white.alpha_composite(im)
        rgb=np.asarray(white.convert("RGB").resize((192,192), Image.Resampling.LANCZOS),float)/255
    linear = np.where(rgb <= .04045, rgb/12.92, ((rgb+.055)/1.055)**2.4)
    lms=np.cbrt(linear@np.array([[.4122214708,.5363325363,.0514459929],
                                 [.2119034982,.6806995451,.1073969566],
                                 [.0883024619,.2817188376,.6299787005]]).T)
    l,a,b=np.moveaxis(lms@np.array([[.2104542553,.793617785,-.0040720468],
                                     [1.9779984951,-2.428592205,.4505937099],
                                     [.0259040371,.7827717662,-.808675766]]).T,-1,0)
    color=np.hypot(a,b)
    def zone(x):
        return x.reshape(8,24,8,24).mean(axis=(1,3))
    def focus(x):
        return 1-x.mean()**2/max(1e-9,(x*x).mean())
    edge=np.hypot(*np.gradient(l))
    return [l.mean(),l.std(),color.mean(),np.hypot(a.mean(),b.mean())/max(1e-6,color.mean()),
            focus(zone(color)),focus(zone(edge)),zone(l).std()/max(l.std(),1e-6),
            (l[96:].mean()-l[:96].mean())]


def fit(x):
    center=x.mean(axis=0)
    spread=np.maximum(x.std(axis=0),.0001)
    _,_,vectors=np.linalg.svd((x-center)/spread,full_matrices=False)
    axes=vectors[:DIM].copy()
    for v in axes:
        if v[np.argmax(abs(v))]<0:
            v*=-1
    return center,spread,axes


def evaluate(x,groups):
    # Reconstruct unseen measurements from two coordinates, compare with isotropic
    # projection retaining 2/8 variance in expectation, not a preference test.
    base,loss=[],[]
    for key in sorted(set(groups)):
        keep=np.array([g!=key for g in groups])
        center,spread,axes=fit(x[keep])
        z=(x[~keep]-center)/spread
        base.append(np.mean(z**2))
        loss.append(np.mean((z-(z@axes.T)@axes)**2))
    base,loss=map(np.asarray,(base,loss))
    indices=np.random.default_rng(126).integers(len(base),size=(5000,len(base)))
    gains=1-loss[indices].mean(axis=1)/base[indices].mean(axis=1)
    gain=1-loss.mean()/base.mean()
    lower,upper=np.quantile(gains,[.025,.975])
    return dict(groups=len(base),explained=round(float(gain),6),
                interval=[round(float(lower),6),round(float(upper),6)],
                accepted=bool(lower>DIM/x.shape[1] and gain>.35 and len(base)>=25))


def train(rows):
    if len(set(row["brand"] for row in rows))!=35:
        raise ValueError("Expected 35 distinct brands")
    x=np.asarray([features(row["ad_creative"]["bytes"]) for row in rows])
    groups=[tuple(sorted(re.findall("[a-z]+",row["personality"].lower()))) for row in rows]
    audit=evaluate(x,groups)
    mu,sigma,axes=fit(x)
    z=(x-mu)/sigma
    return dict(version=1, sha256=HASH, fields=FIELDS, count=len(rows), validation=audit,
                center=mu.round(7).tolist(),scale=sigma.round(7).tolist(),
                limits=np.quantile(z,[.1,.9],axis=0).round(7).tolist(),
                axes=axes.round(7).tolist(),radii=np.std(z@axes.T,axis=0).round(7).tolist())


if __name__=="__main__":
    import sys
    model=train(load("--fetch" in sys.argv))
    print(model["validation"])
    TARGET.write_text(json.dumps(model,indent=2,allow_nan=False)+"\n",encoding="utf8")
