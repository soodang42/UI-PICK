"""Score the contribution of a proposed property in the rest of a mobile UI.

The task is assignment. It cannot be won using only the colors in isolation,
or only the favorability of one screen. The same small network serves each
location, without any indication of which assignment is original.
"""
from training import role_pairs as pair
from training.sequence_model import torch,nn
from training.sequence_fit import np

ARCHS=("single","mean","focus")


def normalize(x,task):
    # Fixed scales independent of all training and test examples.
    a=x[:,:4]
    sizes=a[:,[1,3]]-a[:,[0,2]]
    geom=np.column_stack([a*2-1,(np.log(sizes)+2.5)/2])
    lab=(x[:,4:10]-np.array([.5,0,0]*2))*np.array([2,6,6]*2)
    if task=="ink":
        fields=lab
    elif task=="letter":
        strokes=(x[:,10:14]+np.array([3.6,6.,1.6,2.2]))/1.25
        # For glyph measurements withhold ink, thickness, density, and span
        # jointly. Do not recover one from another using an algebraic shortcut.
        fields=np.column_stack([lab[:,:3],strokes])
    else:
        raise ValueError(task)
    return np.column_stack([geom,fields]).clip(-4,4).astype(np.float32)


def table(arrays,task,dev,exclude=False):
    descriptors,info,context,without=arrays
    values=normalize(descriptors,task)
    n=len(values)
    ids=np.where((without if exclude else context)<0,n,without if exclude else context)
    data=torch.as_tensor(np.vstack([values,np.zeros((1,values.shape[1]),np.float32)]),device=dev)
    roles=torch.as_tensor(np.append(info[:,2],0),device=dev,dtype=torch.long)
    context=torch.as_tensor(ids,dtype=torch.long,device=dev)
    return data,roles,context


def exchange(cache,indices):
    data,roles,neighbours=cache
    others=neighbours[indices]
    # A within-screen test also withholds the exchanged partner. Mask it in
    # both assignments. All cross-screen pairs already have disjoint context.
    partner=indices.flip(1)
    keep=(others!=partner[:,:,None])&(others!=len(data)-1)
    original=data[indices]
    swapped=torch.cat((original[:,:,:9],original.flip(1)[:,:,9:]),dim=2)
    return torch.stack([original,swapped],dim=2),roles[indices],data[others],roles[others],keep


class Assignment(nn.Module):
    def __init__(self,task,arch,width=64):
        super().__init__()
        if arch not in ARCHS:
            raise ValueError(arch)
        self.arch=arch
        self.task=task
        self.role=nn.Embedding(14,10,padding_idx=0)
        n=12 if task=="ink" else 13
        def block(inputs,units):
            return nn.Sequential(nn.Linear(inputs,units),nn.SiLU(),nn.Linear(units,units),nn.SiLU())
        self.first=block(n+10+(3 if task=="ink" else 0),width)
        if arch!="single":
            self.context=block(n+10,width)
            self.joint=block(width*2+2*n+4,width)
            if arch=="focus":
                self.key=nn.Linear(width,4)
        self.last=nn.Sequential(nn.Linear(width if arch=="single" else width*2,width),
                                nn.SiLU(),nn.Linear(width,1))

    def forward(self,x,who,y,roles,keep):
        # x: batch x location x hypothesis x descriptor
        tag=self.role(who)[:,:,None,:].expand(-1,-1,x.shape[2],-1)
        row=[x,tag]
        if self.task=="ink":
            row.append((x[...,6:9]-x[...,9:12]).abs())
        hidden=self.first(torch.cat(row,-1))
        if self.arch!="single":
            context=self.context(torch.cat((y,self.role(roles)),dim=-1))
            delta=x.unsqueeze(3)-y.unsqueeze(2)
            query=hidden.unsqueeze(3).expand(-1,-1,-1,y.shape[2],-1)
            target=context.unsqueeze(2).expand(-1,-1,x.shape[2],-1,-1)
            similar=(who[:,:,None]==roles)[:,:,None,:,None].expand_as(delta[...,:1])
            diff=delta[...,9:]
            relation=[query,target,delta,delta.abs(),similar.float(),
                      delta[...,6:9].square().sum(-1,keepdim=True),
                      diff.square().sum(-1,keepdim=True),
                      torch.exp(-25*diff.square().sum(-1,keepdim=True))]
            joint=self.joint(torch.cat(relation,dim=-1))
            mask=keep[:,:,None,:,None]
            if self.arch=="focus":
                alpha=self.key(joint).masked_fill(~mask,-1e4).softmax(-2)*mask
                attended=(alpha.unsqueeze(-1)*joint.unflatten(-1,(4,-1))).sum(-3).flatten(-2)
            else:
                attended=(joint*mask).sum(-2)/mask.sum(-2).clamp_min(1)
            hidden=torch.cat([hidden,attended],dim=-1)
        return self.last(hidden).squeeze(-1)


def comparison(net,cache,pairs):
    scores=net(*exchange(cache,pairs))
    delta=scores[:,:,0]-scores[:,:,1]
    return delta.sum(-1),delta


def familiar(cache,pairs):
    # Re-use the closest already visible color or text treatment. The role
    # match and surface determine which elements may act as exemplars.
    x,who,y,roles,mask=exchange(cache,pairs)
    fg=x[:,:,:,None,9:]-y[:,:,None,:,9:]
    surface=x[:,:,:,None,6:9]-y[:,:,None,:,6:9]
    penalty=(who[:,:,None]!=roles)[:,:,None,:].float()
    dissimilarity=fg.square().sum(-1)+.2*surface.square().sum(-1)+.04*penalty
    cost=dissimilarity.masked_fill(~mask[:,:,None,:],1000.).amin(-1)
    return (cost[:,:,1]-cost[:,:,0]).sum(-1)


def stop():
    if (pair.r.LOCAL/"STOP").exists() or (pair.r.FOLDER/"STOP").exists():
        raise SystemExit("Stopped")


@torch.no_grad()
def predict(net,cache,entries):
    if net is not None:
        net.eval()
    outputs=[]
    for i in range(0,len(entries),384):
        pairs=torch.as_tensor(entries[i:i+384,:2],device=cache[0].device,dtype=torch.long)
        z=familiar(cache,pairs) if net is None else comparison(net,cache,pairs)[0]
        outputs.append(z.cpu().numpy())
    return np.concatenate(outputs)


def hits(z):
    return .5+.5*np.sign(np.where(np.abs(z)<1e-6,0.,z))


def measures(z):
    return [round(float(v),6) for v in (hits(z).mean(),np.logaddexp(0,-z).mean())]


def draw(arrays,task,seed,repeats=4,mode="standard"):
    values,loc,ctx,other=arrays
    return pair.draw(values,loc,other if mode=="off" else ctx,task,seed,repeats,
                     "within" if mode=="within" else "cross",mode=="hard")
