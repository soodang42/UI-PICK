"""Finite CPU-only experiment. No credentials, generation, uploads or network calls."""
import argparse
from collections import Counter
from contextlib import contextmanager, ExitStack
from datetime import datetime, timedelta, timezone
import hashlib
import json
import math
import os
from pathlib import Path
import random
import time
from tempfile import TemporaryDirectory

from server import atelier_online as a
from training import atelier_data as data, atelier_components as components, atelier_tones as tones
from training.atelier_daily import frequencies, update
from training.atelier_values import features
from training.check_atelier import audit

ROOT = Path(__file__).resolve().parent
OUT = ROOT.parent / ".local/night-1221"
KST = timezone(timedelta(hours=9))
BATCH = 24
BASELINE_RUN = "50645333663"
PHASES = (3, 7, 11)
SOURCES = ("city","fieldwork","workshop")


def now():
    return datetime.now(KST)


def stable(value):
    return json.dumps(value, sort_keys=True, ensure_ascii=False, separators=(",",":"), allow_nan=False)


def sha(value):
    return hashlib.sha256(stable(value).encode()).hexdigest()


def save(path, data):
    tmp = path.with_suffix(".writing")
    tmp.write_text(stable(data)+"\n", encoding="utf8")
    tmp.replace(path)


def read(path):
    return json.loads(path.read_bytes())


def sources():
    old = data.briefs()
    if data.split_digest(old)!=a.MODEL["sources"]["partition"]:
        raise ValueError("Base data changed")
    briefs={r[0] for r in old}
    scenes={r[6] for r in old}
    palettes={(s["bg"],s["ink"],s["accent"]) for s in components.rows()}
    split=[([],[]) for _ in range(5)]
    for name in SOURCES:
        lines=(ROOT/"night"/(name+".tsv")).read_text(encoding="utf-8-sig").splitlines()
        rows=[line.split("\t") for line in lines]
        if (len(rows)!=48 or Counter(r[1] for r in rows)!=Counter({k:8 for k in data.TASKS})):
            raise ValueError("Need 8 of each intent")
        for row in rows:
            if (len(row)!=11 or any(val not in choices for val,choices in zip(row[1:6],data.CHOICES))
                    or row[0] in briefs or row[6] in scenes):
                raise ValueError("Invalid or duplicate new source")
            briefs.add(row[0])
            scenes.add(row[6])
        # 4/2/2 per intent per source. Split the last 2 across three
        # independent test rounds without moving any brief to another split.
        remaining=[]
        rng=random.Random("night-split-01/"+name)
        for task in data.TASKS:
            bucket=[r for r in rows if r[1]==task]
            rng.shuffle(bucket)
            split[0][0].extend(bucket[:4])
            split[1][0].extend(bucket[4:6])
            remaining.extend(bucket[6:])
        rng.shuffle(remaining)
        for n,row in enumerate(remaining):
            split[2+n%3][0].append(row)
        style_lines=(ROOT/"night"/(name+".styles")).read_text(encoding="utf-8-sig").splitlines()
        styles=[]
        for line in style_lines:
            s={k:int(v) if k in components._NUMERIC else v
               for k,v in zip(components._FIELDS,line.split(),strict=True)}
            s.update(tones.resolve(s))
            pal=tuple(s[k].upper() for k in ("bg","ink","accent"))
            if pal in palettes or not tones.validate(s):
                raise ValueError("Invalid or duplicate paint")
            palettes.add(pal)
            s.update(L=data.light(s["bg"]),accentL=data.light(s["accent"]))
            styles.append(s)
        if len(styles)!=12:
            raise ValueError("Missing style donors")
        rng.shuffle(styles)
        split[0][1].extend(styles[:6])
        split[1][1].extend(styles[6:9])
        for i,s in enumerate(styles[9:]):
            split[2+i][1].append(s)
    pools,styles=data.partition(old,data.attributes())
    training=[([r for r in old if pools[r[0]]==i],styles[i::8]) for i in range(7)]
    return training,split


def exercises(groups, epoch):
    selected=set()
    samples=[]
    with TemporaryDirectory() as tmp:
        path=Path(tmp)/"records.jsonl"
        with path.open("w",encoding="utf8",newline="") as out:
            for pool,(briefs,styles) in enumerate(groups):
                for row in briefs:
                    items=list(data.assemble(row,styles,occupied=selected,epoch=epoch))
                    for item in items:
                        item["pool"]=pool
                        out.write(stable(item)+"\n")
                        samples.append(features(item))
        report=audit(path,BATCH)
        if not report["ok"] or report["lines"]!=BATCH*sum(len(g[0]) for g in groups):
            raise ValueError("Audit rejected "+str(report["issues"]))
        return frequencies(samples),report["sha256"],report["lines"]


