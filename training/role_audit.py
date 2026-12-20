"""Measure whether context beats geometry and nearby swatches on matched pairs.

For stricter checks, omit swaps that change foreground polarity, or place
ink taller than the receiving box. Measurements come from photographs of UIs
and should never be interpreted as true font metadata or votes for beauty.
"""
from training import role_fit as fit
from training.role_fit import m,pair,base,np,sha256,json
from training.sequence_audit import appraisal
import argparse


def eligible(data,task,entries):
    fields=data[0]
    a,b=entries[:,:2].T
    x,y=fields[a],fields[b]
    if task=="letter":
        # Undo normalization to get viewport-relative ink height.
        u,v=np.exp(x[:,10])*720/1280,np.exp(y[:,10])*720/1280
        ha,hb=x[:,3]-x[:,2],y[:,3]-y[:,2]
        return ((np.minimum(u,v)>.1*np.maximum(ha,hb))&
                (np.maximum(u,v)<=np.minimum(ha,hb)+1e-6))
    u,v=x[:,7],y[:,7]
    ha,hb=x[:,4],y[:,4]
    return ((u-ha)*(v-ha)>0)&((u-hb)*(v-hb)>0)&(np.abs(ha-hb)<.12)


def joint(data,task,mode):
    sample=m.draw(data,task,801944,12,mode)
    accepted=eligible(data,task,sample)
    return sample[accepted],len(sample)


def no_copy(data,entries,task,mode):
    # Neither possible treatment may already be visible at either site.
    d,l,c,other=data
    ids=entries[:,:2]
    ctx=(other if mode=="off" else c)[ids]
    live=(ctx>=0)&(ctx!=ids[:,::-1,None])
    chosen=pair.TASKS[task]
    f=d[:,chosen]
    distances=np.linalg.norm(f[ctx]-f[ids][:,:,None,:],axis=-1)
    alternatives=np.linalg.norm(f[ctx]-f[ids[:,::-1]][:,:,None,:],axis=-1)
    distances=np.minimum(distances,alternatives)
    limits=.04 if task=="ink" else .18
    return ~np.any(live&(distances<limits),axis=(1,2))


def load(arch,task,device,args):
    config=fit.source(args.limit)
    nets=[]
    digests=[]
    for seed in base.SEEDS[:args.seeds]:
        folder=fit.folder(args.limit,task,arch,seed,args.epochs,True)
        meta=json.loads((folder/"summary.json").read_bytes())
        weights=folder/"best.safetensors"
        if (meta["source"]!=config or meta["weights"]!=sha256(weights.read_bytes()).hexdigest()
                or (meta["task"],meta["arch"],meta["seed"])!=(task,arch,seed)):
            raise ValueError("Changed checkpoint")
        net=m.Assignment(task,arch).to(device)
        net.load_state_dict(base.load_file(str(weights)),strict=True)
        nets.append(net.eval())
        digests.append(meta["weights"])
    return nets,digests


def record(hits,entries):
    averages={k:round(float(x.mean()),6) for k,x in hits.items()}
    candidate=hits["focus"]
    intervals={k:appraisal(candidate-z,entries[:,2]) for k,z in hits.items() if k!="focus"}
    return dict(pairs=len(entries),blocks=len(np.unique(entries[:,2])),accuracy=averages,gain95=intervals)


def evaluate(data,models,device,task):
    output={}
    for mode in ("standard","within","off"):
        entries,old=joint(data,task,mode)
        if len(entries)<20:
            raise ValueError("Too little data")
        mask=no_copy(data,entries,task,mode)
        cache=m.table(data,task,device,mode=="off")
        scores=dict(familiar=m.predict(None,cache,entries))
        for arch,(nets,digests) in models.items():
            scores[arch]=np.mean([m.predict(net,cache,entries) for net in nets],axis=0)
        hits={k:m.hits(z) for k,z in scores.items()}
        report=record(hits,entries)
        report["before"]=old
        if mask.sum()>=20:
            report["unseen"]=record({k:v[mask] for k,v in hits.items()},entries[mask])
        report["groups"]=len(np.unique(data[1][entries[:,:2],1]))
        report["apps"]=len(np.unique(data[1][entries[:,:2],0]))
        print(task,mode,len(entries),report["accuracy"],"novel",int(mask.sum()),
              report.get("unseen",{}).get("accuracy"),flush=True)
        output[mode]=report
    return output


def run(args):
    device=base.select_device()
    part="final" if args.confirm else "dev"
    if args.confirm and (args.limit!=3176 or args.seeds!=3):
        raise ValueError("Final split is reserved")
    dest=pair.ROOT/f"symmetric-review-{args.limit}-{args.seeds}-{args.epochs}-{part}.json"
    checked=pair.ROOT/f"symmetric-review-{args.limit}-{args.seeds}-{args.epochs}-dev.json"
    if dest.exists():
        print("Already recorded")
        return
    report=dict(sets=fit.source(args.limit),part=part,weights={},metrics={})
    if args.confirm:
        decision=json.loads(checked.read_bytes())
        if not decision["eligible"]:
            raise ValueError("No approval from development tests")
    data=pair.data(args.limit,part)
    if set(data[1][:,1])&set(pair.data(args.limit,"train")[1][:,1]):
        raise ValueError("App leakage")
    for task in pair.TASKS:
        m.stop()
        models={arch:load(arch,task,device,args) for arch in m.ARCHS}
        weights={k:w for k,(_,w) in models.items()}
        if args.confirm and weights!=decision["weights"][task]:
            raise ValueError("Training results changed")
        report["weights"][task]=weights
        report["metrics"][task]=evaluate(data,models,device,task)
    # Require gain over the isolated model and the nearest visible element
    # for both cross-app and in-screen comparisons. Cross-role and novel
    # trials are more demanding and reported separately regardless of outcome.
    report["eligible"]=bool(all(item[k]["gain95"][ref][0]>0 for item in report["metrics"].values()
                                for k in ("standard","within") for ref in ("single","familiar")))
    base.write(report,dest)
    print(part,report["eligible"])


if __name__=="__main__":
    cmd=argparse.ArgumentParser()
    cmd.add_argument("--limit",type=int,required=True)
    cmd.add_argument("--seeds",type=int,choices=(1,2,3),default=3)
    cmd.add_argument("--epochs",type=int,default=30)
    cmd.add_argument("--confirm",action="store_true")
    with base.awake(True):
        run(cmd.parse_args())
