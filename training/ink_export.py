"""Export only after passing the frozen caption study, never the pixel cache."""

from training import ink_review as study
from training.ink_review import CACHE, DECISION, fields, json, np
from hashlib import sha256
import argparse

OUT = fields.ROOT / "src/composed/ink-weight.json"


def export():
    dev = json.loads(DECISION.read_bytes())
    result = json.loads((CACHE / "confirmation.json").read_bytes())
    if not (result["sources"] == dev["sources"] == study.source() and dev["recipe"] == study.portable()):
        raise ValueError("Training files changed")
    for obj in [dev, result]:
        if not all(study.quality(obj["result"]).values()):
            raise ValueError("Comparison failed")
    raw = json.dumps(
        dev["recipe"], ensure_ascii=True, sort_keys=True, separators=(",", ":"), allow_nan=False
    )
    if len(raw) > 32000:
        raise ValueError("Unexpected export")
    if OUT.exists() and OUT.read_text(encoding="utf8").strip() != raw:
        raise ValueError("Review previous model")
    OUT.write_text(raw + "\n", encoding="utf8", newline="\n")
    digest = sha256(raw.encode()).hexdigest()
    print(len(raw), digest)


def fixtures():
    # Generated arrays with deterministic geometry, no actual photograph or copy.
    # Used once to compare numerical inference in JS with the Python measurement.
    from training import ink_fields

    rng = np.random.default_rng(9449)
    cases = []
    rows = []
    for i in range(360):
        l, t = map(int, rng.integers(0, 69, size=2))
        r, b = l + int(rng.integers(5, 101 - l)), t + int(rng.integers(3, 25))
        size = int(rng.choice([14, 19, 24, 27, 36]))
        spare = int(rng.integers(0, 18))
        light = int(rng.choice([84, 91, 96, 100])) / 100
        ratio = int(rng.integers(68, 172)) / 100
        colors = rng.integers(0, 256, size=(3, 3)).tolist()
        index = (ink_fields.xx // (1 + i % 21) + ink_fields.yy // (1 + i % 17)) % 3
        pixels = np.array(colors)[index]
        rows.append(ink_fields.engineered(pixels, [l, t, r, b], size, light, ratio, spare)[0])
        cases.append(dict(colors=colors, args=[l, t, r, b, size, light, ratio, spare]))
    new = dict(study.candidates(np.asarray(rows), study.portable()))["new"]
    for obj, amount, idx in zip(cases, *new, strict=True):
        obj["expected"] = [float(amount), float(fields.RANGES[idx])]
    (CACHE / "test-vector.json").write_text(json.dumps(cases), encoding="utf8")


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--export", action="store_true")
    if ap.parse_args().export:
        export()
    else:
        fixtures()