def loss(rows,counts):
    result={}
    for group,names in a.benchmark()["groups"].items():
        cost=total=0
        for (name,_),values,targets in zip(a.ROWS,rows,counts,strict=True):
            if name in names:
                total+=sum(targets)
                cost-=sum(n*math.log(v/a.SCALE) for n,v in zip(targets,values,strict=True))
        if not total:
            raise ValueError("No observations for "+group)
        result[group]=cost/total
    return result


def add(x,y):
    return [[u+v for u,v in zip(p,q,strict=True)] for p,q in zip(x,y,strict=True)]


def smooth(total,epochs,rate):
    rows=[]
    for ok,anchor,numbers in zip(a.supported(),a.INITIAL,total,strict=True):
        n=sum(numbers)
        if not ok or n==0:
            rows.append(anchor)
            continue
        w=rate*n/(n+32*epochs)
        rows.append(a.quantize([(1-w)*x+w*a.SCALE*y/n for x,y in zip(anchor,numbers)]))
    return rows


def fit(total,epochs,base,dev,previous):
    """Select on development and calibration only. Never read final holdouts."""
    prior=previous["rows"]
    old,seen=a.losses(prior),loss(prior,dev)
    target=prior[:]
    best={k:0.0 for k in old}
    for rate in (.035,.07,.11,.145,.18):
        rows=smooth(total,epochs,rate)
        earlier,later=a.losses(rows),loss(rows,dev)
        for k,names in a.benchmark()["groups"].items():
            gain=seen[k]-later[k]
            if gain<=0.000002 or earlier[k]>old[k]+1e-10:
                continue
            score=gain+.25*(old[k]-earlier[k])
            if score>best[k]:
                best[k]=score
                for i,(name,_) in enumerate(a.ROWS):
                    if name in names:
                        target[i]=rows[i]
    packet={"base":a.BASE,"run":str(700000000000+epochs),"rows":target}
    if not a.valid(packet):
        raise ValueError("Unsafe update")
    if a.improved(previous,packet) and a.improved(base,packet):
        return packet
    return previous


def compare(base,packet,counts):
    x,y=loss(base["rows"],counts),loss(packet["rows"],counts)
    return dict(before=x,after=y,delta={k:x[k]-y[k] for k in x},
                average_gain=sum(x[k]-y[k] for k in x)/len(x))


def checkpoint(folder,index,state,base,test):
    """Read one unseen cohort only after freezing this candidate. No retesting."""
    target=folder/f"stage-{index}.json"
    if target.exists():
        return
    minimum=(8,20,32)[index-1]
    if state["epochs"]<minimum or not a.improved(base,state["best"]):
        save(target,dict(stage=index,eligible=False,reason="insufficient progress",epochs=state["epochs"]))
        return
    frozen=folder/f"frozen-{index}.json"
    if not frozen.exists():
        save(frozen,{"epochs":state["epochs"],"packet":state["best"]})
    fixed=read(frozen)
    packet=fixed["packet"]
    if not a.improved(base,packet):
        raise ValueError("Invalid frozen snapshot")
    probes,checksum,n=exercises([test]," / probe-"+str(index))
    scores=compare(base,packet,probes)
    good=scores["average_gain"]>1e-5 and min(scores["delta"].values())>=-.002
    report=dict(stage=index,epochs=fixed["epochs"],test_n=n,digest=checksum,
                model=sha(packet),scores=scores,eligible=good,at=now().isoformat())
    save(target,report)


def start(folder,base,dev,identity):
    state=folder/"state.json"
    if state.exists():
        obj=read(state)
        if (obj["identity"]!=identity or not a.valid(obj["best"]) or
                (obj["best"]!=base and not a.improved(base,obj["best"]))):
            raise ValueError("Cannot reuse incompatible training state")
        return obj
    return dict(identity=identity,epochs=0,total=[[0]*len(row) for row in a.INITIAL],
                best=base,accepted=0,seen=[],records=0,failures=0,started=now().isoformat())


def tick(folder,groups,state,base,dev,fast=None):
    num=state["epochs"]+state["failures"]+1
    seed=" / night-01-"+str(num)
    counts,signature,n=(fast.compute(groups,seed,num) if fast else exercises(groups,seed))
    if signature in state["seen"]:
        raise ValueError("Duplicate batch")
    total=add(state["total"],counts)
    model=fit(total,state["epochs"]+1,base,dev,state["best"])
    better=model!=state["best"]
    state.update(total=total,epochs=state["epochs"]+1,records=state["records"]+n,
                 accepted=state["accepted"]+int(better),best=model)
    state["seen"].append(signature)
    state["stable"]=0 if better else state.get("stable",0)+1
    state["last"]=now().isoformat()
    save(folder/"state.json",state)
    row=dict(epoch=state["epochs"],samples=n,digest=signature,model=sha(model),
             improved=better,time=state["last"])
    with (folder/"history.jsonl").open("a",encoding="utf8") as f:
        f.write(stable(row)+"\n")


