"""Conditional distributions of color and type from context in real applications.

Fit a mixture density network for a missing element. The model sees role,
bounds and (optionally) the local field of the unknown element. Appearance
of the target is never a query input. Fixed cohort membership predates training.
"""
from training.role_net import np,torch,nn
from torch.nn import functional as F
import math

ARCHS=("target","neighbors","attend")
SETTINGS=("foreground","different","all")
TASKS=("surface","foreground","glyphs")
CENTER=(.5,0.,0.,.5,0.,0.,-3.3,-5.6,-1.35,-3.)
SCALE=(2.,7.,7.,2.,7.,7.,1.3,1.5,1.5,1.)
# The noise floor prevents a point mass at pure white or pure black and
# acknowledges interpolation, quantization and anti-aliasing noise.
FLOOR=(.045,.065,.065,.045,.065,.065,.06,.09,.11,.11)


def geometry(d):
    b=d[:,:4]
    size=b[:,[1,3]]-b[:,[0,2]]
    return np.column_stack((b*2-1,(np.log(size)+2.5)/2))


def encode(d):
    return np.column_stack((geometry(d),(d[:,4:]-np.array(CENTER))*np.array(SCALE)))


def transform(z):
    return z/z.new_tensor(SCALE)+z.new_tensor(CENTER)


class Items:
    def __init__(self,cohort,device):
        d,l,normal,without=cohort
        self.device=device
        self.n=len(d)
        if not self.n or np.any(l[:,2]==0):
            raise ValueError("Need labeled elements")
        pad=self.n
        numeric=encode(d).astype(np.float32)
        self.x=torch.as_tensor(np.vstack([numeric,np.zeros((1,16),np.float32)]),device=device)
        self.roles=torch.as_tensor(np.append(l[:,2],0),device=device)
        self.order=torch.as_tensor(np.where(normal<0,pad,normal),device=device,dtype=torch.long)
        self.other=torch.as_tensor(np.where(without<0,pad,without),device=device,dtype=torch.long)
        self.which=l
        self.pool=np.flatnonzero((without>=0).sum(1)>=2)
        self.ink=torch.as_tensor(np.vstack([d[:,7:10],np.zeros((1,3),np.float32)]),device=device)
        self.mass=torch.as_tensor(1./np.sqrt(np.unique(l[:,0],return_counts=True)[1][
            np.unique(l[:,0],return_inverse=True)[1]]),dtype=torch.float,device=device)

    def batch(self,indices,mode="mixed"):
        i=torch.as_tensor(indices,device=self.device,dtype=torch.long)
        shape=(len(i),1)
        if mode=="mixed":
            hard=torch.rand(shape,device=i.device)<.5
            full=torch.rand(shape,device=i.device)<.42
        elif mode in SETTINGS:
            hard=torch.full(shape,mode=="different",device=i.device)
            full=torch.full(shape,mode=="all",device=i.device)
        else:
            raise ValueError("Unsupported measurement mode")
        neighbours=torch.where(hard,self.other[i],self.order[i])
        if mode=="mixed":
            dropout=torch.rand(shape,device=i.device)*.38
            neighbours=neighbours.masked_fill(torch.rand(neighbours.shape,device=i.device)<dropout,self.n)
        # The full 10-D target appears only to the right of the return tuple.
        # With a known surface no ink/glyph estimate is supplied.
        x=self.x[i,:9].clone()
        x[:,6:]=x[:,6:].masked_fill(full,0.)
        target=torch.cat((x,full.float()),-1)
        params=(target,self.roles[i],self.x[neighbours],self.roles[neighbours])
        return params,self.x[i,6:],full[:,0],self.mass[i],neighbours


class Block(nn.Module):
    def __init__(self,input_dim,width):
        super().__init__()
        self.model=nn.Sequential(nn.Linear(input_dim,width),nn.SiLU(),nn.Linear(width,width),nn.LayerNorm(width))
    def forward(self,x):
        return self.model(x)


