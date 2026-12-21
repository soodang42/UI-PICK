"""New hypothesis after the joint deck proposals failed on development.

Keep the fitted predictions frozen, including the linear and median controls.
Do not use the final partition in this experiment.
"""

from training import anchor_review as first, anchor_choices as choices
from training.anchor_review import a, scene, np, digest, write, awake, stop, json, portable, train
from threadpoolctl import threadpool_limits

REPORT = a.OUT / "separable.json"


def compare(panel, model, base, noisy):
    scores = {k: [] for k in first.METHODS}
    touched = {k: [] for k in first.METHODS}
    order = []
    for j in range(first.REPEATS):
        x = panel.draw(195733 + j, noisy)
        for ids, sketches, rows in a.boards(panel, x, 51601 + j):
            stop()
            order.extend(panel.group[ids])
            for name in first.METHODS:
                if name == "network":
                    cloud = [portable.predict(s.focus, s.typeBox, model) for s in sketches]
                elif name != "original":
                    cloud = [base(s, name) for s in sketches]
                if name == "original":
                    result = rows
                else:
                    result = choices.use(sketches, rows, cloud, scene._signature)
                scores[name].append(first.metrics(result, panel.y[ids]))
                touched[name].extend(
                    [[q != v, q[6] != v[6], q[7:] != v[7:]] for q, v in zip(rows, result, strict=True)]
                )
    order = np.array(order)
    if not np.all(np.bincount(order) == first.REPEATS):
        raise ValueError("Unbalanced samples")

    def group(z):
        t = np.zeros((order.max() + 1, len(first.NAMES)))
        np.add.at(t, order, np.concatenate(z) / first.REPEATS)
        return t

    table = {k: group(v) for k, v in scores.items()}
    n = len(table["network"])
    draw = np.random.default_rng(44911).integers(n, size=(5000, n))
    methods = {}
    for k, z in table.items():
        delta = z - table["network"]
        low, high = np.quantile(delta[draw].mean(1), [0.025, 0.975], axis=0)
        rates = np.mean(touched[k], 0).tolist()
        methods[k] = dict(
            mean=dict(zip(first.NAMES, z.mean(0).tolist(), strict=True)),
            reduction=dict(
                zip(first.NAMES, np.stack([delta.mean(0), low, high], 1).tolist(), strict=True)
            ),
            changed=rates[0],
            titleChanges=rates[1],
            actionChanges=rates[2],
        )
    return dict(apps=n, screens=len(panel.group), evaluated=len(order), methods=methods)


def signature():
    return dict(
        previous=digest(a.SELECTED), search=digest(choices.__file__), experiment=digest(__file__)
    )


def comparison(panel):
    fitted = json.loads(train.OUTCOME.read_bytes())
    prior = json.loads(a.SELECTED.read_bytes())
    if (
        fitted["weights"] != digest(a.WEIGHTS)
        or fitted["code"] != train.fingerprint()
        or prior["signature"] != {"fit": digest(train.OUTCOME), "method": digest(first.__file__)}
    ):
        raise ValueError("Reproduce the joint comparison first")
    model = json.loads(a.WEIGHTS.read_bytes())
    control = first.baseline(a.load("train"))
    results = {}
    gates = {}
    for name, noisy in (("exact", False), ("noisy", True)):
        results[name] = compare(panel, model, control, noisy)
        gates[name] = first.decision(results[name])
        print(name, gates[name], flush=True)
        for tag, record in results[name]["methods"].items():
            print(
                tag,
                np.round(list(record["mean"].values())[:3], 6),
                round(record["changed"], 5),
                flush=True,
            )
    return dict(
        signature=signature(),
        results=results,
        gates=gates,
        eligible=all(all(v.values()) for v in gates.values()),
    )


if __name__ == "__main__":
    with awake(True), threadpool_limits(limits=1):
        if REPORT.exists():
            raise ValueError("Development locked")
        write(comparison(a.load("valid")), REPORT)
