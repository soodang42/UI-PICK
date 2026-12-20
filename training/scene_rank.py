"""Contrastive estimation of mobile component relationships from Screen Annotation.

Run from the repository root with python -m training.scene_rank. --export writes
the compact inference weights only after held-out checks and serialization tests.
"""
from training.scene_relation import splits, train, np, ROOT, DIRECTORY
import argparse
import hashlib
import json
from scipy.spatial.distance import cdist
from sklearn.linear_model import LogisticRegression
from sklearn.neural_network import MLPClassifier
from sklearn.preprocessing import StandardScaler
from server.scene_rank import features, score

SEED=815
OUT=ROOT/'server'/'scene_rank.json'


def encoded(rows):
    return np.array([features(row) for row in rows])


def negatives(rows, mode, repetitions, seed):
    rng=np.random.default_rng(seed)
    i=np.arange(len(rows))
    if mode=='matched':
        # Matching is limited to image size and location, never label or action.
        d=cdist(rows[:,:4],rows[:,:4])
        np.fill_diagonal(d,np.inf)
        near=d.argsort(axis=1)[:,:10]
    for _ in range(repetitions):
        a=rows.copy()
        if mode=='matched':
            j=near[i,rng.integers(0,10,len(i))]
            a[:,7:]=rows[j,7:]
        else:
            # Permute whole boxes. Keep marginal distributions identical.
            order=rng.permutation(i)
            p,q=rng.choice(i[1:],size=2,replace=False)
            if mode!='action':
                a[order,4:7]=rows[np.roll(order,p),4:7]
            if mode!='title':
                a[order,7:]=rows[np.roll(order,q),7:]
        yield a


def examples(rows):
    fake=np.vstack([x for i,mode in enumerate(('both','action','title'))
                    for x in negatives(rows,mode,3,SEED+i)])
    n=len(rows)
    x=encoded(np.vstack((rows,fake)))
    y=np.r_[np.ones(n),np.zeros(len(fake))]
    # Total weight of original rows equals that of shuffled rows.
    weight=np.where(y==1,5.,5/9)
    scale=StandardScaler().fit(x,sample_weight=weight)
    return scale,scale.transform(x),y,weight


def comparisons(rows):
    # Each real screen is an evaluation unit, not each repeated permutation.
    batches=[rows]
    for i,mode in enumerate(('both','title','action','matched')):
        batches.extend(negatives(rows,mode,20,294+i))
    batch=np.vstack(batches)
    return batch,encoded(batch)


def fractions(pred,n):
    batch=pred.reshape(-1,n)
    diff=(batch[0]-batch[1:]).reshape(4,20,n)
    return ((diff>0)+.5*(diff==0)).mean(axis=1)


def report(f):
    return {key:round(float(v),6) for key,v in zip(
        ['both','title','action','matched','mean'],[*f.mean(axis=1),f.mean()])}


def pack(scale,clf):
    if isinstance(clf,LogisticRegression):
        matrices,biases=[clf.coef_.T],[clf.intercept_]
    else:
        matrices,biases=clf.coefs_,clf.intercepts_
    return dict(schema='scene-rank-v1',mean=scale.mean_.round(10).tolist(),
                scale=scale.scale_.round(10).tolist(),
                layers=[[w.T.round(10).tolist(),b.round(10).tolist()]
                        for w,b in zip(matrices,biases)])


def classify(clf,x):
    if isinstance(clf,LogisticRegression):
        return clf.decision_function(x)
    p=clf.predict_log_proba(x)
    return p[:,1]-p[:,0]


def fit(export=False,dev=False):
    tr,va,te=splits()
    assert min(len(tr),len(va),len(te))>100
    scale,x,y,weight=examples(tr)
    gmm=train(tr,16)
    vr,vx=comparisons(va)
    ref=fractions(gmm.score_samples(vr),len(va))
    val={'mixture':report(ref)}
    best=None
    for layers,reg in [((),1),((16,),1.),((32,),.3),((24,12),1.)]:
        name='linear' if not layers else 'mlp-'+'-'.join(map(str,layers))
        if not layers:
            clf=LogisticRegression(alpha=1/reg,max_iter=600)
        else:
            clf=MLPClassifier(layers,activation='tanh',random_state=SEED,
                learning_rate_init=.003,batch_size=160,alpha=reg,
                n_iter_no_change=9,max_iter=180)
        clf.fit(x,y,sample_weight=weight)
        perf=fractions(classify(clf,scale.transform(vx)),len(va))
        val[name]=report(perf)
        print(name,val[name],flush=True)
        if best is None or perf.mean()>best[0]:
            best=(perf.mean(),name,clf)
    print('mixture',val['mixture'],'chosen',best[1],flush=True)
    if dev or best[0]<=ref.mean():
        return
    params=pack(scale,best[2])
    raw,bx=comparisons(te)
    held=fractions(gmm.score_samples(raw),len(te))
    logit=classify(best[2],scale.transform(bx))
    deployed=np.array([score(row,params) for row in raw])
    delta=np.abs(logit-deployed).max()
    assert delta<1e-5,delta
    result=fractions(deployed,len(te))
    diffs=(result-held).mean(axis=0)
    boot=np.random.default_rng(53).choice(diffs,(5000,len(te))).mean(axis=1)
    ci=np.quantile(boot,[.025,.975]).round(6)
    accepted=bool(ci[0]>0 and (result.mean(axis=1)>held.mean(axis=1)).all())
    metrics=dict(splits=list(map(len,(tr,va,te))),selected=best[1],validation=val,
                 baseline=report(held),test=report(result),gain_interval=ci.tolist(),
                 max_roundtrip_error=float(delta),accepted=accepted)
    print('test',metrics['baseline'],metrics['test'],ci,'accepted',accepted,'error',delta)
    if accepted and export:
        params['hashes']={k:hashlib.sha256((DIRECTORY/(k+'.csv')).read_bytes()).hexdigest()
                          for k in ('train','valid','test')}
        params['report']=metrics
        OUT.write_text(json.dumps(params,separators=(',',':'),allow_nan=False)+'\n',encoding='utf8')


if __name__=='__main__':
    p=argparse.ArgumentParser()
    p.add_argument('--export',action='store_true')
    p.add_argument('--dev',action='store_true')
    args=p.parse_args()
    fit(args.export,args.dev)
