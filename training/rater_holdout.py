"""Offline web preference experiment; no weights, screenshots or rater data are written."""
from dataclasses import dataclass
from hashlib import sha256
import csv
import json
import argparse

from training.web_appeal import DATA, features, details, fit
from training.web_appeal_data import FILES
import numpy as np
from scipy.optimize import minimize_scalar
from sklearn.preprocessing import StandardScaler
from sklearn.linear_model import LogisticRegression


@dataclass
class Partition:
    screens: np.ndarray
    mean_scores: np.ndarray
    left: np.ndarray
    right: np.ndarray
    sign: np.ndarray
    rater: np.ndarray

    def macro(self, values):
        return np.bincount(self.rater, weights=values)/np.bincount(self.rater)

    def margins(self, predicted):
        return (predicted[self.left]-predicted[self.right])*self.sign

    def metrics(self, predicted):
        margin = self.margins(predicted)
        return np.array([self.macro((np.sign(margin)+1)/2),
                         self.macro(np.logaddexp(0, -margin))])


def partition(scores, sources, groups, screens, raters):
    window = scores[np.ix_(screens,raters)]
    rated = np.isfinite(window).any(axis=1)
    pages = screens[rated]
    # Unrated pages excluded even from scaler fitting. No other raters' scores
    # go into these means, including when a page was rated by multiple panels.
    targets = np.nanmean(window[rated],axis=1)
    rows = []
    for j, values in enumerate(window.T):
        valid = screens[np.isfinite(values)]
        a,b = np.triu_indices(len(valid),1)
        a,b = valid[a],valid[b]
        diff = scores[a,raters[j]]-scores[b,raters[j]]
        keep = (sources[a]==sources[b]) & (groups[a]!=groups[b]) & (diff!=0)
        assert keep.any()
        rows.append(np.stack((a[keep],b[keep],np.sign(diff[keep]),np.full(keep.sum(),j))))
    left,right,sign,rater = np.concatenate(rows,axis=1).astype(int)
    print("screens, raters, ratings, pairs",len(pages),len(raters),np.isfinite(window).sum(),len(rater))
    return Partition(pages,targets,left,right,sign,rater)


def load(development):
    raw = DATA/"aesthetics.txt"
    assert sha256(raw.read_bytes()).hexdigest()==FILES[raw.name][1]
    with raw.open(encoding="utf8") as file:
        reader = csv.reader(file,delimiter="\t")
        header = next(reader)[1:]
        ordered = sorted(reader)
    assert len(set(header))==len(header)==128
    with (DATA/"labels.csv").open(encoding="utf8") as file:
        ids = sorted(e["id"]+".png" for e in csv.DictReader(file))
    assert [r[0] for r in ordered]==ids
    scores = np.array([[float(v) if v!="NA" else np.nan for v in r[1:]] for r in ordered])
    sources = np.array(["_".join(s.split("_")[:2]) for s in ids])
    assert len(np.unique(sources))==6
    with np.load(DATA/"pixels.npz",allow_pickle=False) as z:
        images, groups = z["images"],z["groups"]
        # Use the previous split, but never the original full-panel scores
        # for fitting, baseline estimation or selection.
        assert np.allclose(np.nanmean(scores,axis=1),z["y"])
        sets = [z[k] for k in ("train","valid","test")]
    assert len(set(groups)) == sum(len(set(groups[s])) for s in sets)
    eligible = np.flatnonzero(np.isfinite(scores).sum(axis=0)==100)
    assert len(eligible)==124
    parts = np.split(np.random.default_rng(31).permutation(eligible),[74,99])
    assert len(set(np.concatenate(parts))) == sum(map(len,parts))
    splits = [partition(scores,sources,groups,s,r)
              for s,r in list(zip(sets,parts))[:2 if development else 3]]
    return np.stack([np.r_[features(img),details(img)] for img in images]),splits


def calibrate(prediction, valid):
    # Positive slope only, no intercept. It cannot reverse an order.
    margins = valid.margins(prediction)
    def loss(beta):
        return valid.macro(np.logaddexp(0,-beta*margins)).mean()
    result = minimize_scalar(loss,bounds=(.01,10),method="bounded")
    return result.fun,result.x


def train(x,tr,va):
    # Refit the existing 175-feature mean-score baseline on matching partitions.
    targets = np.full(len(x),np.nan)
    for part in (tr,va):
        targets[part.screens] = part.mean_scores
    _,baseline = fit(x,targets,tr.screens,va.screens)
    reference = baseline(np.arange(len(x)))
    _,beta = calibrate(reference,va)
    scaled = StandardScaler().fit(x[tr.screens]).transform(x)
    delta = scaled[tr.left]-scaled[tr.right]
    # Every rater has total weight one, independent of the number of pairs.
    weight = 1/np.bincount(tr.rater)[tr.rater]
    assert np.allclose(np.bincount(tr.rater,weights=weight),1)
    candidates = []
    for c in (.003,.01,.03,.1,.3,1):
        model = LogisticRegression(alpha=1/c,fit_intercept=False,max_iter=600)
        model.fit(delta,tr.sign,sample_weight=weight)
        prediction = model.decision_function(scaled)
        loss,slope = calibrate(prediction,va)
        candidates.append((loss,c,slope,prediction))
    _,c,slope,prediction = min(candidates)
    print("C, slopes for mean and pair",c,round(beta,6),round(slope,6))
    return beta*reference,slope*prediction


def report(data,reference,rank,test=False):
    baseline,proposed = data.metrics(reference),data.metrics(rank)
    result = {"baseline":baseline.mean(axis=1),"pair":proposed.mean(axis=1)}
    if test:
        # Conditional on these sites and the fitted models, resample *people*.
        n = baseline.shape[1]
        selected = np.random.default_rng(89).integers(0,n,size=(10000,n))
        delta = (proposed-baseline)[:,selected].mean(axis=2)
        result["paired_delta_95"] = np.quantile(delta,[.025,.975],axis=1)
    print(json.dumps({k:v.round(6).tolist() for k,v in result.items()}))


if __name__=="__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--development",action="store_true")
    args = parser.parse_args()
    x,parts = load(args.development)
    preds = train(x,*parts[:2])
    print("agreement, log loss")
    report(parts[1],*preds)
    if not args.development:
        report(parts[2],*preds,test=True)
