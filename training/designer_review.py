"""Fit selection, freeze, then compare on subjects withheld for design revision.

The RLDF study is isolated. Nothing in this experiment may write a service
model, add an example to the product, or send a request to a generation API.
"""
from training import designer_tune as t
from training.designer_tune import data,np,torch,BASE,json,sha256
from safetensors.torch import load_file
from threadpoolctl import threadpool_limits
from scipy.optimize import minimize_scalar
from scipy.special import expit
import argparse

ACTIVATION=BASE/"decision.json"
RESULT=BASE/"blind-study.json"
KINDS=("head","attention","branch")
REG=(.5,4.,32.,256.)


def identity(p):
    return sha256(p.read_bytes()).hexdigest()


def seal(item,path):
    with path.open("x",encoding="utf8") as f:
        json.dump(item,f,sort_keys=True,allow_nan=False)


def targets():
    records,_=data.cohort(0)
    labels=data.read(["concepts","projected","summary"])
    return records,labels


def weights(rows):
    # Every unique comparison counts once in all losses and hit rates.
    return t.weights(rows)


def oof(records,kind,epochs):
    assigned=np.zeros((len(t.SEEDS),epochs+1,len(records)),dtype=float)
    for fold,(left,right) in enumerate(t.folds(records)):
        truth=sha256(records[right].tobytes()).hexdigest()
        for j,seed in enumerate(t.SEEDS):
            folder=t.recreate(kind,epochs,seed)/str(fold)
            cfg=json.loads((folder/"trained.json").read_bytes())
            if cfg["source"]!=t.version() or cfg["n"]!=len(left) or cfg["kind"]!=kind:
                raise ValueError("Unverified partitions")
            with np.load(folder/"scores.npz",allow_pickle=False) as p:
                if p["key"].item()!=truth:
                    raise ValueError("Scores were measured on another fold")
                assigned[j][:,right]=p["scores"]
    result=assigned.mean(0)
    if not np.isfinite(result).all():
        raise ValueError("Missing estimates")
    return result


def views(inputs,index):
    # Fit scale on training screens only. Channel scale is shared across
    # the views of a given image, never across the hidden task boundary.
    z=inputs["projected"].astype(float)
    early=inputs["summary"][:,:,:4].astype(float)
    late=inputs["summary"][:,:,4:].astype(float)
    def unit(a):
        m=a[index].mean(0)
        b=(a-m)/a[index].std(0).clip(.003)
        b=b.clip(-5.,5.)
        return b/np.linalg.norm(b,axis=1,keepdims=True).clip(.001)
    def frame(x):
        global_view=x[:,0].reshape(len(z),-1)
        parts=x[:,1:].mean(1).reshape(len(z),-1)
        contrast=(x[:,1]-x[:,-1]).reshape(len(z),-1)
        return np.column_stack([unit(global_view),unit(parts),unit(contrast)*.5])/1.5
    subject,finish,layout=frame(z),frame(late),frame(early)
    yield "structure",layout
    yield "end",subject
    yield "multi",np.column_stack([subject,finish,layout])/np.sqrt(3.)


def simpler(rows,features):
    a,b=rows[:,1:3].T
    w=weights(rows)**.5
    y=w*(2*rows[:,3]-1)
    for name,x in views(features,np.unique(rows[:,1:3])):
        diff=w[:,None]*(x[a]-x[b])
        basis=diff@diff.T
        spectral,vec=np.linalg.eigh(basis)
        beta=vec@((vec.T@y)[:,None]/(spectral[:,None].clip(0)+np.array(REG)))
        layer=beta.T@diff
        yield name,x,layer


def base_score(feat):
    value=feat["concepts"]
    d=value[:,:,0]-value[:,:,1]
    return 75*(d[:,0]+d[:,1:].mean(1))/2


def compare(rows,y):
    return y[rows[:,1]]-y[rows[:,2]]


def linear(rows,features):
    result={}
    for left,right in t.folds(rows):
        for name,x,w in simpler(rows[left],features):
            for i,co in enumerate(w):
                key=name+"-"+str(i)
                result.setdefault(key,np.zeros(len(rows)))[right]=compare(rows[right],x@co)
    return result


def scale(rows,scores):
    w=weights(rows)
    truth=2*rows[:,3]-1
    def cost(s):
        return float(np.average(np.logaddexp(0,-truth*s*scores),weights=w))
    amp=float(minimize_scalar(cost,method="bounded",bounds=(0.,6.)).x)
    return dict(scale=amp,cv=t.stats(rows,scores*amp))


def details(rows,logits,reference):
    weight=weights(rows)
    label=rows[:,-1]
    group=np.unique(rows[:,0],return_inverse=True)[1]
    mass=np.bincount(group,weights=weight)
    select=np.random.default_rng(962).integers(0,len(mass),size=(6000,len(mass)))
    def score(z):
        return np.stack((.5+.5*np.sign(z*(2*label-1)),(expit(z)-label)**2),axis=1)
    def interval(d):
        numerator=np.bincount(group,weights=d*weight)
        vals=numerator[select].sum(1)/mass[select].sum(1)
        return np.quantile(vals,[.025,.975]).round(6).tolist()
    raw=score(logits)
    other=score(reference)
    return dict(means=t.stats(rows,logits),hit95=interval(raw[:,0]),
                gain95=interval(raw[:,0]-other[:,0]),lossGain95=interval(other[:,1]-raw[:,1]))


