"""Learn where designers shade filled vector shapes. Static data only, no SVG rendering."""
import argparse
from concurrent.futures import ThreadPoolExecutor
from hashlib import sha256
from http.client import HTTPSConnection
import json
from pathlib import Path
import re
from threading import local
from time import sleep
from xml.etree import ElementTree as XML

import numpy as np

ROOT = Path(__file__).resolve().parents[1]
FOLDER = ROOT / ".local/vector_lighting"
OUT = ROOT / "src/composed/vector-lighting.json"
REPO = "microsoft/fluentui-emoji"
REV = "1ffb34c752ecf5d402f04cfb4b392c77f57c54bc"
LICENSE = "c2cfccb812fe482101a8f04597dfc5a9991a6b2748266c47ac91b6a5aae15383"
MANIFEST = "b640a3f59af51a5415dcd43cf9f151e1830a21b6090fe059d049c0a6561c774c"
DIGEST = "09aae4a9781ccd9907e31ab82848057c0d0ae67ad189e65363de0ea96ac70482"
PATTERN = r"assets/[A-Za-z]{3,30}/Color/[a-z0-9_]+_color\.svg"
BASE = f"/{REPO}/{REV}/"
THREAD = local()


def get(path,limit,api=False):
    host = "api.github.com" if api else "raw.githubusercontent.com"
    for attempt in range(2):
        client = getattr(THREAD,"connection",None)
        if client is None or client.host!=host:
            if client is not None:
                client.close()
            client = THREAD.connection = HTTPSConnection(host,timeout=20)
        try:
            client.request("GET",path,headers={"User-Agent":"UI-PICK-vector-study/1"})
            with client.getresponse() as res:
                if res.status!=200:
                    raise ValueError(f"HTTP {res.status}")
                data = res.read(limit+1)
                if len(data)>limit:
                    raise ValueError("Excess data")
            return data
        except OSError:
            client.close()
            THREAD.connection=None
            if attempt:
                raise
            sleep(1)


def sources(fetch):
    tree = FOLDER/"tree.json"
    license_file=FOLDER/"LICENSE"
    if fetch:
        FOLDER.mkdir(parents=True,exist_ok=True)
        license_file.write_bytes(get(BASE+"LICENSE",8192))
        data=json.loads(get(f"/repos/{REPO}/git/trees/{REV}?recursive=1",16000000,True))
        if data.get("truncated") is not False:
            raise ValueError("Truncated manifest")
        items=[[r["path"],r["size"],r["sha"]] for r in data["tree"] if r["type"]=="blob"]
        tree.write_text(json.dumps({"rev":REV,"rows":items}),encoding="utf8")
    if sha256(license_file.read_bytes()).hexdigest()!=LICENSE:
        raise ValueError("Wrong license")
    rows=json.loads(tree.read_bytes())["rows"]
    pool=[r for r in rows if re.fullmatch(PATTERN,r[0]) and 0<r[1]<=80000]
    sample=sorted(pool,key=lambda r:sha256(r[0].encode()).digest())[:340]
    if sha256(json.dumps(sample,separators=(",",":")).encode()).hexdigest()!=MANIFEST:
        raise ValueError("Wrong sample")
    def materialize(row):
        path,size,sha=row
        target=FOLDER/(sha+".svg")
        if not target.is_file() and fetch:
            raw=get(BASE+path,size)
            if len(raw)!=size:
                raise ValueError("Wrong size")
            target.write_bytes(raw)
        if target.stat().st_size!=size:
            raise ValueError("Wrong saved size")
        return target.read_bytes()
    with ThreadPoolExecutor(max_workers=4) as workers:
        data=list(workers.map(materialize,sample))
    hashes=[sha256(item).digest() for item in data]
    if sha256(b"".join(hashes)).hexdigest()!=DIGEST or len(set(hashes))!=len(sample):
        raise ValueError("Unexpected or duplicate icon data")
    return data


def bounds(path,w,h):
    # Use the coordinate hull (including control points), as in the renderer.
    if not re.fullmatch(r"[MLCQHVZ0-9.,\s+-]+",path):
        return None
    xs,ys=[],[]
    for cmd,args in re.findall(r"([MLCQHVZ])([^MLCQHVZ]*)",path):
        values=[float(n) for n in re.findall(r"[+-]?(?:\d*\.\d+|\d+)",args)]
        if cmd=="H":
            xs.extend(values)
        elif cmd=="V":
            ys.extend(values)
        else:
            xs.extend(values[::2])
            ys.extend(values[1::2])
    if not xs or not ys:
        return None
    return min(1,(max(xs)-min(xs))/w),min(1,(max(ys)-min(ys))/h)


