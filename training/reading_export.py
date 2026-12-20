"""Verify the untouched selection records, then export only the small metric.

A supplemental signature covers extra dependencies at export. It cannot
retroactively incorporate them into the frozen pre-registration.
"""

from training import reading_review as review
from training.reading_review import data, fit, np, ROOT, sha256, json, visible, digest
import inspect
from pathlib import Path
import argparse

TARGET = ROOT / "server/visible_components.json"
SUMMARY = ROOT / "training/reading_audit.json"


def hash_source(functions):
    return sha256("".join(inspect.getsource(f) for f in functions).encode()).hexdigest()


def encode(x):
    return json.dumps(
        x, sort_keys=True, ensure_ascii=False, allow_nan=False, separators=(",", ":")
    ).encode()


def additional():
    a = data.atelier
    parts = {s: sha256(encode(data.products(s))).hexdigest() for s in data.WIDTHS}
    return dict(
        sets=parts,
        server={
            p: digest(ROOT / "server" / p)
            for p in (
                "atelier_art.json",
                "atelier_art.py",
                "study_prior.py",
                "structural_diversity.py",
                "choice_energy.py",
                "atelier_release.py",
                "atelier_online.py",
            )
        },
        sample=hash_source((a.select, a._sample, a._evidence, a._difference, a.likelihood)),
    )


def validate():
    packet = json.loads(fit.FILE.read_bytes())
    prior = json.loads(review.FREEZE.read_bytes())
    check = json.loads(review.FINAL.read_bytes())
    if (
        check["plan"] != review.plan()
        or prior["plan"] != check["plan"]
        or not check["final"]["passes"]
        or not prior["dev"]["passes"]
        or check["selection"] != digest(review.FREEZE)
        or not packet["passes"]
    ):
        raise ValueError("Incomplete or incompatible measurements")
    for split, hashed in packet["source"].items():
        if digest(data.OUT / f"dist-{split}.npz") != hashed:
            raise ValueError("Distance calibration changed")
    weights = packet["weights"]
    if np.shape(weights) != (3, 18) or not np.isfinite(weights).all():
        raise ValueError("Malformed distances")
    for j, v in enumerate(weights):
        if any(n < 0 or (i not in fit.VISIBLE[j] and n != 0) for i, n in enumerate(v)):
            raise ValueError("Field crossover")
    return packet, prior, check


def export():
    packet, prior, check = validate()
    audit = dict(
        plan=prior["plan"],
        calibration=packet["metrics"],
        dev=prior["dev"],
        test=check["final"],
        frozen=check["selection"],
        checked=digest(review.FINAL),
        additional=additional(),
        supplementalCode=digest(Path(__file__)),
        scope="synthetic hints, projected geometry and categorical differences only",
    )
    service = dict(
        version=1,
        approved=True,
        base=visible.energy.data.BASE,
        weights=packet["weights"],
        validated=sha256(encode(audit)).hexdigest(),
    )
    for dest, value in ((SUMMARY, audit), (TARGET, service)):
        blob = encode(value) + b"\n"
        if dest.exists():
            if dest.read_bytes() != blob:
                raise ValueError("Existing release differs")
        else:
            with dest.open("xb") as f:
                f.write(blob)
    print("verified", service["validated"], TARGET.stat().st_size)


if __name__ == "__main__":
    p = argparse.ArgumentParser()
    p.add_argument("--export", action="store_true")
    if p.parse_args().export:
        export()
    else:
        validate()
