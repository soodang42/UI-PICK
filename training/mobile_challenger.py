"""Offline localization of human critique topics, without predicting appeal.

Only grouped counts, model parameters, validation metrics and file hashes leave
memory. No screen IDs, per-element targets or source text are exported.
"""
import os
for key in ("OPENBLAS_NUM_THREADS", "OMP_NUM_THREADS", "MKL_NUM_THREADS", "BLIS_NUM_THREADS"):
    os.environ[key] = "1"

import ast
from collections import defaultdict
import csv
from hashlib import sha256
import json
from pathlib import Path
import re
import sys

sys.path.insert(0, str(Path(__file__).resolve().parent))
import mobile_review as review
import numpy as np
from scipy.optimize import minimize
from scipy.special import expit, logit
from sklearn.model_selection import GroupKFold

OUTPUT = review.ROOT / ".local/night-1221/mobile_challenger.json"
# Tag the concrete problem, not the guideline preceding it or its remedy.
ISSUES = {
    "spacing": r"\b(?:mis)?align|spac(?:ing|e[ds]?)\b|padding|margin|\bgaps?\b|proximity|too (?:far|close)|overlap|crowd|cramp|clutter|white\s*space",
    "type": r"font|typeface|typograph|line height|letter spacing|text (?:weight|size|style)|bold\b|capitaliz|all caps",
    "navigation": r"\b(?:navigat\w*|tabs?|tool ?bars?|menus?|back buttons?|app bars?|bottom bars?|hamburger|breadcrumbs?|drawer)\b",
    "colourContrast": r"colou?r|contrast|legib|readab|hard to read|difficult to read|\bhue|palette|saturat",
    "symbol": r"\b(?:icons?|symbols?|pictograms?|glyphs?)\b",
    "picture": r"\b(?:images?|photos?|pictures?|logos?|illustrations?|avatars?|thumbnails?|graphics?|pixelat\w*|imagery)\b",
}
# A separate target for a concrete suggested change in the remedy only.
GROW = re.compile(r"enlarg|bigger|larger|bolder|bold\b|thicker|more prominent|increas\w* (?:the )?(?:size|weight|font|text)", re.I)
TOPICS = [*ISSUES, "enlargeOrEmphasize"]
BASE = len(review.NAMES)
EXTRA = ["edgeX", "edgeY", "centerDist", "nearTop", "nearBase", "rowPeers", "rowIcons",
         "sizePeers", "textUnder", "iconOver", "overImage", "nearestX", "nearestY",
         "leftMismatch", "rightMismatch", "sameColumn", "axisBalance", "marginDelta"]
SHRINKAGE = (1., 4., 16., 64., 256.)
OPTIONS = [(end, strength) for end in (BASE, BASE+len(EXTRA)) for strength in (3., 30., 300., 3000.)]


def marks():
    found = defaultdict(list)
    with review.SOURCE.open(encoding="utf-8-sig", newline="") as f:
        for r in csv.DictReader(f):
            notes, origins = (ast.literal_eval(r[k]) for k in ("comments", "comments_source"))
            if len(notes) != len(origins):
                continue
            for note, origin in zip(notes, origins):
                if origin != "human" or not isinstance(note, str):
                    continue
                coords = re.findall(r"Bounding Box:\s*\[([^]]+)\]", note)
                if len(coords) != 1:
                    continue
                l, t, right, b = map(float, coords[0].split(","))
                if not (0 <= l < right <= 1 and 0 <= t < b <= 1 and (right-l)*(b-t) <= .5):
                    continue
                parts = re.split(r"\bto fix\b", note.split("Bounding Box")[0], flags=re.I, maxsplit=1)
                before = re.split(r"\bin the current design\b", parts[0], flags=re.I)
                if len(parts) != 2 or len(before) != 2:
                    continue
                tags = [bool(re.search(pattern, before[1], re.I)) for pattern in ISSUES.values()]
                tags.append(bool(GROW.search(parts[1])))
                found[r["rico_id"]].append(((999*l, 999*right, 999*t, 999*b), tags))
    return found


