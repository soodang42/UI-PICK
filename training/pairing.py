"""Train an unordered co-occurrence model with endpoint-matched shuffled pairs."""
from collections import Counter, defaultdict
from hashlib import sha256
from itertools import combinations
import json
from pathlib import Path
import random
import sys

import numpy as np
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import roc_auc_score

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from server.pairing import features

DATA = ROOT/'.local/wada/colors.json'
DIGEST = '555f11c32eb8133078fd470dd7d5320533aaa8b636f12fa06a8dd3d0ee2703b4'
SEED = 9031


def split():
    assert sha256(DATA.read_bytes()).hexdigest() == DIGEST
    colors = json.loads(DATA.read_text(encoding='utf8'))
    plates = {i:sorted(c['hex'] for c in colors if i in c['combinations']) for i in range(1,349)}
    assert Counter(map(len,plates.values())) == {2:120,3:120,4:108}
    # Unify every plate linked by an identical pair, including transitive links.
    edges = defaultdict(set)
    for i, colors in plates.items():
        for pair in combinations(colors,2):
            edges[pair].add(i)
    groups = [{k} for k in plates]
    for ids in edges.values():
        if len(ids)>1:
            group = set().union(*(g for g in groups if g & ids))
            groups = [g for g in groups if not g & ids]+[group]
    rng = random.Random(SEED)
    rng.shuffle(groups)
    n = len(groups)//5
    forbidden = set(edges)
    assert len(forbidden)==1045
    results = {}
    for name, groupset in zip(('train','valid','test'),(groups[2*n:],groups[:n],groups[n:2*n])):
        ids = set().union(*groupset)
        actual = sorted(pair for pair,index in edges.items() if ids & index)
        assert all(edges[pair]<=ids for pair in actual)
        # Same multiset of endpoints in both classes, without self, reused or real pairs.
        for attempt in range(500):
            oriented = [rng.sample(pair,2) for pair in actual]
            rng.shuffle(oriented)
            right = [b for _,b in oriented]
            fake = set()
            for a,_ in oriented:
                candidates = [i for i,b in enumerate(right) if a!=b and
                              (pair:=tuple(sorted((a,b)))) not in forbidden and pair not in fake]
                if not candidates:
                    break
                b = right.pop(rng.choice(candidates))
                fake.add(tuple(sorted((a,b))))
            if not right:
                break
        assert len(fake)==len(actual)
        assert Counter(c for pair in actual for c in pair)==Counter(c for pair in fake for c in pair)
        forbidden.update(fake)
        pairs = actual+sorted(fake)
        results[name] = (np.asarray([features(*p) for p in pairs]), np.repeat([1,0],len(actual)),
                         len(ids), sorted({c for pair in actual for c in pair}))
    assert len(forbidden)==2090 and sum(v[2] for v in results.values())==348
    return results


def train():
    data = split()
    x,y,_,colors = data['train']
    scale = np.maximum(x.std(0),.0001)
    center = x.mean(0)
    model = LogisticRegression(alpha=10., max_iter=500,random_state=SEED).fit((x-center)/scale,y)
    weights = (model.coef_[0]/scale).round(9)
    bias = round(float(model.intercept_[0]-weights@center),9)
    metrics = {}
    for name,(rows,truth,n,swatches) in data.items():
        logit = rows@weights+bias
        metrics[name] = dict(plates=n,colors=len(swatches),real=len(rows)//2,synthetic=len(rows)//2,
                             auc=round(float(roc_auc_score(truth,logit)),5),
                             accuracy=round(float(np.mean((logit>=0)==truth)),5))
    accepted = all(metrics[k]['auc']>=.58 and metrics[k]['accuracy']>=.52 for k in ('valid','test'))
    # Do not ship weights or swatches if the preregistered quality gate fails.
    report = dict(schema='pairing-v1',accepted=accepted,sha256=DIGEST,metrics=metrics)
    (DATA.parent/'fit.json').write_text(json.dumps(dict(weights=weights.tolist(),bias=bias)),encoding='utf8')
    if accepted:
        report.update(weights=weights.tolist(),bias=bias,colors=colors)
    (ROOT/'server/pairing.json').write_text(json.dumps(report,indent=1)+'\n',encoding='utf8')
    print(metrics,'accepted',accepted)


if __name__ == '__main__':
    train()
