"""Report final serving replay, including the exact-copy guard.

The raw model and decision flags stay frozen. This is an implementation
check using the same topics, not a second independent test.
"""

from unittest.mock import patch

from training import strip_review as replay, strip_fit as fit
from server import menu_study as menu


def main():
    record = fit.read()
    if tuple(record["coefs"]["learned"]) != menu._weights():
        raise ValueError("Released coefficients changed")
    plan = replay.plan

    def guarded(text, labels, weights):
        choices, ms = plan(text, labels, weights)
        if menu._more_copies(choices[0], choices[-1]):
            choices[-1] = choices[0]
        return choices, ms

    with patch.object(replay, "plan", guarded):
        stats = replay.evaluate("check", record["coefs"])
    print(replay.tests(stats), dict(stats["pressure"]))
    for n, values in stats["levels"].items():
        for k, m in values.items():
            print(
                n,
                k,
                *(round(m[j], 6) for j in replay.NAMES),
                tuple(round(t, 6) for t in m["prior_interval"]),
            )
    path = fit.OUT / "confirmed.json"
    path.write_text(fit.json.dumps(stats, allow_nan=False, indent=2), encoding="utf8")


if __name__ == "__main__":
    main()
