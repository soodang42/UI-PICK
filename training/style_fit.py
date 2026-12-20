"""Fit conditional mobile UI element distributions and measure unseen colors."""
from training import style_distribution as model, role_fit as fit
from training.style_distribution import np,torch
from training import role_net as rn,role_pairs as pair
from training.role_fit import base,sha256
import json
import argparse
import time

STORE=pair.ROOT/"density-v1"


def folder(limit,arch,width,components,epochs,seed):
    return STORE/f"{limit}-{arch}-{width}-{components}-{epochs}-{seed}"


def group_mean(metric,ids):
    indices=np.unique(ids,return_inverse=True)[1]
    count=np.bincount(indices)
    return np.mean(np.bincount(indices,weights=metric)/count)


def summary(matrix,data,mode):
    apps=data.which[data.pool,0]
    new=matrix[:,4]>.5
    nll,field,ink,text,_,direction,excess=matrix.T
    result={k:round(float(v),6) if v is not None else None for k,v in {
            "density":group_mean(nll,apps),"field":group_mean(field,apps),
            "ink":group_mean(ink,apps),"glyph":group_mean(text,apps),
            "newInk":group_mean(ink[new],apps[new]) if new.any() else None,"polarity":group_mean(direction,apps),
            "newElements":int(new.sum()),"newApps":int(len(np.unique(apps[new]))),
            "largeNorm":group_mean(excess,apps)}.items()}
    if mode!="all":
        result.pop("field")
    return result


def fit_model(data,held,args,arch,seed,device):
    output=folder(args.limit,arch,args.width,args.components,args.epochs,seed)
    output.mkdir(exist_ok=True,parents=True)
    path=output/"model.safetensors"
    source=fit.source(args.limit)
    if (output/"results.json").exists():
        prior=json.loads((output/"results.json").read_bytes())
        if sha256(path.read_bytes()).hexdigest()!=prior["weights"] or source!=prior["source"] or prior["repeats"]!=args.repeats:
            raise ValueError("Unexpected weights")
        print("already trained",output.name)
        return
    if set(data.which[:,1])&set(held.which[:,1]):
        raise ValueError("App overlap")
    torch.manual_seed(seed)
    rng=np.random.default_rng(seed)
    kwargs=dict(width=args.width,arch=arch,count=args.components)
    net=model.Reconstruct(**kwargs).to(device)
    opt=torch.optim.AdamW(net.parameters(),lr=.0016,weight_decay=.018)
    cosine=torch.optim.lr_scheduler.CosineAnnealingLR(opt,T_max=args.epochs,eta_min=.000065)
    keep=[]
    min_score=float("inf")
    start=time.monotonic()
    print(output.name,"examples",data.n,"known",len(data.pool),"validation",len(held.pool),flush=True)
    for epoch in range(1,args.epochs+1):
        rn.stop()
        net.train()
        loss=[]
        for loop in range(args.repeats):
            perm=rng.permutation(data.n)
            for j in range(0,len(perm),256):
                if j%4096==0:
                    rn.stop()
                inputs,y,full,w,_=data.batch(perm[j:j+256])
                opt.zero_grad(set_to_none=True)
                outputs=net(*inputs)
                value=model.objective(outputs,y,full,w)
                value.backward()
                torch.nn.utils.clip_grad_norm_(net.parameters(),1.)
                opt.step()
                loss.append(value.detach())
        cosine.step()
        if epoch%2 and epoch!=args.epochs:
            continue
        scores={k:summary(model.metrics(net,held,k),held,k) for k in model.SETTINGS}
        score=float(np.mean([a["density"] for a in scores.values()]))
        if not np.isfinite(score):
            raise ValueError("Nonfinite test loss")
        row=dict(epoch=epoch,loss=round(float(torch.stack(loss).mean()),5),
                 validation=round(score,6),held=scores,seconds=round(time.monotonic()-start,2))
        keep.append(row)
        if score<min_score:
            min_score=score
            best=row
            temp=path.with_suffix(".part")
            base.save_file({k:v.cpu().contiguous() for k,v in net.state_dict().items()},str(temp))
            temp.replace(path)
            stamp=sha256(path.read_bytes()).hexdigest()
        record=dict(seed=seed,source=source,params=kwargs,history=keep,best=best,
                    weights=stamp,part="development",repeats=args.repeats)
        base.write(record,output/"progress.json")
        if epoch%20==0 or epoch in (2,args.epochs):
            print(arch,epoch,row["seconds"],score,round(min_score,5),best["held"]["different"]["ink"],flush=True)
    base.write(record,output/"results.json")
    print(output.name,best["epoch"],{k:[v["ink"],v["newInk"],v["glyph"]] for k,v in best["held"].items()},flush=True)


if __name__=="__main__":
    parser=argparse.ArgumentParser()
    parser.add_argument("--limit",type=int,required=True)
    parser.add_argument("--epochs",type=int,default=80)
    parser.add_argument("--width",type=int,default=96)
    parser.add_argument("--components",type=int,default=8)
    parser.add_argument("--arch",choices=(*model.ARCHS,"all"),default="all")
    parser.add_argument("--seeds",type=int,choices=(1,2,3),default=1)
    parser.add_argument("--repeats",type=int,default=2)
    args=parser.parse_args()
    with base.awake(True):
        device=base.select_device()
        data,held=(model.Items(pair.data(args.limit,k),device) for k in ("train","dev"))
        for seed in base.SEEDS[:args.seeds]:
            for name in model.ARCHS if args.arch=="all" else [args.arch]:
                fit_model(data,held,args,name,seed,device)
