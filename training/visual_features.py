"""Compute anonymous visual statistics from public iPhone previews, never export screenshots."""
from concurrent.futures import ThreadPoolExecutor
import io, json, urllib.request, urllib.parse
from pathlib import Path
import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
CACHE = ROOT/'.local/visual-stats'
SOURCES = ['284417353&entity=software&limit=200', '6648771147']
def features(rgb):
    # Trim status and promo edges. Normalize to a portrait canvas.
    z = np.asarray(rgb.resize((80,160)),dtype=float)[8:152,3:-3]/255
    lum = z @ [.2126,.7152,.0722]
    sat = z.max(axis=2)-z.min(axis=2)
    edge = np.hypot(*np.gradient(lum))
    bands = np.array_split(z,3)
    busy = [float((e>.08).mean()) for e in np.array_split(edge,3)]
    # Symmetry, density, key light, saturation, cross-band contrast, visual hierarchy.
    v = [lum.mean(),lum.std(),sat.mean(),(sat>.22).mean(),(lum<.18).mean(),
         (lum>.88).mean(),abs(lum-np.fliplr(lum)).mean(),*busy,
         *[b.mean() for b in bands],*[np.ptp(b,axis=2).mean() for b in bands]]
    return np.round(v,4).tolist()

def collect(entry):
    name,uid,i,url = entry
    out = CACHE/f'{uid}-{i}.json'
    if out.exists():
        return True
    parts = urllib.parse.urlsplit(url)
    if parts.scheme!='https' or not parts.hostname.endswith('.mzstatic.com'):
        return False
    try:
        with urllib.request.urlopen(url,timeout=12) as r:
            im = Image.open(io.BytesIO(r.read(3_000_000))).convert('RGB')
        if im.width>=im.height:
            return False
        out.write_text(json.dumps([name,features(im)]))
        return True
    except (OSError,ValueError):
        return False

if __name__=='__main__':
    CACHE.mkdir(parents=True,exist_ok=True)
    tasks=[]
    for source in SOURCES:
        with urllib.request.urlopen('https://itunes.apple.com/lookup?id='+source+'&country=us',timeout=20) as r:
            rows=json.load(r)['results']
        for app in rows:
            if app.get('kind')!='software' or not any(d.startswith('iPhone') for d in app.get('supportedDevices',[])):
                continue
            for i,url in enumerate(app.get('screenshotUrls',[])):
                tasks.append((app['trackName'].split(':')[0],app['trackId'],i,url))
    with ThreadPoolExecutor(max_workers=5) as pool:
        print(sum(pool.map(collect,tasks)), 'portrait previews of',len(tasks))
