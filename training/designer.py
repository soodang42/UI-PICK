"""Estimate what predicts a designer's blind choice from OTHER reviewers' observations.
Separately summarize visual treatments in preferred, positively rated work.
"""
from collections import Counter, defaultdict
import json
from web_appeal import features, np, Image
from sklearn.cluster import KMeans
from sklearn.linear_model import LogisticRegression
from sklearn.preprocessing import StandardScaler
from designer_inputs import designs, rows, HASHES, LOCAL, ROOT, ROLES, DOMAINS

AXES = ("visual_hierarchy","layout_and_composition","typography","color_and_theme",
        "icon_and_imagery","brand_identity","component_design","consistency",
        "whitespace_and_spacing","cta_effectiveness","navigation","interaction_design")
OBS = ("light","contrast","chroma","entropy","edges","asymmetry","focusX","focusY",
       "typeRatio","weightSteps","surfaceCount","artArea","radius","textMass")


def collect(items):
    labels=defaultdict(list)
    stats=Counter()
    participants=set()
    for vote in rows("pairwise_comparisons"):
        if vote["domain"] not in DOMAINS or vote["user_core_skill"] not in ROLES:
            continue
        voter=vote["evaluator_id"]
        a,b=sorted((vote["content_id_left"],vote["content_id_right"]))
        chosen=vote["content_id_chosen"]
        assert a!=b and chosen in (a,b)
        assert items[a]["prompt_id"]==items[b]["prompt_id"]==vote["prompt_id"]
        assert items[chosen]["model_id"]==vote["chosen_model"]
        labels[voter,a,b].append(int(chosen==a))
        stats[vote["user_core_skill"]]+=1
        participants.add(voter)
    aidx={(r["prompt_id"],r["model_id"]):key for key,r in items.items()}
    feedback=defaultdict(dict)
    scores=defaultdict(dict)
    for file,target in (("scalar_feedback",scores),("qualitative_feedback",feedback)):
        for r in rows(file):
            key=aidx.get((r["prompt_id"],r["model_id"]))
            if not key or r["user_core_skill"] not in ROLES or r.get("record_type","per_output")!="per_output":
                continue
            user=r["evaluator_id"]
            if target is scores:
                target[key][user]=float(r["visual_appeal"])
            else:
                themes=json.loads(r["theme_sentiment"])
                target[key][user]=np.array([{"positive":1.,"negative":-1.}.get(themes.get(k),0.) for k in AXES])
    print("Votes:",dict(stats),len(participants),"reviewers")
    meta=dict(raw=sum(stats.values()),roles=dict(stats),reviewers=len(participants),labels=len(labels),
              pairs=len(set((a,b) for _,a,b in labels)), conflicting=sum(min(v)!=max(v) for v in labels.values()),
              scalar=sum(map(len,scores.values())))
    return labels,feedback,scores,meta


def service(row):
    # Idea/mockup/refinement for the same product stay together.
    return row["domain"]+row["prompt_id"].rsplit("_",1)[1]


def fit(x,y):
    # Centered pairs have no preferred side. Each comparison has total mass 1.
    return LogisticRegression(alpha=5.,fit_intercept=False,solver="lbfgs",tol=1e-8).fit(x,y).coef_[0]


def evaluate(x,y,groups,standardize=False):
    result=np.zeros_like(y,dtype=float)
    coeff=[]
    for g in sorted(set(groups)):
        train=groups!=g
        # Preserve the difference origin, compute scale within the training fold only.
        scale=np.maximum(np.sqrt(np.mean(x[train]**2,axis=0)),1e-7) if standardize else 1
        w=fit(x[train]/scale,y[train])/scale
        coeff.append(w)
        result[~train]=x[~train]@w
    def measure(z):
        correct=np.where(abs(z)<1e-8,.5,(z>0)==y)
        loss=np.logaddexp(0,z*(1-2*y))
        return {k:round(float(v),5) for k,v in dict(accuracy=correct.mean(),
            service_mean=np.mean([correct[groups==g].mean() for g in set(groups)]),
            log_loss=loss.mean()).items()}
    info=measure(result)
    info["services_above_chance"]=sum(int(np.mean(np.sign(result[groups==g])*(2*y[groups==g]-1))>0)
                                     for g in set(groups))
    return info,fit(x,y),np.asarray(coeff),measure(x.sum(axis=1))


def measured(items):
    summaries=json.loads((LOCAL/"measures.json").read_text(encoding="utf8"))
    out={}
    for key in items:
        m=summaries[key]
        rgb=np.array(Image.open(LOCAL/"frames"/(key+".png")).convert("RGB"))
        v=features(rgb)
        if m["nodes"]<3 or m["body"]<1 or v[1]<.012:
            continue
        out[key]=np.array([*v[[0,1,2,10,25,32,33,34]],min(7,m["title"]/m["body"]),
                           m["weights"],min(20,m["chrome"]),min(1,m["pictures"]),min(32,m["radius"]),min(.5,m["ink"])])
    return out