def context(i, boxes):
    tag, l, r, t, b = boxes[i]
    w, h = r-l, b-t
    others = [v for j, v in enumerate(boxes) if j != i]
    row = [v for v in others if abs(v[3]+v[4]-t-b) <= 28 and (v[2] <= l or v[1] >= r)]
    column = [v for v in others if (v[4] <= t or v[3] >= b) and min(r,v[2]) > max(l,v[1])]
    across = [v for v in others if (v[2] <= l or v[1] >= r) and min(b,v[4]) > max(t,v[3])]
    same = [v for v in column if v[0] == tag]
    def gap(values):
        return min(1., min(values, default=120)/120)
    return [min(l,999-r)/500, min(t,999-b)/500, abs(l+r-999)/999, b < 190, t > 810,
            np.log1p(len(row)), np.log1p(sum(v[0]=="icon" for v in row)),
            np.log1p(sum(abs(y-x-w)<22 and abs(d-u-h)<10 for _,x,y,u,d in row)),
            any(k=="text" and abs(x+y-l-r)<85 and 0<=u-b<35 for k,x,y,u,d in column),
            any(k=="icon" and abs(x+y-l-r)<85 and 0<=t-d<35 for k,x,y,u,d in column),
            any(k=="image" and x<=l and y>=r and u<=t and d>=b for k,x,y,u,d in others),
            gap(max(l-y,x-r) for _,x,y,_,_ in across),
            gap(max(t-d,u-b) for _,_,_,u,d in column),
            gap(abs(l-v[1]) for v in same), gap(abs(r-v[2]) for v in same),
            np.log1p(sum(abs(v[1]+v[2]-l-r)<35 for v in same)),
            (len([v for v in row if v[2] <= l]) - len([v for v in row if v[1] >= r]))/(1+len(row)),
            abs(min(l,999-r) - min(t,999-b))/500]


def load(split, notes, used, geometries):
    source = review.ROOT / ".local/screenai" / (split+".csv")
    rows, hits, topics, groups = [], [], [], []
    total = matched = ties = 0
    with source.open(encoding="utf-8-sig", newline="") as f:
        for rec in csv.DictReader(f):
            uid = rec["screen_id"]
            if uid not in notes:
                continue
            if uid in used:
                raise ValueError("Screen split leakage")
            used.add(uid)
            raw = {(tag, *map(int, xy)) for token,*xy in review.BOX.findall(rec["screen_annotation"])
                   if (tag := review.TAGS.get(token))}
            boxes = sorted((k,l,r,t,b) for k,l,r,t,b in raw if r-l>=20 and b-t>=10 and
                           not (k=="image" and ("icon",l,r,t,b) in raw))
            if not boxes:
                continue
            if geometries.setdefault(tuple(boxes), split) != split:
                raise ValueError("Repeated geometry across splits")
            target = np.zeros((len(boxes),len(TOPICS)),dtype=bool)
            marked = np.zeros(len(boxes),dtype=bool)
            for rect, labels in notes[uid]:
                total += 1
                overlap = [review.iou(rect,bx) for bx in boxes]
                best = max(overlap)
                if best < .3:
                    continue
                if overlap.count(best)>1:
                    ties += 1
                    continue
                idx = overlap.index(best)
                marked[idx] = True
                target[idx] |= labels
                matched += 1
            rows.extend(row + context(i,boxes) for i,row in enumerate(review.features(boxes)))
            groups.extend([uid]*len(boxes))
            hits.extend(marked)
            topics.extend(target)
    y = np.array(topics, dtype=float)
    stats = dict(screens=len(set(groups)), elements=len(rows), marked=int(sum(hits)),
                 notes=total, linked=matched, ties=ties, labels=y.sum(0).astype(int).tolist(),
                 digest=sha256(source.read_bytes()).hexdigest())
    return (np.array(rows), np.array(hits), y, np.array(groups)), stats


def type_prior(x, marked, y, shrink):
    roles, labels = x[marked,:6], y[marked]
    return (roles.T @ labels + shrink*labels.mean(0)) / (roles.sum(0)[:,None]+shrink)


