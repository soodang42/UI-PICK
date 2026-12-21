"""Export just fitted coefficients when the prespecified comparisons passed."""

from training import strip_review as review
from training.strip_fit import ROOT, OUT, check, json, read
from hashlib import sha256


def release():
    check()
    path = ROOT / "server" / "menu_distance.json"
    stats = read()
    if not stats["passed"]:
        raise ValueError("Bad metric")
    here = review.fingerprint()
    for name in ("dev", "check"):
        report = json.loads((OUT / f"rank-{name}.json").read_bytes())
        if report["fingerprint"] != here or not all(review.tests(report).values()):
            raise ValueError("Review failed")
    meta = dict(
        version=1,
        approved=True,
        weights=stats["coefs"]["learned"],
        source=sha256(
            (ROOT / "server" / "menu_study.json").read_text(encoding="utf8").encode("utf8")
        ).hexdigest(),
        pairs=stats["learn_count"],
    )
    encoded = json.dumps(meta, allow_nan=False, indent=2, sort_keys=True) + "\n"
    if path.exists() and path.read_text(encoding="utf8") != encoded:
        raise FileExistsError(path)
    path.write_bytes(encoded.encode("utf8"))


if __name__ == "__main__":
    release()
