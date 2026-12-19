"""Predict companion controls from an arbitrary subset of task signals."""
from pathlib import Path
from hashlib import sha256
import csv
import json
import os
import re
import sys

for key in ('OMP_NUM_THREADS', 'OPENBLAS_NUM_THREADS', 'MKL_NUM_THREADS'):
    os.environ[key] = '1'

import numpy as np
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import average_precision_score

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from learning.layout.train import BOX, LEX, WORDS

# Strip component tags and coordinate spans before English caption matching.
TAG = re.compile(r'\b(?:TEXT|BUTTON|IMAGE|LABEL|PICTOGRAM|MAP|LIST_ITEM|TEXT_INPUT|'
                 r'CHECKBOX|SWITCH|RADIO_BUTTON|PAGER_INDICATOR|NAVIGATION_BAR|KEYBOARD|TOOLBAR)\b')
TARGETS = ('rows', 'field', 'pick', 'switch', 'media', 'gallery', 'dock', 'map', 'checks')


def extract(text):
    caption = TAG.sub(' ', text)
    x = [int(bool(pattern.search(caption))) for pattern in LEX.values()]
    if not any(x):
        return None
    seen, rows, small = set(), set(), set()
    for kind, *coords in BOX.findall(text):
        left, right, top, bottom = map(int, coords)
        w, h = right - left, bottom - top
        if w < 20 or h < 10:
            continue
        if kind == 'LIST_ITEM' and w > 470:
            rows.add(top)
        if kind == 'IMAGE':
            if w*h >= 90000:
                seen.add('media')
            elif w*h >= 3500:
                small.add((left, top))
        if kind == 'BUTTON' and top >= 600 and w >= 380:
            seen.add('dock')
        seen.add(kind)
    y = [len(rows) >= 3, 'TEXT_INPUT' in seen, 'RADIO_BUTTON' in seen,
         'SWITCH' in seen, 'media' in seen, len(small) >= 3, 'dock' in seen,
         'MAP' in seen, 'CHECKBOX' in seen]
    return x, y


def load(directory, split, used):
    path = directory / (split + '.csv')
    data, n = [], 0
    with path.open(encoding='utf-8-sig', newline='') as stream:
        for row in csv.DictReader(stream):
            uid = row['screen_id']
            if not uid or uid in used:
                raise ValueError("Missing or reused screen ID")
            used.add(uid)
            n += 1
            pair = extract(row['screen_annotation'])
            if pair:
                data.append(pair)
    x, y = zip(*data)
    return np.array(x), np.array(y, dtype=int), dict(screens=n, usable=len(data),
                                                    sha256=sha256(path.read_bytes()).hexdigest())


def evaluate(x, y, coef, bias):
    # Ties get one threshold in average_precision_score, no favorable reordering.
    pred = x@coef.T + bias
    aps = {k: round(float(average_precision_score(y[:, i], pred[:, i])), 5)
           for i, k in enumerate(TARGETS) if y[:, i].any()}
    cols = [i for i, k in enumerate(TARGETS) if k in aps]
    return dict(n=len(x), macro_ap=round(float(np.mean(list(aps.values()))), 5),
                constant=round(float(y[:, cols].mean()), 5), by_type=aps)


def train():
    used = set()
    directory = ROOT/'.local/screenai'
    x, y, info = load(directory, 'train', used)
    models = [LogisticRegression(alpha=2., max_iter=400, random_state=0).fit(x, v) for v in y.T]
    weights = np.stack([m.coef_[0] for m in models]).round(6)
    bias = np.array([m.intercept_[0] for m in models]).round(6)
    train_patterns = set(map(tuple, x))
    metrics = {'train': {**info, 'patterns': len(train_patterns), 'support': y.sum(axis=0).tolist()}}
    for split in ('valid', 'test'):
        a, b, meta = load(directory, split, used)
        unseen = np.array([tuple(row) not in train_patterns and row.sum() >= 2 for row in a])
        metrics[split] = {**meta, **evaluate(a, b, weights, bias),
                          'new_combinations': evaluate(a[unseen], b[unseen], weights, bias)}
    trained = dict(schema='affordance-v1', words=WORDS, targets=TARGETS,
                   weights=weights.tolist(), bias=bias.tolist(), prevalence=y.mean(axis=0).round(6).tolist(),
                   metrics=metrics)
    out = ROOT/'server/affordance.json'
    out.write_text(json.dumps(trained, indent=2)+'\n', encoding='utf8')
    print(metrics)


if __name__ == '__main__':
    train()
