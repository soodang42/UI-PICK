"""Learn the distribution of visible detail on real team homes. No eye-tracking labels.

The signal is local contrast, not an opinion about beauty. Keep the basis only if
it describes held-out apps more accurately than the average training heat map.
"""
import os
for name in ("OPENBLAS", "OMP", "MKL"):
    os.environ[name + "_NUM_THREADS"] = "1"

import json
from pathlib import Path
import numpy as np
from PIL import Image
from sklearn.decomposition import NMF
from sklearn.model_selection import GroupKFold

HERE = Path(__file__).resolve().parent
DATA = HERE.parents[1] / ".local/visual-home-corpus"
BASIS = 8
ROWS, COLS = 12, 6


def field(path):
    with Image.open(path) as image:
        # Exclude the system area, gesture indicator and the app dock.
        rgb = np.asarray(image.convert("RGB").crop((0, 44, image.width, image.height - 96))
                         .resize((120, 240), Image.Resampling.BOX), float) / 255.
    cells = rgb.reshape(ROWS, 20, COLS, 20, 3)
    contrast = cells.std(axis=(1, 3)).mean(axis=-1)
    edges = np.hypot(*np.gradient(rgb @ [.213, .715, .072]))
    edges = edges.reshape(ROWS, 20, COLS, 20).mean(axis=(1, 3))
    signal = np.sqrt(contrast * .5 + edges)
    return (signal / max(signal.mean(), 1e-5)).flatten()


def fit(x):
    return NMF(n_components=BASIS, random_state=89, init="nndsvda", max_iter=3500,
               tol=.00015).fit(x)


def describe(vector):
    m = vector.reshape(ROWS, COLS)
    row, col = m.mean(axis=1), m.mean(axis=0)
    # Coarse vertical focus, edge-to-edge coverage and centre of horizontal mass.
    averages = np.convolve(row, np.ones(4)/4, mode="valid")
    areas = np.sum(col > col.max() * .6)
    return [int(averages.argmax()), int(areas),
            round(100 * np.dot(col, np.arange(COLS) + .5) / col.sum() / COLS),
            round(100 * averages.max() / row.mean())]


def run():
    index = json.loads((DATA / "index.json").read_text(encoding="utf8"))
    ids = [r["id"] for r in index]
    apps = [r["appId"] for r in index]
    assert len(ids) == len(set(ids)) and len(set(apps)) >= 7
    x = np.stack([field(DATA / item["file"]) for item in index])
    errors = []
    for train, test in GroupKFold(7).split(x, groups=apps):
        model = fit(x[train])
        estimate = model.inverse_transform(model.transform(x[test]))
        errors.append([float(((x[test] - target)**2).mean()) for target in (x[train].mean(axis=0), estimate)])
    mean = np.mean(errors, axis=0)
    print("unseen-app feature MSE, mean / learned", mean.round(4))
    if mean[1] >= mean[0] or any(b >= a for a, b in errors):
        raise ValueError("Discard basis: no consistent reduction across app folds")
    m = fit(x)
    output = m.inverse_transform(m.transform(x))
    profiles = {key: describe(row) for key, row in zip(ids, output)}
    print("10/25/50/75/90 percentiles by feature", np.percentile(list(profiles.values()), [10,25,50,75,90], axis=0))
    payload = dict(apps=len(set(apps)), homes=len(ids), components=BASIS,
                   mseByFold=np.array(errors).round(6).tolist(), profiles=profiles)
    (HERE / "balance.json").write_text(json.dumps(payload, separators=(",", ":")) + "\n", encoding="utf8")


if __name__ == "__main__":
    run()
