"""Does direct, same-reviewer visual appeal supervision transfer across briefs?
Read only pre-measured, offline static captures of HCB. Do not generate any UIs.
Run from the root: python training/expert_appeal.py
"""
from designer import designs, collect, measured, service, LOCAL, Image, np
from web_preference import web, score, REFERENCE, sha256, json
from scipy.special import expit


def dataset():
    items=designs()
    votes,_,appeal,_=collect(items)
    eligible=sorted(measured(items))
    ix={k:i for i,k in enumerate(eligible)}
    seen={}
    xs=[]
    for k in eligible:
        with Image.open(LOCAL/'frames'/(k+'.png')) as frame:
            rgb=np.asarray(frame.convert('RGB').resize((160,100),Image.Resampling.LANCZOS))
        assert seen.setdefault(sha256(rgb.tobytes()).digest(),service(items[k]))==service(items[k])
        xs.append(np.r_[web.features(rgb),web.details(rgb)])
    data=[]
    for (user,a,b),choices in sorted(votes.items()):
        if a not in ix or b not in ix or len(set(choices))!=1:
            continue
        assert items[a]['prompt_id']==items[b]['prompt_id']
        # Only one reviewer's scores for the same brief and stage are compared.
        margin=appeal[a][user]-appeal[b][user]
        data.append((ix[a],ix[b],np.sign(margin),choices[0]*2-1,service(items[a])))
    i,j,r,vote,g=map(np.array,zip(*data))
    x=np.asarray(xs)
    assert sha256(web.OUTPUT.read_bytes()).hexdigest()==REFERENCE
    frozen=score(json.loads(web.OUTPUT.read_text(encoding='utf8')),x)
    print('screens, projects, votes, non-ties',len(xs),len(set(g)),len(vote),np.count_nonzero(r))
    return x[i]-x[j],frozen[i]-frozen[j],r,vote,g


def weights(g):
    _,ix,n=np.unique(g,return_counts=True,return_inverse=True)
    return 1/n[ix]


def train(x,r,vote,g,option):
    # Binary choice with soft supervision from each reviewer's visual ratings.
    # A tied rating contributes no visual label. No bias, so swapping the two
    # inputs always reverses the predicted order.
    alpha,visual=option
    w=weights(g)
    scale=np.sqrt(np.average(x*x,axis=0,weights=w)).clip(1e-6)
    z=x/scale
    mass=w*((1-visual)+visual*(r!=0))
    targets=w*((1-visual)*(vote>0)+visual*(r>0))
    beta=np.zeros(z.shape[1])
    for _ in range(25):
        p=expit(z@beta)
        matrix=z.T@((mass*p*(1-p))[:,None]*z)+alpha*np.eye(len(beta))
        step=np.linalg.solve(matrix,z.T@(targets-mass*p)-alpha*beta)
        beta+=step
        if step@step<1e-14:
            return beta/scale
    raise RuntimeError('nonconvergent fit')


def stats(margin,target,g):
    ok=target!=0
    hit=.5+.5*np.sign(margin*target)
    loss=np.logaddexp(0,-margin*target)
    ids=sorted(set(g))
    v=np.array([[a[ok&(g==key)].mean() for key in ids] for a in (hit,loss)])
    return v,dict(n=int(ok.sum()),accuracy=round(float(hit[ok].mean()),6),
                  mean=round(float(v[0].mean()),6),loss=round(float(v[1].mean()),6),
                  wins=int(sum(v[0]>.5)))


def selection(x,r,v,g):
    # Choose against the visual target only, using other projects in this fold.
    options=[(a,b) for a in (8.,32.,128.) for b in (0.,.5,1.)]
    def objective(option):
        logits=np.empty(len(g))
        for project in sorted(set(g)):
            k=g!=project
            logits[~k]=x[~k]@train(x[k],r[k],v[k],g[k],option)
        return stats(logits,r,g)[0][1].mean()
    return min(options,key=objective)


def fit():
    x,frozen,r,v,g=dataset()
    pred=np.empty(len(g))
    for project in sorted(set(g)):
        k=g!=project
        option=selection(x[k],r[k],v[k],g[k])
        pred[~k]=x[~k]@train(x[k],r[k],v[k],g[k],option)
    for y in (r,v):
        a,base=stats(frozen,y,g)
        b,new=stats(pred,y,g)
        gain=b[0]-a[0]
        ci=np.quantile(np.random.default_rng(70).choice(gain,(5000,len(gain))).mean(axis=1),[.025,.975])
        print('visual' if y is r else 'vote',base,new,'gain interval',ci.round(6))
        for domain in ('Desktop App','Landing Pages'):
            m=np.char.startswith(g,domain)
            print(domain,stats(frozen[m],y[m],g[m])[1],stats(pred[m],y[m],g[m])[1])
    # Preserve a research candidate locally only. No writes to production weights.
    chosen=selection(x,r,v,g)
    model=train(x,r,v,g,chosen)
    print('full-data fit',chosen,model.shape)
    report={'feature_count':len(model),'option':chosen,'coef':model.tolist(),'production':False}
    (LOCAL/'expert-appeal-research.json').write_text(json.dumps(report,allow_nan=False),encoding='utf8')


if __name__=='__main__':
    fit()