@contextmanager
def awake(enabled):
    # Only the lifetime of this worker. Never change a power plan or keep
    # the screen lit. A manual sleep or shutdown still takes precedence.
    if not enabled or os.name!="nt":
        yield False
        return
    import ctypes
    power=ctypes.WinDLL("kernel32").SetThreadExecutionState
    power.argtypes=[ctypes.c_uint32]
    power.restype=ctypes.c_uint32
    success=bool(power(0x80000001))
    try:
        yield success
    finally:
        if success:
            power(0x80000000)


@contextmanager
def single(folder):
    with (folder/"worker.lock").open("a+b") as f:
        f.seek(0)
        if os.name=="nt":
            import msvcrt
            msvcrt.locking(f.fileno(),msvcrt.LK_NBLCK,1)
        else:
            import fcntl
            fcntl.flock(f,fcntl.LOCK_EX|fcntl.LOCK_NB)
        yield


def cadence(state,fast):
    if not fast:
        return 360
    stale=state.get("stable",0)
    if stale<8:
        return 5
    if stale<24:
        return 15
    if stale<60:
        return 30
    return 75


def run(day,continuous,folder=OUT,workers=0,batches=1):
    deadline=datetime.fromisoformat(day+"T13:00:00+09:00")
    if not 0<(deadline-now()).total_seconds()<=13*3600:
        raise ValueError("Experiment must be within today's KST window")
    folder.mkdir(exist_ok=True,parents=True)
    with single(folder),awake(continuous or batches>1) as power,ExitStack() as cleanup:
        fast=None
        if workers:
            from training.fast_exercises import Fast
            fast=Fast(workers,folder)
            cleanup.callback(fast.close)
        training,split=sources()
        identity=sha([a.BASE,training,split,day])
        bpath=folder/"baseline.json"
        if not bpath.exists():
            baseline,report=update(None,BASELINE_RUN)
            if not report["accepted"] or not a.improved(None,baseline):
                raise ValueError("Could not reproduce baseline")
            save(bpath,baseline)
        base=read(bpath)
        if not a.improved(None,base) or base["run"]!=BASELINE_RUN:
            raise ValueError("Invalid baseline")
        dev,_,_=exercises([split[1]]," / dev")
        state=start(folder,base,dev,identity)
        target=state["epochs"]+batches
        stop=folder/"STOP"
        def status(reason):
            payload={k:state.get(k) for k in ("started","last","epochs","records","accepted","failures")}
            payload.update(pid=os.getpid(),time=now().isoformat(),deadline=deadline.isoformat(),
                           status=reason,awake=power and reason=="running",base=a.BASE,
                           reference=BASELINE_RUN,model=sha(state["best"]),
                           workers=fast.workers if fast else 1,interval_seconds=cadence(state,fast) if continuous else 0,
                           compute_seconds=state.get("duration"),stable=state.get("stable",0),
                           development=compare(base,state["best"],dev),
                           calibration=compare(base,state["best"],a.benchmark()["counts"]))
            save(folder/"status.json",payload)
        status("running")
        while not stop.exists() and (deadline-now()).total_seconds()>80:
            epoch_start=now()
            try:
                for i,hour in enumerate(PHASES,1):
                    if epoch_start.hour>=hour:
                        checkpoint(folder,i,state,base,split[i+1])
            except Exception:
                status("checkpoint failed")
                raise
            try:
                tick(folder,training+[split[0]],state,base,dev,fast)
                state["duration"]=round((now()-epoch_start).total_seconds(),3)
            except ValueError as e:
                if not str(e).startswith("insufficient distinct compositions") or state["failures"]>=5:
                    status("audit failed")
                    raise
                state["failures"]+=1
                save(folder/"state.json",state)
            except Exception:
                status("worker error")
                raise
            status("running")
            if not continuous:
                if state["epochs"]>=target:
                    break
                continue
            next_at=min(epoch_start+timedelta(seconds=cadence(state,fast)),deadline-timedelta(seconds=75))
            while now()<next_at and not stop.exists():
                time.sleep(min(2,max(0,(next_at-now()).total_seconds())))
        status("stopped" if stop.exists() else "finished" if continuous else "paused")


if __name__=="__main__":
    parser=argparse.ArgumentParser()
    parser.add_argument("--day",required=True)
    parser.add_argument("--continuous",action="store_true")
    parser.add_argument("--workers",type=int,choices=range(9),default=0)
    parser.add_argument("--batches",type=int,default=1)
    options=parser.parse_args()
    if options.batches<1 or options.continuous and options.batches!=1:
        parser.error("Use a positive number of supervised batches, or --continuous")
    run(options.day,options.continuous,workers=options.workers,batches=options.batches)
