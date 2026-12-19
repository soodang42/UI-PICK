"""TASTE: learn relative graphic-design cues from panel rankings, not UI scores."""
from collections import Counter, defaultdict
from concurrent.futures import ThreadPoolExecutor
from hashlib import sha256
from itertools import combinations
import json
from pathlib import Path
import re
import sys
from urllib.request import urlopen

import numpy as np
from PIL import Image
import pyarrow.parquet as pq
from scipy.spatial.distance import pdist, squareform
from scipy.sparse.csgraph import connected_components
from sklearn.linear_model import LogisticRegression
from sklearn.model_selection import GroupKFold

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / ".local/designer/taste"
TABLE = "rankings_with_images.parquet"
TABLE_HASH = "e8719b3b5d4240de0466a6ff3d889d778f65ef179c5abc66859efd2c91797428"
IMAGE_HASH = "2199d9574d9780fe73ba3bf27ac369da2400c0109227c3b41b40a8547f170145"
HF = "https://huggingface.co/datasets/purvanshi/TASTE/resolve/main/"


def retrieve(name):
    if name not in (TABLE, "LICENSE") and not re.fullmatch(r"images/\d{7}\.(png|jpg)", name):
        raise ValueError("Unexpected asset name")
    path = DATA / name
    if not path.is_file():
        path.parent.mkdir(parents=True, exist_ok=True)
        with urlopen(HF + name, timeout=45) as response:
            data = response.read(20_000_000)
        if len(data) >= 20_000_000:
            raise ValueError("Unexpected asset size")
        path.write_bytes(data)


def load(download):
    if download:
        retrieve("LICENSE")
        retrieve(TABLE)
    if sha256((DATA / TABLE).read_bytes()).hexdigest() != TABLE_HASH:
        raise ValueError("Unexpected rankings snapshot")
    rows = [r for r in pq.read_table(DATA / TABLE).to_pylist() if r["track"] == "aesthetics"]
    paths = sorted({r["image_path"] for r in rows})
    if download:
        with ThreadPoolExecutor(max_workers=4) as pool:
            list(pool.map(retrieve, paths))
    manifest = "".join(f"{path} {sha256((DATA / path).read_bytes()).hexdigest()}\n" for path in paths)
    if sha256(manifest.encode()).hexdigest() != IMAGE_HASH:
        raise ValueError("Unexpected image snapshot")
    return rows, paths