def training(items,labels,feedback,scores):
    comparisons=[]
    def others(data,key,user):
        return np.mean([v for k,v in data[key].items() if k!=user],axis=0)
    for (user,a,b),picks in sorted(labels.items()):
        if min(picks)!=max(picks):  # a split decision supplies no direction
            continue
        assert all(len(data[k])>=2 and user in data[k] for k in (a,b) for data in (feedback,scores))
        x=others(feedback,a,user)-others(feedback,b,user)
        y=picks[0]
        appeal=others(scores,a,user)-others(scores,b,user)
        comparisons.append((x,y,service(items[a]),appeal))
    x,y,g,v=map(np.array,zip(*comparisons))
    stats,w,folds,avg=evaluate(x,y,g)
    stats.update(equal_themes=avg,groups=len(set(g)),n=len(y))
    stats["priority_supported"]=bool(stats["service_mean"]>.55 and stats["log_loss"]<np.log(2)
                           and stats["services_above_chance"]>len(set(g))/2)
    stats["rank_accepted"]=stats["priority_supported"] and stats["service_mean"]>avg["service_mean"]
    stats["agreement_with_independent_visual_rating"]=round(float(np.mean(
        np.where(v==0,.5,(v>0)==y))),5)
    # Individual criterion priority also requires agreement with *visual*
    # appeal ratings, so functionality alone cannot drive visual direction.
    rank=[]
    other=np.stack([others(feedback,k,user)
                    for k in feedback for user in sorted(scores[k])])
    visual=np.array([scores[k][user] for k in feedback for user in sorted(scores[k])])
    for i,key in enumerate(AXES):
        corr=np.corrcoef(other[:,i],visual)[0,1]
        if w[i]>0 and (folds[:,i]>0).all() and corr>0:
            rank.append((float(w[i]*np.std(x[:,i])),key,float(corr)))
    stats["priority"]=[dict(topic=t,importance=round(z,4),appeal_correlation=round(c,4))
                       for z,t,c in sorted(rank,reverse=True)]
    print("Blind vote",stats)
    return stats


def direct(items,labels,observations):
    # Pixels and static typography only. No other reviewer or source identity.
    rows_x=[(observations[a]-observations[b],choices[0],service(items[a]))
            for (_,a,b),choices in sorted(labels.items())
            if min(choices)==max(choices) and a in observations and b in observations]
    x,y,g=map(np.array,zip(*rows_x))
    metrics=evaluate(x,y,g,standardize=True)[0]
    metrics["accepted"]=bool(metrics["service_mean"]>.55 and metrics["log_loss"]<np.log(2)
                             and metrics["services_above_chance"]>len(set(g))/2)
    metrics["n"]=len(y)
    print("Direct features",metrics)
    return metrics


def treatments(items,labels,scores,observations):
    # Estimate win rates with one effective vote per person and pair.
    votes=defaultdict(list)
    for (_,a,b),answers in labels.items():
        votes[a].append(np.mean(answers))
        votes[b].append(1-np.mean(answers))
    summary={}
    for domain in sorted(DOMAINS):
        candidates=[k for k in items if k in observations and items[k]["domain"]==domain]
        selected=[k for k in candidates if np.mean(votes[k])>.5 and np.mean(list(scores[k].values()))>=3.5]
        # Distributions, never source screens or colors. The same service can
        # contribute at several fidelity stages. Do not label these as predictions.
        matrix=np.array([observations[k] for k in selected])
        scale=StandardScaler()
        z=scale.fit_transform(matrix).clip(-2,2)
        km=KMeans(n_clusters=4,random_state=316,n_init=40).fit(z)
        pooled=np.median(matrix,axis=0)
        modes=[]
        for i in range(4):
            ix=np.where(km.labels_==i)[0]
            support=len({service(items[selected[j]]) for j in ix})
            if len(ix)<3 or support<2:
                continue
            # A small cluster borrows two observations from the overall selected median.
            avg=(len(ix)*np.median(matrix[ix],axis=0)+2*pooled)/(len(ix)+2)
            modes.append(dict(n=len(ix),services=support,shape=dict(zip(OBS,avg.round(4).tolist()))))
        summary[domain]=dict(measured=len(candidates),selected=len(selected),modes=modes)
        print(domain,len(selected),[m["n"] for m in modes])
    return summary


def main():
    items=designs()
    labels,reviews,scores,meta=collect(items)
    model=training(items,labels,reviews,scores)
    obs=measured(items)
    looks=treatments(items,labels,scores,obs)
    payload=dict(source="Contra Labs HCB, 2026 (CC BY 4.0)",hashes=HASHES,counts=meta,
                 review=model,direct=direct(items,labels,obs),directions=looks)
    (ROOT/"server/designer.json").write_text(json.dumps(payload,indent=2)+"\n",encoding="utf8")


if __name__=="__main__":
    main()
