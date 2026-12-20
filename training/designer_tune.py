"""Offline academic preference study. No distribution or service integration.

Low-rank attention updates and a shared utility head learn from designer votes.
The old UI-specific visual network is fixed, except for separate adapters in
the last two blocks. Each validation fold excludes whole task clusters.
"""
from training import designer_vectors as data
from training.designer_vectors import np,torch,ui,BASE,PLANS
from training.sequence_fit import write
from torch import nn
from torch.nn import functional as F
from safetensors.torch import save_file
from sklearn.model_selection import GroupKFold
from hashlib import sha256
import time
import argparse
import json
import copy

STUDY=BASE/"adapt-v1"
SEEDS=(805,903,2129)
K=5


def version():
    return sha256(PLANS.read_bytes()+ui.WEIGHTS.encode()).hexdigest()


def recreate(head,epoch,seed):
    return STUDY/f"{head}-{epoch}-{seed}"


class Update(nn.Module):
    def __init__(self,layer,rank):
        super().__init__()
        self.layer=layer
        self.a=nn.Linear(layer.in_features,rank,bias=False,device=layer.weight.device)
        self.b=nn.Linear(rank,layer.out_features,bias=False,device=layer.weight.device)
        self.drop=nn.Dropout(.13)
        nn.init.zeros_(self.b.weight)

    def forward(self,x):
        return self.layer(x)+self.b(self.a(self.drop(x)))


class Score(nn.Module):
    def __init__(self,net,query,kind):
        super().__init__()
        self.kind=kind
        self.top=copy.deepcopy(net.vision_model.encoder.layers[10:12])
        self.post=net.vision_model.post_layernorm
        self.project=net.visual_projection
        self.register_buffer("query",query)
        self.vector=nn.Parameter(torch.zeros_like(query))
        if kind not in ("head","attention","branch"):
            raise ValueError("Unknown experiment")
        if kind!="head":
            for block in self.top:
                block.self_attn.q_proj=Update(block.self_attn.q_proj,8)
                block.self_attn.v_proj=Update(block.self_attn.v_proj,8)
                if kind=="branch":
                    block.mlp.fc2=Update(block.mlp.fc2,8)

    def forward(self,tokens):
        n=tokens.size(0)
        x=tokens.flatten(0,1).float()
        if self.training:
            # Randomly attenuate patches, keeping the class vector intact.
            live=(torch.rand((len(x),50,1),device=x.device)>.075).float()
            live[:,0,:]=1.
            x=x*live
        for block in self.top:
            x=block(x,attention_mask=None,causal_attention_mask=None)[0]
        z=F.normalize(self.project(self.post(x[:,0])).float(),dim=-1).reshape(n,4,-1)
        view=(z[:,0]+z[:,1:].mean(1))/2
        return (view*(self.query+self.vector)).sum(-1)


def prepare(device):
    source,tok=ui.frozen()
    concepts=ui.concepts(source,tok)
    delta=(concepts[:,0]-concepts[:,1]).mean(0)
    query=torch.as_tensor(75*delta,device=device)
    # Feature extraction is unsupervised for every input. Only the task-
    # separated training choices are read before model selection and lock.
    vectors=data.read(["tokens"])["tokens"]
    return source,query,torch.as_tensor(vectors,device=device)


def init(bundle,kind,seed):
    torch.manual_seed(seed)
    net,query,x=bundle
    model=Score(net,query,kind).to(x.device)
    if any(w.requires_grad for w in net.parameters()):
        raise ValueError("Base network must remain immutable")
    return model


def weights(rows):
    _,back,count=np.unique(rows[:,1:3],axis=0,return_inverse=True,return_counts=True)
    return 1./count[back]


def stats(choices,z):
    # The route from screenshot id to model input is identical for either side.
    w=weights(choices)
    y=choices[:,-1]
    return [round(float(np.average(f,weights=w)),7) for f in (
            .5+.5*np.sign(z*(2*y-1)),np.logaddexp(0.,-z*(2*y-1)),(1/(1+np.exp(-z.clip(-40,40)))-y)**2)]


@torch.inference_mode()
def score(model,x,pairs):
    model.eval()
    ids,j=np.unique(pairs[:,1:3],return_inverse=True)
    scores=[]
    device=x.device
    for start in range(0,len(ids),32):
        data.showstop()
        selected=ids[start:start+32]
        with torch.autocast(device.type,enabled=device.type=="cuda",dtype=torch.bfloat16):
            values=model(x[selected])
        scores.append(values.cpu().numpy())
    s=np.concatenate(scores)[j.reshape(-1,2)]
    return s[:,0]-s[:,1]


