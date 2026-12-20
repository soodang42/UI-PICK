"""Compute reproducible ink, surface and scale measurements per UI element.

Only coarse numerical properties are stored in the local experiment directory.
No OCR. The estimates are visual measurements, not source CSS or font weights.
"""
from training import role_stimuli as r
from training.role_stimuli import np, Image, sha256, BytesIO, json, FOLDER
import argparse
from functools import lru_cache

STORE=FOLDER/"colors-v1"
PLAN=STORE/"annotations.json"
# RGB to OKLab, sRGB D65. Keep OKLab in its native scale.
CONE=np.array([[.4122214708,.5363325363,.0514459929],
    [.2119034982,.6806995451,.1073969566],
    [.0883024619,.2817188376,.6299787005]],dtype=np.float32)
CHANNEL=np.array([[.2104542553,.793617785,-.0040720468],
    [1.9779984951,-2.428592205,.4505937099],
    [.0259040371,.7827717662,-.808675766]],dtype=np.float32)
u=np.arange(256,dtype=np.float32)/255
LINEAR=np.where(u>.04045,((u+.055)/1.055)**2.4,u/12.92)
SIZE=(720,1280)
SHAPE=("surfaceL","surfaceA","surfaceB","inkL","inkA","inkB",
       "paperL","paperA","paperB","spread","coverage","flat","complex","inkSpan","inkHeight",
       "marginX","marginY","texture","edgeDensity","thickness")
@lru_cache(maxsize=1)
def source_version():
    return sha256((r.seq.DATA+r.seq.METADATA).encode()+r.INDEX.read_bytes()).hexdigest()


def annotations():
    if PLAN.exists():
        contents=json.loads(PLAN.read_bytes())
        if contents["source"]!=source_version():
            raise ValueError("Rebuild the local annotations with the correct source version")
        return {int(k):a for k,a in contents["entries"].items()}
    items=r.sample()
    if set(items)!=set(map(int,json.loads(r.INDEX.read_bytes()))):
        raise ValueError("Unequal image and annotation coverage")
    STORE.mkdir(parents=True,exist_ok=True)
    tmp=PLAN.with_suffix(".part")
    tmp.write_text(json.dumps(dict(source=source_version(),entries=items)),encoding="utf8")
    tmp.replace(PLAN)
    return items


def lab(p):
    return np.cbrt(LINEAR[p]@CONE.T)@CHANNEL.T