def measure(path):
    with Image.open(DATA / path) as image:
        # All source designs are square. The scale is common across generators.
        if image.width != image.height:
            raise ValueError("Unexpected aspect ratio")
        thumb = image.convert("RGB").resize((192, 192), Image.Resampling.LANCZOS)
        rgb = np.array(thumb, dtype=np.float64) / 255
        signature = np.array(thumb.resize((16, 16)), dtype=float).ravel() / 255
    # OKLab in sRGB D65. Color spread is measured independently of luminance.
    rgb = np.where(rgb <= .04045, rgb/12.92, ((rgb+.055)/1.055)**2.4)
    lms = np.cbrt(rgb @ np.array([
        [.4122214708, .5363325363, .0514459929],
        [.2119034982, .6806995451, .1073969566],
        [.0883024619, .2817188376, .6299787005],
    ]).T)
    light, a, b = np.moveaxis(lms @ np.array([
        [.2104542553, .793617785, -.0040720468],
        [1.9779984951, -2.428592205, .4505937099],
        [.0259040371, .7827717662, -.808675766],
    ]).T, 2, 0)
    chroma = np.hypot(a, b)
    hue_coherence = np.hypot(a.mean(), b.mean()) / (chroma.mean()+1e-6)
    def blocks(img, n):
        return img.reshape(n, 192//n, n, 192//n)
    def pooled(img, n):
        return blocks(img, n).mean(axis=(1,3))
    def concentration(x):
        return 1 - x.mean()**2 / (np.mean(x*x) + 1e-8)
    dx = np.abs(np.diff(light, axis=1, prepend=light[:, :1]))
    dy = np.abs(np.diff(light, axis=0, prepend=light[:1]))
    edge = np.maximum(dx, dy)
    detail = pooled(edge, 6)
    contrast = blocks(light, 12).std(axis=(1,3))
    metrics = {
        "light": light.mean(),
        "range": light.std(),
        "hue_coherence": hue_coherence,
        "saturation": chroma.mean(),
        "accent_focus": concentration(pooled(chroma, 6)),
        "large_shapes": pooled(light, 6).std() / (light.std()+1e-6),
        "local_contrast": np.quantile(contrast, .85),
        "contrast_breaks": concentration(contrast),
        "crispness": (edge > .18).mean() / ((edge > .045).mean()+1e-5),
        "detail": edge.mean(),
        "detail_focus": concentration(detail),
        "margin": detail[1:-1, 1:-1].mean() / (detail.mean()+1e-6),
        "rhythm": concentration(edge.mean(axis=1)),
        "symmetry": 1 - np.abs(light-light[:, ::-1]).mean()/(2*light.std()+1e-6),
    }
    return metrics, signature


def prepare(rows, paths):
    with ThreadPoolExecutor(max_workers=4) as pool:
        features, signatures = zip(*pool.map(measure, paths))
    # Same images, identical briefs and very similar downsampled images never
    # cross folds. All criteria share exactly the same cluster assignments.
    matrix = squareform(pdist(signatures, metric="cityblock")) / len(signatures[0]) < .035
    by_intent = defaultdict(set)
    by_prompt = defaultdict(set)
    for row in rows:
        i = paths.index(row["image_path"])
        intent = re.sub(r"\s+", " ", row["prompt_text"].split("Aesthetics:")[0]).strip().lower()
        by_intent[intent].add(i)
        by_prompt[row["prompt_id"]].add(i)
    for indices in [*by_intent.values(), *by_prompt.values()]:
        matrix[np.ix_(list(indices),list(indices))] = True
    clusters, labels = connected_components(matrix, directed=False)
    x = np.array([list(f.values()) for f in features])
    names = list(features[0])
    asset = {r["asset_id"]: paths.index(r["image_path"]) for r in rows}
    model = {r["asset_id"]: r["model"] for r in rows}
    models = sorted(set(model.values()))
    panels = defaultdict(lambda: defaultdict(list))
    for r in rows:
        panels[(r["dimension"],r["prompt_id"])][r["evaluator_id"]].append((r["rank"],r["asset_id"]))
    samples = defaultdict(list)
    excluded = 0
    for (dim,_), judges in sorted(panels.items()):
        ranks = [{a: k for k,a in panel} for panel in judges.values()]
        valid = len(ranks)==5 and all(
            len(panel)==4 and sorted(j.values())==[1,2,3,4] and j.keys()==ranks[0].keys()
            for panel,j in zip(judges.values(),ranks))
        if not valid:
            excluded += len(judges)
            continue
        for a,b in combinations(sorted(ranks[0]),2):
            i,j = asset[a], asset[b]
            assert labels[i]==labels[j]
            nuisance = [int(model[a]==m)-int(model[b]==m) for m in models]
            samples[dim].append((x[i]-x[j], labels[i], sum(r[a]<r[b] for r in ranks), nuisance, (a,b)))
    return names,samples,dict(designs=len(paths),clusters=int(clusters),rank_rows=len(rows),
                             clean_panels=sum(len(s) for s in samples.values())*5//6,
                             excluded_panels=excluded)


def fit(x, votes, models):
    # Fit the Bradley–Terry linear utility difference to the five observed
    # directional choices. Generator-specific intercepts are nuisance terms.
    scale = np.sqrt(np.mean(x*x,axis=0)).clip(min=1e-6)
    z = np.column_stack([np.clip(x/scale,-3,3),models])
    model = LogisticRegression(alpha=125,fit_intercept=False,tol=1e-8,max_iter=300)
    model.fit(np.vstack([z,z]), np.repeat([1,0],len(z)),
              sample_weight=np.r_[votes, 5-votes])
    return model.coef_[0, :x.shape[1]],scale


def evaluate(rows):
    x,groups,votes,models,_ = map(np.array,zip(*rows))
    pred = np.zeros(len(x))
    signs = []
    for train,test in GroupKFold(n_splits=5,shuffle=True,random_state=27).split(x, groups=groups):
        assert not set(groups[train]).intersection(groups[test])
        weights,scale = fit(x[train],votes[train],models[train])
        # The learned ID effects are explicitly discarded for prediction.
        pred[test] = np.clip(x[test]/scale,-3,3) @ weights
        signs.append(np.sign(weights))
    agreement = np.where(pred==0,.5,(pred>0)==(votes>2.5))
    individual = np.where(pred==0,.5,np.where(pred>0,votes/5,1-votes/5))
    loss = np.logaddexp(0,pred)-pred*votes/5
    keys = np.unique(groups)
    by_intent = np.array([agreement[groups==key].mean() for key in keys])
    bs = np.random.default_rng(23).choice(by_intent,(10000,len(keys))).mean(axis=1)
    low, high = np.quantile(bs,[.025,.975])
    accepted = (agreement.mean()>=.55 and low>.5 and individual.mean()>.51 and loss.mean()<np.log(2))
    def rd(v):return round(float(v),5)
    report = dict(pairs=len(x),groups=len(keys),majority=rd(agreement.mean()),votes=rd(individual.mean()),
                  log_loss=rd(loss.mean()),bootstrap=[rd(low),rd(high)],accepted=bool(accepted))
    weights,_ = fit(x,votes,models)
    # Translate at most two reproducible directions from a validated model.
    # A cue also has to align with the marginal preference on the same data.
    picks=[]
    for j in np.argsort(-np.abs(weights)):
        value=weights[j]
        valid=np.all(np.asarray(signs)[:,j]==np.sign(value)) and abs(value)>=.065
        single = np.where(x[:,j]==0,.5,(x[:,j]*value>0)==(votes>2.5)).mean()
        if valid and single>=.54:
            picks.append((int(j),rd(value),rd(single)))
    return report,picks[:2]


def overall(samples):
    # An exploratory aggregate. Use the mean support of the same five raters
    # across all five criteria, with the same weight as for a single panel.
    support = defaultdict(list)
    for rows in samples.values():
        for _,_,v,_,key in rows:
            support[key].append(v)
    return [(x,g,np.mean(support[key]),m,key)
            for x,g,_,m,key in samples["preference"] if len(support[key])==5]


def run(download):
    names,samples,counts=prepare(*load(download))
    print(counts)
    metrics={}
    samples["overall_exploratory"]=overall(samples)
    for dim,values in samples.items():
        report,picks=evaluate(values)
        metrics[dim]=report
        print(dim,report,[(names[j],w,s) for j,w,s in picks])
    # Require review before any future model can issue generation advice.
    return dict(source="https://huggingface.co/datasets/purvanshi/TASTE",
                credit="Lica, 2026 (MIT)",sha256=TABLE_HASH,image_snapshot=IMAGE_HASH,
                accepted=False,counts=counts,metrics=metrics,cues=[])


if __name__=="__main__":
    result=run("--download" in sys.argv)
    (ROOT/"server/graphic_rank.json").write_text(json.dumps(result,indent=2)+"\n",encoding="utf8")
