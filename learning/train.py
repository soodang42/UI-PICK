"""Recreate the Korean intent classifier. No account, API or network IO."""
import json
import os
import re
import unicodedata
from pathlib import Path
from collections import Counter
from itertools import product

for key in ['OMP_NUM_THREADS','OPENBLAS_NUM_THREADS','MKL_NUM_THREADS']:
    os.environ[key]='1'
import numpy as np
import sklearn
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import accuracy_score, f1_score

base=Path(__file__).resolve().parent
def read(name):
    return json.loads((base/name).read_text(encoding='utf-8-sig'))
def save(path,data,compact=False):
    path.parent.mkdir(parents=True,exist_ok=True)
    path.write_text(json.dumps(data,ensure_ascii=False,indent=None if compact else 2,
        separators=(',',':') if compact else None)+'\n',encoding='utf-8',newline='\n')
def clean(s):
    return re.sub('[^가-힣a-z0-9]+','',unicodedata.normalize('NFKC',s).lower())
def groups(data):
    return [(label+':'+family,fold,label,t) for label,projects in data.items()
            for fold,(family,utterances) in enumerate(projects.items()) for t in utterances]
def unpack(rows):
    return [x[3] for x in rows],np.array([x[2] for x in rows])

train=groups(read('requests.json'))
held=groups(read('holdout.json'))
references=read('references.json')
labels=sorted(set(t[2] for t in train))
assert len(labels)==27 and set(labels)=={x[2] for x in held}
assert all(12<=c<=20 for c in Counter(x[2] for x in train).values())
assert not {x[0] for x in train}&{x[0] for x in held}
assert len(set(clean(x[3]) for x in train+held))==len(train+held)
assert all(set(x[1] for x in train if x[2]==label)==set(range(4)) for label in labels)
brands=[]
for i,r in enumerate(references):
    name,details=r['text'].split(' · ',1)
    ko,description=re.split('(?:처럼|같이| 같은| 느낌의| 느낌으로|를 참고한|를 참고해서)',details,maxsplit=1)
    assert r['label'] in labels and ko and description
    brands.append([name,ko,description.strip()])
    # Aliases belong to the same training example, never a distinct evaluation case.
    train.append((r['source'],-1,r['label'],r['text']))
assert not {clean(x[3]) for x in train}&{clean(x[3]) for x in held}
def fit(rows):
    text,y=unpack(rows)
    aliases=[brands[i][0]+' '+brands[i][1] for i in range(len(references))]
    features=TfidfVectorizer(analyzer='char',ngram_range=(2,4),min_df=2,
        sublinear_tf=True,lowercase=False,preprocessor=clean)
    X=features.fit_transform(text+aliases)
    model=LogisticRegression(alpha=1/42,max_iter=500,tol=1e-6,random_state=0)
    model.fit(X,np.concatenate([y,[r['label'] for r in references]]),
              sample_weight=np.array([1.]*len(text)+[.75]*len(aliases)))
    return features,model

def infer(fitted,text):
    features,model=fitted
    X=features.transform(text)
    probabilities=model.predict_proba(X)
    best=probabilities.argmax(axis=1)
    conf=probabilities.max(axis=1)
    gap=conf-np.partition(probabilities,-2,axis=1)[:,-2]
    return np.column_stack((best,conf,gap,X.getnnz(axis=1)))
def gate(output,threshold,margin):
    return ((output[:,1]>=threshold)&(output[:,2]>=margin)&(output[:,3]>0)&
            (output[:,0]!=labels.index('other')))
def metrics(y,output,threshold,margin):
    pred=np.array(labels)[output[:,0].astype(int)]
    ok=gate(output,threshold,margin)
    resolved=np.where(ok,pred,'other')
    return {'n':len(y),'top1':round(accuracy_score(y,pred),4),
            'macro_f1':round(f1_score(y,pred,average='macro'),4),
            'accepted':int(ok.sum()),'accepted_correct':int((ok&(pred==y)).sum()),
            'accepted_precision':round(float(np.sum(ok&(pred==y))/max(1,ok.sum())),4),
            'fallback':int((~ok).sum()),'accepted_other':int((ok&(y=='other')).sum()),
            'accuracy_with_fallback_as_other':round(accuracy_score(y,resolved),4)}
# Each class has four independent families. Only these folds set the confidence gate.
held_folds=[]
for fold in range(4):
    training=[r for r in train if r[1]!=fold]
    validation=[r for r in train if r[1]==fold]
    vx,vy=unpack(validation)
    held_folds.append((vy,infer(fit(training),vx)))
vy=np.concatenate([x[0] for x in held_folds])
cv=np.vstack([x[1] for x in held_folds])
def score(params):
    keep=gate(cv,*params)
    correct=np.array(labels)[cv[:,0].astype(int)]==vy
    return int((keep&correct).sum()-4*(keep&~correct).sum()-3*(keep&(vy=='other')).sum())
threshold,margin=max(product([.10,.12,.14,.16,.18,.20,.25,.30],[.04,.06,.08,.10,.15]),key=score)
fitted=fit(train)
features,model=fitted
weights={'labels':labels,'threshold':threshold,'margin':margin,
  'bias':np.round(model.intercept_,7).tolist(),
  'terms':{g:[round(float(idf),5),*np.rint(column*1000).astype(int).tolist()]
    for g,idf,column in zip(features.get_feature_names_out(),features.idf_,model.coef_.T)}}
dest=base.parent/'src/learned/intent-weights.json'
save(dest,weights,True)
tx,ty=unpack(held)
out=infer(fitted,tx)
kept=gate(out,threshold,margin)
evaluation={'versions':{'numpy':np.__version__,'sklearn':sklearn.__version__},
   'training':{'synthetic':sum(t[1]>=0 for t in train),'references':len(references),'alias_views':len(brands),
               'features':len(weights['terms']),'bytes':dest.stat().st_size,'threshold':threshold,'margin':margin},
   'grouped_cv':metrics(vy,cv,threshold,margin),'holdout':metrics(ty,out,threshold,margin)}
# Brand probes exercise seen training references, not independent test performance.
probes=[(name,ko,desc) for name,ko,desc in brands]
by=np.array([r['label'] for r in references])
evaluation['seen_brand_probes']={}
for name,texts in [('original',[r['text'] for r in references]),
                   ('english_only',[b[0] for b in probes]),('korean_only',[b[1] for b in probes]),
                   ('without_names',[b[2] for b in probes])]:
    result=infer(fitted,texts)
    accepted=gate(result,threshold,margin)
    correct=np.array(labels)[result[:,0].astype(int)]==by
    evaluation['seen_brand_probes'][name]={'n':len(probes),'top1_correct':int(correct.sum()),
        'accepted':int(accepted.sum()),'accepted_correct':int((accepted&correct).sum())}
print(json.dumps(evaluation,indent=2))
evaluation['predictions']=[[labels[int(x[0])],round(float(x[1]),7),bool(k)] for x,k in zip(out,kept)]
save(base/'evaluation.json',evaluation)
