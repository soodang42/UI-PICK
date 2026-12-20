"""Private academic comparison experiment on RLDF.

Only data from the ranking and revision modalities are read. The other sources
contain model-improved examples which are not human preference observations.
No participant id, HTML or free-form annotation enters the encoders. Keep
all data, research weights, caches and derivatives local. No service export.
"""
from training import interface_features as ui
from training.interface_features import LOCAL,np,Image
from training.night_train import awake
from scipy.spatial.distance import pdist,squareform
from scipy.sparse.csgraph import connected_components
from hashlib import sha256
from io import BytesIO
import pyarrow.ipc as arrow
import re
import zipfile
import torch
import argparse
import time

BASE=LOCAL/"designer-study"
ARCHIVE=BASE/"rldf.zip"
VERSION="ad88f731540568f5e854e7f51c5942033621845f19c42e544d8478e09640c9b3"
PLANS=BASE/"groups-v1.npz"
ENC=BASE/"tokens-v1"
NAMES=("revision","ranking")
SIZES=(68,1098)


def showstop():
    if (BASE/"STOP").exists() or (LOCAL/"STOP").exists():
        raise SystemExit("Stopped")


def parts():
    with ARCHIVE.open("rb") as f:
        h=sha256()
        for block in iter(lambda:f.read(1<<20),b""):
            h.update(block)
        if h.hexdigest()!=VERSION:
            raise ValueError("Unexpected dataset version")
    with zipfile.ZipFile(ARCHIVE) as archive:
        for label,n in zip(NAMES,SIZES,strict=True):
            name=f"rldf_suppl_new/rldf_dataset/{label}_training_dataset_hf/data-00000-of-00001.arrow"
            entry=archive.getinfo(name)
            if not 1<entry.file_size<160_000_000:
                raise ValueError("Suspicious file size")
            ds=arrow.open_stream(archive.read(entry)).read_all().select(["description","chosen_image","rejected_image"])
            if ds.num_rows!=n:
                raise ValueError("Row count changed")
            for row in ds.to_pylist():
                normalized=re.sub(r"\s+"," ",row["description"].casefold()).strip()
                if not normalized:
                    raise ValueError("Missing grouping information")
                # Hash the prompt for splitting only. Never expose it to models.
                yield label,sha256(normalized.encode()).digest(),row["chosen_image"]["bytes"],row["rejected_image"]["bytes"]


def as_image(raw):
    with Image.open(BytesIO(raw)) as im:
        if im.width*im.height>3_000_000:
            raise ValueError("Unexpected resolution")
        return im.convert("RGB")


def candidates():
    raw={}
    records=[]
    for label,prompt,left,right in parts():
        pair=[]
        for image in (left,right):
            key=sha256(image).hexdigest()
            raw[key]=image
            pair.append(key)
        records.append((label,prompt,*pair))
    names=sorted(raw)
    idx={v:i for i,v in enumerate(names)}
    digest=sha256("".join(names).encode()).hexdigest()
    return [raw[key] for key in names],digest,[(k,d,idx[a],idx[b]) for k,d,a,b in records]


def build():
    images,identity,rows=candidates()
    tiny=[]
    for i,image in enumerate(images):
        if not i%50:
            showstop()
        small=as_image(image).resize((12,26),Image.Resampling.LANCZOS)
        tiny.append(np.asarray(small).reshape(-1).astype(float)/255)
    # Same task and near-duplicate edges are transitively linked. Membership
    # in the revision set excludes the entire task cluster from training.
    distance=squareform(pdist(np.stack(tiny)))/np.sqrt(len(tiny[0]))
    family=connected_components(distance<.04,directed=False)[1]
    links=distance<.04
    linked={}
    for _,prompt,a,b in rows:
        previous=linked.setdefault(prompt,a)
        links[a,b]=True
        links[previous,a]=True
    group=connected_components(links,directed=False)[1]
    held={group[a] for kind,_,a,b in rows if kind=="revision"}
    pairs=[]
    removed=[]
    for kind,_,a,b in rows:
        if group[a]!=group[b]:
            raise ValueError("Assignment leakage")
        # Drop exact pixel ties. Revisions may intentionally change a small
        # detail, so do not treat every near neighbour as the same picture.
        if a==b or distance[a,b]<1e-6:
            removed.append(kind)
            continue
        split=2 if kind=="revision" else int(group[a] in held)
        pairs.append((split,int(group[a]),min(a,b),max(a,b),int(a<b)))
    a=np.array(pairs,dtype=np.int64)
    if not set(a[:,0])=={0,1,2}:
        raise ValueError("Missing split")
    if set(a[a[:,0]==0,1])&set(a[a[:,0]>0,1]):
        raise ValueError("Shared task group")
    train=np.unique(a[a[:,0]==0,2:4])
    test=np.unique(a[a[:,0]>0,2:4])
    if set(family[train])&set(family[test]):
        raise ValueError("Shared image group")
    print("images",len(images),"removed",len(removed),flush=True)
    for k in range(3):
        q=a[a[:,0]==k]
        print("partition",k,"choices",len(q),"unique pairs",len(np.unique(q[:,2:4],axis=0)),
              "connected groups",len(np.unique(q[:,1])),flush=True)
    if PLANS.exists():
        with np.load(PLANS,allow_pickle=False) as z:
            if z["source"].item()!=identity or not np.array_equal(z["records"],a):
                raise ValueError("Different numerical split")
        return
    np.savez_compressed(PLANS,source=identity,records=a,images=len(images),version=VERSION)