def shapes(raw):
    if b"<!" in raw.upper():
        raise ValueError("Unexpected XML declaration")
    root=XML.fromstring(raw)
    _,_,w,h=map(float,root.attrib["viewBox"].split())
    gradients={f"url(#{el.get('id')})" for el in root.iter()
               if el.tag.split("}")[-1] in ("linearGradient","radialGradient")}
    paths={}
    def walk(node):
        if "transform" in node.attrib:
            return
        kind=node.tag.split("}")[-1]
        if kind in ("svg","g"):
            for child in node:
                walk(child)
        if kind!="path":
            return
        d=node.get("d","")
        fill=node.get("fill","")
        gradient=fill in gradients
        if not gradient and not re.fullmatch("#[0-9A-Fa-f]{6}",fill):
            return
        extent=bounds(d,w,h)
        if extent and min(extent)>0:
            # A repeated path can add a soft gradient over a flat coat.
            paths[d]=(extent,int(gradient)+(paths[d][1] if d in paths else 0))
    walk(root)
    return [(x,y,i/max(1,len(paths)-1),int(target>=2)) for i,((x,y),target) in enumerate(paths.values())]


def features(rows):
    x,y,z,_=np.array(rows,dtype=float).T
    return np.array([np.log1p(100*x*y),np.minimum(x,y)/(np.maximum(x,y)+.01),z,z*z]).T


def arrays(icons):
    rows=[row for icon in icons for row in icon]
    # Each icon contributes equally, independent of the number of its paths.
    weights=np.array([1/len(icon) for icon in icons for _ in icon])
    return features(rows),np.array(rows)[:,3],weights


def fit(icons):
    x,y,w=arrays(icons)
    mu=np.average(x,weights=w,axis=0)
    sigma=np.sqrt(np.average((x-mu)**2,weights=w,axis=0)).clip(min=.01)
    a=np.column_stack([np.ones(len(x)),(x-mu)/sigma])
    coef=np.zeros(a.shape[1])
    penalty=np.diag([0,1,1,1,1])
    for _ in range(30):
        p=1/(1+np.exp(-a@coef))
        h=a.T@((w*p*(1-p))[:,None]*a)+penalty
        step=np.linalg.solve(h,a.T@(w*(p-y))+penalty@coef)
        coef-=step
        if abs(step).max()<1e-9:
            break
    return mu,sigma,coef,np.average(y,weights=w)


def train(data):
    icons=[shapes(item) for item in data]
    train=[v for i,v in enumerate(icons) if i<220 and v]
    test=[v for i,v in enumerate(icons) if i>=220 and v]
    mu,sigma,beta,prior=fit(train)
    scores=[]
    paired=[]
    for icon in test:
        x,y,_=arrays([icon])
        p=1/(1+np.exp(-((x-mu)/sigma@beta[1:]+beta[0])))
        mask=y[:,None]>y[None,:]
        if mask.any():
            agreement=(p[:,None]>p[None,:])+.5*(p[:,None]==p[None,:])
            paired.append(agreement[mask].mean())
        scores.append([np.mean((y-prior)**2),np.mean((y-p)**2)])
    brier=np.array(scores)
    base,after=brier.mean(axis=0)
    gain=brier[:,0]-brier[:,1]
    low,high=np.quantile(np.random.default_rng(213).choice(gain,(5000,len(gain))).mean(axis=1),[.025,.975])
    plow,phigh=np.quantile(np.random.default_rng(221).choice(paired,(5000,len(paired))).mean(axis=1),[.025,.975])
    accept=bool(len(train)>=180 and len(test)>=90 and after<base and plow>.5 and len(paired)>=50)
    def rd(v):return round(float(v),8)
    return {"version":1,"revision":REV,"digest":DIGEST,"icons":len(icons),"train":len(train),"test":len(test),
            "trainPaths":sum(map(len,train)),"testPaths":sum(map(len,test)),
            "prior":rd(prior),"base":rd(base),"brier":rd(after),"improvement":[rd(low),rd(high)],
            "pairsByIcon":len(paired),"agreement":rd(np.mean(paired)),"pairInterval":[rd(plow),rd(phigh)],
            "enabled":accept,"center":mu.round(8).tolist(),"scale":sigma.round(8).tolist(),
            "coef":beta.round(8).tolist()}


if __name__=="__main__":
    parser=argparse.ArgumentParser()
    parser.add_argument("--fetch",action="store_true")
    result=train(sources(parser.parse_args().fetch))
    print(result)
    OUT.write_text(json.dumps(result,indent=2,allow_nan=False)+"\n",encoding="utf8")
