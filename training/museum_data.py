"""Pretrain relative palette prediction on CC0 work-level color measurements.

Read only existing local CSVs. The file source is meodai/art-colors at commit
86470a2102999d48901fa6c50f6c5fb1558b8304. Colors are algorithmic OKLab
observations of public-domain prints and paintings, not UI preference labels.
No original images, titles or artwork links are used. The textual artist field
is used for grouping only. Never export individual palettes.
"""
from training import role_layers as c
from training.role_layers import np,sha256
from collections import Counter
import csv
import re
import unicodedata

BASE=c.r.LOCAL/"museum"
MUSEUMS={
    "chicago-art":"6c8ba3c1a27432447c5a993da619cd4bf140504b7f8696b6588c7e3cfc592c79",
    "cleveland-art":"c9dac939d710ded1423aff9bd36b214d534e977bf8f63de924b81911ac87a3bb",
}
STUDY="pigments-v1"
STOP=BASE.parent/"STOP"


def halt():
    if STOP.exists() or (BASE/"STOP").exists():
        raise SystemExit("Stopped")


def read(key):
    path=BASE/(key+".csv")
    if sha256(path.read_bytes()).hexdigest()!=MUSEUMS[key]:
        raise ValueError("Unexpected palette archive")
    with path.open(encoding="utf-8-sig",newline="") as f:
        for n,row in enumerate(csv.DictReader(f)):
            if n%500==0:
                halt()
            artist=unicodedata.normalize("NFKD",row["artist"].split("(")[0].casefold())
            artist=re.sub("[^a-z]+","",artist)
            # A missing name is not evidence of common authorship.
            anonymous=not artist or artist.startswith(("unknown","anonymous","unidentified"))
            if anonymous:
                artist=key+"/"+str(n)
            token=sha256(artist.encode()).digest()
            rgb=[]
            for item in row["palette"].split():
                if not re.fullmatch(r"#[0-9a-fA-F]{6}:[0-9]+(?:\.[0-9]+)?",item):
                    raise ValueError("Unexpected swatch format")
                rgb.append(list(bytes.fromhex(item[1:7])))
            if not 2<=len(rgb)<=8:
                raise ValueError("Unexpected number of colors")
            yield token,c.lab(np.array(sorted(rgb),np.uint8)),anonymous


def output(part):
    return BASE/f"{STUDY}-{part}.npz"


def build():
    rng=np.random.default_rng(412753)
    artists={}
    done=set()
    rows={k:[] for k in ("train","dev","external")}
    for archive in MUSEUMS:
        before=set(artists)
        counters=Counter()
        for key,colors,anonymous in read(archive):
            counters["raw"]+=1
            if key in before:
                counters["priorArtist"]+=1
                continue
            group=artists.setdefault(key,len(artists))
            # Approximate duplicates are suppressed across ALL collections.
            signature=tuple(np.rint(colors.ravel()*80).astype(int))
            if signature in done:
                counters["duplicate"]+=1
                continue
            done.add(signature)
            idx=int.from_bytes(key[:4],"little")
            part="external" if archive=="cleveland-art" else ("dev" if idx%6==0 else "train")
            chroma=np.linalg.norm(colors[:,1:],axis=1)
            if len(colors)<3 or (chroma>=.02).sum()<2 or chroma.max()<.04:
                counters["weak"]+=1
                continue
            # Choose one chromatic swatch uniformly, then choose up to three
            # other colors by saturation. No similarity to the answer is used.
            mask=int(rng.choice(np.flatnonzero(chroma>=.04)))
            items=[i for i in (-chroma).argsort() if i!=mask][:3]
            query=np.zeros((3,3),np.float32)
            query[:len(items)]=colors[items]
            rows[part].append((query,colors[mask],group,len(items),anonymous))
            counters[part]+=1
        print(archive,dict(counters),flush=True)
    seen=set()
    for name,values in rows.items():
        x,y,g,n,a=map(np.asarray,zip(*values))
        if set(g)&seen:
            raise ValueError("Creator split overlap")
        seen.update(g)
        if not (np.isfinite(x).all() and np.isfinite(y).all()):
            raise ValueError("Invalid measurements")
        target=output(name)
        numbers=dict(colors=x,target=y,group=g,n=n,anonymous=a)
        if target.exists():
            with np.load(target,allow_pickle=False) as old:
                if not all(np.array_equal(old[k],v) for k,v in numbers.items()):
                    raise ValueError("Data changed")
        else:
            np.savez_compressed(target,**numbers)
        print(name,len(g),"creator groups",len(set(g)),"three swatches",int((n==3).sum()),
              "unspecified",int(a.sum()),flush=True)


def observations(part):
    if part=="external" and not (BASE/"freeze.json").exists():
        raise ValueError("Freeze choices before testing")
    with np.load(output(part),allow_pickle=False) as z:
        return tuple(z[k] for k in ("colors","target","group","n"))


def screens(limit,part):
    if part=="final" and not (BASE/"freeze.json").exists():
        raise ValueError("Freeze choices before testing")
    with np.load(BASE/f"mobile-{limit}-{part}.npz",allow_pickle=False) as z:
        x,y,g=z["colors"],z["target"],z["group"]
    return x,y,g,np.full(len(x),3)


if __name__=="__main__":
    build()
