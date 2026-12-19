"""Learn layout-level appeal from averaged human ratings, without exporting screenshots."""
import argparse
import csv
from hashlib import sha256
import json
import os
from pathlib import Path

for key in ("OMP_NUM_THREADS", "OPENBLAS_NUM_THREADS", "MKL_NUM_THREADS"):
    os.environ[key] = "1"

import numpy as np
from PIL import Image
from scipy.spatial.distance import pdist, squareform
from scipy.sparse.csgraph import connected_components
from scipy.stats import spearmanr
from sklearn.ensemble import GradientBoostingRegressor
from sklearn.linear_model import Ridge
from sklearn.model_selection import GroupShuffleSplit
from sklearn.preprocessing import StandardScaler

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / ".local/webbeauty"
OUTPUT = ROOT / "src/composed/web-appeal.json"
SEED = 372


def features(rgb):
    """Feature order, integer thresholds and edge padding match visualFeatures()."""
    r, g, b = rgb.astype(np.int32).transpose(2, 0, 1)
    h, w = r.shape
    yy, xx = np.indices((h, w))
    x, y = (xx+.5)/w, (yy+.5)/h
    lum = 3*r + 6*g + b
    light = lum / 2550
    hi, lo = rgb.max(axis=2), rgb.min(axis=2)
    chroma = hi-lo
    hue = np.where(chroma < 22, 6,
                   np.where(r == hi, np.where(g >= b, 0, 5),
                            np.where(g == hi, np.where(r >= b, 1, 2), np.where(g >= r, 3, 4))))
    swatch = r//64*16 + g//64*4 + b//64
    def hist(code, size):
        return np.bincount(code.ravel(), minlength=size)/code.size
    colors = hist(swatch, 64)
    probs = colors[colors > 0]
    dx = abs(np.diff(lum, axis=1, prepend=lum[:, :1]))
    dy = abs(np.diff(lum, axis=0, prepend=lum[:1, :]))
    diff = np.maximum(dx, dy)
    edge = diff/2550
    mass = edge.sum()
    def weighted(z):
        return float((edge*z).sum()/mass) if mass else .5
    cx, cy = weighted(x), weighted(y)
    result = [
        light.mean(), light.std(), chroma.mean()/255, chroma.std()/255,
        ((r-g)/255).std(), ((r+g-2*b)/510).std(),
        (lum < 180).mean(), (lum > 2390).mean(), (chroma > 110).mean(),
        colors.max(), -np.dot(probs, np.log2(probs))/6,
        *hist(np.minimum(lum//510, 4), 5), *hist(hue, 7),
        dx.mean()/2550, dy.mean()/2550, edge.mean(), edge.std(),
        (diff < 10).mean(), (diff >= 70).mean(), (diff >= 200).mean(), (diff >= 480).mean(),
        np.abs(light-light[::-1, :]).mean(), np.abs(light-light[:, ::-1]).mean(),
        cx, cy, weighted((x-cx)**2) if mass else 0., weighted((y-cy)**2) if mass else 0.,
        edge.mean(axis=0).std(), edge.mean(axis=1).std(),
        edge.mean(axis=0).max(), edge.mean(axis=1).max(),
    ]
    cells = yy*3//h*3 + xx*3//w
    count = np.bincount(cells.ravel(), minlength=9)
    for plane in (light, edge, chroma/255):
        result.extend(np.bincount(cells.ravel(), weights=plane.ravel(), minlength=9)/count)
    return np.array(result)


def prepare():
    with (DATA/"labels.csv").open(encoding="utf-8", newline="") as f:
        entries = sorted(csv.DictReader(f), key=lambda e: e["id"])
    images, hashes, small = [], [], []
    for e in entries:
        with Image.open(DATA/e["path"]) as im:
            if "A" in im.getbands() or "transparency" in im.info:
                im = Image.alpha_composite(Image.new("RGBA", im.size, "white"), im.convert("RGBA"))
            im = im.convert("RGB")
            images.append(np.asarray(im.resize((160, 100), Image.Resampling.LANCZOS)))
            gray = np.asarray(im.convert("L").resize((9, 8), Image.Resampling.LANCZOS), dtype=int)
            hashes.append((np.diff(gray, axis=1) > 0).ravel())
            small.append(np.asarray(im.resize((12, 8), Image.Resampling.LANCZOS)).ravel()/255.)

    # Connect near-duplicates transitively before splitting, without using scores.
    related = (pdist(hashes, "hamming") <= 5/64) | (pdist(small) <= .04*np.sqrt(12*8*3))
    sites = np.array([e["group"] for e in entries])
    edges = squareform(related) | (sites[:, None] == sites[None, :])
    _, groups = connected_components(edges, directed=False)
    ids = np.arange(len(entries))
    base, test = next(GroupShuffleSplit(n_splits=1, test_size=.2, random_state=SEED).split(ids, groups=groups))
    tr, va = next(GroupShuffleSplit(n_splits=1, test_size=.2, random_state=SEED+1).split(base, groups=groups[base]))
    train, valid = base[tr], base[va]
    split = np.zeros(len(ids), dtype=int)
    split[valid], split[test] = 1, 2
    assert not np.any(edges & (split[:, None] != split[None, :]))
    print("grouped", len(ids), len(set(groups)), "largest", np.bincount(groups).max(), "splits", np.bincount(split))
    np.savez(DATA/"pixels.npz", images=images, y=[float(e["score"]) for e in entries],
             groups=groups, train=train, valid=valid, test=test)


def evaluate(actual, scores, prior):
    return {"n": len(actual), "rmse": round(float(np.sqrt(np.mean((scores-actual)**2))), 6),
            "baseline": round(float(np.sqrt(np.mean((prior-actual)**2))), 6),
            "spearman": round(float(spearmanr(scores, actual).statistic), 6)}


def pack_tree(estimator, rate):
    tree = estimator.tree_
    return [[int(tree.feature[i]), float(tree.threshold[i]), int(tree.children_left[i]), int(tree.children_right[i])]
            if tree.feature[i] >= 0 else [-1, float(tree.value[i, 0, 0]*rate)]
            for i in range(tree.node_count)]


def details(rgb):
    """A fixed-size web preview, with stable integer-space feature thresholds."""
    if rgb.shape != (100,160,3):
        raise ValueError("Web detail model requires 160x100 RGB")
    rgb = rgb.astype(np.int32)
    r,g,b = rgb.transpose(2,0,1)
    l = 3*r+6*g+b
    c = rgb.max(axis=2)-rgb.min(axis=2)
    sx = np.diff(l, axis=1, prepend=l[:,:1])
    sy = np.diff(l, axis=0, prepend=l[:1,:])
    dx,dy = abs(sx),abs(sy)
    edge = np.maximum(dx,dy)
    flip = np.maximum(-sx*np.roll(sx,1,axis=1),-sy*np.roll(sy,1,axis=0))
    def grid(plane):
        return plane.reshape(10,10,16,10).mean(axis=(1,3))
    out = []
    # Frequency of brightness reversals vs broad, axis-aligned or graded edges.
    for threshold in (30,100,225):
        out.extend([(np.minimum(dx,dy)>threshold).mean(),
                    ((edge>threshold)&(np.minimum(dx,dy)<=8)).mean(),
                    (flip>threshold**2).mean()])
    # Multi-scale edge activity and concentration in the composition.
    for size in (2,4,10):
        m = l.reshape(100//size,size,160//size,size).mean(axis=(1,3))
        dd = np.abs(np.diff(m,axis=1))
        dv = np.abs(np.diff(m,axis=0))
        out.extend([dd.mean()/2550, dv.mean()/2550, m.std()/2550,
                    (dd.mean()+dv.mean())/(1+dx.mean()+dy.mean())])
    for plane in (l/2550,c/255,edge/2550,(edge>=20)&(edge<140),flip>10000):
        cells=grid(plane)
        center=cells[:,3:-3].mean()
        side=(cells[:,:2].mean()+cells[:,-2:].mean())/2
        out.extend([cells.std(),cells.max(),cells.mean(axis=1).std(),
                    cells.mean(axis=0).std(),center-side,
                    cells[:2].mean(),cells[2:6].mean(),cells[6:].mean()])
    return np.concatenate([out,zones(rgb)])

def zones(rgb):
    r,g,b = rgb.transpose(2,0,1)
    l = 3*r+6*g+b
    c = np.max(rgb,axis=2)-np.min(rgb,axis=2)
    dx = np.abs(np.diff(l, axis=1, prepend=l[:,:1]))
    dy = np.abs(np.diff(l, axis=0, prepend=l[:1,:]))
    edge = np.maximum(dx,dy)
    # Mix of finely detailed and wide open zones. Pixel periodicity away from
    # the first row/column can be horizontal vs vertical.
    out=[]
    for direction in (0,1):
        a=l if direction==0 else l.T
        d = np.abs(np.diff(a,axis=0))
        for k in (2,4,8):
            distant=np.abs(a[k:]-a[:-k])
            out.extend([distant.mean()/(1+d.mean()),(distant>180).mean(), (distant<8).mean()])
        grouped = (d>160).reshape(-1,5,d.shape[1]) if len(d)%5==0 else (d[:-4]>160).reshape(-1,5,d.shape[1])
        out.extend([np.mean(np.all(grouped,axis=1)),np.mean(np.all(~grouped,axis=1))])
    for plane in (l/2550,c/255,edge/2550):
        sigma=plane.reshape(10,10,16,10).std(axis=(1,3))
        out.extend([sigma.mean(),sigma.std(),sigma.max(),(sigma<.01-1e-10).mean(),
                    sigma.mean(axis=0).std(),sigma.mean(axis=1).std()])
    # Sparse, flat-color decoration vs diverse accents.
    for threshold in (5,20,100):
        out.extend([np.mean((c>20)&(edge<threshold)),np.mean((c>100)&(edge<threshold))])
    return np.array(out)


def fit(x,y,tr,va):
    scaler = StandardScaler().fit(x[tr])
    center, scale = y[tr].mean(), y[tr].std()
    choices = []
    for alpha in (20, 100, 500):
        ridge = Ridge(alpha=alpha).fit(scaler.transform(x[tr]), y[tr])
        estimates = ridge.predict(scaler.transform(x[va]))
        choices.append((np.mean((estimates-y[va])**2), alpha, ridge, estimates))
    _, alpha, ridge, linear = min(choices)
    choices = []
    for depth in (2, 3):
        boost = GradientBoostingRegressor(max_depth=depth, n_estimators=120, min_samples_leaf=10,
                                          learning_rate=.07, random_state=SEED).fit(x[tr], y[tr])
        for n, tree in enumerate(boost.staged_predict(x[va]), start=1):
            if n not in (40, 80, 120):
                continue
            for blend in (0., .25, .5, .75, 1.):
                estimate = linear*(1-blend) + tree*blend
                choices.append((np.mean((estimate-y[va])**2), depth, n, blend, boost, estimate))
    _, depth, n, blend, boost, estimate = min(choices)
    weights = ridge.coef_/scaler.scale_
    bias = (ridge.intercept_-weights@scaler.mean_)*(1-blend) + blend*center
    trees = [pack_tree(t[0], boost.learning_rate*blend) for t in boost.estimators_[:n]] if blend else []
    model = dict(alpha=alpha, depth=depth, blend=blend, weights=(weights*(1-blend)).tolist(),
                 bias=bias, center=center, scale=scale, trees=trees)
    def predict(index):
        return (1-blend)*ridge.predict(scaler.transform(x[index]))+blend*list(boost.staged_predict(x[index]))[n-1]
    return model,predict


def compare(actual, reference, proposed, groups):
    """Resample related screens as one unit. No selection or refitting here."""
    ids = np.unique(groups, return_inverse=True)[1].ravel()
    count = np.bincount(ids)
    rng = np.random.default_rng(SEED)
    bootstrap = rng.integers(0,len(count),size=(3000,len(count)))
    def error(pred):
        residual = np.bincount(ids,weights=(actual-pred)**2)
        return np.sqrt(residual[bootstrap].sum(axis=1)/count[bootstrap].sum(axis=1))
    low, high = np.quantile(error(proposed)-error(reference), [.025,.975])
    left, right = np.triu_indices(len(actual),1)
    keep = (actual[left]!=actual[right]) & (ids[left]!=ids[right])
    def pairs(p):
        ok = np.sign(p[left]-p[right])*np.sign(actual[left]-actual[right])
        return round(float(((ok[keep]+1)/2).mean()),6)
    return dict(pairs=int(keep.sum()), v1=pairs(reference), v2=pairs(proposed),
                rmse_delta_interval=[round(float(v),6) for v in (low,high)])


def train(final):
    with np.load(DATA/"pixels.npz") as arrays:
        images, y, groups, tr, va, te = (arrays[k] for k in ("images", "y", "groups", "train", "valid", "test"))
    assert len(set(groups[tr]))+len(set(groups[va]))+len(set(groups[te]))==len(set(groups))
    x = np.stack([np.r_[features(img), details(img)] for img in images])
    center, scale = y[tr].mean(), y[tr].std()
    baseline, v1 = fit(x[:,:68], y, tr, va)
    candidate, v2 = fit(x, y, tr, va)
    valid, prior = evaluate(y[va],v2(va),center),evaluate(y[va],v1(va),center)
    print("validation",prior,valid,flush=True)
    for m in (baseline,candidate):
        print("features, alpha, depth, n, blend",len(m["weights"]),m["alpha"],m["depth"],len(m["trees"]),m["blend"])
    if not final:
        return

    # Freeze the selected model before scoring the previously published test split.
    old, new = v1(te), v2(te)
    test, previous = evaluate(y[te],new,center),evaluate(y[te],old,center)
    comparison=compare(y[te],old,new,groups[te])
    accepted=all(a["rmse"]<b["rmse"] and a["spearman"]>b["spearman"]
                 for a,b in [(valid,prior),(test,previous)])
    print("previous",previous,"candidate",test,comparison,"accepted",accepted)
    if not accepted:
        print("Keep the published model. No files changed.")
        return
    model=dict(schema="web-appeal-v2",accepted=True,**candidate)
    model["report"]=dict(total=len(images),groups=len(set(groups)),largest=int(np.bincount(groups).max()),
                         train=len(tr),valid=valid,test=test,previous=dict(valid=prior,test=previous),
                         comparison=comparison,labels=sha256((DATA/"labels.csv").read_bytes()).hexdigest())
    OUTPUT.write_text(json.dumps(model,separators=(",",":"),allow_nan=False)+"\n",encoding="utf-8")
    sample=tr[:24]
    scores=v2(sample)
    (DATA/"parity.rgb").write_bytes(images[sample].tobytes())
    (DATA/"parity.json").write_text(json.dumps(dict(features=x[sample].tolist(),z=((scores-center)/scale).tolist())))


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--prepared", action="store_true", help="Reuse local pixels.npz for the same input files")
    parser.add_argument("--validate-only", action="store_true", help="Do not evaluate on test or write deployment files")
    args = parser.parse_args()
    if not args.prepared:
        prepare()
    train(not args.validate_only)