def folds(rows):
    for left,right in GroupKFold(K).split(rows,groups=rows[:,0]):
        if set(rows[left,1:3].ravel())&set(rows[right,1:3].ravel()):
            raise ValueError("Same screen in fit and validation")
        yield left,right


def params(model):
    return {k:p.detach().cpu().contiguous() for k,p in model.named_parameters() if p.requires_grad}


def save(model,path):
    tmp=path.with_suffix(".tmp")
    save_file(params(model),str(tmp))
    tmp.replace(path)
    return sha256(path.read_bytes()).hexdigest()


def fit(bundle,rows,held,kind,seed,epochs,folder):
    folder.mkdir(parents=True,exist_ok=True)
    file=folder/"trained.json"
    if file.exists():
        if json.loads(file.read_bytes())["source"]!=version():
            raise ValueError("Partition changed")
        return
    model=init(bundle,kind,seed)
    tokens=bundle[2]
    device=tokens.device
    adapt=[p for k,p in model.named_parameters() if p.requires_grad and k!="vector"]
    n=sum(x.numel() for x in adapt)+model.vector.numel()
    groups=[{"params":[model.vector],"lr":.022}]
    if adapt:
        groups.append({"params":adapt,"lr":.00045})
    opt=torch.optim.AdamW(groups,weight_decay=.035)
    scheduler=torch.optim.lr_scheduler.CosineAnnealingLR(opt,T_max=epochs,eta_min=.00004)
    rng=np.random.default_rng(seed)
    row_w=weights(rows)
    targets=torch.as_tensor(rows[:,-1],device=device,dtype=torch.float)
    edges=torch.as_tensor(rows[:,1:3],device=device,dtype=torch.long)
    w=torch.as_tensor(row_w,device=device,dtype=torch.float)
    info=[]
    held_scores=[]
    start=time.monotonic()
    for epoch in range(epochs+1):
        data.showstop()
        if epoch:
            order=rng.permutation(len(rows))
            model.train()
            losses=[]
            for i in range(0,len(order),20):
                if not i%200:
                    data.showstop()
                idx=order[i:i+20]
                x=tokens[edges[idx].reshape(-1)]
                opt.zero_grad(set_to_none=True)
                with torch.autocast(device.type,dtype=torch.bfloat16,enabled=device.type=="cuda"):
                    s=model(x).reshape(-1,2)
                    logits=s[:,0]-s[:,1]
                    y=targets[idx]*.95+.025
                    errors=F.binary_cross_entropy_with_logits(logits,y,reduction="none")
                    loss=(errors*w[idx]).sum()/w[idx].sum()
                loss.backward()
                nn.utils.clip_grad_norm_(model.parameters(),1.)
                opt.step()
                losses.append(loss.detach())
            scheduler.step()
        obs=score(model,tokens,held)
        metrics=stats(held,obs)
        if not np.isfinite(metrics).all():
            raise ValueError("Nonfinite comparison")
        if epoch:
            digest=save(model,folder/f"adapter-{epoch}.safetensors")
        else:
            digest=None
        row=dict(epoch=epoch,metrics=metrics,sha=digest,seconds=round(time.monotonic()-start,2))
        if epoch:
            row["training"]=round(float(torch.stack(losses).mean()),7)
        info.append(row)
        held_scores.append(obs)
        if epoch in (1,4,epochs):
            print(kind,seed,folder.name,epoch,n,metrics,row["seconds"],flush=True)
    np.savez_compressed(folder/"scores.npz",scores=np.stack(held_scores),
                        key=sha256(held.tobytes()).hexdigest())
    write(dict(source=version(),parameters=n,kind=kind,seed=seed,epochs=epochs,
               history=info,n=len(rows),held=len(held)),file)


def run(args):
    device=torch.device("cuda" if torch.cuda.is_available() else "cpu")
    records,_=data.cohort(0)
    bundle=prepare(device)
    print("development",len(records),float(torch.cuda.max_memory_allocated()/1024**2),flush=True)
    for seed in SEEDS[:args.seeds]:
        for method in (("head","attention","branch") if args.kind=="all" else [args.kind]):
            folder=recreate(method,args.epochs,seed)
            for i,(left,right) in enumerate(folds(records)):
                if i>=args.folds:
                    break
                data.showstop()
                fit(bundle,records[left],records[right],method,seed,args.epochs,folder/str(i))


if __name__=="__main__":
    cmd=argparse.ArgumentParser()
    cmd.add_argument("--epochs",type=int,default=16)
    cmd.add_argument("--seeds",type=int,choices=(1,2,3),default=1)
    cmd.add_argument("--kind",choices=("head","attention","branch","all"),default="all")
    cmd.add_argument("--folds",type=int,default=K,choices=range(1,K+1))
    with data.awake(True):
        run(cmd.parse_args())
