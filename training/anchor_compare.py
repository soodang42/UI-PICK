"""Predeclared comparison for calibrated discrete axes. Same metrics and safeguards."""

from training import anchor_field as field, anchor_decode as decode, anchor_review as first
from training.anchor_field import a
from training.anchor_train import np, torch, json, write, awake, digest, stop, threadpool_limits
from training.anchor_data import scene
import csv
from time import monotonic
import argparse

DEV = field.DEST / "evaluation.json"
FINAL = field.DEST / "held.json"


def signature():
    return dict(
        train=digest(field.TRAIN),
        inference=digest(decode.__file__),
        method=digest(__file__),
        gates=digest(first.__file__),
    )


def assessment_set():
    # This is a different study with a different fitted distribution.
    # The point/energy candidates' original locks remain in force.
    record = json.loads(DEV.read_bytes())
    if (
        not record["eligible"]
        or record["stamp"] != signature()
        or not all(all(first.decision(d).values()) for d in record["results"].values())
    ):
        raise ValueError("No passing development comparison")
    known = set()
    seen = set()
    mapping = a.seq.LOCAL / "ui_details.csv"
    if digest(mapping) != a.seq.METADATA:
        raise ValueError("Changed app index")
    with mapping.open(encoding="utf-8-sig", newline="") as f:
        identities = {r["UI Number"]: r["App Package Name"] for r in csv.DictReader(f)}
    output = []
    groups = {}
    for part, sha in a.SOURCES.items():
        path = a.archive.DIRECTORY / f"{part}.csv"
        stop()
        if digest(path) != sha:
            raise ValueError("Changed input")
        with path.open(encoding="utf-8-sig", newline="") as f:
            for sample in csv.DictReader(f):
                label = sample["screen_annotation"]
                target = a.archive.sample(label)
                if target is None:
                    continue
                key = tuple(round(t * 50) for t in target)
                if key in known:
                    continue
                known.add(key)
                app = identities[sample["screen_id"]]
                if part != "test":
                    seen.add(app)
                else:
                    if app in seen:
                        raise ValueError("Leaked app")
                    row = a.annotated(label, target)
                    if row is not None:
                        output.append((groups.setdefault(app, len(groups)), *row))
    return a.Batch(*map(np.asarray, zip(*output, strict=True)))


def compare(data, model, base, noisy):
    scores = {k: [] for k in first.METHODS}
    changed = {k: [] for k in first.METHODS}
    groups = []
    for j in range(first.REPEATS):
        x = data.draw(195733 + j, noisy)
        for ids, sketches, rows in a.boards(data, x, 51601 + j):
            stop()
            groups.extend(data.group[ids])
            for name in first.METHODS:
                if name == "original":
                    out = rows
                else:
                    if name == "network":
                        fields = [decode.probabilities(s, model) for s in sketches]
                    else:
                        points = np.array([base(s, name)[0] for s in sketches])
                        fields = field.label(torch.tensor(points)).tolist()
                    out = decode.use(sketches, rows, fields, scene._signature)
                    for n in range(1, len(out) + 1):
                        if n % 3 == 0 or n == len(out):

                            def read(v):
                                return decode.geometry.diversity(sketches[:n], v[:n], scene._signature)

                            if any(t < u for t, u in zip(read(out), read(rows), strict=True)):
                                raise ValueError("Changed variety")
                scores[name].append(first.metrics(out, data.y[ids]))
                changed[name].extend(
                    [[q != v, q[6] != v[6], q[7:] != v[7:]] for q, v in zip(out, rows, strict=True)]
                )
    groups = np.asarray(groups)
    if not np.all(np.bincount(groups) == first.REPEATS):
        raise ValueError("Missing observations")

    def group(z):
        v = np.zeros((groups.max() + 1, len(first.NAMES)))
        np.add.at(v, groups, np.concatenate(z) / first.REPEATS)
        return v

    table = {k: group(z) for k, z in scores.items()}
    n = len(table["network"])
    draw = np.random.default_rng(44911).integers(n, size=(5000, n))
    methods = {}
    for k, z in table.items():
        delta = z - table["network"]
        lo, hi = np.quantile(delta[draw].mean(1), [0.025, 0.975], axis=0)
        rates = np.mean(changed[k], 0).tolist()
        methods[k] = dict(
            mean=dict(zip(first.NAMES, z.mean(0).tolist(), strict=True)),
            reduction=dict(zip(first.NAMES, np.stack([delta.mean(0), lo, hi], 1).tolist(), strict=True)),
            changed=rates[0],
            titleChanges=rates[1],
            actionChanges=rates[2],
        )
    return dict(apps=n, screens=len(data.group), evaluated=len(groups), methods=methods)


def run(final):
    path = FINAL if final else DEV
    if path.exists():
        raise ValueError("Locked comparison")
    trained = json.loads(field.TRAIN.read_bytes())
    if trained["code"] != field.signature() or digest(field.WEIGHTS) != trained["weights"]:
        raise ValueError("Frozen predictions required")
    original = first.baseline(a.load("train"))
    model = json.loads(field.WEIGHTS.read_bytes())
    dataset = assessment_set() if final else a.load("valid")
    report = {}
    gates = {}
    for k, noisy in (("exact", False), ("noisy", True)):
        start = monotonic()
        report[k] = compare(dataset, model, original, noisy)
        gates[k] = first.decision(report[k])
        print(k, gates[k], report[k]["apps"], round(monotonic() - start, 1), flush=True)
        for label, z in report[k]["methods"].items():
            print(label, np.round(list(z["mean"].values())[:3], 6), round(z["changed"], 4), flush=True)
    write(
        dict(
            stamp=signature(),
            results=report,
            gates=gates,
            eligible=all(all(v.values()) for v in gates.values()),
        ),
        path,
    )


if __name__ == "__main__":
    cli = argparse.ArgumentParser()
    cli.add_argument("--confirm", action="store_true")
    with awake(True), threadpool_limits(limits=1):
        run(cli.parse_args().confirm)
