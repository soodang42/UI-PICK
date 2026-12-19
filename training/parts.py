"""Train compact, per-widget geometry priors from Screen Annotation boxes."""
from pathlib import Path
from hashlib import sha256
import csv
import json
import os
import sys

for key in ('OMP_NUM_THREADS', 'OPENBLAS_NUM_THREADS', 'MKL_NUM_THREADS'):
    os.environ[key] = '1'

import numpy as np
from sklearn.linear_model import LogisticRegression, Ridge

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from training.affordance import TAG
from learning.layout.train import BOX, LEX

TYPES = {'BUTTON': 'button', 'IMAGE': 'image', 'LIST_ITEM': 'row', 'TEXT_INPUT': 'field',
         'TEXT': 'text', 'LABEL': 'text', 'PICTOGRAM': 'icon'}
PARTS = tuple(dict.fromkeys(TYPES.values()))
VALUES = ['width', 'height', 'x', 'y', 'repeat']


def boxes(text):
    unique = {part: set() for part in PARTS}
    for tag, *coords in BOX.findall(text):
        if tag not in TYPES:
            continue
        left, right, top, bottom = map(int, coords)
        if right-left < 20 or bottom-top < 10:
            continue
        if (right-left)*(bottom-top) > .9*999**2:
            continue
        unique[TYPES[tag]].add((left, right, top, bottom))
    # A pictogram may contain an IMAGE annotation for the same exact rectangle.
    unique['image'].difference_update(unique['icon'])
    for part, rects in unique.items():
        for left, right, top, bottom in sorted(rects):
            yield part, [(right-left)/999, (bottom-top)/999, (left+right)/1998,
                         (top+bottom)/1998, int(len(rects) > 1)], 1/len(rects)


def load(split, used):
    path = ROOT/'.local/screenai'/(split+'.csv')
    features, parts = [], {k: [] for k in PARTS}
    count = 0
    with path.open(encoding='utf-8-sig', newline='') as stream:
        for record in csv.DictReader(stream):
            uid = record['screen_id']
            if not uid or uid in used:
                raise ValueError('Missing or reused screen ID')
            used.add(uid)
            count += 1
            text = record['screen_annotation']
            caption = TAG.sub(' ', text)
            x = [int(bool(rx.search(caption))) for rx in LEX.values()]
            if not any(x):
                continue
            idx = len(features)
            features.append(x)
            for part, target, weight in boxes(text):
                parts[part].append((idx, target, weight))
    data = {}
    for name, rows in parts.items():
        ids, y, weights = zip(*rows)
        data[name] = (np.asarray(features, dtype=float)[list(ids)], np.asarray(y), np.asarray(weights))
    return data, dict(screens=count, with_signal=len(features), sha256=sha256(path.read_bytes()).hexdigest())


def fit(x, y, w):
    prior = np.average(y, axis=0, weights=w).round(8)
    geometry = Ridge(alpha=20.0, solver='cholesky').fit(x, y[:, :4], sample_weight=w)
    repeat = LogisticRegression(max_iter=400, random_state=0).fit(x, y[:, 4], sample_weight=w)
    weights = np.vstack((geometry.coef_, repeat.coef_)).round(8)
    intercept = np.r_[geometry.intercept_, repeat.intercept_].round(8)
    return dict(prior=prior.tolist(), weights=weights.tolist(), intercept=intercept.tolist())


def evaluate(data, models):
    results = {}
    for part, (x, y, w) in data.items():
        model = models[part]
        estimate = x@np.array(model['weights']).T + model['intercept']
        estimate[:, 4] = 1/(1+np.exp(-estimate[:, 4]))
        estimate[:, :2] = estimate[:, :2].clip(0, 1)
        half = .5*estimate[:, :2]
        estimate[:, 2:4] = estimate[:, 2:4].clip(half, 1-half)
        error = np.average((y-estimate)**2, axis=0, weights=w)
        baseline = np.average((y-model['prior'])**2, axis=0, weights=w)
        results[part] = dict(screens=round(w.sum()), boxes=len(x),
                             rmse=round(float(np.sqrt(error[:4].mean())), 6),
                             baseline_rmse=round(float(np.sqrt(baseline[:4].mean())), 6),
                             brier=round(float(error[4]), 6), baseline_brier=round(float(baseline[4]), 6))
    macro = {field: round(float(np.mean([m[field] for m in results.values()])), 6)
             for field in ('rmse', 'baseline_rmse', 'brier', 'baseline_brier')}
    return dict(macro=macro, by_part=results)


def train():
    used = set()
    data, info = load('train', used)
    models = {name: fit(*sample) for name, sample in data.items()}
    metrics = {'train': {**info, 'by_part': {part: dict(screens=round(w.sum()), boxes=len(x))
                                             for part, (x, _, w) in data.items()}}}
    for split in ('valid', 'test'):
        holdout, meta = load(split, used)
        metrics[split] = {**meta, **evaluate(holdout, models)}
    model = dict(schema='parts-v1', signals=list(LEX), values=VALUES, models=models, metrics=metrics)
    (ROOT/'server/parts.json').write_text(json.dumps(model, separators=(',', ':'))+'\n', encoding='utf8')
    print(json.dumps(metrics, ensure_ascii=False, indent=2))


if __name__ == '__main__':
    train()
