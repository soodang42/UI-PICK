"""One public annotated screen per package for learning component appearance.

Select before viewing pixels, use only the train/development part of the screen
grammar study, and remove packages that were present in the UICrit study.
No interaction traces, participant data or text are retained.
"""
from training import sequence_data as seq, rico_frames as rio
from training.sequence_data import np,LOCAL
from hashlib import sha256
from io import BytesIO
from PIL import Image
import re
import csv
import json
import time
import argparse

FOLDER=LOCAL/"role-art"
INDEX=FOLDER/"versions.json"
LIMIT=650_000_000


def sample():
    meta=LOCAL/"ui_details.csv"
    if sha256(meta.read_bytes()).hexdigest()!=seq.METADATA or sha256(seq.FILE.read_bytes()).hexdigest()!=seq.DATA:
        raise ValueError("Unrecognized source")
    with meta.open(encoding="utf-8-sig",newline="") as f:
        apps={int(r["UI Number"]):r["App Package Name"] for r in csv.DictReader(f)}
    omit={apps[q] for q in rio.ids()}
    data,offset,_,order,groups=seq.read()
    selected={}
    pos=0
    with seq.FILE.open(encoding="utf-8-sig",newline="") as handle:
        for row in csv.DictReader(handle):
            k=int(row["screen_id"])
            entries,flags=seq.numeric(row["screen_annotation"])
            if len(entries)<3:
                continue
            split=int(order[pos])
            group=int(groups[pos])
            if not np.array_equal(np.asarray(entries),data[offset[pos]:offset[pos+1]-1]):
                raise ValueError("Ordering changed")
            pos+=1
            app=apps[k]
            if app in omit or split==2 or not 5<=len(entries)<=100:
                continue
            coords=[]
            for hit in seq.BOX.finditer(row["screen_annotation"]):
                role,l,r,t,b=hit.groups()
                if role not in seq.TYPES[1:]:
                    continue
                x1,x2,y1,y2=map(int,(l,r,t,b))
                if x1<x2 and y1<y2:
                    coords.append((seq.TYPES.index(role),x1,x2,y1,y2))
            roles={item[0] for item in coords}
            if not roles&{1,6} or not roles&{2,3,4,5,7,8,9,10,12}:
                continue
            # Favor annotation coverage, then a deterministic independent tie break.
            key=(len(roles&{1,2,3,4,5,6,7,13}),len(roles),sha256(f"role-{k}".encode()).hexdigest())
            if app not in selected or selected[app][0]<key:
                selected[app]=(key,k,dict(part=split,group=group,boxes=sorted(set(coords))))
    if pos!=len(order):
        raise ValueError("Misaligned annotation table")
    result={k:values for _,k,values in selected.values()}
    a,b=({v["group"] for v in result.values() if v["part"]==j} for j in (0,1))
    if a&b or len(result)>3800 or set(result)&rio.ids():
        raise ValueError("Unexpected source overlap")
    return result


def sequence(catalog):
    return sorted(catalog,key=lambda k:sha256(f"mobile-style-v1-{k}".encode()).hexdigest())


def image(k):
    return FOLDER/f"{k}.jpg"


def valid(k,entry):
    name=entry["path"]
    if (not re.fullmatch(r"data/data_\d+/"+str(k)+r"\.jpg",name)
            or not 100<entry["size"]<=4_000_000
            or not re.fullmatch("[0-9a-f]{64}",entry["hash"])):
        raise ValueError("Unexpected catalog entry")


def fetch(limit):
    eligible=sample()
    source=json.loads(INDEX.read_bytes())
    total=sum(row["size"] for row in source.values())
    print("public frames",len(source),"bytes",total,flush=True)
    if set(map(int,source))!=set(eligible) or total>LIMIT:
        raise ValueError("Unexpected source coverage")
    for i,key in enumerate(sequence(source)[:limit]):
        if (LOCAL/"STOP").exists() or (FOLDER/"STOP").exists():
            return
        row=source[key]
        valid(key,row)
        dest=image(key)
        cached=dest.exists()
        if cached:
            raw=dest.read_bytes()
        else:
            raw,_=rio.fetch(rio.FILES+row["path"],row["size"])
            time.sleep(.8)
        if sha256(raw).hexdigest()!=row["hash"] or len(raw)!=row["size"]:
            raise ValueError("Source hash changed")
        if not cached:
            with Image.open(BytesIO(raw)) as preview:
                if preview.format!="JPEG" or preview.width*preview.height>20_000_000:
                    raise ValueError("Unexpected image format")
                preview.verify()
            temp=dest.with_suffix(".part")
            temp.write_bytes(raw)
            temp.replace(dest)
        if (i+1)%100==0 or i+1==min(limit,len(source)):
            print(i+1,"verified",flush=True)


if __name__=="__main__":
    cmd=argparse.ArgumentParser()
    cmd.add_argument("step",choices=("count","index","collect"))
    cmd.add_argument("--limit",type=int,default=3800)
    args=cmd.parse_args()
    if not 1<=args.limit<=3800:
        raise ValueError("Unsupported study size")
    if args.step=="collect":
        fetch(args.limit)
    else:
        candidates=sample()
        for i in (0,1):
            print(i,"apps",sum(z["part"]==i for z in candidates.values()),
                  "elements",sum(len(z["boxes"]) for z in candidates.values() if z["part"]==i),flush=True)
        if args.step=="index":
            rio.catalog(set(candidates),INDEX)
