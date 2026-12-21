"""Verify that the production selector actually reproduces the offline draws."""

from collections import Counter
from types import SimpleNamespace as NS

from training import strip_review as replay, strip_fit as fit, strip_data as data
from server import menu_study as menu


def main():
    record = fit.read()
    if tuple(record["coefs"]["learned"]) != menu._weights():
        raise ValueError("Released coefficients changed")
    for which in ("dev", "check"):
        review = fit.json.loads((fit.OUT / f"rank-{which}.json").read_bytes())
        if review["fingerprint"] != replay.fingerprint() or not all(replay.tests(review).values()):
            raise RuntimeError("Review mismatch")
        scores = Counter()
        for p in data.source.products(which):
            data.check()
            text, labels = p[0], p[10].split("|")
            if menu.FIXED.search(text) or not 2 <= len(labels) <= 5:
                continue
            before, _, raw = replay.plan(text, labels, record["coefs"])[0]
            req = NS(surface="both", text=text, continuity="", tasteHints=[])
            study = data.visual_brief.study(req)
            sketches = data.prior_plan(text, labels, study, 0)
            for s in sketches:
                s.bar = [0, 60, 0, 0, 0, 0, 0]
                s.display = [2] * len(labels)
            plan = NS(sketches=sketches, tabs=[NS(label=name) for name in labels])
            menu.refine(req, plan)
            after = data.extract(sketches)
            repeats = menu._more_copies(before, raw)
            if after != (before if repeats else raw):
                raise RuntimeError("Production selection differs")
            scores["topics"] += 1
            scores["fallback"] += int(repeats)
            scores["new"] += int(after != before)
            scores["edits"] += sum(a != b for a, b in zip(before, after))
            menu.refine(req, plan)
            if data.extract(sketches) != after:
                raise RuntimeError("Repeated invocation drift")
        print(which, dict(scores))
        if scores["topics"] != review["topics"]:
            raise RuntimeError("Partial comparison")


if __name__ == "__main__":
    main()
