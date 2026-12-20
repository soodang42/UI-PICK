"""Bounded grouped comparison using fresh training matrices only.
No release files, API calls, web access, user labels or generated screenshots.
"""
import argparse
from datetime import datetime
from hashlib import sha256
import time

from training import choice_energy as e,night_train as night
from training.context_fit import CONTEXT,PICKS,SIZES,logits
import numpy as np


CONFIGS=((48,0.),(32,.08),(64,.16),(96,.28),(32,.32))
COLLECTION=night.OUT/"folds"


def snapshot(folder):
    batches=[]
    ids=[]
    for path in sorted(folder.glob("batch-*.bin")):
        raw=path.read_bytes()
        payload=raw[64:]
        if (len(payload)!=7272*len(e.COLUMNS) or raw[:32].hex()!=e.data.BASE
                or raw[32:64]!=sha256(payload).digest()):
            raise ValueError("Unexpected source")
        batches.append(e.unpack(payload,PICKS))
        ids.append(raw[32:64].hex())
    if len(set(ids))!=len(ids):
        raise ValueError("Repeated matrix")
    return batches,ids


def partitions():
    train,parts=night.sources()
    return np.concatenate([np.full(len(rows)*24,i) for i,(rows,_) in enumerate(train+[parts[0]])])


def split(batches,index):
    pool=partitions()
    if len(pool)!=7272 or not 0<=index<8 or len(batches)<8:
        raise ValueError("Need eight independent training groups")
    # Each group has its own briefs, scenes and palette donors. A test product's
    # 24 alternatives always remain together; all its other epochs are excluded.
    held=batches[0][pool==index]
    training=np.vstack([x[pool!=index] for x in batches[1:]])
    if len(training)%24 or len(held)%24:
        raise ValueError("Broken product grouping")
    return training,held


def trial(batches,index,stop):
    training,held=split(batches,index)
    a,b,f=e.pairs(held,np.random.default_rng(7433+index),times=12)
    results=[]
    for width,drop in CONFIGS:
        if stop():
            return None
        w,n=e.train(training,2213+index,steps=28,width=width,sizes=SIZES,drop=drop)
        model=e.pack(w,CONTEXT)
        # Compare individual neural estimators, without fitting a calibration
        # or accessing any reference graph likelihood for the held-out group.
        gap=logits(a,model,CONTEXT)-logits(b,model,CONTEXT)
        results.append(dict(width=width,drop=drop,trained=n,scores=e.evaluate(gap,f)))
    return dict(group=index,rows=len(training),testProducts=len(held)//24,results=results)


def summarize(reports):
    keys=["all",*e.GROUPS]
    def averages(i,metric):
        return {k:round(float(np.mean([r["results"][i]["scores"][k][metric] for r in reports])),6)
                for k in keys}
    measures=[]
    for i,(width,drop) in enumerate(CONFIGS):
        wins=sum(r["results"][i]["scores"]["all"]["accuracy"]>
                 r["results"][0]["scores"]["all"]["accuracy"] for r in reports)
        measures.append(dict(width=width,drop=drop,wins=wins,accuracy=averages(i,"accuracy"),
                             nll=averages(i,"nll")))
    return dict(completed=len(reports),products=sum(r["testProducts"] for r in reports),
                comparisons=sum(t["trained"] for r in reports for t in r["results"]),
                results=measures)


def run(day,one=False):
    end=datetime.fromisoformat(day+"T13:00:00+09:00")
    if not 0<(end-night.now()).total_seconds()<=13*3600:
        raise ValueError("Outside today's KST window")
    def stop():
        return ((night.OUT/"STOP").exists() or (COLLECTION/"STOP").exists()
                or (end-night.now()).total_seconds()<90)
    COLLECTION.mkdir(exist_ok=True,parents=True)
    with night.single(COLLECTION):
        previous=set()
        reports=[]
        for index in range(8):
            path=COLLECTION/f"fold-{index}.json"
            new=not path.exists()
            if new:
                while not stop():
                    batches,ids=snapshot(night.OUT/"matrix")
                    if len(batches)>=12 and len(set(ids)-previous)>=10:
                        break
                    if one:
                        print("More fresh matrices needed")
                        return
                    time.sleep(10)
                else:
                    return
                result=trial(batches,index,stop)
                if not result or stop():
                    return
                night.save(path,dict(time=night.now().isoformat(),source=ids,**result))
            report=night.read(path)
            if report["group"]!=index:
                raise ValueError("Unexpected fold index")
            previous.update(report["source"])
            reports.append(report)
            night.save(COLLECTION/"metrics.json",summarize(reports))
            if new and one:
                print("Fold completed",index+1)
                return


if __name__=="__main__":
    args=argparse.ArgumentParser()
    args.add_argument("--day",required=True)
    args.add_argument("--one",action="store_true")
    opts=args.parse_args()
    run(opts.day,opts.one)
