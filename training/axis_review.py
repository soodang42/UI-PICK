"""App-disjoint placement study with fixed safeguards and controls.

This is an additional comparison using a previously studied development split.
Only the combination fixed on training screens is the primary candidate.
No user screen production, renderer modifications or test partition access.
"""

from training import axis_train as fit, anchor_cooperate as both, anchor_review as prior
from training.axis_train import (
    stop,
    digest,
    write,
    a,
    torch,
    np,
    json,
    awake,
    threadpool_limits,
    inference,
)
from training.anchor_data import scene
from time import monotonic

DEV = fit.DIR / "dev.json"
LABELS = ("original", "median", "linear", "nearest", "neural", "single", "network")


def stamp():
    return dict(
        mixture=digest(fit.REPORT),
        check=digest(__file__),
        candidate=digest(both.__file__),
        discrete=digest(inference.decode.__file__),
        baseline=digest(prior.__file__),
    )


def validate(sketches, old, new):
    if len(old) != len(new) or any(r[:6] != p[:6] for r, p in zip(old, new, strict=True)):
        raise ValueError("Changed image or text origin")
    for end in range(1, len(old) + 1):
        if end % 3 == 0 or end == len(old):

            def compare(rows):
                return prior.portable.diversity(sketches[:end], rows[:end], scene._signature)

            if any(a < b for a, b in zip(compare(new), compare(old), strict=True)):
                raise ValueError("Reduced diversity")


def review(dataset, mixture, neural, base, perturbed):
    scores = {name: [] for name in LABELS}
    changed = {name: [] for name in LABELS}
    times = {name: [] for name in LABELS}
    groups = []
    for j in range(prior.REPEATS):
        stop()
        x = dataset.draw(195733 + j, perturbed)
        for ids, sketches, baseline in a.boards(dataset, x, 51601 + j):
            stop()
            groups.extend(dataset.group[ids])
            for name in LABELS:
                start = monotonic()
                if name == "original":
                    out = baseline
                else:
                    if name == "neural":
                        fields = [inference.decode.probabilities(s, neural) for s in sketches]
                    elif name in ("single", "network"):
                        fields = [inference.probabilities(s, mixture) for s in sketches]
                    else:
                        pts = np.asarray([base(s, name)[0] for s in sketches])
                        fields = fit.prior.label(torch.tensor(pts)).tolist()
                    decode = inference.decode.use if name == "single" else both.use
                    out = decode(sketches, baseline, fields, scene._signature)
                if len(out) == 9:
                    times[name].append(monotonic() - start)
                validate(sketches, baseline, out)
                scores[name].append(prior.metrics(out, dataset.y[ids]))
                changed[name].extend(
                    [[r != p, r[6] != p[6], r[7:] != p[7:]] for r, p in zip(baseline, out, strict=True)]
                )
        print("noisy", perturbed, "cycle", j + 1, "of", prior.REPEATS, flush=True)
    g = np.asarray(groups)
    if not np.all(np.bincount(g) == prior.REPEATS):
        raise ValueError("Evaluation mismatch")

    def combine(parts):
        out = np.zeros((g.max() + 1, len(prior.NAMES)))
        np.add.at(out, g, np.concatenate(parts) / prior.REPEATS)
        return out

    table = {k: combine(x) for k, x in scores.items()}
    n = len(table["original"])
    draws = np.random.default_rng(44911).integers(n, size=(5000, n))
    methods = {}
    for k, values in table.items():
        delta = values - table["network"]
        lo, hi = np.quantile(delta[draws].mean(1), [0.025, 0.975], axis=0)
        frac = np.mean(changed[k], 0)
        methods[k] = dict(
            mean=dict(zip(prior.NAMES, values.mean(0).tolist(), strict=True)),
            reduction=dict(zip(prior.NAMES, np.stack([delta.mean(0), lo, hi], 1).tolist(), strict=True)),
            changed=float(frac[0]),
            actions=float(frac[2]),
            titles=float(frac[1]),
            seconds=np.quantile(times[k], [0.5, 0.95]).tolist(),
        )
    return dict(apps=n, screens=len(dataset.group), evaluated=len(g), methods=methods)


def gate(stats):
    gates = prior.decision(stats)
    scores = stats["methods"]
    return dict(
        **gates,
        committee=scores["neural"]["reduction"]["total"][0] > 0,
        search=scores["single"]["reduction"]["total"][0] > 0,
    )


def run():
    stop()
    if DEV.exists():
        raise ValueError("Existing results")
    trained = json.loads(fit.REPORT.read_bytes())
    if trained["source"] != fit.signature() or trained["model"] != digest(fit.MODEL):
        raise ValueError("Training mismatch")
    torch.set_num_threads(1)
    base = prior.baseline(a.load("train"))
    data = a.load("valid")
    mixture = json.loads(fit.MODEL.read_bytes())
    neural = json.loads(fit.prior.WEIGHTS.read_bytes())
    scores = {}
    checks = {}
    for k, noisy in (("exact", False), ("noisy", True)):
        scores[k] = review(data, mixture, neural, base, noisy)
        checks[k] = gate(scores[k])
        for name, row in scores[k]["methods"].items():
            print(k, name, round(row["mean"]["total"], 7), round(row["changed"], 3), flush=True)
        print(k, checks[k], flush=True)
    stop()
    write(
        dict(
            stamp=stamp(),
            scores=scores,
            checks=checks,
            eligible=all(all(x.values()) for x in checks.values()),
        ),
        DEV,
    )


if __name__ == "__main__":
    with awake(True), threadpool_limits(limits=1):
        run()