def field(pixel):
    # Quantize for mode search only. Estimate the selected mode on original
    # pixels to avoid mistaking compression noise for a tinted background.
    rgb=pixel.reshape(-1,3)
    clean=rgb[::1+len(rgb)//12000]
    bin3=clean.astype(np.int32)>>4
    code=bin3[:,0]*256+bin3[:,1]*16+bin3[:,2]
    chosen=np.bincount(code).argmax()
    rgb_mode=clean[code==chosen].mean(axis=0).round().astype(np.uint8)
    return lab(rgb_mode)


def inner(patch,outer):
    surface=field(patch)
    chroma=lab(patch)
    distances=np.sqrt(np.sum((chroma-surface)**2,axis=2))
    n=distances.size
    k=max(1,min(n,int(np.ceil(.018*n))))
    tail=np.partition(distances.ravel(),n-k)[n-k]
    # Find the strong foreground cluster. JPEG ringing is generally much
    # weaker than ink and should not define a false second color.
    mask=distances>=max(.047,.76*tail)
    if mask.any():
        ink=np.median(chroma[mask],axis=0)
    else:
        ink=surface
    strong=distances>=max(.065,.48*tail)
    y,x=np.nonzero(strong)
    h,w=distances.shape
    if len(y):
        up,down=np.quantile(y,[.015,.985])
        left,right=np.quantile(x,[.015,.985])
        a,b=(right-left+1)/w,(down-up+1)/h
        dx=(left+right+1)/w-1
        dy=(up+down+1)/h-1
    else:
        a=b=dx=dy=0.
    transitions=np.count_nonzero(strong[1:]!=strong[:-1])+np.count_nonzero(strong[:,1:]!=strong[:,:-1])
    horizontal=np.abs(np.diff(distances,axis=1)).sum()
    vertical=np.abs(np.diff(distances,axis=0)).sum()
    return np.array([*surface,*ink,*outer,tail,strong.mean(),(distances<.035).mean(),
                     ((distances>=.035)&(distances<max(.035,.76*tail))).mean(),
                     a,b,dx,dy,(horizontal+vertical)/(2*n),transitions/(2*n),
                     2*len(y)/(1+transitions)/max(1,h)],dtype=np.float32)


def features(rgb,box):
    _,x0,x1,y0,y1=box
    h,w,_=rgb.shape
    a,b=max(0,x0*w//1000),min(w,(x1*w+999)//1000)
    c,d=max(0,y0*h//1000),min(h,(y1*h+999)//1000)
    if a>=b or c>=d:
        raise ValueError("Invalid element geometry")
    pix=rgb[c:d,a:b]
    # Short exterior bands provide the local surface, including toolbars.
    halo=max(2,round(.006*w))
    rims=[rgb[max(0,c-halo):c,a:b],rgb[d:d+halo,a:b],
          rgb[c:d,max(0,a-halo):a],rgb[c:d,b:b+halo]]
    ring=np.vstack([x.reshape(-1,3) for x in rims])
    return inner(pix,field(ring if len(ring) else pix))


def measure(raw,entry):
    with Image.open(BytesIO(raw)) as image:
        if image.format!="JPEG" or image.width*image.height>20_000_000:
            raise ValueError("Unexpected format")
        if abs(image.width/image.height-SIZE[0]/SIZE[1])>.015:
            raise ValueError("Unexpected aspect ratio")
        pix=np.asarray(image.convert("RGB").resize(SIZE,Image.Resampling.LANCZOS))
    result=np.stack([features(pix,b) for b in entry["boxes"]])
    if not np.isfinite(result).all() or result.shape[1]!=len(SHAPE):
        raise ValueError("Invalid element measurements")
    return result


def source_row(row,entry):
    return sha256((source_version()+row["hash"]+json.dumps(entry,sort_keys=True)).encode()).hexdigest()


def read(k,entry,source):
    with np.load(STORE/f"{k}.npz",allow_pickle=False) as z:
        if str(z["source"])!=source_row(source[str(k)],entry):
            raise ValueError("Measurement data changed")
        result=z["properties"]
    if result.shape!=(len(entry["boxes"]),len(SHAPE)) or not np.isfinite(result).all():
        raise ValueError("Measurement order changed")
    return result


def extract(limit,start=0):
    data=annotations()
    table=json.loads(r.INDEX.read_bytes())
    keys=r.sequence(data)[start:limit]
    counts=[0,0]
    done=0
    for i,k in enumerate(keys):
        if (r.LOCAL/"STOP").exists() or (FOLDER/"STOP").exists():
            return
        if not r.image(k).exists():
            continue
        target=STORE/f"{k}.npz"
        if target.exists():
            values=read(k,data[k],table)
        else:
            row=table[str(k)]
            r.valid(k,row)
            raw=r.image(k).read_bytes()
            if len(raw)!=row["size"] or sha256(raw).hexdigest()!=row["hash"]:
                raise ValueError("Unexpected photo content")
            values=measure(raw,data[k])
            tmp=target.with_suffix(".part")
            with tmp.open("wb") as f:
                np.savez_compressed(f,properties=values,source=source_row(row,data[k]))
            tmp.replace(target)
            done+=1
        counts[data[k]["part"]]+=len(values)
        if (i+1)%200==0:
            print(i+1,counts,done,flush=True)
    print("elements by experiment split",counts,"new screens",done)


if __name__=="__main__":
    parser=argparse.ArgumentParser()
    parser.add_argument("--limit",type=int,default=3800)
    parser.add_argument("--start",type=int,default=0)
    args=parser.parse_args()
    extract(args.limit,args.start)
