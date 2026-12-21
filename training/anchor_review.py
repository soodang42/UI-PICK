"""Compare unknown title width and action locations under existing deck constraints."""

from training import anchor_train as train
from training.anchor_train import a, np, portable, stop, digest, write, awake, json
from training.anchor_data import scene, SELECTED, CHECK
from threadpoolctl import threadpool_limits
from sklearn.linear_model import Ridge
from time import monotonic
import argparse

NAMES = ("total", "titleWidth", "action", "actionX", "actionY", "actionWidth")
REPEATS = 5
METHODS = ("original", "median", "linear", "nearest", "network")


def coords(batch):
    return np.array([portable.vector(row[:4], row[4:]) for row in batch])


def baseline(train_set):
    x = coords(train_set.x)
    y = train_set.y
    mean = x.mean(0)
    sd = x.std(0).clip(min=0.02)

    def standard(v):
        return np.clip((v - mean) / sd, -4, 4)

    bank = standard(x)
    linear = Ridge(alpha=100).fit(bank, y)
    median = np.median(y, axis=0)

    def alternative(sketch, kind):
        point = portable.vector(sketch.focus, sketch.typeBox)
        z = standard(point)
        if kind == "median":
            return [median]
        if kind == "nearest":
            nearest = np.square(bank - z).sum(-1).argmin()
            return [y[nearest]]
        if kind == "linear":
            return [linear.predict(z[None])[0].clip(0, 1)]
        raise ValueError("Unknown control")

    return alternative


def metrics(rows, target):
    pred = np.array(list(map(portable.observable, rows)))
    diff = abs(target - pred)
    return np.column_stack([diff.mean(1), diff[:, 0], diff[:, 1:].mean(1), diff[:, 1:]])


def board_predictions(current, sketches, clouds):
    offers = [portable.options(r, s, c) for r, s, c in zip(current, sketches, clouds, strict=True)]
    picked = portable.shortlist(sketches, current, offers, scene._signature)
    for i in range(1, len(picked) + 1):
        if i % 3 == 0 or i == len(picked):
            prior = portable.diversity(sketches[:i], current[:i], scene._signature)
            after = portable.diversity(sketches[:i], picked[:i], scene._signature)
            if any(a < b for a, b in zip(after, prior, strict=True)):
                raise ValueError("Less varied")
    if any(row[:6] != ref[:6] for row, ref in zip(picked, current, strict=True)):
        raise ValueError("Changed picture or text origin")
    return picked


def compare(ds, reference, model, noisy):
    ids = []
    scores = {k: [] for k in METHODS}
    direct = {k: [] for k in METHODS}
    changes = {k: 0 for k in METHODS}
    for j in range(REPEATS):
        x = ds.draw(195733 + j, noisy)
        for group, sketches, current in a.boards(ds, x, 51601 + j):
            stop()
            ids.extend(ds.group[group])
            y = ds.y[group]
            for k in METHODS:
                if k == "original":
                    result = current
                    raw = np.array(list(map(portable.observable, current)))
                else:
                    if k == "network":
                        clouds = [portable.predict(s.focus, s.typeBox, model) for s in sketches]
                    else:
                        clouds = [reference(s, k) for s in sketches]
                    result = board_predictions(current, sketches, clouds)
                    raw = np.median(np.asarray(clouds), axis=1)
                direct[k].append(abs(raw - y))
                scores[k].append(metrics(result, y))
                changes[k] += sum(r != p for r, p in zip(result, current, strict=True))
    groups, inverse = np.unique(ids, return_inverse=True)
    n = len(groups)
    if n != len(np.unique(ds.group)) or np.any(np.bincount(inverse) != REPEATS):
        raise ValueError("Missing trials")

    def group_stats(parts):
        table = np.concatenate(parts)
        values = np.zeros((n, table.shape[1]))
        np.add.at(values, inverse, table / REPEATS)
        return values

    results = {k: group_stats(scores[k]) for k in METHODS}
    raw = {k: float(group_stats(direct[k]).mean()) for k in METHODS}
    rng = np.random.default_rng(44911)
    samples = rng.integers(n, size=(5000, n))
    report = {}
    for k, z in results.items():
        difference = z - results["network"]
        lo, hi = np.quantile(difference[samples].mean(1), [0.025, 0.975], axis=0)
        report[k] = dict(
            mean=dict(zip(NAMES, z.mean(0).tolist(), strict=True)),
            reduction=dict(zip(NAMES, np.stack([difference.mean(0), lo, hi], 1).tolist(), strict=True)),
            changed=changes[k] / len(ids),
        )
    return dict(apps=n, screens=len(ds.group), evaluated=len(ids), methods=report, unconstrained=raw)


def decision(stats):
    reference = stats["methods"]["original"]["reduction"]
    line = stats["methods"]["linear"]["reduction"]
    return dict(
        gain=reference["total"][0] >= 0.005 and reference["total"][1] > 0,
        title=reference["titleWidth"][0] >= 0,
        cta=reference["action"][1] > 0,
        conditional=stats["methods"]["median"]["reduction"]["total"][1] > 0,
        context=line["total"][0] > 0 and line["total"][1] > -0.002,
        retrieval=stats["methods"]["nearest"]["reduction"]["total"][0] > 0,
        coverage=stats["methods"]["network"]["changed"] >= 0.1,
    )


def run(confirm):
    output = CHECK if confirm else SELECTED
    if output.exists():
        raise ValueError("Study locked")
    trained = json.loads(train.OUTCOME.read_bytes())
    if trained["code"] != train.fingerprint() or trained["weights"] != digest(a.WEIGHTS):
        raise ValueError("Wrong training inputs")
    config = dict(fit=digest(train.OUTCOME), method=digest(__file__))
    if confirm:
        original = json.loads(SELECTED.read_bytes())
        if not original["eligible"] or original["signature"] != config:
            raise ValueError("No development candidate")
    corpus = a.load("train")
    model = json.loads(a.WEIGHTS.read_bytes())
    reference = baseline(corpus)
    part = "test" if confirm else "valid"
    panel = a.load(part)
    results = {}
    gates = {}
    for name, noisy in (("exact", False), ("noisy", True)):
        start = monotonic()
        results[name] = compare(panel, reference, model, noisy)
        gates[name] = decision(results[name])
        print(
            part,
            name,
            results[name]["screens"],
            results[name]["apps"],
            gates[name],
            round(monotonic() - start, 1),
            flush=True,
        )
        for k, z in results[name]["methods"].items():
            print(k, np.round(list(z["mean"].values())[:3], 5), round(z["changed"], 4), flush=True)
    write(
        dict(
            part=part,
            signature=config,
            results=results,
            gates=gates,
            eligible=all(all(g.values()) for g in gates.values()),
        ),
        output,
    )


if __name__ == "__main__":
    cli = argparse.ArgumentParser()
    cli.add_argument("--confirm", action="store_true")
    with awake(True), threadpool_limits(limits=1):
        run(cli.parse_args().confirm)
