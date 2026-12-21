"""A single development comparison of partial moves under the same gates."""

from training import anchor_trials as trials, anchor_steps as steps
from training.anchor_trials import a, first, train, digest, write, json, awake, threadpool_limits
from unittest.mock import patch

REPORT = a.OUT / "bounded.json"


def signature():
    return dict(
        selected=digest(a.SELECTED),
        direct=digest(trials.REPORT),
        fit=digest(train.OUTCOME),
        joint=digest(first.__file__),
        metrics=digest(trials.__file__),
        search=digest(steps.__file__),
        protocol=digest(__file__),
    )


def assess(panel):
    doc = json.loads(trials.REPORT.read_bytes())
    if doc["signature"] != trials.signature():
        raise ValueError("Unmatched prior experiment")
    # Dependency substitution changes only the numerical candidate search.
    # Every arm retains the same estimator and deck-level eligibility checks.
    with patch.object(trials, "choices", steps):
        result = trials.comparison(panel)
    result["signature"] = signature()
    return result


if __name__ == "__main__":
    with awake(True), threadpool_limits(limits=1):
        if REPORT.exists():
            raise ValueError("Study locked")
        write(assess(a.load("valid")), REPORT)