def pick(epochs):
    if ACTIVATION.exists():
        raise ValueError("Locked results cannot be retuned")
    records,features=targets()
    options=linear(records,features)
    baseline=compare(records,base_score(features))
    options["base"]=baseline
    for kind in KINDS:
        trials=oof(records,kind,epochs)
        if np.mean(abs(trials[0]-baseline))>.04:
            raise ValueError("Unexpected prior query")
        for j in range(1,epochs+1):
            options[kind+"-"+str(j)]=trials[j]
    ranked={k:scale(records,v) for k,v in options.items()}
    best_linear=min((k for k in options if k.split("-")[0] in ("structure","multi","end")),
                    key=lambda k:ranked[k]["cv"][2])
    best_net=min((k for k in options if k.split("-")[0] in KINDS),key=lambda k:ranked[k]["cv"][2])
    # Fix an equal-weight ensemble of the best two types to avoid fitting
    # more coefficients on this small collection of tasks.
    combined=sum(.5*options[k]*ranked[k]["scale"] for k in (best_linear,best_net))
    ranked["mixed"]=dict(scale=1.,cv=t.stats(records,combined))
    challenger=min((best_linear,best_net,"mixed"),key=lambda k:ranked[k]["cv"][2])
    selected=min(("base",challenger),key=lambda k:ranked[k]["cv"][2])
    plan=dict(epochs=epochs,partition=t.version(),models=ranked,linear=best_linear,network=best_net,
              primary=selected,challenger=challenger,selection="balanced_brier",newTasks=57)
    for k in ["base",best_linear,best_net,"mixed"]:
        print(k,ranked[k]["cv"])
    print("primary",selected,flush=True)
    seal(plan,BASE/"choice.json")


def train_locked():
    if ACTIVATION.exists():
        raise ValueError("Already locked")
    cfg=json.loads((BASE/"choice.json").read_bytes())
    if cfg["partition"]!=t.version():
        raise ValueError("Changed experiment")
    records,features=targets()
    name,j=cfg["linear"].split("-")
    linear_file=BASE/"projection.npz"
    for label,x,w in simpler(records,features):
        if label==name:
            with linear_file.open("wb") as f:
                np.savez(f,coeff=w[int(j)])
    kind,keep=cfg["network"].split("-")
    dev=torch.device("cuda" if torch.cuda.is_available() else "cpu")
    bundle=t.prepare(dev)
    snapshots=[]
    for seed in t.SEEDS:
        data.showstop()
        folder=t.recreate(kind,cfg["epochs"],seed)/"final"
        # The watch set below is a subset of training for progress checks
        # only. The number of epochs to use has already been selected.
        t.fit(bundle,records,records[:60],kind,seed,cfg["epochs"],folder)
        save=folder/f"adapter-{keep}.safetensors"
        expected=json.loads((folder/"trained.json").read_bytes())["history"][int(keep)]["sha"]
        if identity(save)!=expected:
            raise ValueError("Unexpected checkpoint")
        snapshots.append(dict(seed=seed,sha=expected))
    seal(dict(**cfg,linearDigest=identity(linear_file),states=snapshots),ACTIVATION)
    print("Locked",kind,keep,flush=True)


def confirm():
    if RESULT.exists():
        raise ValueError("Already evaluated")
    cfg=json.loads(ACTIVATION.read_bytes())
    file=BASE/"projection.npz"
    if cfg["partition"]!=t.version() or cfg["linearDigest"]!=identity(file):
        raise ValueError("Changed estimator")
    records,features=targets()
    group=np.unique(records[:,0])
    name=cfg["linear"].split("-")[0]
    with np.load(file,allow_pickle=False) as w:
        pred=dict(views(features,np.unique(records[:,1:3])))[name]@w["coeff"]
    dev=torch.device("cuda" if torch.cuda.is_available() else "cpu")
    bundle=t.prepare(dev)
    kind,keep=cfg["network"].split("-")
    models=[]
    for item in cfg["states"]:
        seed=item["seed"]
        net=t.init(bundle,kind,seed)
        file=t.recreate(kind,cfg["epochs"],seed)/"final"/f"adapter-{keep}.safetensors"
        if identity(file)!=item["sha"]:
            raise ValueError("Unverified trainable parameters")
        trainable=load_file(str(file))
        if trainable.keys()!=t.params(net).keys():
            raise ValueError("Unexpected set of fine-tuned parameters")
        net.load_state_dict(trainable,strict=False)
        models.append(net)
    result=dict(primary=cfg["primary"],challenger=cfg["challenger"],configuration=identity(ACTIVATION))
    for k,task in ((1,"held"),(2,"revisions")):
        rows,_=data.cohort(k)
        if len(np.unique(rows[:,0]))!=cfg["newTasks"] or set(rows[:,0])&set(group):
            raise ValueError("Mismatch in test membership")
        raw=compare(rows,base_score(features))*cfg["models"]["base"]["scale"]
        linear=compare(rows,pred)*cfg["models"][cfg["linear"]]["scale"]
        net=np.mean([t.score(m,bundle[2],rows) for m in models],0)*cfg["models"][cfg["network"]]["scale"]
        estimates={"base":raw,cfg["linear"]:linear,cfg["network"]:net,"mixed":.5*(linear+net)}
        report={key:details(rows,z,raw) for key,z in estimates.items()}
        result[task]=report
        print(task,"base",report["base"]["means"],"selected",report[cfg["primary"]],flush=True)
    seal(result,RESULT)


if __name__=="__main__":
    cmd=argparse.ArgumentParser()
    cmd.add_argument("mode",choices=("pick","lock","check"))
    args=cmd.parse_args()
    with data.awake(True),threadpool_limits(limits=2):
        if args.mode=="pick":
            pick(8)
        elif args.mode=="lock":
            train_locked()
        else:
            confirm()