def fit(x, marked, y, end, strength, shrink):
    # Hold the generic localization model fixed across both alternatives.
    generic = review.fit((x, marked.astype(int)), BASE)
    roles, z, labels = x[marked,:6], x[marked,6:end], y[marked]
    prior = type_prior(x, marked, y, shrink)
    offset = logit(roles @ prior)
    center, scale = z.mean(0), np.maximum(z.std(0),.04)
    z = np.clip((z-center)/scale,-4,4)

    def objective(flat):
        w = flat.reshape(z.shape[1], -1)
        u = offset + z @ w
        loss = np.sum(np.logaddexp(0,u)-labels*u) + .5*strength*np.sum(w*w)
        return loss, (z.T @ (expit(u)-labels)+strength*w).ravel()

    result = minimize(objective,np.zeros(z.shape[1]*len(TOPICS)),method="L-BFGS-B",
                      jac=True, options={"maxiter":500,"ftol":1e-11})
    if not result.success:
        raise RuntimeError("Conditional optimizer failed")
    return dict(generic=generic, prior=prior.tolist(), center=center.tolist(), scale=scale.tolist(),
                weights=result.x.reshape(z.shape[1],-1).tolist(), end=end, strength=strength,
                shrink=shrink)


def predict(model, x):
    location = review.scores(model["generic"], x)[:,None]
    role = x[:,:6] @ model["prior"]
    z = np.clip((x[:,6:model["end"]]-model["center"])/model["scale"],-4,4)
    enriched = expit(logit(role) + z @ model["weights"])
    return role, enriched, location*role, location*enriched


def average_by_screen(a, groups):
    _, idx = np.unique(groups,return_inverse=True)
    sums = np.zeros((idx.max()+1,a.shape[1]))
    np.add.at(sums,idx,a)
    return sums / np.bincount(idx)[:,None]


def select(data):
    x, marked, y, groups = data
    splits = list(GroupKFold(5,shuffle=True,random_state=1221).split(x,groups=groups))
    # Give the role-only reference its own tuning, with identical held-out groups.
    baselines = []
    for s in SHRINKAGE:
        prior_pred = np.zeros_like(y)
        for a,b in splits:
            prior_pred[b] = x[b,:6] @ type_prior(x[a],marked[a],y[a],s)
        score = average_by_screen((prior_pred[marked]-y[marked])**2, groups[marked]).mean()
        baselines.append([float(score),s])
    _,shrink = min(baselines)
    trials = []
    for end, strength in OPTIONS:
        predictions = np.zeros((4,)+y.shape)
        for a,b in splits:
            m = fit(x[a],marked[a],y[a],end,strength,shrink)
            predictions[:,b] = np.array(predict(m,x[b]))
        loss = average_by_screen((predictions[1,marked]-y[marked])**2,groups[marked]).mean()
        trials.append((float(loss),end,strength,predictions))
    _,end,strength,best = min(trials, key=lambda t:t[0])
    return fit(x,marked,y,end,strength,shrink), best, {
        "role": baselines, "context":[list(t[:3]) for t in trials]}


def compare(base, new):
    base, new = np.asarray(base), np.asarray(new)
    delta = new-base
    ci = np.quantile(np.random.default_rng(1221).choice(delta,(5000,len(delta))).mean(1),[.025,.975])
    return dict(n=len(delta),baseline=round(float(base.mean()),7),model=round(float(new.mean()),7),
                difference=round(float(delta.mean()),7),interval=ci.round(7).tolist())


def rank(y, p, groups):
    # Within-screen topic retrieval. Unmarked objects have no matched mention,
    # which does not imply a positive review. Do not rank across screens.
    pairs, first, per_topic = [], [], defaultdict(list)
    for group in np.unique(groups):
        mask = groups==group
        hits, scores = y[mask].astype(bool), p[mask]
        pair, win = [], []
        for j,key in enumerate(TOPICS):
            truth = hits[:,j]
            if not truth.any() or truth.all():
                continue
            s = scores[:,j]
            d = s[truth,None] - s[~truth]
            pair.append(float(np.mean((d>0)+.5*(d==0))))
            win.append(float(truth[s==s.max()].mean()))
            per_topic[key].append(pair[-1])
        if pair:
            pairs.append(np.mean(pair))
            first.append(np.mean(win))
    return pairs, first, per_topic


