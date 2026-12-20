"""Same-task comparison, fixed challenger, whole-product uncertainty."""
import argparse
from training import check_choice as audit
from training.context_fit import PICKS,SIZES,PENDING,posterior
import numpy as np

e,night=audit.e,audit.night
LOCK="d5967a4e4eb272275593a061dd88565175ee679c07e13ef16c663d4e1d447399"


def compare(first,net,fresh):
    if night.sha(first)!=audit.LOCK or night.sha(net)!=LOCK:
        raise ValueError("Use locked weights only")
    suffix="02" if fresh else "01"
    rows,styles=audit.sources(fresh)
    raw,_,blob=e.block(0,rows,styles," / choice-holdout-"+suffix)
    report=audit.audit(audit.BytesIO(raw),night.BATCH)
    if not report["ok"] or report["lines"]!=1728:
        raise ValueError(report["issues"])
    products=e.unpack(blob,PICKS).reshape(len(rows),night.BATCH,-1)
    tests=[e.pairs(x,np.random.default_rng(i+83021),times=12) for i,x in enumerate(products)]
    a,b,groups=[np.concatenate(z) for z in zip(*tests)]
    g=e.graph(a)-e.graph(b)
    before=posterior(a,b,g,first)
    combined=posterior(a,b,g,net)
    delta=np.logaddexp(0,-before)-np.logaddexp(0,-combined)
    samples=np.split(delta,np.cumsum([len(t[2]) for t in tests])[:-1])
    average=np.array([d.mean() for d in samples])
    interval=np.random.default_rng(4132).choice(average,(10000,len(rows))).mean(axis=1)
    ci=np.quantile(interval,[.025,.975]).round(6).tolist()
    old=e.evaluate(before,groups)
    new=e.evaluate(combined,groups)
    if not fresh and old!=night.read(night.ROOT/"choice_audit.json")["combined"]:
        raise AssertionError("Original test changed")
    passed=(ci[0]>0 and new["all"]["accuracy"]>old["all"]["accuracy"] and
            new["all"]["nll"]<old["all"]["nll"] and
            all(new[k]["nll"]<=old[k]["nll"]+.01 for k in e.GROUPS))
    return dict(frozen=LOCK,source=report["sha256"],products=len(rows),
                synthetic=True,unseenBins=int((products>=SIZES).sum()),
                baseline=e.evaluate(g,groups),prior=old,combined=new,
                lossGain95=ci,improvedProducts=int((average>0).sum()),passed=passed)


if __name__=="__main__":
    args=argparse.ArgumentParser()
    args.add_argument("--export",action="store_true")
    export=args.parse_args().export
    retained=night.ROOT/"choice-original.json"
    prior=night.read(retained if retained.exists() else audit.OUT)
    net=night.read(PENDING if PENDING.exists() else audit.OUT)
    prior["validated"]=net["validated"]=False
    results=dict(replica=compare(prior,net,True),replay=compare(prior,net,False))
    print(night.stable(results))
    if export:
        if not all(r["passed"] for r in results.values()):
            raise SystemExit("Keep the original network")
        night.save(night.ROOT/"context_audit.json",results)
        night.save(retained,prior)
        night.save(audit.OUT,dict(net,validated=True))
