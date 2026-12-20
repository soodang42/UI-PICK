"""Train and evaluate context models on local numerical descriptors."""
from training import role_net as m
from training.role_net import pair,torch,np
from training import sequence_fit as base
from hashlib import sha256
import json
import argparse


def source(limit):
    return {name:sha256((pair.ROOT/f"{limit}-{name}.npz").read_bytes()).hexdigest() for name in ("train","dev")}


def folder(limit,task,arch,seed,epochs,varied=False):
    return pair.ROOT/("varied-v1" if varied else "study-v1")/f"{limit}-{task}-{arch}-{seed}-{epochs}"


def train(limit,train,dev,task,arch,seed,epochs,device,varied=False):
    dest=folder(limit,task,arch,seed,epochs,varied)
    dest.mkdir(parents=True,exist_ok=True)
    log=dest/"summary.json"
    weights=dest/"best.safetensors"
    if log.exists():
        info=json.loads(log.read_bytes())
        if info["source"]!=source(limit) or info["weights"]!=sha256(weights.read_bytes()).hexdigest():
            raise ValueError("Old study")
        print("existing",dest.name,info["best"],flush=True)
        return
    torch.manual_seed(seed)
    net=m.Assignment(task,arch).to(device)
    optimizer=torch.optim.AdamW(net.parameters(),lr=.0018,weight_decay=.015)
    schedule=torch.optim.lr_scheduler.CosineAnnealingLR(optimizer,epochs,eta_min=.00012)
    training=m.table(train,task,device)
    validation=m.table(dev,task,device)
    comparisons=m.draw(dev,task,72041,12)
    separate=m.table(train,task,device,True) if varied else None
    checks=[(validation,comparisons)]
    if varied:
        checks.append((m.table(dev,task,device,True),m.draw(dev,task,72041,12,"off")))
        checks.append((validation,m.draw(dev,task,72041,12,"within")))
    trace=[]
    best=float("inf")
    for epoch in range(1,epochs+1):
        m.stop()
        rng=np.random.default_rng(seed+epoch*307)
        modes=["standard","off","within"] if varied else ["standard"]
        batches=[]
        for j,mode in enumerate(modes):
            data=m.draw(train,task,seed+epoch*307+j*1409,2,mode)
            rng.shuffle(data)
            for i in range(0,len(data),192):
                batches.append((mode=="off",data[i:i+192,:2]))
        if varied:
            rng.shuffle(batches)
        net.train()
        running=[]
        for i,(obscure,samples) in enumerate(batches):
            if i%16==0:
                m.stop()
            ix=torch.as_tensor(samples,device=device)
            optimizer.zero_grad(set_to_none=True)
            diff,_=m.comparison(net,separate if obscure else training,ix)
            loss=(torch.nn.functional.softplus(-diff)+.025*diff).mean()
            loss.backward()
            torch.nn.utils.clip_grad_norm_(net.parameters(),1.)
            optimizer.step()
            running.append(diff.detach())
        results=np.mean([m.measures(m.predict(net,ctx,queries)) for ctx,queries in checks],axis=0).round(6).tolist()
        score=results[1]
        line=dict(epoch=epoch,train=m.measures(torch.cat(running).cpu().numpy()),validation=results,pairs=sum(len(q) for _,q in batches))
        trace.append(line)
        if score<best:
            best=score
            selected=line
            base.save_file({k:v.detach().cpu().contiguous() for k,v in net.state_dict().items()},str(weights))
        if epoch%10==0:
            print(dest.name,epoch,results,"best",round(best,5),flush=True)
        schedule.step()
    chosen=base.load_file(str(weights))
    net.load_state_dict(chosen)
    report={}
    for mode in (("standard","within","off","hard") if task=="ink" else ("standard","within","off")):
        selectedpairs=m.draw(dev,task,72041,12,mode)
        if len(selectedpairs)<5:
            continue
        ctx=validation if mode!="off" else m.table(dev,task,device,True)
        pred=m.predict(net,ctx,selectedpairs)
        plain=m.predict(None,ctx,selectedpairs)
        report[mode]=dict(n=len(selectedpairs),metrics=m.measures(pred),familiar=m.measures(plain)[0])
    print(dest.name,selected["epoch"],{k:v["metrics"][0] for k,v in report.items()},flush=True)
    base.write(dict(task=task,arch=arch,source=source(limit),seed=seed,best=selected,
                    weights=sha256(weights.read_bytes()).hexdigest(),curve=trace,dev=report,varied=varied),log)


def run(args):
    dev=base.select_device()
    a,b=pair.data(args.limit,"train"),pair.data(args.limit,"dev")
    if set(a[1][:,1])&set(b[1][:,1]):
        raise ValueError("Overlapping groups")
    print("device",dev,"screens",args.limit,"rows",len(a[0]),len(b[0]),flush=True)
    for seed in base.SEEDS[:args.seeds]:
        for name in pair.TASKS if args.task=="both" else [args.task]:
            for model in m.ARCHS if args.arch=="all" else [args.arch]:
                train(args.limit,a,b,name,model,seed,args.epochs,dev,args.varied)


if __name__=="__main__":
    p=argparse.ArgumentParser()
    p.add_argument("--limit",type=int,required=True)
    p.add_argument("--epochs",type=int,default=24)
    p.add_argument("--seeds",type=int,choices=(1,2,3),default=1)
    p.add_argument("--task",choices=(*pair.TASKS,"both"),default="both")
    p.add_argument("--arch",choices=(*m.ARCHS,"all"),default="all")
    p.add_argument("--varied",action="store_true")
    options=p.parse_args()
    with base.awake(True):
        run(options)