def cohort(part):
    if part and not (BASE/"decision.json").exists():
        raise ValueError("Freeze performance criteria first")
    with np.load(PLANS,allow_pickle=False) as z:
        if z["version"].item()!=VERSION:
            raise ValueError("Data version mismatch")
        all_rows=z["records"]
        return all_rows[all_rows[:,0]==part,1:],z["source"].item()


def packets(images,identity,n=12):
    ENC.mkdir(parents=True,exist_ok=True)
    for start in range(0,len(images),n):
        filename=ENC/f"tile-{start:04}.npz"
        idx=range(start,min(len(images),start+n))
        fingerprint=sha256((identity+ui.WEIGHTS+VERSION+str(start)).encode()).hexdigest()
        yield filename,idx,fingerprint


def views(im):
    # Fixed portrait crops and a full view. No annotations or drawn content.
    w,h=im.size
    length=min(w,h)
    yield np.array(im.resize((224,224),Image.Resampling.LANCZOS))
    for u in (0.,.5,1.):
        x,y=round((w-length)*u),round((h-length)*u)
        tile=im.crop((x,y,x+length,y+length))
        yield np.array(tile.resize((224,224),Image.Resampling.LANCZOS))


@torch.inference_mode()
def extract():
    images,digest,_=candidates()
    net,tok=ui.frozen()
    concepts=torch.as_tensor(ui.concepts(net,tok),device=net.device,dtype=torch.float32)
    start=time.monotonic()
    for i,(filename,ids,fingerprint) in enumerate(packets(images,digest)):
        showstop()
        if filename.exists():
            with np.load(filename,allow_pickle=False) as z:
                if z["fingerprint"].item()!=fingerprint:
                    raise ValueError("Incompatible CLIP features")
            continue
        values=np.stack([image for k in ids for image in views(as_image(images[k]))])
        pixel=((values/255-np.array(ui.NORM))/np.array(ui.SCALE)).transpose(0,3,1,2)
        inputs=torch.from_numpy(np.ascontiguousarray(pixel,dtype=np.float32)).to(net.device)
        hidden=net.vision_model(pixel_values=inputs,output_hidden_states=True)
        codes=torch.nn.functional.normalize(net.visual_projection(hidden.pooler_output))
        zero=(codes@concepts.mean(0).T).view(len(ids),4,-1)
        stats=[]
        for layer in (3,6,9,12):
            x=hidden.hidden_states[layer][:,1:]
            stats.extend((x.mean(1),x.std(1)))
        region=torch.stack(stats,1).view(len(ids),4,len(stats),-1)
        vectors=hidden.hidden_states[10].reshape(len(ids),4,50,768)
        small=filename.with_suffix(".part")
        with small.open("wb") as f:
            np.savez(f,fingerprint=fingerprint,tokens=vectors.half().cpu().numpy(),
                     concepts=zero.cpu().numpy(),summary=region.half().cpu().numpy(),
                     projected=codes.view(len(ids),4,-1).cpu().numpy())
        small.replace(filename)
        if (i+1)%25==0 or not i:
            print("visual features",ids[-1]+1,"time",round(time.monotonic()-start,2),flush=True)
    print("Encoded",len(images),flush=True)


def read(keys):
    with np.load(PLANS,allow_pickle=False) as z:
        size=z["images"].item()
        identity=z["source"].item()
    stack={key:[] for key in keys}
    for path,ids,signature in packets(range(size),identity):
        with np.load(path,allow_pickle=False) as z:
            if z["fingerprint"].item()!=signature:
                raise ValueError("Feature version changed")
            for key in keys:
                arr=z[key]
                if not np.isfinite(arr).all() or len(arr)!=len(ids):
                    raise ValueError("Invalid descriptor")
                stack[key].append(arr)
    return {k:np.concatenate(v,axis=0) for k,v in stack.items()}


if __name__=="__main__":
    p=argparse.ArgumentParser()
    p.add_argument("step",choices=("prepare","encode"))
    cmd=p.parse_args()
    with awake(True):
        build() if cmd.step=="prepare" else extract()