class Reconstruct(nn.Module):
    def __init__(self,arch,width=96,count=8):
        super().__init__()
        if arch not in ARCHS or width%4:
            raise ValueError("Unsupported network")
        self.arch=arch
        self.count=count
        self.role=nn.Embedding(14,12,padding_idx=0)
        self.project=Block(10+12,width)
        if arch!="target":
            self.context=Block(16+12+6*2+3+1,width)
            self.update=Block(2*width,width)
        if arch=="attend":
            self.category=nn.Linear(width,width)
            self.match=nn.Linear(width,width)
            self.focus=nn.Linear(width,width)
        self.head=nn.Sequential(nn.Linear(width,width*2),nn.SiLU(),nn.Linear(width*2,21*count))
        self.register_buffer("floor",torch.tensor(FLOOR))

    def forward(self,x,query,y,role):
        h=self.project(torch.cat((x,self.role(query)),dim=-1))
        if self.arch!="target":
            distance=y[...,:6]-x[:,None,:6]
            related=role==query[:,None]
            field=(y[...,6:9]-x[:,None,6:9]).abs()*(1-x[:,None,9:10])
            live=role!=0
            items=self.context(torch.cat((y,self.role(role),distance,distance.abs(),
                                          field,related.float().unsqueeze(-1)),dim=-1))
            if self.arch=="attend":
                q=self.category(h).unflatten(-1,(4,-1))
                k=self.match(items).unflatten(-1,(4,-1))
                v=self.focus(items).unflatten(-1,(4,-1))
                energy=(k*q[:,None]).sum(-1)/math.sqrt(q.size(-1))
                p=energy.masked_fill(~live.unsqueeze(-1),-1e4).softmax(1)*live.unsqueeze(-1)
                fused=(p.unsqueeze(-1)*v).sum(1).flatten(1)
            else:
                fused=(items*live.unsqueeze(-1)).sum(1)/live.sum(1,keepdims=True).clamp_min(1)
            h=h+self.update(torch.cat((h,fused),dim=1))
        params=self.head(h).unflatten(-1,(self.count,21)).float()
        modes=params[...,0].log_softmax(-1)
        centers=params[...,1:11]
        deviations=F.softplus(params[...,11:].clamp(-12.,6.))+self.floor
        return modes,centers,deviations


def losses(parameters,out,full):
    modes,centers,scales=parameters
    likelihood=-.5*((out[:,None]-centers)/scales).square()-scales.log()-.5*math.log(2*math.pi)
    ll=likelihood[:,:,3:].sum(-1)+likelihood[:,:,:3].sum(-1)*full[:,None]
    return -torch.logsumexp(ll+modes,dim=1)/(7+full.float()*3)


def objective(parameters,target,complete,weight):
    modes,centers,_=parameters
    score=losses(parameters,target,complete)
    # A small expected-value loss counters overconfident rare mixtures.
    expectation=(modes.exp().unsqueeze(-1)*centers).sum(1)
    error=(expectation-target).abs()
    difference=(error[:,3:].sum(1)+error[:,:3].sum(1)*complete)/(7+complete.float()*3)
    return ((score+.14*difference)*weight).sum()/weight.sum()


def sample(parameters,uniform=None):
    modes,centers,_=parameters
    if uniform is None:
        index=modes.argmax(1)
    else:
        index=(uniform[:,None]>modes.exp().cumsum(-1)).sum(1).clamp_max(modes.shape[1]-1)
    selected=centers[torch.arange(len(centers),device=centers.device),index]
    return transform(selected)


@torch.no_grad()
def metrics(net,evaluation,mode):
    net.eval()
    numbers=[]
    for start in range(0,len(evaluation.pool),384):
        ix=evaluation.pool[start:start+384]
        params,y,complete,_,neighbors=evaluation.batch(ix,mode)
        distribution=net(*params)
        point=sample(distribution)
        gold=transform(y)
        delta=(point-gold).abs()
        raw=losses(distribution,y,complete)
        color=delta[:,3:6].norm(dim=1)
        # A continuous isolation slice. A previously unseen ink is difficult
        # for both NN and learned interpolation. No selection uses this flag.
        nearest=(evaluation.ink[neighbors]-gold[:,None,3:6]).norm(dim=-1)
        is_novel=(nearest.masked_fill(neighbors==evaluation.n,1.).amin(1)>.04)
        observed=point[:,:3] if mode=="all" else gold[:,:3]
        signed=(point[:,3]-observed[:,0])*(gold[:,3]-gold[:,0])
        vals=[raw,delta[:,:3].norm(dim=1),color,delta[:,6:].mean(1),is_novel.float(),
              (signed>0).float(),(point[:,3:6].norm(dim=-1)>1.02).float()]
        numbers.append(torch.stack(vals,-1).cpu().numpy())
    return np.vstack(numbers)
