"""Check whether a relation learned in art palettes also holds in app controls.

One held chromatic hue per applicable screen or painting. All model choices
are made solely on Chicago development data. Study the two domains separately.
"""
from training import museum_fit as fit
from training.museum_fit import torch,np,base,net,d,json,sha256,threadpool_limits
from training.sequence_audit import appraisal
import argparse

HERE=d.BASE
DECISION=HERE/"freeze.json"
RESULT=HERE/"results.json"
K=90


def models(device):
    items={}
    digests={}
    for k in net.MODELS:
        table=[fit.load(k,s,K,device) for s in base.SEEDS]
        items[k]=[m for m,_ in table]
        digests[k]=[log["weights"] for _,log in table]
    return items,digests


@torch.no_grad()
def forecast(dataset,chosen,device):
    prob=net.pack(dataset,device)
    grid=net.grid(device)
    predictions=net.with_baselines(*prob,grid)
    for k,items in chosen.items():
        preds=[fit.predict(m,prob,grid) for m in items]
        predictions[k]=torch.stack(preds).mean(0)
    return {k:net.metrics(probs,prob[2],grid) for k,probs in predictions.items()}


def report(dataset,forecasts,target,subset=None):
    if subset is None:
        subset=np.ones(len(dataset[0]),bool)
    groups=dataset[2][subset]
    _,ids=np.unique(groups,return_inverse=True)
    count=np.bincount(ids)
    def means(v):
        return np.stack([np.bincount(ids,weights=x)/count for x in v[subset].T],1)
    tab={k:means(f) for k,f in forecasts.items()}
    intervals={}
    for ref,other in tab.items():
        if ref==target:
            continue
        delta=(other-tab[target])*np.array([1,-1,1,0])
        intervals[ref]=[appraisal(u,np.arange(len(u))) for u in delta.T[:3]]
    values={k:fit.summarise(f[subset],groups)["perArtist"] for k,f in forecasts.items()}
    ready=all(intervals[ref][0][0]>0 for ref in ("uniform","vivid","mean"))
    return dict(rows=len(groups),clusters=len(count),averages=values,gain95=intervals,positive=ready)


def print_item(key,record,selected):
    print(key,record["rows"],record["clusters"],"base",record["averages"]["mean"][:3],
          selected,record["averages"][selected][:3],"angle gain",record["gain95"]["mean"][0],
          record["positive"],flush=True)


def mobile(limit,split,models,selected,device):
    dataset=d.screens(limit,split)
    forecasted=forecast(dataset,models,device)
    with np.load(HERE/f"mobile-{limit}-{split}.npz",allow_pickle=False) as z:
        roles=z["role"]
    chroma=np.linalg.norm(dataset[0][:,:,1:],axis=2).max(1)
    output={}
    for k,mask in (("overall",None),("button",roles==4),("chromatic",chroma>=.04)):
        if mask is not None and mask.sum()<12:
            continue
        record=report(dataset,forecasted,selected,mask)
        print_item(split+"-"+k,record,selected)
        output[k]=record
    return output


def record(file,item):
    with file.open("x",encoding="utf-8") as f:
        json.dump(item,f,sort_keys=True,allow_nan=False)


def launch(opt):
    d.halt()
    device=base.select_device()
    torch.set_float32_matmul_precision("highest")
    items,digests=models(device)
    names={k:sha256((HERE/f"mobile-{opt.limit}-{k}.npz").read_bytes()).hexdigest()
           for k in ("train","dev")}
    if opt.step=="confirm":
        info=json.loads(DECISION.read_bytes())
        if (opt.limit!=3176 or RESULT.exists() or digests!=info["weights"] or
             info["source"]!=fit.digest() or info["mobile"]!=names):
            raise ValueError("Check experiment integrity")
        selected=info["picked"]
        external=d.observations("external")
        if any(set(external[2])&set(d.observations(name)[2]) for name in ("train","dev")):
            raise ValueError("Repeated creator")
        art=report(external,forecast(external,{selected:items[selected]},device),selected)
        print_item("artist external",art,selected)
        subset=d.screens(opt.limit,"final")[2]
        if any(set(subset)&set(d.screens(opt.limit,name)[2]) for name in ("train","dev")):
            raise ValueError("Repeated app family")
        ui=mobile(opt.limit,"final",{selected:items[selected]},selected,device)
        # A transfer finding requires separate controls including buttons.
        qualifies=(info["developmentPass"] and art["positive"] and
                  all(ui.get(k,{}).get("positive",False) for k in ("overall","button")))
        record(RESULT,dict(picked=selected,decision=sha256(DECISION.read_bytes()).hexdigest(),
                            art=art,ui=ui,qualifies=qualifies))
        print("qualifies",qualifies)
        return
    if DECISION.exists():
        raise ValueError("Study frozen")
    validation=d.observations("dev")
    predictions=forecast(validation,items,device)
    selected=min(items,key=lambda k:fit.summarise(predictions[k],validation[2])["perArtist"][2])
    art=report(validation,predictions,selected)
    print_item("Chicago dev",art,selected)
    print("all",art["averages"])
    ui=mobile(opt.limit,"dev",{selected:items[selected]},selected,device)
    ok=bool(art["positive"] and all(ui.get(k,{}).get("positive",False) for k in ("overall","button")))
    if opt.step=="freeze":
        if opt.limit!=3176:
            raise ValueError("Incomplete sources")
        record(DECISION,dict(picked=selected,weights=digests,source=fit.digest(),
                             mobile=names,devArt=art,devApps=ui,developmentPass=ok))
    print("development pass",ok)


if __name__=="__main__":
    p=argparse.ArgumentParser()
    p.add_argument("step",choices=("pilot","freeze","confirm"))
    p.add_argument("--limit",type=int,default=3176)
    with base.awake(True),threadpool_limits(limits=2):
        launch(p.parse_args())
