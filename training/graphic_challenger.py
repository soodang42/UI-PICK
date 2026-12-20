"""Offline TASTE experiment. No API, downloads, generated screens, or ID features."""
from __future__ import annotations

import os
for name in ("OMP_NUM_THREADS", "MKL_NUM_THREADS", "OPENBLAS_NUM_THREADS",
             "VECLIB_MAXIMUM_THREADS", "NUMEXPR_NUM_THREADS"):
    os.environ[name] = "1"

from collections import defaultdict
from itertools import combinations
import json
from pathlib import Path
import re

import numpy as np
from PIL import Image
import pyarrow as pa
from scipy import ndimage as ndi
from scipy.sparse.csgraph import connected_components
from scipy.spatial.distance import pdist, squareform
from sklearn.model_selection import GroupKFold

if __package__:
    from . import graphic_rank as prior
else:
    import graphic_rank as prior

OUT = prior.ROOT / ".local/night-1221/graphic_challenger.json"
EPS = 1e-7
SIDE = 288
Y, X = np.mgrid[:SIDE, :SIDE].astype(np.float32) / (SIDE-1)
BORDER = np.minimum.reduce((X, Y, 1-X, 1-Y)) < .087
THIRD = np.hypot(abs(X-.5)-1/6, abs(Y-.5)-1/6)


