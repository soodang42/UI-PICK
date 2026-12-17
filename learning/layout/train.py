"""Learn the association between screen actions and annotated layout structure.
No raw screenshots, strings, proper names, coordinates or ids are exported.
"""
from pathlib import Path
from hashlib import sha256
import csv
import json
import re
import sys
import numpy as np
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import balanced_accuracy_score, accuracy_score, confusion_matrix

ROOT = Path(__file__).resolve().parents[2]
HERE = Path(__file__).resolve().parent
DIR = Path(sys.argv[1]) if len(sys.argv)>1 else ROOT / '.local/screenai'
WORDS = {
    'search': 'search|find|explore|discover|filter|browse|magnifying glass',
    'map': 'map|gps|directions|location|nearby|address|traffic|route|where',
    'record': 'create|add|new|enter|edit|write|record|notes?|submit|input|register',
    'track': 'statistics|stats|progress|history|report|tracking|graph|chart|summary|activity',
    'schedule': 'schedule|calendar|booking|reservation|date|appointments?|events?|agenda',
    'alert': 'notifications?|alerts?|reminders?|alarm|bell',
    'calculate': 'calculate|calculator|total|amount|balance|currency|units?|conversion',
    'compare': 'compare|comparison|versus|vs|offers?|prices?|options',
    'capture': 'camera|photos?|picture|gallery|upload|attach|images?|scan',
    'share': 'share|send|invite|forward|publish|post',
    'discuss': 'chat|messages?|inbox|reply|talk|conversation|comments?|contacts',
    'checklist': 'tasks?|checklist|completed|check box|to do|checked|unchecked|tick',
    'vote': 'vote|poll|choose|select|answers?|survey',
    'timer': 'timer|stopwatch|countdown|clock|minutes|seconds|duration',
    'save': 'favorites?|saved|bookmarks?|wishlist|watchlist|heart|collections?|liked',
    'order': 'cart|buy|pay|payment|order|checkout|purchase|shop|basket|delivery',
    'review': 'review|rating|rate|stars?|feedback|recommend',
    'play': 'music|player|play|pause|headphones|videos?|songs?|audio|media|listen|watch|stream',
}
LEX = {key:re.compile(r'\b(?:'+words+r')\b',re.I) for key,words in WORDS.items()}
BOX = re.compile(r'(?:^|, |\()([A-Z_]{3,}) (?:[^,()]{0,240}? )?(\d{1,3}) (\d{1,3}) (\d{1,3}) (\d{1,3})(?=[, )]|$)')
def describe(text):
    # Only labels for weak intent signals. Do not leak widget types, counts
    # or location coordinates to the classifier.
    clean = re.sub(r'\b[A-Z_]{3,}\b(?= )(?<![a-z])',lambda m: ' ' if m.group() in types else m.group(),text)
    features = [int(bool(pattern.search(clean))) for pattern in LEX.values()]
    rows, hero, inputs = 0, False, 0
    for kind, x1,x2,y1,y2 in BOX.findall(text):
        w,h = int(x2)-int(x1),int(y2)-int(y1)
        if w<20 or h<10:
            continue
        rows += int(kind=='LIST_ITEM')
        inputs += int(kind in ('TEXT_INPUT','CHECKBOX','RADIO_BUTTON','SWITCH','SLIDER'))
        hero |= kind in ('IMAGE','PICTOGRAM','MAP','VIDEO') and w*h>=148000
    return features, 'cover' if hero else 'list' if rows>=3 and inputs<3 else 'panel'

types = set('TEXT TEXT_INPUT CHECKBOX RADIO_BUTTON BUTTON IMAGE VIDEO LABEL LIST_ITEM PICTOGRAM NAVIGATION_BAR TOOLBAR SLIDER SWITCH MAP'.split())
def load(split,used):
    path = DIR/(split+'.csv')
    rows, ids = [], set()
    with path.open(encoding='utf-8-sig', newline='') as f:
        for row in csv.DictReader(f):
            uid=row['screen_id']
            if uid in used or uid in ids:
                raise ValueError('screen id overlap')
            ids.add(uid)
            rows.append(describe(row['screen_annotation']))
    used.update(ids)
    x,y=zip(*rows)
    return np.array(x),np.array(y),dict(count=len(rows),with_action=sum(any(xi) for xi in x),sha256=sha256(path.read_bytes()).hexdigest())

def main():
    used=set()
    train,labels,info=load('train',used)
    model=LogisticRegression(C=.7,class_weight='balanced',max_iter=500).fit(train,labels)
    classes=model.classes_.tolist()
    coef=np.round(model.coef_,5)
    bias=np.round(model.intercept_,5)
    weights={'labels':classes,'bias':bias.tolist(),'features':dict(zip(WORDS,coef.T.tolist()))}
    report={'train':info,'classes':classes,'targets':{s:int((labels==s).sum()) for s in classes},
            'support':dict(zip(WORDS,train.sum(axis=0).tolist()))}
    for split in ['valid','test']:
        x,y,meta=load(split,used)
        pred=model.classes_[(x@coef.T+bias).argmax(axis=1)]
        baseline=np.full(y.shape,max(classes,key=report['targets'].get))
        def scores(p):
            return {'accuracy':round(float(accuracy_score(y,p)),4),'balanced_accuracy':round(float(balanced_accuracy_score(y,p)),4)}
        report[split]={**meta,'majority':scores(baseline),'model':scores(pred),
                       'confusion':confusion_matrix(y,pred,labels=classes).tolist()}
    out=ROOT/'src/learned/layout.json'
    out.write_text(json.dumps(weights,indent=2)+'\n',encoding='utf8')
    (HERE/'evaluation.json').write_text(json.dumps(report,indent=2)+'\n',encoding='utf8')
    print(report)
    for key,col in weights['features'].items():
        print(key,classes[int(np.argmax(np.array(col)+bias))])
if __name__=='__main__':
    main()
