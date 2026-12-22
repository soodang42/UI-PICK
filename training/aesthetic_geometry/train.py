"""Offline geometry experiment. Run 'develop' first, then 'holdout' once."""
import argparse
from hashlib import sha256
import json
import os
from pathlib import Path

for variable in ("OMP_NUM_THREADS", "OPENBLAS_NUM_THREADS", "MKL_NUM_THREADS"):
    os.environ[variable] = "1"

import numpy as np
import scipy
import sklearn
from . import evaluation, features, models

SCRATCH = features.ROOT / ".local" / "aesthetic-geometry"
LOCK = SCRATCH / "locked.json"
OUTPUT = Path(__file__).resolve().parent


def digest(data):
    stamp = sha256()
    for file in ("protocol.md", "features.py", "models.py", "evaluation.py", "train.py",
                 "../mobile_appeal.py", "../mobile_review.py", "../web_appeal.py", "../panel_data.py"):
        stamp.update((OUTPUT / file).read_text(encoding="utf-8").encode())
    for keys, apps, folds, base, (names, more) in data.values():
        stamp.update(json.dumps(names).encode())
        for array in (keys, apps, folds, base, more):
            stamp.update(array.tobytes())
    return stamp.hexdigest()


def encode(obj, compact=False):
    return json.dumps(obj, ensure_ascii=False, allow_nan=False,
                      indent=None if compact else 2, separators=(",", ":") if compact else None) + "\n"


def save(file, obj, compact=False):
    contents = encode(obj, compact)
    if file.exists():
        if file.read_text(encoding="utf-8") != contents:
            raise ValueError(f"Refusing to overwrite a different frozen artifact: {file.name}")
        return
    with file.open("x", encoding="utf-8", newline="\n") as f:
        f.write(contents)


def run(stage):
    data, matched = features.datasets()
    stamp = digest(data)
    held = stage == "holdout"
    if held:
        lock = json.loads(LOCK.read_bytes())
        if stamp != lock["fingerprint"]:
            raise ValueError("Study or inputs changed since development")
    else:
        if LOCK.exists():
            raise ValueError("Already frozen. Run holdout with this lock.")
        lock = dict(fingerprint=stamp, models={}, development={},
                    versions=dict(numpy=np.__version__, scipy=scipy.__version__, sklearn=sklearn.__version__))

    report, eligible, export = {}, {}, {}
    for study, (keys, apps, folds, base, (labels, more)) in data.items():
        subset = (folds < 0) if held else (folds >= 0)
        names, matrices = models.inputs(study, base[subset], (labels, more[subset]))
        y, reviews = features.ratings(keys[subset])
        if study == "visual" and reviews != (526 if held else 2455):
            raise ValueError("Unexpected rating coverage")
        if held:
            forecasts = models.holdout(matrices, lock["models"][study])
        else:
            forecasts, lock["models"][study] = models.development(study, matrices, y, folds[subset])
        frozen = lock["models"][study]
        result = evaluation.metrics(y, forecasts, apps[subset])
        result.update(ratings=reviews, passes=evaluation.passes(result))
        if held:
            gains = evaluation.intervals(y, forecasts, apps[subset])
            result["gainIntervals975"] = gains
            eligible[study] = (lock["development"][study]["passes"] and result["passes"]
                               and all(lo > 0 for lo, hi in gains.values()))
            if eligible[study]:
                chosen = frozen["candidate"]
                view = chosen["key"].split("/")[0]
                export[study] = dict(features=names[view], key=chosen["key"], **chosen["model"])
        else:
            result["settings"] = {k: dict(key=frozen[k]["key"], outer=frozen[k]["outer"])
                                  for k in ("candidate", "previous")}
        report[study] = result
        if study == "visual":
            mask = matched[subset]
            report["visualOnMatched"] = evaluation.metrics(
                y[mask], {k: v[mask] for k, v in forecasts.items()}, apps[subset][mask])
            expected = y[mask]
        else:
            np.testing.assert_array_equal(y, expected)
        print(study, encode(result), flush=True)
    if not held:
        lock["development"] = report
        SCRATCH.mkdir(parents=True, exist_ok=True)
        save(LOCK, lock)
        print("Development locked", stamp)
        return
    lock.pop("models")
    lock.update(holdout=report, eligible=eligible)
    save(OUTPUT / "results.json", lock)
    if export:
        save(OUTPUT / "model.json", export, compact=True)
    print("Eligible", eligible)


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("stage", choices=["develop", "holdout"])
    run(parser.parse_args().stage)
