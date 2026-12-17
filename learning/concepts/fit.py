"""Rank four original UI PICK layouts using weak structural supervision.
Only the action weights and aggregate evaluation statistics leave this process.
"""
import csv
from hashlib import sha256
from itertools import combinations
import json
from pathlib import Path
import re
import sys

import numpy as np
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import accuracy_score, balanced_accuracy_score, confusion_matrix

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
sys.path.insert(0, str(ROOT/'learning/layout'))
from train import BOX, LEX  # The same 18 signals as the basic layout model.

MEDIA = {'IMAGE', 'PICTOGRAM', 'MAP', 'VIDEO'}
CONTROLS = {'TEXT_INPUT', 'RADIO_BUTTON', 'CHECKBOX', 'SLIDER', 'SWITCH'}
TILES = {'IMAGE', 'LIST_ITEM', 'PICTOGRAM', 'BUTTON'}
TAGS = MEDIA | CONTROLS | TILES | {
    'LABEL', 'TEXT', 'TOOLBAR', 'PAGER_INDICATOR', 'KEYBOARD', 'NAVIGATION_BAR',
}
TAG = re.compile(r'\b(?:' + '|'.join(sorted(TAGS)) + r')\b')


def actions(text):
    # Don't use element types, counts, or coordinates as model inputs.
    caption = TAG.sub(' ', text)
    return [int(bool(pattern.search(caption))) for pattern in LEX.values()]


def structure(text):
    """Infer a silhouette from relative geometry in a 1000 x 1000 canvas."""
    tiles, rows = [], []
    inputs = focal = 0
    for kind, left, right, top, bottom in BOX.findall(text):
        x, y = int(left), int(top)
        w, h = int(right)-x, int(bottom)-y
        if w < 20 or h < 10:
            continue
        if kind in MEDIA and w*h >= 148000:
            return 'folio'
        if kind in TILES and 115 <= w <= 530 and h >= 65 and 75 < y < 860:
            tiles.append((kind, x, y, w, h))
        if kind in {'LIST_ITEM', 'BUTTON'} and w >= 620 and h >= 32:
            rows.append(y)
        if kind in CONTROLS:
            inputs += 1
        if kind == 'BUTTON' and w >= 350 and h >= 50 and 150 <= y <= 860:
            focal += 1

    # Two separated rows of horizontally aligned siblings. Require similar
    # dimensions and exclude nested descriptions of the same image.
    bands = []
    for i, (kind, x, y, w, h) in enumerate(tiles):
        for other, left, top, width, height in tiles[i+1:]:
            if (kind == other and abs(top-y) <= 28 and abs(left-x) >= min(w, width)*.9
                    and abs(w-width) <= .3*w and abs(h-height) <= .3*h):
                if any(abs(y-first) >= 65 for first in bands):
                    return 'grid'
                bands.append(y)
                break
    # Deduplicate nested annotations at the same vertical position.
    steps = []
    for y in sorted(rows):
        if not steps or y-steps[-1] >= 30:
            steps.append(y)
    if len(steps) >= 3 and inputs < 3:
        return 'story'
    if inputs or (focal and len(steps) <= 2):
        return 'pulse'
    return None


def load(directory, split, seen):
    path = directory / (split+'.csv')
    x, y = [], []
    count = with_action = 0
    with path.open(encoding='utf-8-sig', newline='') as file:
        for row in csv.DictReader(file):
            uid = row['screen_id']
            if not uid or uid in seen:
                raise ValueError('Missing or reused screen ID')
            seen.add(uid)
            count += 1
            text = row['screen_annotation']
            signals = actions(text)
            if not any(signals):
                continue
            with_action += 1
            label = structure(text)
            if label:
                x.append(signals)
                y.append(label)
    meta = dict(total=count, with_action=with_action, usable=len(x),
                labels={key: y.count(key) for key in sorted(set(y))},
                sha256=sha256(path.read_bytes()).hexdigest())
    return np.array(x), np.array(y), meta


def evaluate(target, pred):
    return dict(accuracy=round(float(accuracy_score(target, pred)), 4),
                balanced_accuracy=round(float(balanced_accuracy_score(target, pred)), 4))


def pair_rankings(coef, bias, labels):
    # A cross-language test vector with no screen text or identifiers.
    rows = []
    for i, j in combinations(range(len(LEX)), 2):
        values = bias + coef[:, i] + coef[:, j]
        order = np.argsort(-values, kind='stable')
        rows.append(','.join(labels[k] for k in order))
    return sha256('\n'.join(rows).encode()).hexdigest()


def main():
    directory = Path(sys.argv[1]) if len(sys.argv)>1 else ROOT/'.local/screenai'
    seen = set()
    x, y, train = load(directory, 'train', seen)
    vx, vy, valid = load(directory, 'valid', seen)
    candidates = {}
    for alpha in (100., 10., 1., .1):
        model = LogisticRegression(alpha=alpha, class_weight='balanced', max_iter=500).fit(x, y)
        candidates[alpha] = model
    validation = {a: evaluate(vy, m.predict(vx)) for a, m in candidates.items()}
    selected = max(candidates, key=lambda a: validation[a]['balanced_accuracy'])
    model = candidates[selected]
    labels = model.classes_.tolist()
    coef = model.coef_.round(6)
    bias = model.intercept_.round(6)
    weights = dict(labels=labels, bias=bias.tolist(), features=dict(zip(LEX, coef.T.tolist())))
    report = dict(train=train, valid=valid, sweep=validation, selected_alpha=selected,
                  pair_sha256=pair_rankings(coef, bias, labels),
                  classes=labels, support=dict(zip(LEX, x.sum(axis=0).tolist())))
    tx, ty, test = load(directory, 'test', seen)
    majority = max(train['labels'], key=train['labels'].get)
    pred = model.classes_[(tx@coef.T+bias).argmax(axis=1)]
    report['test'] = dict(**test, majority=evaluate(ty, np.full_like(ty, majority)),
                          model=evaluate(ty, pred), confusion=confusion_matrix(ty, pred, labels=labels).tolist())
    (ROOT/'src/learned/concepts.json').write_text(json.dumps(weights, indent=2)+'\n', encoding='utf8')
    (HERE/'evaluation.json').write_text(json.dumps(report, indent=2)+'\n', encoding='utf8')
    print(json.dumps(report, indent=2))
    for key, col in weights['features'].items():
        print(key, labels[int(np.argmax(np.array(col)+bias))])


if __name__ == '__main__':
    main()