def pool(a, n):
    return a.reshape(n, SIDE//n, n, SIDE//n).mean(axis=(1, 3))


def focus(name, strength):
    # The whole distribution is used, not the location of the brightest pixel.
    p = strength / (strength.sum()+EPS)
    x, y = (X*p).sum(), (Y*p).sum()
    sx, sy = (((X-x)**2)*p).sum(), (((Y-y)**2)*p).sum()
    blocks = pool(p, 12)
    blocks /= blocks.sum()+EPS
    signals = {
        "side_bias": abs(x-.5), "vertical": y, "spread": sx+sy,
        "axis": sx-sy, "edge": p[BORDER].sum(),
        "thirds": (p*THIRD).sum(), "top6": np.sort(blocks.ravel())[-6:].sum(),
        "floor": (blocks < .002).mean(),
        "left_right": abs(blocks-blocks[:, ::-1]).sum(),
        "rows": blocks.sum(axis=1).std(), "columns": blocks.sum(axis=0).std()
    }
    return {name+"."+k: float(v) for k,v in signals.items()}


def marks(y, residual):
    # Contrasting small connected marks are proxies for type and ornaments.
    # Count similarly sized aligned runs without OCR or source metadata.
    out = {}
    for name, sign in (("dark", -1), ("bright", 1)):
        labels, _ = ndi.label(sign*residual > .102, structure=np.ones((3,3)))
        areas = np.bincount(labels.ravel())
        data = []
        for k, (rows, cols) in enumerate(ndi.find_objects(labels), start=1):
            h, w = rows.stop-rows.start, cols.stop-cols.start
            if 3 <= h <= 55 and 1 <= w <= 65 and .09 < w/h < 4 and areas[k]>=4:
                data.append((cols.start, rows.stop, w, h, areas[k]/(w*h)))
        d = np.asarray(data or [[0,0,0,1,0]], float)
        x, b, w, h, f = d.T
        ix = np.argsort(x)
        # Bound pairwise work on heavily textured images.
        a = d[ix[::max(1, int(np.ceil(len(d)/220)))]]
        dx, dy, _, dh, _ = (a[None,:,:]-a[:,None,:]).transpose(2,0,1)
        scale = a[:,3,None]
        run = (abs(dy)<=.22*scale) & (abs(dh)<.38*scale) & (dx>0) & (dx<3.5*scale)
        stats = {"count":np.log1p(len(data)), "base":np.median(h),
                 "prominence":np.quantile(h,.9)/(np.median(h)+EPS),
                 "micro":(h<6).mean(), "width":np.median(w/h), "fill":np.mean(f),
                 "coverage":(w*h*f).sum()/y.size, "aligned":(run.sum(axis=1)>=2).mean(),
                 "margin":((x<22)|(x+w>SIDE-22)).mean()}
        out.update({"marks."+name+"_"+k:float(v) for k,v in stats.items()})
    return out


def features(image):
    # Common antialiased size for every generator. Never read file size, codec,
    # EXIF, raw dimensions or generation/evaluator identifiers as predictors.
    rgb = np.asarray(image.convert("RGB").resize((SIDE,SIDE),Image.Resampling.LANCZOS),
                     np.float32)/255.
    r,g,b = rgb.transpose(2,0,1)
    y = .2126*r+.7152*g+.0722*b
    u,v = r-g, (r+g)*.5-b
    c = np.hypot(u,v)
    theta = np.arctan2(v,u)
    hue = (np.histogram(theta,bins=24,range=(-np.pi,np.pi),weights=c)[0]+EPS)
    hue /= hue.sum()
    p01,p10,p50,p90,p99 = np.quantile(y,[.01,.10,.50,.90,.99])
    shadow, light = y<=p10, y>=p90
    out = {
        "tone.dynamic":p99-p01, "tone.middle":p50, "tone.skew":p90+p10-2*p50,
        "tone.black":(y<.04).mean(), "tone.white":(y>.96).mean(),
        "tone.knee":(p90-p10)/(p99-p01+EPS), "tone.means":pool(y,4).std(),
        "color.hues":-(hue*np.log(hue)).sum(), "color.chroma":c.mean(),
        "color.accent":np.quantile(c,.95)-np.median(c), "color.neutral":(c<.055).mean(),
        "color.split":np.hypot(u[shadow].mean()-u[light].mean(),v[shadow].mean()-v[light].mean()),
        "color.bright_accents":c[light].mean(), "color.dark_accents":c[shadow].mean(),
        "color.temperature":(u*.5+v).mean(),
    }
    for k in (1,2,3):
        out["color.harmonic"+str(k)] = abs(hue@np.exp(2j*np.pi*k*np.arange(24)/24))
    for side in (SIDE, 144, 72):
        a = y if side==SIDE else pool(y,side)
        dy,dx = np.gradient(a)
        g = np.hypot(dx,dy)
        lap = abs(ndi.laplace(a))
        rms = np.sqrt(np.maximum(0,ndi.uniform_filter(a*a,7)-ndi.uniform_filter(a,7)**2))
        local = (a-ndi.uniform_filter(a,7))/(rms+.015)
        vals = {"edge":g.mean(),"coarse":np.quantile(g,.95),"flat":(rms<.025).mean(),
                "acutance":lap.mean()/(g.mean()+EPS), "crisp":(g>.16).mean(),
                "smooth_noise":(lap*(rms<.05)).sum()/((rms<.05).sum()+1),
                "texture":local.std(),"tails":np.mean((local**2)**2),
                "adjacent":(local[:,1:]*local[:,:-1]).mean(),
                "straight":abs(abs(dx)-abs(dy)).mean()/(g.mean()+EPS),
                "balance":abs(dx).mean()/(g.mean()+EPS)}
        out.update({"texture."+str(side)+"_"+k:v for k,v in vals.items()})
        if side==SIDE:
            edges=g
    residual = y-ndi.uniform_filter(y,13)
    detail = ndi.uniform_filter(edges,7)
    color = np.hypot(u-ndi.uniform_filter(u,43),v-ndi.uniform_filter(v,43))
    global_contrast = np.hypot(y-y.mean(),np.hypot(u-u.mean(),v-v.mean())*.5)
    salient = ndi.uniform_filter(abs(y-ndi.uniform_filter(y,43))+.45*color+.25*global_contrast,11)
    out.update(focus("focus",salient))
    out.update(focus("edges",detail))
    out.update(focus("chroma",c))
    out.update(marks(y,residual))
    for name, field in (("edge",detail),("salience",salient),("tone",y)):
        out["color.coupling_"+name] = ((c-c.mean())*field).mean()/(c.std()*field.std()+1e-5)
    out["texture.band_ratio"] = out["texture.288_edge"]/(out["texture.72_edge"]+EPS)
    out["texture.focal_gain"] = (detail*salient).mean()/(detail.mean()*salient.mean()+EPS)
    return {k:float(val) for k,val in out.items()}


def panels():
    pa.set_cpu_count(1)
    pa.set_io_thread_count(1)
    rows, paths = prior.load(False)
    ids = {p:i for i,p in enumerate(paths)}
    old, new, signatures = [], [], []
    for i,path in enumerate(paths):
        base, signature = prior.measure(path)
        old.append(list(base.values()))
        signatures.append(signature)
        with Image.open(prior.DATA/path) as im:
            row = features(im)
        if not new:
            names = list(row)
        assert names==list(row)
        new.append(list(row.values()))
        if (i+1)%80==0:
            print("measured", i+1, flush=True)
    # Reproduce the published contamination guard, keeping near duplicates in
    # a single connected component across all five dimensions.
    edges = squareform(pdist(signatures,metric="cityblock"))/len(signatures[0]) < .035
    together = defaultdict(set)
    panel = defaultdict(lambda:defaultdict(list))
    for r in rows:
        i = ids[r["image_path"]]
        normalized = re.sub(r"\s+", " ", r["prompt_text"].split("Aesthetics:")[0]).strip().lower()
        together["brief",normalized].add(i)
        together["task",r["prompt_id"]].add(i)
        # This key only reconstructs one ballot and is discarded immediately.
        panel[r["dimension"],r["prompt_id"]][r["evaluator_id"]].append((i,r["rank"]))
    for indices in together.values():
        edges[np.ix_(list(indices),list(indices))] = True
    clusters, groups = connected_components(edges,directed=False)
    assert clusters==80
    data = defaultdict(list)
    for (criterion,_),ballots in sorted(panel.items()):
        if len(ballots)!=5 or any(len(b)!=4 for b in ballots.values()):
            continue
        votes = [dict(b) for b in ballots.values()]
        indices = sorted(votes[0])
        assert all(sorted(b)==indices and sorted(b.values())==[1,2,3,4] for b in votes)
        assert len(set(groups[indices]))==1
        for i,j in combinations(indices,2):
            data[criterion].append((i,j,groups[i],sum(b[i]<b[j] for b in votes)/5))
    assert sum(map(len,data.values()))==2394
    return np.array(old),np.array(new),names,data

# Fixed candidate family. Inner folds choose shrinkage using only the training
# briefs' held-out soft-label log loss. No tuning on the outer predictions.
ALPHAS = np.array([2.,12.,72.,432.])


def fold_indices(groups, seed, count=5):
    if seed is None:
        count=len(np.unique(groups))
    for tr,te in GroupKFold(count,shuffle=True,random_state=seed).split(groups,groups=groups):
        assert not set(groups[tr]).intersection(groups[te])
        yield tr,te


def learn(features, pairs, support):
    # Train a single utility function; all six pair scores for a brief are
    # differences of four scores. Never center a picture on the held-out set.
    population = features[np.unique(pairs)]
    center = np.median(population,axis=0)
    scale = population.std(axis=0).clip(min=1e-5)
    z = np.clip((features-center)/scale,-3,3)
    x = (z[pairs[:,0]]-z[pairs[:,1]])/np.sqrt(features.shape[1])
    # Quadratic approximation to Bradley-Terry around even odds.
    ev,U = np.linalg.eigh(x.T@x)
    w = U@((U.T@x.T@(4*support-2))[:,None]/(ev[:,None]+ALPHAS[None,:]))
    return center,scale,w/np.sqrt(features.shape[1])


def fit(features,pairs,groups,support):
    loss = np.zeros(len(ALPHAS))
    for train,test in fold_indices(groups,29,4):
        c,s,w = learn(features,pairs[train],support[train])
        a = np.clip((features-c)/s,-3,3)@w
        p = a[pairs[test,0]]-a[pairs[test,1]]
        loss += (np.logaddexp(0,p)-p*support[test,None]).sum(axis=0)
    c,s,w = learn(features,pairs,support)
    i = loss.argmin()
    return c,s,w[:,i],float(ALPHAS[i])


def top1(pairs,groups,support,probability):
    # Borda scores from every pair, splitting ties rather than breaking by ID.
    points = []
    for group in np.unique(groups):
        which = groups==group
        subset = pairs[which]
        assert len(subset)==6
        def borda(p):
            return np.array([p[subset[:,0]==i].sum()+(1-p[subset[:,1]==i]).sum()
                             for i in np.unique(subset)])
        actual = borda(support[which])
        pred = borda(probability[which])
        winner = np.isclose(actual,actual.max())
        choice = np.isclose(pred,pred.max())
        points.append((winner&choice).sum()/(winner.sum()*choice.sum()))
    return np.array(points)


def outcomes(pairs,groups,support,pred):
    acc = np.where(pred==0,.5,(pred>0)==(support>.5))
    individual = np.where(pred==0,.5,np.where(pred>0,support,1-support))
    loss = np.logaddexp(0,pred)-pred*support
    prob = 1/(1+np.exp(-pred))
    def avg(a):
        return np.array([a[groups==group].mean() for group in np.unique(groups)])
    return {"majority":avg(acc),"votes":avg(individual),"loss":avg(loss),
            "first":top1(pairs,groups,support,prob)}


def evaluate(base,features,rows,seed):
    i,j,groups,support = map(np.array,zip(*rows))
    pairs = np.column_stack((i,j))
    old = base[i]-base[j]
    ref,challenger = np.zeros((2,len(rows)))
    for train,test in fold_indices(groups,seed):
        assert not set(pairs[train].flat).intersection(pairs[test].flat)
        # Same 14 features and regularization; drop the old generator offsets.
        weights,scale = prior.fit(old[train],support[train]*5,np.empty((len(train),0)))
        ref[test] = np.clip(old[test]/scale,-3,3)@weights
        c,s,w,_ = fit(features,pairs[train],groups[train],support[train])
        scores = np.clip((features-c)/s,-3,3)@w
        challenger[test] = scores[i[test]]-scores[j[test]]
    original,fresh = [outcomes(pairs,groups,support,p) for p in (ref,challenger)]
    count=len(np.unique(groups))
    bs=np.random.default_rng(23).integers(count,size=(10000,count))
    def interval(x):
        return np.quantile(x[bs].mean(axis=1),[.025,.975]).tolist()
    report={"requests":count,"pairs":len(rows),
            "reference":{k:float(v.mean()) for k,v in original.items()},
            "new":{k:float(v.mean()) for k,v in fresh.items()},
            "majority95":interval(fresh["majority"]),
            "delta95":interval(fresh["majority"]-original["majority"]),
            "first95":interval(fresh["first"])}
    return report


def passes(stats):
    a,b = stats["reference"],stats["new"]
    return (b["majority"]>=.55 and stats["majority95"][0]>.50 and b["votes"]>.51
            and b["loss"]<min(np.log(2),a["loss"]) and stats["delta95"][0]>1e-9
            and b["first"]>max(.25,a["first"]))


def score(image: Image.Image, model_path: Path=OUT):
    """Relative visual utility only. Compare finished pictures of the same brief."""
    if not model_path.is_file():
        raise ValueError("No validated visual scoring model was exported")
    record=json.loads(model_path.read_text("utf-8"))
    if not record["accepted"] or record["target"]!="preference":
        raise ValueError("Unvalidated model")
    f=features(image)
    if list(f)!=record["features"]:
        raise ValueError("Mismatched feature extraction")
    z=(np.array(list(f.values()))-record["center"])/record["scale"]
    return float(np.clip(z,-3,3)@record["weights"])


def permutation_test(features,rows,draws=999):
    """Permute whole four-picture ballots within briefs and refit each null.
    Batch RHS through the same normal equations to avoid redundant eigensolves.
    The 4! permutations preserve all agreement and transitivity in each panel.
    """
    i,j,groups,support = map(np.array,zip(*rows))
    pairs=np.column_stack([i,j])
    n=len(support)//6
    matrix=np.zeros((n,4,4))
    left,right=np.triu_indices(4,1)
    for bi,block in enumerate(pairs.reshape(-1,6,2)):
        ids=np.unique(block)
        assert np.array_equal(block,np.column_stack([ids[left],ids[right]]))
        assert np.unique(groups[6*bi:6*bi+6]).size==1
    matrix[:,left,right]=support.reshape(n,6)
    matrix[:,right,left]=1-support.reshape(n,6)
    shuffle=np.random.default_rng(82).random((draws,n,4)).argsort(axis=2)
    null=matrix[np.arange(n)[None,:,None],shuffle[:,:,left],shuffle[:,:,right]]
    targets=np.column_stack([support,null.reshape(draws,-1).T])
    def predict(tr,te):
        population=features[np.unique(pairs[tr])]
        z=np.clip((features-np.median(population,axis=0))/population.std(axis=0).clip(1e-5),-3,3)
        x=(z[i]-z[j])/np.sqrt(z.shape[1])
        ev,u=np.linalg.eigh(x[tr].T@x[tr])
        rhs=u.T@x[tr].T@(4*targets[tr]-2)
        basis=x[te]@u
        return np.stack([(basis/(ev+alpha))@rhs for alpha in ALPHAS])
    agree=np.zeros(targets.shape[1])
    for tr,te in fold_indices(groups,27):
        loss=np.zeros((len(ALPHAS),targets.shape[1]))
        for a,b in fold_indices(groups[tr],29,4):
            pred=predict(tr[a],tr[b])
            loss+=(np.logaddexp(0,pred)-pred*targets[tr[b]]).sum(axis=1)
        pred=predict(tr,te)[loss.argmin(axis=0),:,np.arange(targets.shape[1])].T
        agree+=np.where(pred==0,.5,(pred>0)==(targets[te]>.5)).sum(axis=0)
    agree/=len(support)
    return dict(observed=float(agree[0]), p=float((1+(agree[1:]>=agree[0]).sum())/(draws+1)),
                null95=np.quantile(agree[1:],[.025,.975]).tolist())


def robustness(measured,report):
    old,new,names,data=measured
    rows=data["preference"]
    null=permutation_test(new,rows)
    assert abs(null["observed"]-report["preference"]["new"]["majority"])<1e-8
    print("permutation",null,flush=True)
    loo=evaluate(old,new,rows,None)
    print("leave_one",loo,flush=True)
    for seed in (27,73):
        print("control_14",seed,evaluate(old,old,rows,seed)["new"],flush=True)
    for title,drop in [
        ("without_texture",("texture.",)), ("without_marks",("marks.",)),
        ("without_hue_tone",("chroma.","color.","tone.")),
        ("without_focus",("focus.","edges."))]:
        reduced=new[:,[not k.startswith(drop) for k in names]]
        s=evaluate(old,reduced,rows,27)
        print(title,s["new"],flush=True)
    return null,loo


def sensitivity(measured):
    # Show how changes in the grouping split affect the estimated gain.
    # The same briefs recur. These are not independent samples or an added test.
    old,new,_,data=measured
    rows=data["preference"]
    stats=[evaluate(old,new,rows,seed) for seed in range(20)]
    agreement=np.array([s["new"]["majority"] for s in stats])
    ref=np.array([s["reference"]["majority"] for s in stats])
    gain=agreement-ref
    print("sensitivity",dict(mean=agreement.mean().item(),baseline=ref.mean().item(),
              range=[agreement.min().item(),agreement.max().item()],positive=int((gain>0).sum()),
              passes=sum(bool(passes(s)) for s in stats)),flush=True)


def run(measured):
    old,new,names,data=measured
    assert np.isfinite(new).all() and new.shape[0]==324
    report={}
    for name,values in data.items():
        report[name]=evaluate(old,new,values,27)
        print(name,json.dumps(report[name]),flush=True)
    check=evaluate(old,new,data["preference"],73)
    print("second split",json.dumps(check),flush=True)
    robustness(measured,report)
    sensitivity(measured)
    accept=passes(report["preference"]) and passes(check)
    print("features",len(names),"accepted",accept,flush=True)
    if accept:
        left,right,groups,support=map(np.array,zip(*data["preference"]))
        c,s,w,alpha=fit(new,np.column_stack((left,right)),groups,support)
        record=dict(target="preference",accepted=True,source="Lica TASTE (MIT)",
                    image_hash=prior.IMAGE_HASH,table_hash=prior.TABLE_HASH,
                    features=names,center=c.tolist(),scale=s.tolist(),weights=w.tolist(),
                    alpha=alpha,metrics=report,verification=check)
        OUT.write_text(json.dumps(record,indent=2,allow_nan=False)+"\n",encoding="utf-8")
    return report,check,accept


if __name__=="__main__":
    run(panels())
