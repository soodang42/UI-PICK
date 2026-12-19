"""Web art direction via grouped regression of human first impressions, development split only."""
import json
from pathlib import Path
import os

for key in ("OMP_NUM_THREADS", "OPENBLAS_NUM_THREADS", "MKL_NUM_THREADS"):
    os.environ[key] = "1"

import numpy as np
from scipy.ndimage import gaussian_filter, label
from scipy.stats import spearmanr
from sklearn.linear_model import Ridge
from sklearn.model_selection import GroupKFold
from sklearn.preprocessing import StandardScaler

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / ".local/webbeauty/pixels.npz"
OUTPUT = ROOT / "server/web_art.json"

CONTROL = ("light", "contrast", "chroma", "colorContrast", "edgeMean", "edgeStd")
FEATURES = ("connected", "focus", "hueFocus", "hueDuo", "planes", "valueFlow", "colorFlow",
            "valueAndColor", "chromaAndDetail", "quietDetails", "shapedEdges", "smoothColor",
            "colorField", "confetti", "pointFocus", "valueEdge", "matchedColor", "rhythm")


def zones(a):
    return a.reshape(10,10,16,10).mean(axis=(1,3))


def variation(a):
    return np.maximum(abs(np.diff(a,axis=0,prepend=a[:1])), abs(np.diff(a,axis=1,prepend=a[:,:1])))


def signals(rgb):
    if rgb.shape != (100,160,3):
        raise ValueError("Expected 160x100")
    r,g,b = rgb.astype(float).transpose(2,0,1)/255.
    light = .3*r+.6*g+.1*b
    edge = variation(light)
    # Opponent axes and a normalized local chroma mask. Black and white do not carry hue.
    a,b = r - .5*(g+b), (g-b)*np.sqrt(.75)
    c = np.hypot(a,b)
    base = [light.mean(), light.std(), c.mean(), c.std(), edge.mean(), edge.std()]
    mask = c > max(.06,c.mean()+.4*c.std())
    ids,count = label(mask)
    sizes = np.bincount(ids.ravel())[1:]
    mass = max(1,mask.sum())
    link = np.max(sizes,initial=0)/mass
    tiny = sizes[sizes<=8].sum()/mass
    # First and second circular moments of visible hue.
    unit = (a+1j*b)/np.maximum(.001,c)
    hue = [abs(np.sum(c*unit**power))/max(.01,c.sum()) for power in (1,2)]
    def flow(channel):
        return zones(channel).std()/max(.01,channel.std())
    def corr(x,y):
        return ((x-x.mean())*(y-y.mean())).mean()/max(.00001,x.std()*y.std())
    zc,ze,zl = zones(c), zones(edge), zones(light)
    magn = np.hypot(variation(a),variation(b))
    soft = gaussian_filter(light,2)
    # Ratios of persistent broad shapes to fine contours.
    def retained(x):
        return gaussian_filter(x,2).std()/max(.01,x.std())
    extra = [link, zc.std()/max(.01,zc.mean()), *hue, (ze<.01).mean(), flow(light),
             .5*(flow(a)+flow(b)), corr(zl,zc), corr(zc,ze),
             ze.std()/max(.01,ze.mean()), variation(soft).mean()/max(.002,edge.mean()),
             .5*(retained(a)+retained(b)), (magn*mask).sum()/mass, tiny,
             ze.max()/max(.01,ze.mean()), retained(light), corr(magn,edge),
             (ze.mean(axis=1).std()-ze.mean(axis=0).std())/max(.01,ze.mean())]
    return np.array(base+extra)


def fit(x, y, train, val):
    scale=StandardScaler().fit(x[train])
    z=scale.transform(x).clip(-3,3)
    reg=Ridge(alpha=100).fit(z[train],y[train])
    return reg.predict(z[val]),reg.coef_


def folds(x,y,groups):
    preds = np.zeros_like(y)
    weights = []
    for tr,va in GroupKFold(n_splits=5).split(x,groups=groups):
        preds[va], w = fit(x,y,tr,va)
        weights.append(w)
    return preds, np.stack(weights)


