"""Topic-level replay. Reserve check for the frozen selection rule and coefficients."""

from collections import defaultdict
from itertools import combinations
import argparse
import time

import numpy as np

from training import strip_rank as policy, strip_fit as fit
from training.strip_fit import ROOT, OUT, check, json, sha, model, visual, data
from training.strip_data import source, prior, visual_brief, SimpleNamespace

NAMES = ("prior", "raw", "learned")


def fingerprint():
    return {
        **fit.identity(),
        **{k: sha(ROOT / "training" / k) for k in ("strip_rank.py", "strip_review.py")},
        "metric": sha(fit.MODEL),
    }


def plan(text, labels, weights):
    req = SimpleNamespace(text=text, tasteHints=[], surface="app", continuity="")
    study = visual_brief.study(req)
    t = time.perf_counter()
    proposals = [
        data.extract(data.prior_plan(text, labels, study, j)) for j in range(policy.SAMPLES + 1)
    ]
    own = proposals[0]
    others = proposals[1:]
    refined = policy.rank(own, others, labels, weights["learned"])
    span = time.perf_counter() - t

    def control(a, b):
        fields = model.fields(a, b)
        return sum(
            fields[j] * coef for j, coef in zip((0, 1, 2, 9, 11, 13, 15), weights["raw"], strict=True)
        )

    raw = policy.rank(own, others, labels, weights["raw"], control=control)
    return [own, raw, refined], span


def observe(which, weights):
    index = []
    jobs = []
    elapsed = []
    changed = []
    for j, topic in enumerate(source.products(which)):
        check()
        text = topic[0]
        labels = topic[10].split("|")
        if prior.FIXED.search(text) or not 2 <= len(labels) <= 5:
            continue
        menus, span = plan(text, labels, weights)
        elapsed.append(span)
        changed.append(sum(a != b for a, b in zip(menus[0], menus[-1])))
        for width in data.WIDTHS[which]:
            for paint in (0, 1):
                start = len(jobs)
                index.append((j, width, paint, start))
                jobs.extend(data.job(r, labels, paint, width) for group in menus for r in group)
    metrics = data.observe(jobs)
    for j, width, paint, start in index:
        yield j, width, paint, [metrics[start + k : start + k + 9] for k in (0, 9, 18)], elapsed, changed


def level(group, n):
    part = group[:n]
    ds = [visual.distance(a, b) for a, b in combinations(part, 2)]
    return dict(
        mean=sum(ds) / len(ds),
        nearest=min(ds),
        weak=sum(d < 0.05 for d in ds) / len(ds),
        repeated=sum(d == 0 for d in ds) / len(ds),
        roles=len(set((a["top"], a["format"]) for a in part)),
        occupied=sum(r["extent"] for r in part) / n,
        peak=max(r["extent"] for r in part),
    )


def interval(group):
    a = np.asarray(group)
    rng = np.random.default_rng(2873)
    sample = rng.integers(len(a), size=(5000, len(a)))
    return np.quantile(a[sample].mean(axis=1), [0.025, 0.975]).tolist()


def compared(buckets, k):
    sorted_data = np.asarray([np.mean(by_topic, axis=0) for by_topic in buckets.values()])
    v = sorted_data[:, 2]
    output = dict(zip(NAMES, sorted_data.mean(axis=0).tolist()))
    for j, name in enumerate(NAMES[:2]):
        diff = v - sorted_data[:, j]
        output[name + "_delta"] = float(diff.mean())
        output[name + "_interval"] = interval(diff)
        output[name + "_lower"] = int((diff < -1.0e-9).sum())
        output[name + "_higher"] = int((diff > 1.0e-9).sum())
    return output


def evaluate(which, weights):
    result = {n: defaultdict(lambda: defaultdict(list)) for n in policy.PREFIX}
    added = defaultdict(float)
    issues = defaultdict(float)
    seen = 0
    for topic, width, paint, applied, elapsed, changed in observe(which, weights):
        seen += 1
        for old, new in zip(applied[0], applied[2], strict=True):
            a = visual.pressure(old, width)
            b = visual.pressure(new, width)
            for k, value in b.items():
                added[k] += max(0, value - a[k])
                issues[k] += value
        for n in policy.PREFIX:
            scores = [level(m, n) for m in applied]
            for key in scores[0]:
                result[n][key][topic].append([r[key] for r in scores])
    numbers = {
        str(n): {key: compared(b, key) for key, b in level_data.items()}
        for n, level_data in result.items()
    }
    return dict(
        levels=numbers,
        pressure=issues,
        new_pressure=added,
        topics=len(changed),
        observations=seen,
        changed=float(np.mean(changed)),
        ms=np.quantile(np.asarray(elapsed) * 1000, [0.5, 0.95, 1.0]).tolist(),
    )


def tests(obs):
    splits = list(obs["levels"].values())
    return dict(
        no_warnings=max(obs["new_pressure"].values()) == 0,
        improvement=all(
            s["mean"]["prior_interval"][0] > 0 and s["nearest"]["prior_interval"][0] > 0 for s in splits
        ),
        utility=sum(s["mean"]["raw_delta"] + s["nearest"]["raw_delta"] for s in splits) > 0
        and all(
            s["mean"]["raw_delta"] >= -0.005 and s["nearest"]["raw_delta"] >= -0.005 for s in splits
        ),
        role_count=all(s["roles"]["prior_lower"] == 0 for s in splits),
        weak_pairs=all(
            s["weak"]["prior_delta"] <= 0 and s["repeated"]["prior_delta"] <= 0 for s in splits
        ),
        area=splits[-1]["occupied"]["prior_delta"] <= 0.5 and splits[-1]["peak"]["prior_delta"] <= 0.5,
    )


def main(which):
    check()
    record = fit.read()
    if not record["passed"]:
        raise RuntimeError("Prediction did not meet dev criteria")
    if which == "check":
        decision = json.loads((OUT / "rank-dev.json").read_bytes())
        if decision["fingerprint"] != fingerprint() or not all(decision["tests"].values()):
            raise RuntimeError("Policy not approved on development topics")
    f = OUT / f"rank-{which}.json"
    if f.exists():
        raise FileExistsError(f)
    observed = evaluate(which, record["coefs"])
    flags = tests(observed)
    saved = dict(fingerprint=fingerprint(), tests=flags, **observed)
    check()
    f.write_text(json.dumps(saved, ensure_ascii=False, indent=2, allow_nan=False), encoding="utf8")
    print(which, {k: v for k, v in observed.items() if k != "levels"})
    for n, row in observed["levels"].items():
        for k, value in row.items():
            print(
                n,
                k,
                *(round(value[name], 6) for name in NAMES),
                value["prior_lower"],
                value["prior_higher"],
            )
    print("tests", flags)


if __name__ == "__main__":
    cli = argparse.ArgumentParser()
    cli.add_argument("which", choices=("dev", "check"))
    main(cli.parse_args().which)
