"""In-screen and across-app counterfactuals with symmetric exchanges.

Test measurements never enter training, not even to set feature means.
Both possible assignments use exactly the same two colors or ink widths.
"""
from training import role_layers as colors
from training.role_layers import np,r,json,sha256
import argparse
from collections import defaultdict

ROOT=colors.STORE/"isolated-pairs-v2"
ROLES=(1,2,4,6,7,8,9,10,13)
NCTX=20
# Indices in packed descriptor. No RGB-dependent coverage for the color task.
BOX=slice(0,4)
BKG=slice(4,7)
INK=slice(7,10)
STROKES=slice(10,14)
TASKS={"ink":INK,"letter":STROKES}


def cohort(who):
    h=sha256(("appearance-study/"+str(who)).encode()).digest()
    return int.from_bytes(h[:4],"little")


def pack(limit,part):
    source=colors.annotations()
    manifest=json.loads(r.INDEX.read_bytes())
    chunks=[]
    loc=[]
    for k in r.sequence(source)[:limit]:
        row=source[k]
        group=row["group"]
        if ("final" if row["part"] else "dev" if cohort(group)%5==0 else "train")!=part:
            continue
        path=colors.STORE/f"{k}.npz"
        if not path.is_file():
            raise FileNotFoundError(f"Requested cohort not yet available: {k}")
        raw=colors.read(k,row,manifest)
        boxes=np.asarray(row["boxes"])
        role=boxes[:,0]
        box=boxes[:,1:]/1000.
        w,h=box[:,1]-box[:,0],box[:,3]-box[:,2]
        clean=(np.isin(role,ROLES)&(w>=.015)&(h>=.011)&
               (raw[:,11]>.55)&(raw[:,9]>.15)&
               (raw[:,10]>.005)&(raw[:,10]<.45)&(raw[:,14]>.1)&
               (np.abs(raw[:,0]-raw[:,3])>.12))
        # Estimate glyph dimensions in viewport widths. These are proxies,
        # not font metadata. Width and height of the whole box are inputs.
        strokes=np.stack((raw[:,14]*h*1280/720,raw[:,19]*h*1280/720,
                         raw[:,10]/np.maximum(.01,raw[:,13]*raw[:,14]),raw[:,18]),axis=1)
        values=np.column_stack([box,raw[:,:6],np.log(np.clip(strokes,.0001,2))])
        chunks.append(values[clean].astype(np.float32))
        loc.extend([(int(k),group,int(code)) for code in role[clean]])
    return np.vstack(chunks),np.array(loc,dtype=np.int64)


def overlaps(a,b):
    x=(np.minimum(a[:,1],b[1])-np.maximum(a[:,0],b[0])).clip(min=0)
    y=(np.minimum(a[:,3],b[3])-np.maximum(a[:,2],b[2])).clip(min=0)
    s=(a[:,1]-a[:,0])*(a[:,3]-a[:,2])
    t=(b[1]-b[0])*(b[3]-b[2])
    return x*y/np.minimum(s,t).clip(min=1e-8)


def pixels(box):
    # Recreate the exact integer crop used by role_layers.features.
    # Incoming boxes are thousandths stored as float32.
    unit = np.rint(box[..., :4]*1000).astype(np.int64)
    return (unit*np.repeat(colors.SIZE,2)+np.array([0,999,0,999]))//1000


def disjoint(a,b):
    return ((a[...,1]<=b[...,0])|(b[...,1]<=a[...,0])|
            (a[...,3]<=b[...,2])|(b[...,3]<=a[...,2]))


def contexts(values,loc,off_role=False):
    rect=pixels(values)
    out=np.full((len(values),NCTX),-1,dtype=np.int32)
    apps=defaultdict(list)
    for i,(app,group,role) in enumerate(loc):
        apps[app].append(i)
    for ids in apps.values():
        indices=np.array(ids)
        centers=values[indices,:4].reshape(-1,2,2).mean(-1)
        for p,i in enumerate(ids):
            eligible=disjoint(rect[indices],rect[i])
            if off_role:
                eligible &= loc[indices,2]!=loc[i,2]
                if loc[i,2] in {1,6}:
                    eligible &= ~np.isin(loc[indices,2],(1,6))
            order=np.argsort(((centers-centers[p])**2).sum(1),kind="stable")
            best=indices[order[eligible[order]][:NCTX]]
            out[i,:len(best)]=best
    return out


