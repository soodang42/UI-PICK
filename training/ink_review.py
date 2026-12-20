"""Freeze one opacity estimator before examining the four other image sheets."""

from training import ink_fit as f
from training.ink_fit import fields, CACHE, np, json
from pathlib import Path
import argparse

MODEL = f.fit("small", 0.99)
DECISION = CACHE / "decision.json"
RADIUS_LIMIT = 0.54


def emit(path, obj):
    with path.open("x", encoding="utf8") as fp:
        json.dump(obj, fp, sort_keys=True, allow_nan=False)


def source():
    return {
        p.name: fields.hash_data(p)
        for p in (
            Path(__file__),
            Path(f.__file__),
            Path(fields.__file__),
            MODEL,
            fields.cache("learn"),
            fields.cache("dev"),
        )
    }


def portable():
    # Fixed coefficients for a TS implementation. Serialize *before* the holdout.
    record = json.loads(MODEL.read_bytes())

    def roundtrip(obj):
        return json.loads(json.dumps(obj), parse_float=lambda q: round(float(q), 7))

    return roundtrip(
        dict(version=1, models=record["models"], radii=f.RADII.tolist(), limit=RADIUS_LIMIT)
    )


def choose(pred, adaptive):
    alpha = np.clip(np.ceil(pred * 255), 4, 204) / 255
    if not adaptive:
        return alpha[:, 0], np.zeros(len(alpha), int)
    allow = alpha <= RADIUS_LIMIT * f.RADII[None, :]
    allow[:, 0] = True
    allow &= alpha <= alpha[:, 0, None] + 0.018
    index = np.max(np.where(allow, np.arange(3), 0), axis=1)
    return alpha[np.arange(len(index)), index], index


def candidates(x, recipe):
    old = x[:, 16, None].astype("d")
    strict = old + np.maximum(0, x[:, 17, None] - x[:, 3, None])
    wide = old + np.maximum(0, x[:, 19, None] - x[:, 3, None])
    pred = np.mean([f.predict(model, x.astype("d")) for model in recipe["models"]], axis=0)
    # If even the expanded preview is dark, limit unseen-highlight compensation.
    pred = np.where(x[:, 20, None] < 0.08, np.minimum(old + 0.04, pred), pred)
    yield "current", (old[:, 0], np.zeros(len(x), int))
    for name, value in zip(("same", "strict", "wide"), (old, strict, wide)):
        yield name, choose(np.repeat(value, 3, axis=1), True)
    yield "fixed", choose(pred, False)
    yield "new", choose(pred, True)


def summarize(x, y, c, recipe):
    results = {}
    rows = {}
    for name, (alpha, i) in candidates(x, recipe):
        j = np.arange(len(i))
        v = np.rint(alpha * 255).astype(int)
        miss = y[j, i, 2 + v]
        curve = alpha / f.RADII[i]
        m = np.stack((miss <= 0.02, alpha * y[j, i, 1], miss, curve, alpha), axis=1)
        rows[name] = m
        results[name] = f.report(m, c)
        results[name]["radii"] = np.bincount(i, minlength=len(f.RADII)).tolist()
        results[name]["groups"] = {
            str(int(k)): m[c[:, 0] == k].mean(0).tolist() for k in np.unique(c[:, 0])
        }
    # Resample the original tiles within each source, retaining all labels on a
    # tile together. This says nothing about additional sheets or human taste.
    rng = np.random.default_rng(56)
    for name in ("current", "same", "strict", "wide", "fixed"):
        diff = rows["new"] - rows[name]
        estimates = []
        for group in np.unique(c[:, 0]):
            keep = c[:, 0] == group
            tiles = np.stack([diff[keep & (c[:, 1] == tile)].mean(0) for tile in np.unique(c[keep, 1])])
            estimates.append(tiles[rng.integers(0, len(tiles), (4000, len(tiles)))])
        sample = np.concatenate(estimates, axis=1).mean(1)
        results[name]["diff95"] = np.quantile(sample, [0.025, 0.975], axis=0).tolist()
    return results


def quality(results):
    old, strict, wide, new = [results[k] for k in ("current", "strict", "wide", "new")]
    low, high = old["diff95"]
    a = new["overall"]
    # Require more ink to pass and less average coverage than the existing
    # release. Protect reduced text, very sharp gradients and performance
    # against two radius-matched analytic controls.
    return dict(
        passes=low[0] > 0,
        coverage=high[1] < 0,
        deficit=high[2] < 0,
        smoother_tail=a["peak95"] <= old["overall"]["peak95"] + 0.01,
        compact=new["compact"]["summary"][0] > old["compact"]["summary"][0],
        single=a["summary"][0] >= strict["overall"]["summary"][0] - 0.0015,
        wide=a["summary"][1] < wide["overall"]["summary"][1],
        high_coverage=a["summary"][0] >= 0.99,
    )


def report(result):
    for k, r in result.items():
        print(
            k,
            np.round(
                [
                    *r["overall"]["summary"],
                    r["overall"]["peak95"],
                    r["compact"]["summary"][0],
                    r["wrapped"]["summary"][0],
                ],
                6,
            ),
        )
    print(quality(result))


def run(mode):
    if mode in ("trial", "freeze"):
        result = summarize(*f.data("dev"), portable())
        report(result)
        if mode == "freeze":
            if not all(quality(result).values()) or fields.cache("check").exists():
                raise ValueError("Not eligible")
            emit(DECISION, dict(sources=source(), result=result, recipe=portable()))
    else:
        decision = json.loads(DECISION.read_bytes())
        if decision["sources"] != source() or decision["recipe"] != portable():
            raise ValueError("Frozen config changed")
        if (CACHE / "confirmation.json").exists():
            raise ValueError("Already assessed")
        result = summarize(*f.data("check"), decision["recipe"])
        emit(
            CACHE / "confirmation.json",
            dict(sources=source(), result=result, eligibility=quality(result)),
        )
        report(result)


if __name__ == "__main__":
    arg = argparse.ArgumentParser()
    arg.add_argument("mode", choices=("trial", "freeze", "confirm"))
    run(arg.parse_args().mode)