def load():
    with np.load(DATA) as d:
        tr,va = d["train"],d["valid"]
        groups = d["groups"]
        if set(groups[tr]) & set(groups[va]) or set(groups[d["test"]]) & set(groups[np.r_[tr,va]]):
            raise ValueError("Group leakage")
        ids = np.r_[tr,va]
        x = np.stack([signals(im) for im in d["images"][ids]])
        return x,d["y"][ids],groups[ids],len(tr)


# The selection below was made after exploratory grouped CV within train only.
SELECTED = ("shapedEdges", "valueAndColor", "smoothColor", "matchedColor")


def result(y, predicted):
    return {"rmse": round(float(np.mean((y-predicted)**2)**.5), 6),
            "spearman": round(float(spearmanr(y,predicted).statistic), 6)}


def interval(y, baseline, proposed, groups):
    """Clustered paired validation bootstrap, improvement is negative."""
    idx=np.unique(groups,return_inverse=True)[1]
    count=np.bincount(idx)
    base=np.bincount(idx,weights=(baseline-y)**2)
    full=np.bincount(idx,weights=(proposed-y)**2)
    ids=np.random.default_rng(192).integers(len(count),size=(3000,len(count)))
    n=count[ids].sum(axis=1)
    diff=np.sqrt(full[ids].sum(axis=1)/n)-np.sqrt(base[ids].sum(axis=1)/n)
    return np.quantile(diff,[.025,.975]).round(6).tolist()


def train():
    x,y,g,n=load()
    columns=list(range(len(CONTROL)))+[len(CONTROL)+FEATURES.index(k) for k in SELECTED]
    if (n,len(y)-n)!=(955,238) or not np.isfinite(x).all():
        raise ValueError("Invalid development data")
    stats={"schema":1,"train":n,"valid":len(y)-n,"trainGroups":len(set(g[:n])),
           "validGroups":len(set(g[n:])),"features":list(CONTROL+SELECTED)}
    predictions={}
    tr,va=np.arange(n),np.arange(n,len(y))
    for label,values in (("base",x[:,:len(CONTROL)]),("model",x[:,columns])):
        fitted,slopes=folds(values[:n],y[:n],g[:n])
        pred,coef=fit(values,y,tr,va)
        predictions[label]=pred
        stats[label]={"cv":result(y[:n],fitted),"validation":result(y[n:],pred)}
    stats["rmseDifference95"]=interval(y[n:],predictions["base"],predictions["model"],g[n:])
    scaler=StandardScaler().fit(x[:n,columns])
    z=scaler.transform(x[:n,columns]).clip(-3,3)
    stats["weights"]=coef.round(7).tolist()
    stats["intercept"]=round(float((y[:n]-z@coef).mean()),7)
    stats["mean"]=scaler.mean_.round(7).tolist()
    stats["scale"]=scaler.scale_.round(7).tolist()
    # Group-resampled coefficient stability is a guard on optional guidance,
    # not an independent test of the selected cues.
    inverse=np.unique(g[:n],return_inverse=True)[1]
    rng=np.random.default_rng(73)
    count=len(set(g[:n]))
    boot=[]
    for _ in range(500):
        sampled=rng.integers(0,count,size=count)
        weights=np.bincount(sampled,minlength=count)[inverse]
        boot.append(Ridge(alpha=100).fit(z,y[:n],sample_weight=weights).coef_)
    boot=np.asarray(boot)
    stats["stable"]={}
    for i,k in enumerate(SELECTED,start=len(CONTROL)):
        direction=np.sign(coef[i])
        b=slopes[:,i]*direction
        low,high=np.quantile(boot[:,i]*direction,[.025,.975])
        if min(b) >= .04 and low>0:
            stats["stable"][k]={"sign":int(direction),"min":round(float(min(b)),6),
                                "signedRange":[round(float(low),6),round(float(high),6)]}
    return stats


if __name__=="__main__":
    data=train()
    print(data)
    OUTPUT.write_text(json.dumps(data,indent=2,allow_nan=False)+"\n",encoding="utf8")
