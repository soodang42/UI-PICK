"""Train a small multilabel Korean action detector. No network or external API."""
import json
import os
import re
import sys
import unicodedata
from pathlib import Path

for key in ('OMP_NUM_THREADS', 'OPENBLAS_NUM_THREADS', 'MKL_NUM_THREADS'):
    os.environ[key] = '1'

import numpy as np
import sklearn
from sklearn.feature_extraction.text import CountVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import precision_recall_fscore_support as prfs
from sklearn.model_selection import GroupKFold
from sklearn.multiclass import OneVsRestClassifier

BASE = Path(__file__).resolve().parent
DEST = BASE.parents[1] / 'src/learned/actions-model.json'
ACTIONS = 'search map record track schedule alert calculate compare capture share discuss checklist vote timer save order review play'.split()
# Intentionally simple baseline. One common literal per action.
WORDS = '검색 지도 기록 현황 예약 알림 계산 비교 업로드 공유 채팅 체크 투표 타이머 즐겨찾기 주문 별점 재생'.split()
BREAK = r'[,，;·+/!?.\n]|그리고|다만|(?:하고|시키고|하면서|지만|보여주고|있고|넣고|해주고|한 다음)\s+'
DENY = r'(?:안\s*(?:넣|해|하|쓸|쓰|할|돼|되|받|보이|나오|보여)|지\s*(?:말|마|않)|제외|없(?:는|이|어|게|고|다|음|을|도록|으면|자)|빼(?:고|자|줘|주|기|면|야|도|서|라|(?=$|\s))|금지|말고|끄고|싫|불필요|필요\s*없|필요하지\s*않|대신)[^,;·+/!?.\s]*'
CLEAN = re.compile('[^가-힣a-z0-9]+')

def normalize(text):
    text = unicodedata.normalize('NFKC', text).lower()
    if re.search(DENY, text):
        kept = []
        for part in re.split(BREAK, text):
            last = 0
            for m in re.finditer(DENY, part):
                last = m.end()
            kept.append(part[last:])
        text = ' '.join(kept)
    return CLEAN.sub('', text)

def rows(filename):
    group = None
    output = []
    for line in (BASE/filename).read_text(encoding='utf8').splitlines():
        if line.startswith('# '):
            group = line[2:].strip()
        elif line.strip():
            labels, text = line.split(' ', 1)
            ids = [] if labels == '-' else labels.split('+')
            assert group and set(ids) <= set(ACTIONS) and text.strip()
            output.append((group, text.strip(), [int(k in ids) for k in ACTIONS]))
    return output

def data(examples):
    return ([normalize(r[1]) for r in examples], np.array([r[2] for r in examples]),
            [r[0] for r in examples])

def fit(text, truth):
    vec = CountVectorizer(analyzer='char', ngram_range=(2,4), lowercase=False, min_df=2, binary=True)
    x = vec.fit_transform(text)
    clf = OneVsRestClassifier(LogisticRegression(alpha=.12, max_iter=250, tol=1e-6, random_state=0))
    clf.fit(x, truth)
    # Keep only positive action evidence. Negative correlations with unrelated
    # actions would suppress later tasks in a longer, multi-part request.
    coef = np.stack([est.coef_[0] for est in clf.estimators_], axis=1)
    support = x.T @ truth
    freq = np.asarray(x.sum(axis=0)).T
    keep = (support>=2) & (support>=freq*.6) & (coef>0)
    coef = np.where(keep, np.minimum(9999,np.rint(coef * 1000 * support/(freq+1))), 0).astype(np.int64)
    return {k: [int(i * 10000 + v[i]) for i in np.flatnonzero(v)] for k,v in
            zip(vec.get_feature_names_out(),coef) if np.any(v)}

def score(terms, text):
    result = np.zeros((len(text), len(ACTIONS)), dtype=np.int64)
    for row, s in enumerate(text):
        observed = set()
        for i in range(len(s)):
            for n in (2,3,4):
                t = s[i:i+n]
                if t in observed or t not in terms:
                    continue
                observed.add(t)
                for entry in terms[t]:
                    action, value = divmod(entry, 10000)
                    result[row,action] += value
    return result

def base(text):
    return np.array([[int(w in s) for w in WORDS] for s in text])

def measure(truth, pred):
    p,r,f,_ = prfs(truth,pred,average='micro',zero_division=0)
    return dict(requests=len(truth),actions=int(truth.sum()),predicted=int(pred.sum()),
                exact=int((truth==pred).all(axis=1).sum()),
                precision=round(p,4), recall=round(r,4), f1=round(f,4))

def dump(path, result, compact=False):
    path.write_text(json.dumps(result, ensure_ascii=False, **(
        {'separators':(',',':')} if compact else {'indent':2}))+'\n', encoding='utf8',newline='\n')

def main():
    train = rows('train.txt')
    x,y,g = data(train)
    assert len(set(x)) == len(x)
    cv = np.zeros_like(y)
    for t,v in GroupKFold(n_splits=5).split(x,y,groups=g):
        terms = fit([x[i] for i in t], y[t])
        cv[v] = score(terms, [x[i] for i in v])
    # Choose a single threshold on unseen training topics. A spurious screen
    # is costly; favor precision while retaining useful coverage.
    def cost(k):
        pred = cv >= k
        return np.sum(pred & (y == 1)) - 2*np.sum(pred & (y == 0))
    threshold = max(range(300,3100,50),key=cost)
    terms = fit(x,y)
    model = dict(labels=ACTIONS,threshold=threshold,deny=DENY,split=BREAK,terms=terms)
    report = dict(versions={'numpy':np.__version__, 'sklearn':sklearn.__version__},
                  training={'groups':len(set(g)), 'features':len(terms),'threshold':threshold,
                            'examples_by_action':dict(zip(ACTIONS,y.sum(axis=0).tolist()))},
                  grouped_cv={'literal':measure(y,base(x)), 'actions':measure(y,cv>=threshold)})
    print(json.dumps(report,indent=2))
    if '--cv' in sys.argv:
        for k in range(400,2200,200):
            print(k,measure(y,cv>=k),cost(k))
        for i,a in enumerate(ACTIONS):
            fp = [train[j][1] for j in np.flatnonzero((cv[:,i]>=threshold)&(y[:,i]==0))]
            fn = [train[j][1] for j in np.flatnonzero((cv[:,i]<threshold)&(y[:,i]==1))]
            print(a, 'fp',fp[:4],'fn',fn[:4])
        return
    hold = rows('unseen.txt')
    tx,ty,tg = data(hold)
    assert not set(tg) & set(g)
    assert not set(r[1] for r in train) & set(r[1] for r in hold)
    assert len(set(r[1] for r in hold))==len(hold)
    assert np.all(ty.sum(axis=0)>0)
    scores = score(terms, tx)
    pred = scores>=threshold
    report['holdout'] = {'groups':len(set(tg)), 'literal':measure(ty,base(tx)), 'actions':measure(ty,pred)}
    print(json.dumps(report['holdout'],indent=2))
    report['predictions'] = [[ACTIONS[i] for i in np.argsort(-v,kind='stable') if v[i]>=threshold] for v in scores]
    dump(DEST,model,True)
    dump(BASE/'evaluation.json',report)

if __name__=='__main__':
    main()