def pairing(values,loc,ctx,task,rng,source="cross",hard=False):
    # A fixed block is an independent resampling unit, including both endpoints.
    # 10 blocks allow enough partners even for less frequent element types.
    pools=defaultdict(list)
    keys=np.unique(loc[:,1])
    grouping={g:cohort(g+192977)%10 for g in keys}
    for i,(_,g,role) in enumerate(loc):
        if (ctx[i]>=0).sum()<2:
            continue
        x=values[i]
        bg=x[4]
        if task=="letter" and role not in (1,4,6,7):
            continue
        if source=="within":
            key=(int(loc[i,0]),int(bg>.53),int(x[7]>bg))
        else:
            # Similar surface brightness, foreground polarity and role.
            # Use the same partition group for pair evaluation as for sampling.
            key=(grouping[g],int(role),int(bg*5),int(x[7]>bg))
            if task=="letter":
                key+= (int(np.log(x[3]-x[2])/.48),)
            elif hard:
                key+=(int(x[7]*6),)
        pools[key].append(i)
    answer=[]
    for pool in pools.values():
        if len(pool)<2:
            continue
        candidates=rng.permutation(pool)
        for a,b in zip(candidates[::2],candidates[1::2]):
            x,y=values[a],values[b]
            if source=="cross" and loc[a,1]==loc[b,1]:
                continue
            if source=="within":
                if not disjoint(pixels(x),pixels(y)):
                    continue
                # Never show either exchanged quantity in its own context.
                if (ctx[a]>=0).sum()<3 or (ctx[b]>=0).sum()<3:
                    continue
            if task=="ink":
                if min(abs(x[4]-y[7]),abs(y[4]-x[7]))<.12:
                    continue
                diff=x[INK]-y[INK]
                if np.linalg.norm(diff)<.06 or (hard and np.linalg.norm(diff[1:])<.04):
                    continue
            elif np.abs(x[STROKES]-y[STROKES]).max()<.19:
                continue
            answer.append([int(a),int(b),grouping[loc[a,1]]])
    return np.array(answer,dtype=np.int64).reshape(-1,3)


def draw(values,loc,ctx,task,seed,times,source="cross",hard=False):
    rng=np.random.default_rng(seed)
    samples=np.vstack([pairing(values,loc,ctx,task,rng,source,hard) for _ in range(times)])
    unique=np.unique(np.sort(samples[:,:2],axis=1),axis=0,return_index=True)[1]
    return samples[unique]


def store(limit,part):
    if part=="final" and limit!=3176:
        raise ValueError("Do not study an interim selection from the final group")
    ROOT.mkdir(exist_ok=True,parents=True)
    values,loc=pack(limit,part)
    normal=contexts(values,loc)
    off_role=contexts(values,loc,True)
    if not (np.isfinite(values).all() and len(loc)==len(values)):
        raise ValueError("Invalid training corpus")
    path=ROOT/f"{limit}-{part}.npz"
    if path.exists():
        with np.load(path,allow_pickle=False) as old:
            for key,val in (("loc",loc),("values",values),("normal",normal),("off_role",off_role)):
                if not np.array_equal(val,old[key]):
                    raise ValueError("Cached data has changed")
    else:
        tmp=path.with_suffix(".tmp")
        with tmp.open("wb") as f:
            np.savez_compressed(f,values=values,loc=loc,normal=normal,off_role=off_role)
        tmp.replace(path)
    print(part,"elements",len(loc),"apps",len(np.unique(loc[:,0])),
           "groups",len(np.unique(loc[:,1])),flush=True)


def data(limit,part):
    with np.load(ROOT/f"{limit}-{part}.npz",allow_pickle=False) as f:
        return tuple(f[k] for k in ("values","loc","normal","off_role"))


if __name__=="__main__":
    p=argparse.ArgumentParser()
    p.add_argument("--limit",required=True,type=int)
    p.add_argument("--final",action="store_true")
    args=p.parse_args()
    for part in (("final",) if args.final else ("train","dev")):
        store(args.limit,part)
