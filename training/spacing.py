"""Fit responsive gutter and vertical rhythm from Screen Annotation boxes (see learning/NOTICE.txt)."""
import csv
import json
import re
from pathlib import Path
from statistics import median
import numpy as np
from sklearn.tree import DecisionTreeRegressor

ROOT = Path(__file__).resolve().parents[1]
BOX = re.compile(r'(?:^|, |\()([A-Z_]{3,}) (?:[^,()]{0,240}? )?(\d{1,3}) (\d{1,3}) (\d{1,3}) (\d{1,3})(?=[, )]|$)')
GROUPS = ['TEXT LABEL', 'IMAGE MAP VIDEO', 'BUTTON', 'TEXT_INPUT RADIO_BUTTON CHECKBOX SLIDER SWITCH', 'LIST_ITEM', 'PICTOGRAM']
INDEX = {name: i for i, group in enumerate(GROUPS) for name in group.split()}


def samples(split, seen):
    with (ROOT/'.local/screenai'/f'{split}.csv').open(encoding='utf8') as stream:
        for row in csv.DictReader(stream):
            if row['screen_id'] in seen:
                continue
            seen.add(row['screen_id'])
            boxes = []
            counts = [0]*len(GROUPS)
            for kind, *coords in BOX.findall(row['screen_annotation']):
                l, r, t, b = map(int, coords)
                if kind in INDEX and r-l >= 20 and b-t >= 10 and 40 < t < 930:
                    counts[INDEX[kind]] += 1
                    boxes.append((l,r,t,b))
            # Gap to nearest following item in the same column; skip overlaps.
            gaps = []
            for l,r,t,b in boxes:
                dy = min((y-b for x,z,y,_ in boxes if y>b and min(r,z)-max(l,x)>18), default=999)
                if 4 <= dy <= 65:
                    gaps.append(dy)
            left = [l for l,_,_,_ in boxes if 10 <= l <= 135]
            if len(gaps)>=2 and left:
                yield counts, [median(left)*.36, median(gaps)*.74]


def fit():
    seen = set()
    x,y = map(np.array,zip(*samples('train',seen)))
    a,b = map(np.array,zip(*samples('test',seen)))
    model = DecisionTreeRegressor(max_depth=6,min_samples_leaf=60,random_state=42).fit(x,y)
    tree = model.tree_
    def dump(i):
        if tree.children_left[i] < 0:
            return [round(float(v),2) for v in tree.value[i].ravel()]
        return [int(tree.feature[i]),float(tree.threshold[i]),dump(tree.children_left[i]),dump(tree.children_right[i])]
    err = lambda pred: np.sqrt(np.mean((pred-b)**2,axis=0)).round(3).tolist()
    report = dict(train=len(x),test=len(a),baseline=err(y.mean(axis=0)),rmse=err(model.predict(a)))
    print(report)
    (ROOT/'src/composed/spacing.json').write_text(json.dumps(dict(report=report,tree=dump(0)))+'\n',encoding='utf8')


if __name__ == '__main__':
    fit()
