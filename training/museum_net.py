"""Learn a conditional hue distribution while preserving global rotations.

Each swatch predicts a distribution of hue offsets. The weights sum across
both swatches and offsets, allowing the model to choose among competing hues.
Only the observed swatches are available. The target hue, chroma, luminance,
and share are never inputs. This is a color matching task, not a taste score.
"""
from training.layout_flow import torch,nn,F,np
import math

MODELS=("plain","pair","offset","wide")
BINS=72


def color_input(x):
    L=x[:,:,:1]
    ab=x[:,:,1:]
    c=ab.norm(dim=2,keepdim=True)
    axis=ab/c.clamp_min(1e-9)
    delta=L[:,:,None]-L[:,None]
    dc=c[:,:,None]-c[:,None]
    dx=(axis[:,:,None]*axis[:,None]).sum(-1,keepdim=True)
    cross=(axis[:,:,None,0:1]*axis[:,None,:,1:]-axis[:,:,None,1:]*axis[:,None,:,0:1])
    own=torch.cat([(L-.55)*3,c*10,(L-.5).abs()*3],-1)
    peers=own[:,None].expand(-1,L.shape[1],-1,-1)
    pair=torch.cat([peers,delta,delta.abs(),dc*10,dc.abs()*10,dx,cross],-1)
    return own,pair,axis,c.squeeze(-1)


def grid(device):
    angles=torch.arange(BINS,device=device)*(math.tau/BINS)
    return torch.stack((angles.cos(),angles.sin()),dim=1)


def label(y,device):
    return F.normalize(torch.as_tensor(y[:,1:],dtype=torch.float,device=device),dim=-1)


def pack(dataset,device):
    x,y,groups,n=dataset
    valid=np.arange(3)[None]<n[:,None]
    if len(x)!=len(y) or np.any(np.linalg.norm(y[:,1:],axis=-1)<1.e-6):
        raise ValueError("Missing color")
    return (torch.as_tensor(x,device=device,dtype=torch.float),
            torch.as_tensor(valid,device=device),label(y,device))


class Colors(nn.Module):
    def __init__(self,kind,width=32):
        super().__init__()
        if kind not in MODELS:
            raise ValueError("Unknown architecture")
        self.kind=kind
        angles=(0.,) if kind in ("plain","pair") else ((0.,-30.,30.,180.) if kind=="offset"
                                    else (0.,-30.,30.,-60.,60.,-90.,90.,-135.,135.,180.))
        kernels=torch.tensor([(a*math.pi/180,k) for a in angles for k in (.0,2.,12.,50.)])
        self.register_buffer("cos",kernels[:,0].cos())
        self.register_buffer("sin",kernels[:,0].sin())
        self.register_buffer("kappa",kernels[:,1])
        if kind!="plain":
            self.together=nn.Sequential(nn.Linear(9,width),nn.SiLU(),nn.Linear(width,width),nn.SiLU())
        self.read=nn.Sequential(nn.Linear(3 if kind=="plain" else width+3,width),nn.SiLU(),
                                nn.Linear(width,width),nn.SiLU(),nn.Linear(width,len(kernels)))

    def forward(self,x,valid,support):
        own,pair,direction,c=color_input(x)
        if self.kind!="plain":
            h=self.together(pair)
            eligible=valid[:,None,:]&~torch.eye(x.size(1),device=x.device,dtype=torch.bool)[None]
            fused=(h*eligible.unsqueeze(-1)).sum(2)/eligible.sum(2,keepdims=True).clamp_min(1)
            own=torch.cat([own,fused],-1)
        weights=self.read(own)
        focus=valid&(c>.007)
        # Neutral scenes produce a uniform distribution rather than favoring
        # an arbitrary angle. Normalization below also covers extreme logits.
        weights=weights.masked_fill(~focus[:,:,None],-1e4).flatten(1).softmax(-1)
        a,b=direction.unbind(-1)
        u=a[:,:,None]*self.cos-b[:,:,None]*self.sin
        v=a[:,:,None]*self.sin+b[:,:,None]*self.cos
        centers=torch.stack([u*self.kappa,v*self.kappa],-1).flatten(1,2)
        base=(centers@support.T).softmax(-1)
        mass=torch.bmm(weights[:,None],base).squeeze(1)
        return torch.where(focus.any(1,keepdim=True),mass,mass.new_full(mass.shape,1/support.shape[0]))


def expected(probs,support):
    z=probs@support
    conf=z.norm(dim=-1)
    return torch.where(conf[:,None]<1.e-5,torch.zeros_like(z),F.normalize(z,dim=-1)),conf


def problem(y,support):
    # Slight smoothing gives the same loss around the circular boundary.
    return ((y@support.T)*75).softmax(-1)


def objective(p,truth):
    return -(truth*p.clamp_min(1.e-10).log()).sum(-1)


def with_baselines(colors,valid,truth,support):
    sat=colors[:,:,1:].norm(dim=-1)
    idx=sat.masked_fill(~valid,-1.).argmax(1)
    vivid=F.normalize(colors[torch.arange(len(sat),device=sat.device),idx,1:],dim=-1)
    avg=F.normalize((colors[:,:,1:]*valid[:,:,None]).sum(1),dim=-1)
    neutral=truth.new_zeros((len(truth),len(support)))
    return dict(uniform=neutral.softmax(-1),vivid=(vivid@support.T*1.5).softmax(-1),
                mean=(avg@support.T*1.5).softmax(-1))


def metrics(p,unit,support):
    mode,conf=expected(p,support)
    err=(unit*mode).sum(1).clamp(-1.,1.)
    # Zero resultant has no preferred angle. It is scored by chance.
    angle=torch.where(conf<1.e-5,90.,torch.acos(err)*180/math.pi)
    close=torch.where(conf<1.e-5,1/6,(angle<=30.0001).float())
    cross_entropy=objective(p,problem(unit,support))
    return torch.stack([angle,close,cross_entropy,conf],dim=1).cpu().numpy()
