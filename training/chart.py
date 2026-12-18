"""Freeze KR free apps chart; extract features in memory from official public previews."""
import json, sys, urllib.request, io
from pathlib import Path
from datetime import datetime, timezone
from concurrent.futures import ThreadPoolExecutor
from urllib.parse import urlsplit
import numpy as np
from PIL import Image
from visual_features import features,ROOT

DIR=ROOT/'.local/chart-kr'
FEED='https://rss.marketingtools.apple.com/api/v2/kr/apps/top-free/100/apps.json'
def load(url):
    with urllib.request.urlopen(url,timeout=20) as r:
        return json.load(r)

def preview(pair):
    uid,url=pair
    if urlsplit(url).scheme!='https' or not urlsplit(url).hostname.endswith('.mzstatic.com'):
        return None
    try:
        with urllib.request.urlopen(url,timeout=15) as r:
            im=Image.open(io.BytesIO(r.read(4000000))).convert('RGB')
        if im.width>im.height:
            im=im.transpose(Image.Transpose.ROTATE_90)
        v=features(im)
        dim=im.resize((60,120)).convert('HSV')
        pixels=np.array(dim,dtype=float).reshape(-1,3)/255
        h,s,b=pixels.T
        dist=np.histogram(h,bins=12,range=(0,1),weights=s*s*b)[0]
        return v+[int(dist.argmax()) if dist.sum()>60 else -1]
    except (OSError,ValueError):
        return None

def collect():
    DIR.mkdir(exist_ok=True)
    file=ROOT/'.local/kr100.json'
    if not file.exists():
        file.write_text(json.dumps(load(FEED)))
    feed=json.loads(file.read_text(encoding='utf8'))['feed']
    ids=[x['id'] for x in feed['results']]
    assert len(set(ids))==len(ids)==100
    meta=DIR/'index.json'
    if not meta.exists():
        entries={}
        for i in range(0,100,20):
            url='https://itunes.apple.com/lookup?country=kr&id='+','.join(ids[i:i+20])
            for item in load(url)['results']:
                entries[str(item['trackId'])]=[item.get('primaryGenreName'),item.get('screenshotUrls',[])]
        meta.write_text(json.dumps(entries))
    entries=json.loads(meta.read_text())
    tasks=[]
    for uid in ids:
        if not (DIR/(uid+'.json')).exists():
            tasks.extend((uid,u) for u in entries.get(uid,['',[]])[1])
    print(len(entries),'apps',len(tasks),'previews',flush=True)
    with ThreadPoolExecutor(max_workers=6) as pool:
        rows={}
        for (uid,_),f in zip(tasks,pool.map(preview,tasks)):
            rows.setdefault(uid,[])
            if f:
                rows[uid].append(f)
            if rows[uid]:
                (DIR/(uid+'.json')).write_text(json.dumps(rows[uid]))
    print('missing:',[i+1 for i,x in enumerate(ids) if not (DIR/(x+'.json')).exists()])
if __name__=='__main__':
    collect()