def evaluate(data, predictions):
    _, marked, y, groups = data
    a,b,c,d = predictions
    losses = [average_by_screen((p[marked]-y[marked])**2, groups[marked]) for p in (a,b)]
    joint = [average_by_screen((p-y)**2, groups) for p in (c,d)]
    pairs,first,topics = zip(*(rank(y,p,groups) for p in (c,d)))
    marked_pairs,marked_first,marked_topics = zip(*(rank(y[marked],p[marked],groups[marked]) for p in (a,b)))
    out = {"givenMark":compare(*(v.mean(1) for v in losses)),
           "joint":compare(*(v.mean(1) for v in joint)),
           "withinScreen":compare(*pairs), "topOne":compare(*first),
           "amongMarked":compare(*marked_pairs), "firstAmongMarked":compare(*marked_first),
           "topicConditional":{k:compare(*(v[:,j] for v in losses)) for j,k in enumerate(TOPICS)},
           "topicAmongMarked":{k:compare(marked_topics[0][k],marked_topics[1][k])
                               for k in TOPICS if marked_topics[0][k]},
           "topicLocation":{k:compare(topics[0][k],topics[1][k]) for k in TOPICS if topics[0][k]}}
    return out


def verify_saved():
    """Read-only replay. Assess identically typed marks after weights are frozen."""
    package = json.loads(OUTPUT.read_bytes())
    model = package["model"]
    if (package["enabled"] or package["ratingsDigest"] != sha256(review.SOURCE.read_bytes()).hexdigest()
            or package["topics"] != TOPICS or package["features"] != (review.NAMES+EXTRA)[:model["end"]]):
        raise ValueError("Unexpected checkpoint metadata")
    notes, used, geometries = marks(), set(), {}
    for split in ("train","valid","test"):
        data, stats = load(split,notes,used,geometries)
        if stats != package["splits"][split]:
            raise ValueError("Source data changed")
        if split=="train":
            continue  # Stored model is for held-out replay, not CV.
        predictions = predict(model,data[0])
        if not all(np.isfinite(p).all() and 0<=p.min()<=p.max()<=1 for p in predictions):
            raise ValueError("Invalid probabilities")
        if evaluate(data,predictions) != package["evaluation"][split]:
            raise ValueError("Checkpoint replay mismatch")
        # Only use screens with multiple marked objects of the SAME role.
        # Pair scores are averaged over roles, then over screens. No refit.
        x, marked, y, groups = data
        roles = np.argmax(x[:,:6],axis=1)
        scores = []
        for group in np.unique(groups):
            mask = marked & (groups == group)
            if mask.sum() < 2:
                continue
            both = [rank(y[mask],p[mask],roles[mask])[0] for p in predictions[:2]]
            if both[0]:
                scores.append([np.mean(v) for v in both])
        print(split,"replay OK; descriptive same-role pairs",compare(*zip(*scores)) if scores else None)


def main():
    if "--verify" in sys.argv:
        verify_saved()
        return
    notes, used, geometries = marks(), set(), {}
    data, counts, metrics = {}, {}, {}
    dev = "--development" in sys.argv
    for split in (["train","valid"] if dev else ["train","valid","test"]):
        data[split], counts[split] = load(split,notes,used,geometries)
        print(split, counts[split])
        if split=="train":
            model, pred, trials = select(data[split])
            print("training CV (conditional Brier, feature endpoint, penalty)", trials)
        else:
            pred = predict(model,data[split][0])
        metrics[split] = evaluate(data[split],pred)
        print({k:v for k,v in metrics[split].items() if not k.startswith("topic")})
    if dev:
        return
    stable = all(m["givenMark"]["difference"]<0 and m["joint"]["difference"]<0 and
                 m["withinScreen"]["difference"]>0 and m["topOne"]["difference"]>=0
                 for m in metrics.values())
    confirmed = stable and metrics["test"]["givenMark"]["interval"][1]<0 and metrics["test"]["withinScreen"]["interval"][0]>0
    payload = dict(schema=1, experimental=True, enabled=False, passedInternalCheck=bool(confirmed),
                   features=(review.NAMES+EXTRA)[:model["end"]],topics=TOPICS, model=model,
                   ratingsDigest=sha256(review.SOURCE.read_bytes()).hexdigest(),
                   splits=counts, trials=trials, evaluation=metrics)
    OUTPUT.write_text(json.dumps(payload,indent=1,allow_nan=False)+"\n",encoding="utf8")
    print("Offline criterion",bool(confirmed))


if __name__=="__main__":
    main()
