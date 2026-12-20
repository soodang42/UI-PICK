"""Paired evaluation of conditional style completion, grouped by source.

Freeze selected checkpoint hashes, comparisons and grouping before opening the
final partition. The prediction is a joint medoid of mixture components. Never
select an answer based on whether the actual foreground is visible elsewhere.
"""
from training import style_fit as f
from training.style_fit import base,model,torch,np,pair,sha256,json
import argparse

FIELDS=("ink","glyph","wrongPolarity","field","dim","novelInk")
CUTOFF=.04


def loaded(args,device):
    networks={}
    check=f.fit.source(args.limit)
    digest={}
    for arch in model.ARCHS:
        networks[arch]=[]
        weights=[]
        for seed in base.SEEDS[:args.seeds]:
            root=f.folder(args.limit,arch,args.width,args.components,args.epochs,seed)
            detail=json.loads((root/"results.json").read_bytes())
            file=root/"model.safetensors"
            if (detail["source"]!=check or detail["params"]!=dict(width=args.width,arch=arch,count=args.components)
                or detail["seed"]!=seed or detail["weights"]!=sha256(file.read_bytes()).hexdigest()):
                raise ValueError("Estimator mismatch")
            weights.append(detail["weights"])
            net=model.Reconstruct(**detail["params"]).to(device)
            net.load_state_dict(base.load_file(str(file)),strict=True)
            networks[arch].append(net.eval())
        digest[arch]=weights
    return networks,dict(source=check,weights=digest,selection="joint-medoid-v1")


def medoid(predictions,full):
    weight=torch.cat([p[0].exp()/len(predictions) for p in predictions],1)
    x=model.transform(torch.cat([p[1] for p in predictions],1))
    def dist(z,kind=2):
        return torch.cdist(z.float(),z.float(),p=kind)
    d=dist(x[:,:,3:6])+.125*dist(x[:,:,6:],1)
    if full:
        d+=dist(x[:,:,:3])
    risk=(d*weight.unsqueeze(1)).sum(2)
    return x[torch.arange(len(x),device=x.device),risk.argmin(1)]


def copy_choices(fields,k,mode):
    data,loc,near,distant=fields
    n=(distant if mode=="different" else near)[k]
    if np.any(n[:,0]<0):
        raise ValueError("Need at least one context item")
    # Use a comparable-role neighbour when possible. Break ties on scale,
    # then field contrast and distance. No target ink and no hidden surface.
    left,right=data[k,None,:],data[n]
    diff=np.abs(np.log((left[:,:,3]-left[:,:,2])/(right[:,:,3]-right[:,:,2])))
    extra=.35*np.arange(n.shape[1])/n.shape[1]+.65*(loc[n,2]!=loc[k,None,2])
    if mode!="all":
        extra+=3*np.linalg.norm(left[:,:,4:7]-right[:,:,4:7],axis=2)
    vs=np.where(n<0,np.inf,diff+extra)
    selected=n[np.arange(len(k)),vs.argmin(1)]
    return dict(nearest=data[n[:,0],4:],similar=data[selected,4:])


@torch.inference_mode()
def run(nets,items,fields,mode):
    predictions=copy_choices(fields,items.pool,mode)
    for arch,models in nets.items():
        chunks=[]
        for start in range(0,len(items.pool),256):
            f.rn.stop()
            ids=items.pool[start:start+256]
            q=items.batch(ids,mode)[0]
            chunks.append(medoid([net(*q) for net in models],mode=="all").cpu().numpy())
        predictions[arch]=np.vstack(chunks)
    return predictions


def measure(y,z,full):
    surface=z[:,0] if full else y[:,0]
    bad=(surface-z[:,3])*(y[:,0]-y[:,3])<=0.
    faint=np.abs(z[:,3]-surface)<.12
    delta=np.abs(z-y)
    ink=np.linalg.norm(delta[:,3:6],axis=1)
    glyph=delta[:,6:].mean(1)
    field=np.linalg.norm(delta[:,:3],axis=1)
    return np.stack([ink,glyph,bad,field,faint],axis=1).astype(float)


