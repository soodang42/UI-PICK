"""Fit, calibrate and compare palette objectives on development data."""
from training import museum_data as d,museum_net as net
from training.museum_net import np,torch,nn
from training.layout_flow import base,time,json,sha256
from threadpoolctl import threadpool_limits
import argparse

ROOT=d.BASE/"hue-v1"


def folder(kind,seed,epochs):
    return ROOT/f"{kind}-{seed}-{epochs}"


def digest():
    return [sha256(d.output(p).read_bytes()).hexdigest() for p in ("train","dev")]


def load(kind,seed,epochs,device):
    path=folder(kind,seed,epochs)
    log=json.loads((path/"trained.json").read_bytes())
    file=path/"weights.safetensors"
    if (log["kind"]!=kind or log["seed"]!=seed or log["source"]!=digest()
        or log["weights"]!=sha256(file.read_bytes()).hexdigest()):
        raise ValueError("Estimator mismatch")
    model=net.Colors(kind).to(device)
    model.load_state_dict(base.load_file(str(file)))
    return model.eval(),log


def atomic(model,file):
    tmp=file.with_suffix(".tmp")
    base.save_file({k:t.detach().cpu().contiguous() for k,t in model.state_dict().items()},str(tmp))
    tmp.replace(file)
    return sha256(file.read_bytes()).hexdigest()


@torch.inference_mode()
def predict(model,z,support):
    x,v,y=z
    model.eval()
    return torch.cat([model(a,b,support) for a,b in zip(x.split(256),v.split(256))])


def summarise(values,groups):
    # Show the average per work and per creator rather than favoring
    # prolific artists without making that choice visible.
    inv=np.unique(groups,return_inverse=True)[1]
    scaled=np.bincount(inv)
    macro=np.array([(np.bincount(inv,weights=v)/scaled).mean() for v in values.T])
    return dict(perWork=values.astype(float).mean(0).round(6).tolist(),perArtist=macro.round(6).tolist())


def assess(p,z,support,groups):
    return summarise(net.metrics(p,z[2],support),groups)


def fit(train,groups,dev,held,support,kind,seed,epochs):
    output=folder(kind,seed,epochs)
    device=support.device
    output.mkdir(exist_ok=True,parents=True)
    if (output/"trained.json").exists():
        _,log=load(kind,seed,epochs,device)
        print("existing",output.name,log["best"]["dev"],flush=True)
        return
    x,valid,y=train
    torch.manual_seed(seed)
    model=net.Colors(kind).to(device)
    opt=torch.optim.AdamW(model.parameters(),lr=.0032,weight_decay=.018)
    cosine=torch.optim.lr_scheduler.CosineAnnealingLR(opt,T_max=epochs,eta_min=.00006)
    target=net.problem(y,support)
    _,inv,counts=np.unique(groups,return_counts=True,return_inverse=True)
    mass=torch.as_tensor((1./np.sqrt(counts[inv])),device=device,dtype=torch.float)
    best=None
    tag=digest()
    track=[]
    start=time.monotonic()
    for epoch in range(1,epochs+1):
        d.halt()
        model.train()
        losses=[]
        for j in torch.randperm(len(x),device=device).split(256):
            p=model(x[j],valid[j],support)
            losses_batch=net.objective(p,target[j])
            loss=(losses_batch*mass[j]).sum()/mass[j].sum()
            opt.zero_grad(set_to_none=True)
            loss.backward()
            nn.utils.clip_grad_norm_(model.parameters(),1.)
            opt.step()
            losses.append(loss.detach())
        cosine.step()
        if epoch%3 and epoch not in (1,epochs):
            continue
        evaluated=assess(predict(model,dev,support),dev,support,held)
        report=dict(epoch=epoch,loss=round(float(torch.stack(losses).mean()),6),
                    dev=evaluated,seconds=round(time.monotonic()-start,2))
        if not np.isfinite([*evaluated["perArtist"],report["loss"]]).all():
            raise ValueError("Diverging loss")
        track.append(report)
        if best is None or best["dev"]["perArtist"][2]>evaluated["perArtist"][2]:
            weight=atomic(model,output/"weights.safetensors")
            best=report
        log=dict(source=tag,seed=seed,kind=kind,epochs=epochs,history=track,best=best,weights=weight)
        base.write(log,output/"progress.json")
        if epoch in (1,epochs) or epoch%30==0:
            print(output.name,epoch,report["seconds"],evaluated["perArtist"],best["epoch"],flush=True)
    base.write(log,output/"trained.json")


def launch(args):
    device=base.select_device()
    torch.set_float32_matmul_precision("highest")
    grid=net.grid(device)
    train,valid=[d.observations(k) for k in ("train","dev")]
    if set(train[2])&set(valid[2]):
        raise ValueError("Artist overlap")
    a,b=net.pack(train,device),net.pack(valid,device)
    print("works",len(a[0]),len(b[0]),device,flush=True)
    for k,v in net.with_baselines(*b,grid).items():
        print(k,assess(v,b,grid,valid[2])["perArtist"],flush=True)
    for seed in base.SEEDS[:args.seeds]:
        for kind in net.MODELS:
            fit(a,train[2],b,valid[2],grid,kind,seed,args.epochs)


if __name__=="__main__":
    p=argparse.ArgumentParser()
    p.add_argument("--seeds",type=int,choices=(1,2,3),default=3)
    p.add_argument("--epochs",type=int,default=90)
    with base.awake(True),threadpool_limits(limits=2):
        launch(p.parse_args())
