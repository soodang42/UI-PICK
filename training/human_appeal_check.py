"""Offline test of visual descriptors against human ratings. Prints aggregates only."""
import csv
from hashlib import sha256
import json
from pathlib import Path
import re
import sys

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from training import mobile_appeal as old  # pins math-library thread counts before imports
import numpy as np
from sklearn.ensemble import ExtraTreesRegressor
from sklearn.model_selection import RepeatedKFold


# Only the visual annotations for pictures and icons contribute vocabulary.
# Never learn words, app names, OCR, tasks, reviewer comments or rating counts.
NEUTRAL = {"black", "white", "gray", "grey", "silver"}
HUES = {"red", "orange", "yellow", "green", "blue", "purple", "pink", "brown", "gold"}
STYLE = (NEUTRAL, HUES, {"circle", "round"}, {"square", "rectangle"},
         {"photograph", "photo", "picture"}, {"drawing", "cartoon", "silhouette"})


def describe(annotation):
    boxes, visuals, sizes = [], [], []
    for match in old.BOX.finditer(annotation):
        token, *bounds = match.groups()
        if token not in old.TAGS:
            continue
        l, r, t, b = map(int, bounds)
        boxes.append((old.TAGS[token], l, r, t, b))
        if r-l < 20 or b-t < 10:
            continue
        if token in ("TEXT", "LABEL"):
            sizes.append((b-t)/999)
        if token in ("IMAGE", "PICTOGRAM"):
            caption = annotation[match.end(1):match.start(2)]
            visuals.append(set(re.findall("[a-z]+", caption.lower())))
    visual = [sum(bool(words & group) for words in visuals)/max(1, len(visuals))
              for group in STYLE]
    hues = [sum(hue in words for words in visuals) for hue in sorted(HUES)]
    visual.extend((sum(h > 0 for h in hues)/len(HUES), max(hues)/max(1, sum(hues))))
    if sizes:
        visual.extend((max(sizes)-np.median(sizes), np.std(sizes),
                       np.mean(np.array(sizes) < .025), len({round(s*100) for s in sizes})/len(sizes)))
    else:
        visual.extend((0.,)*4)
    return old.features(boxes) + visual


def load(split, ratings, seen, unique, hashes):
    path = ROOT/".local/screenai"/(split+".csv")
    assert sha256(path.read_bytes()).hexdigest() == hashes[split]
    x, y = [], []
    with path.open(encoding="utf-8-sig", newline="") as source:
        for row in csv.DictReader(source):
            uid = row["screen_id"]
            if uid not in ratings:
                continue
            if uid in seen:
                raise ValueError("Duplicate screen ID")
            seen.add(uid)
            vector = describe(row["screen_annotation"])
            if tuple(vector) in unique:
                raise ValueError("Repeated feature vector")
            unique.add(tuple(vector))
            x.append(vector)
            y.append(ratings[uid])
    return np.asarray(x), np.asarray(y)


def predict(spec, x, y, target):
    columns, strength = spec
    if columns == "geometry":
        x, target = x[:, :71], target[:, :71]
    if columns == "visual":
        x, target = x[:, 71:], target[:, 71:]
    if strength == "tree":
        model = ExtraTreesRegressor(n_estimators=120, min_samples_leaf=12,
                                    max_features=.6, random_state=45, n_jobs=1)
        return model.fit(x, y).predict(target)
    return old.infer(old.fit(x, y, strength), target)


def interval(y, pred, mean):
    # Paired screen bootstrap. The training data and model remain fixed.
    idx = np.random.default_rng(1027).integers(len(y), size=(10000, len(y)))
    def rmse(p):
        return np.sqrt(((y-p)**2)[idx].mean(axis=1))
    return np.quantile(rmse(pred)-rmse(mean), [.025, .975]).round(5).tolist()


def run():
    saved = json.loads((ROOT/"src/composed/mobile-appeal.json").read_text(encoding="utf8"))
    hashes = saved["hashes"]
    assert sha256(old.SOURCE.read_bytes()).hexdigest() == hashes["ratings"]
    args = old.labels(), set(), set(), hashes
    x, y = load("train", *args)
    assert x.shape == (335, 83)
    baseline = ("geometry", 5000)
    candidates = [(kind, strength) for kind in ("visual", "joint")
                  for strength in (100, 1000, 5000, "tree")]
    cv = {}
    folds = list(RepeatedKFold(n_splits=5, n_repeats=5, random_state=42).split(x))
    mean = np.zeros(len(y))
    for tr, va in folds:
        mean[va] += y[tr].mean()/5
    for spec in [baseline, *candidates]:
        estimates = np.zeros(len(y))
        for tr, va in folds:
            estimates[va] += predict(spec, x[tr], y[tr], x[va])/5
        cv[spec] = old.evaluate(y, estimates, mean)
        print("cv", spec, cv[spec])
    selected = min(candidates, key=lambda k: cv[k]["rmse"])
    print("Selected on training folds alone", selected)
    for split in ("valid", "test"):
        if split == "test" and "--development" in sys.argv:
            return
        inputs, scores = load(split, *args)
        for spec in (baseline, selected):
            pred = predict(spec, x, y, inputs)
            result = old.evaluate(scores, pred, y.mean())
            if spec == baseline:
                assert result == saved["metrics"][split]
            print(split, spec, result, "delta RMSE 95%", interval(scores, pred, y.mean()))


if __name__ == "__main__":
    run()