def summary(values,where):
    # Average elements within a source screen first, then bootstrap by app
    # group (one or more distinct screens). Report errors, lower is better.
    screens,index=np.unique(where[:,0],return_inverse=True)
    groups=where[np.unique(where[:,0],return_index=True)[1],1]
    groups=np.unique(groups,return_inverse=True)[1]
    count=np.bincount(groups)
    sample=np.random.default_rng(249).integers(0,len(count),size=(6000,len(count)))
    def reduce(v):
        return np.bincount(index,weights=v)/np.bincount(index)
    agg={k:reduce(v) for k,v in values.items()}
    def interval(diff):
        a=np.bincount(groups,weights=diff)
        r=a[sample].sum(1)/count[sample].sum(1)
        return np.quantile(r,[.025,.975]).round(6).tolist()
    return dict(elements=len(where),apps=len(screens),groups=len(count),
                error={k:round(float(v.mean()),6) for k,v in agg.items()},
                gain95={k:interval(v-agg["attend"]) for k,v in agg.items() if k!="attend"})


def evaluate(data,nets,device,mode):
    d,l,c,h=data
    b=model.Items(data,device)
    k=b.pool
    gold=d[k,4:]
    ctx=(h if mode=="different" else c)[k]
    novel=~np.any((ctx>=0)&(np.linalg.norm(d[ctx,7:10]-gold[:,None,3:6],axis=2)<=CUTOFF),1)
    values=run(nets,b,data,mode)
    errors={name:measure(gold,v,mode=="all") for name,v in values.items()}
    if not all(np.isfinite(v).all() for v in errors.values()):
        raise ValueError("Nonfinite scores")
    tab={}
    for j,key in enumerate(FIELDS):
        if key=="field" and mode!="all":
            continue
        ok=novel if key=="novelInk" else np.ones(len(k),dtype=bool)
        tab[key]=summary({k:v[ok,0 if key=="novelInk" else j] for k,v in errors.items()},l[k[ok]])
    return tab


def audit(args):
    tag=f"audit-{args.limit}-{args.width}-{args.components}-{args.epochs}-{args.seeds}"
    validation=f.STORE/f"{tag}-dev.json"
    report=f.STORE/f"{tag}-final.json" if args.confirm else validation
    if report.exists():
        print("Already evaluated")
        return
    device=base.select_device()
    nets,plan=loaded(args,device)
    if args.confirm:
        decision=json.loads(validation.read_bytes())
        if args.limit!=3176 or args.seeds!=3 or not decision["passes"] or decision["plan"]!=plan:
            raise ValueError("Unconfirmed estimator")
    stage="final" if args.confirm else "dev"
    study=pair.data(args.limit,stage)
    for other in ("train","dev") if args.confirm else ("train",):
        if set(study[1][:,1])&set(pair.data(args.limit,other)[1][:,1]):
            raise ValueError("Repeated app groups")
    measures={}
    for mode in model.SETTINGS:
        a=evaluate(study,nets,device,mode)
        measures[mode]=a
        for key in ("ink","glyph","novelInk"):
            print(mode,key,a[key]["error"],a[key]["gain95"]["target"],flush=True)
    # Confirm only where borrowing context improves both ink and appearance
    # over geometry and both visible-neighbour baselines on known surfaces.
    # No claim on novel colors or hidden backgrounds without separate evidence.
    passes=all(measures["foreground"][k]["gain95"][ref][0]>0 for k in ("ink","glyph")
               for ref in ("target","nearest","similar"))
    base.write(dict(plan=plan,part=stage,passes=passes,measures=measures),report)
    print(stage,passes)


if __name__=="__main__":
    parser=argparse.ArgumentParser()
    parser.add_argument("--limit",type=int,required=True)
    parser.add_argument("--epochs",type=int,default=80)
    parser.add_argument("--width",type=int,default=96)
    parser.add_argument("--components",type=int,default=8)
    parser.add_argument("--seeds",type=int,choices=(1,2,3),default=3)
    parser.add_argument("--confirm",action="store_true")
    with base.awake(True):
        audit(parser.parse_args())
