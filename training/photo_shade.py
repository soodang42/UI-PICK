"""Offline photo caption calibration. No runtime Python or image uploads."""
import argparse
import json
from pathlib import Path

import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
ART = ROOT / 'src' / 'media'
MODEL = ROOT / 'src' / 'composed' / 'photo-shade.json'
SOURCES = [('sea', 3), ('sport', 3), ('daily', 4)]
INK = np.array([4., 9., 17.])
CHANNELS = np.array([.2126, .7152, .0722])


def luminance(pixels):
    c = pixels / 255
    return np.where(c <= .04045, c/12.92, ((c + .055)/1.055)**2.4) @ CHANNELS


def encoded(y):
    return np.where(y <= .0031308, 12.92*y, 1.055*y**(1/2.4) - .055)*255


def features(coarse, target):
    # Information available in the browser before the shadow is applied.
    v = np.sort(encoded(luminance(coarse)))
    p = v[(np.array([.50, .9, .96, .99, 1])*len(v)).astype(int).clip(max=len(v)-1)]
    amount = np.maximum(0, 1 - (float(encoded(target))-9)/np.maximum(1, p-9))
    return [1., *amount, (p[-1]-p[1])/255, (p[2]-p[0])/255,
            p[-1]/255, float(encoded(target))/255, float(amount[-1] == 0)]


def needed(pixels, target):
    # Calculate pixel-level labels on the higher-resolution original. The
    # browser sees a 100px preview only; this catches lost specular detail.
    lo, hi = np.zeros(len(pixels)), np.ones(len(pixels))
    for _ in range(9):
        mid = (lo + hi) / 2
        lit = luminance(pixels+(INK-pixels)*mid[:, None]) > target
        lo, hi = np.where(lit, mid, lo), np.where(lit, hi, mid)
    return np.sort(hi)


def samples(source, grid, seed):
    im = Image.open(source).convert('RGB')
    rng = np.random.default_rng(seed)
    for i in range(grid*grid):
        x, y = i % grid, i // grid
        w, h = im.width/grid, im.height/grid
        tile = im.crop((round(x*w)+5, round(y*h)+5, round((x+1)*w)-5, round((y+1)*h)-5))
        for aspect in [.7, 1., 1.6]:
            dx, dy = min(1, aspect), min(1, 1/aspect)
            view = tile.crop((tile.width*(1-dx)/2, tile.height*(1-dy)/2,
                              tile.width*(1+dx)/2, tile.height*(1+dy)/2))
            raw = np.array(view, dtype=float)
            small = np.array(view.resize((100, 100), Image.Resampling.BILINEAR), dtype=float)
            for k in range(16):
                large = bool(k % 2)
                text_lum = .84 if k % 8 in (2, 3) else 1.
                target = (text_lum+.05)/(3 if large else 4.5) - .05
                w1 = int(rng.integers(10, 65))
                h1 = int(rng.integers(9, 23) if large else rng.integers(4, 10))
                a, b = int(rng.integers(0, 101-w1)), int(rng.integers(0, 101-h1))
                low = small[b:b+h1, a:a+w1].reshape(-1, 3)
                high = raw[round(b*view.height/100):round((b+h1)*view.height/100),
                           round(a*view.width/100):round((a+w1)*view.width/100)].reshape(-1, 3)
                required = needed(high, target)
                quantile = lambda q: required[min(len(required)-1, int(q*len(required)))]
                peak = np.sort(low @ np.array([.213, .715, .072]))[int(.96*len(low))]
                old = np.clip(1 - (110 if large else 90)/max(1, peak), .07, .71)
                # Fraction of the full image covered by a unit opacity
                # feathered shadow. Same mask and relative area for both.
                yy, xx = np.mgrid[0:100, 0:100]
                rx = np.maximum(0, np.maximum(a-xx, xx-a-w1))/31
                ry = np.maximum(0, np.maximum(b-yy, yy-b-h1))/25
                radius = np.minimum(1., np.hypot(rx, ry))
                area = np.mean(1-radius**2*(3-2*radius))
                yield [*features(low, target), quantile(.995), quantile(.98), old, area, text_lum]


def fit(data):
    x, y = data[:, :-5], data[:, -5]
    ridge = np.eye(x.shape[1])*.08
    ridge[0, 0] = 0
    weights = np.linalg.solve(x.T@x + ridge, x.T@y)
    return np.round(weights, 8)


def measure(data, weights):
    x, threshold, old, area = data[:, :-5], data[:, -4], data[:, -3], data[:, -2]
    # Never undercut the measured 99th percentile of the preview. Reserve
    # a further 2 opacity points for quantisation and mask interpolation.
    # Already-dark rectangles need no extra reserve against bright pixels.
    headroom = .02*np.minimum(1., x[:, 4]*2)
    opacity = np.clip(np.maximum(x@weights, x[:, 4])+headroom, .015, .8)
    guard = np.round(255*(x[:, 4]+headroom))/255
    old, opacity = [np.round(255*a)/255 for a in (old, opacity)]
    report = {}
    for name, alpha in [('full87', np.full(len(x), .87)), ('local96', old),
                        ('guardOnly',guard), ('trained', opacity)]:
        covered = alpha if name == 'full87' else alpha*area
        report[name] = dict(passes=int(sum(alpha >= threshold)), count=len(x),
                            meanShade=round(float(covered.mean()), 5))
    return report


def better(report):
    base, new = report['local96'], report['trained']
    return new['passes'] > base['passes'] and new['meanShade'] < base['meanShade']


def train():
    folds = {name:np.array(list(samples(ART / f'{name}.webp', n, 800+k)))
             for k, (name, n) in enumerate(SOURCES)}
    scores = {}
    for key, test in folds.items():
        other = np.concatenate([v for name, v in folds.items() if name != key])
        scores[key] = measure(test, fit(other))
    train_rows = np.concatenate(list(folds.values()))
    model = dict(version=1, enabled=all(map(better, scores.values())), samples=len(train_rows),
                 weights=fit(train_rows).tolist(), sourceHoldouts=scores)
    MODEL.write_text(json.dumps(model, indent=2)+'\n', encoding='utf8')
    print(json.dumps(model))


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--evaluate', type=Path, help='Independent 3x3 image sheet. Reads frozen weights only.')
    args = parser.parse_args()
    if args.evaluate:
        frozen = json.loads(MODEL.read_text(encoding='utf8'))
        test = np.array(list(samples(args.evaluate, 3, 901)))
        for subset in (test, test[test[:, -1] == 1.]):
            print(json.dumps(measure(subset, frozen['weights'])))
    else:
        train()
