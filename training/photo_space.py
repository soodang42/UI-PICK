"""Offline study of button overlap on 34 local photos. No text or images are exported."""
import argparse
import json
from pathlib import Path
import numpy as np
from PIL import Image
from sklearn.linear_model import LogisticRegression

ROOT = Path(__file__).resolve().parents[1]
# The model did not beat the lower inset reference. Keep it with the study
# so it cannot be mistaken for a shipped scoring model.
MODEL = Path(__file__).with_suffix('.json')
# Coarse developer-labelled ellipses marking visible subject regions in
# percent of each image. These are approximations, not user attention data.
TRAIN = {
    'sea': [
        [(51,46,31,37)], [(48,19,14,14),(75,51,14,15),(28,50,13,18)],
        [(50,49,40,43)], [(80,50,7,10)], [(50,51,36,36)],
        [(56,22,21,20),(50,60,37,12)], [(53,46,14,16)],
        [(49,50,45,36)], [(52,31,28,25),(24,56,21,28)]],
    'sport': [
        [(44,37,26,28)], [(73,58,19,19),(24,57,25,18)],
        [(50,52,16,16),(37,70,5,6),(69,29,5,6)],
        [(50,35,20,24),(17,38,15,21),(87,42,12,15)], [(49,46,34,35)],
        [(50,68,14,9),(50,43,28,9)], [(52,41,19,28),(88,81,7,7)],
        [(38,48,20,29),(82,85,7,7)], [(56,43,12,12),(83,78,10,10)]],
    'daily': [
        [(51,44,34,9)], [(77,73,12,19),(44,86,28,11)], [(51,53,37,31)],
        [(54,54,17,32)], [(45,46,37,40)], [(51,52,40,39)],
        [(50,52,33,38)], [(62,58,29,24)], [(55,34,19,34)],
        [(49,35,38,19),(61,66,24,11)], [(29,75,10,13),(48,43,32,14)],
        [(50,43,37,34)], [(55,55,32,29),(57,19,8,9)],
        [(53,34,24,23),(64,62,8,8)], [(36,55,32,23),(76,32,20,19)],
        [(56,46,34,34)]]
}
HELD_OUT = [
    [(58,49,23,33)], [(48,65,34,23)], [(76,24,16,15),(69,63,14,15)],
    [(56,46,31,34)], [(50,42,12,22),(51,57,34,12)],
    [(36,38,21,20)], [(62,29,26,23),(25,26,13,13)],
    [(47,37,28,29)], [(62,50,32,20)]
]


def tiles(path, annotations):
    sheet = Image.open(path).convert('RGB')
    n = round(len(annotations)**.5)
    yy, xx = np.mgrid[0:40, 0:40] * 2.5 + 1.25
    for index, regions in enumerate(annotations):
        x, y = index % n, index // n
        a, b = sheet.width/n, sheet.height/n
        tile = sheet.crop((x*a+4,y*b+4,(x+1)*a-4,(y+1)*b-4))
        pic = np.array(tile.resize((40,40), Image.Resampling.BILINEAR), dtype=float)/255
        fringe = np.minimum(abs(xx-50),abs(yy-50))
        rim = np.maximum(abs(xx-50),abs(yy-50)) >= 45
        distance = lambda c: np.mean(abs(pic-c),axis=2)
        border = distance(pic[rim].mean(axis=0))
        detail = sum(distance(np.roll(pic,s,axis=t)) for s in (1,-1) for t in (0,1))/4
        centre = 1 - ((xx-50)**2+(yy-50)**2)/5000
        chroma = pic.max(axis=2)-pic.min(axis=2)
        features = np.stack([border,detail,centre,chroma,fringe/50],axis=2)
        mask = np.any([((xx-a)/w)**2+((yy-b)/h)**2<1 for a,b,w,h in regions],axis=0)
        yield features,mask


def evaluate(images, model):
    counts = [0,0,0]
    for f,mask in images:
        prob = 1/(1+np.exp(-f@np.array(model['w'])-model['bias']))
        for width in [14,24,32]:
            x = 20-width//2
            ys = [2,31]
            area = lambda y: np.s_[y:y+7,x:x+width]
            best = min(ys, key=lambda y: prob[area(y)].mean())
            centre = 16
            # Choose only if expected subject coverage drops by >=35%.
            if prob[area(best)].mean() > prob[area(centre)].mean()*.65:
                best = centre
            for i,y in enumerate([centre,31,best]):
                counts[i] += int(mask[area(y)].sum())
    print('Labelled pixels covered: center, bottom, model',counts)
    return counts


if __name__=='__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--evaluate',type=Path)
    args = parser.parse_args()
    if args.evaluate:
        evaluate(tiles(args.evaluate,HELD_OUT),json.loads(MODEL.read_text(encoding='utf8')))
    else:
        data = [t for group,labels in TRAIN.items() for t in tiles(ROOT/f'src/media/{group}.webp',labels)]
        x,y = zip(*data)
        fit = LogisticRegression(class_weight='balanced',alpha=10.)
        fit.fit(np.concatenate(x).reshape(-1,5),np.concatenate(y).ravel())
        model = dict(version=1,images=len(data),w=fit.coef_[0].round(7).tolist(),bias=round(float(fit.intercept_[0]),7))
        print(model)
        MODEL.write_text(json.dumps(model)+'\n',encoding='utf8')
