"""Same predicted counts, different geometric models. Use every proposal.

Development only. Reusing an existing development split makes this diagnostic
even if every gate passes. No final testing, weights export, or deployment.
"""

from training import lattice_sample as draw
from training.lattice_sample import (
    base,
    torch,
    np,
    data,
    digest,
    metrics,
    previous,
    group,
    policy,
    SEEDS,
    PART,
    TRIALS,
    fit,
    m,
    old,
    prev,
)
from threadpoolctl import threadpool_limits
import json

FILE = draw.OUT / "comparison.json"
PAIR = old.PAIR
METRICS = metrics.COLUMNS


def collect(kind, mode, scheme, plans, apps, weights):
    all_scores = []
    all_out = []
    for seed in SEEDS:
        data.stop()
        _, record = fit.read(kind, mode, seed, "cpu")
        weights[f"{kind}-{mode}-{seed}"] = record["sha"]
        stamp = draw.manifest(kind, mode, seed, scheme, record, plans)
        scores, pred = draw.read(draw.dest(kind, mode, seed, scheme), stamp, apps)
        all_scores.append(scores)
        all_out.append(pred)
    n = len(apps)
    table = np.stack(all_scores, axis=2).reshape(n, len(SEEDS) * TRIALS, -1)
    distances = {}
    if scheme in ("own", "fixed", "likely"):
        w = max(a.shape[2] for a in all_out)
        padded = [np.pad(a, ((0, 0), (0, 0), (0, w - a.shape[2]), (0, 0))) for a in all_out]
        out = np.stack(padded, 2).reshape(n, len(SEEDS) * TRIALS, w, 5)
        distances = old.distances(out)
        if scheme == "fixed" and not all(np.allclose(a[:, 2], 0) for a in distances.values()):
            raise ValueError("Geometry comparison changed roles")
    return table, distances


def gate(diff, div, row, fixed):
    # A gain that sacrifices alignment, repetition or separation is not
    # accepted. All deltas are per-app, not per example or best of nine.
    return dict(
        source=diff["nearest"]["areaIoUF1"][1] > 0,
        improvement=diff["flow"]["areaIoUF1"][1] > 0 and diff["flow"]["overlap50F1"][1] > 0,
        instructions=all(
            diff[k]["areaIoUF1"][1] > 0 for k in ("wrong-place", "blank", "sibling", "foreign")
        ),
        collisions=diff["flow"]["partial"][2] < 0.01 and diff["flow"]["duplicate"][2] < 0.01,
        repetition=row["duplicate"] < 0.05 and row["copyTrain"] < 0.01,
        distances=div["versusMean"]["minimumAreaDistance"][1] > 0 and div["ratio"] >= 0.85,
        constant=fixed["minimumAreaDistance"] >= 0.10 and fixed["exactPair"] <= 0.02,
    )


def run():
    if FILE.exists():
        raise ValueError("Analysis already recorded")
    device = base.select_device()
    torch.set_float32_matmul_precision("highest")
    plans, source, _, valid = draw.context(device)
    apps = source[2]
    baseline = json.loads(prev.HELD.read_bytes())
    if baseline["signature"] != old.source_lock():
        raise ValueError("Missing original comparison")
    weights = {}
    results = {}
    checks = {}
    pairs = {}
    blank, _ = collect("guides", "blank", "own", plans, apps, weights)
    simple, _ = collect("masked", "blank", "own", plans, apps, weights)
    for mode in ("whole", "short"):
        data.stop()
        coords = {}
        distances = {}
        for kind in m.KINDS:
            for scheme in draw.experiments(mode, kind):
                name = scheme if kind == "guides" else "mask-" + scheme
                coords[name], distances[name] = collect(kind, mode, scheme, plans, apps, weights)
        coords["blank"] = blank
        coords["mask-blank"] = simple
        coords["flow"], distances["flow"] = old.values(
            apps, PART, mode, "own", prev.context(PART, plans), baseline["weights"], valid
        )
        reference = group(apps, old.nearest(mode, source, device))
        for n in policy.SIZES:
            key = f"{mode}-{n}"

            def avg(v, mask=None):
                return group(apps, v[:, :n].mean(1), mask)

            main = avg(coords["own"])
            trials = {name: avg(values) for name, values in coords.items() if name != "sibling"}
            trials["nearest"] = reference
            diffs = {
                name: previous.differences(main, t, METRICS)
                for name, t in trials.items()
                if name != "own"
            }
            diffs["sibling"] = previous.differences(
                avg(coords["own"], valid), avg(coords["sibling"], valid), METRICS
            )
            if not np.allclose(main[:, 0], trials["flow"][:, 0]):
                raise ValueError("Different inventories from baseline")
            sets = {k: group(apps, z[n]) for k, z in distances.items() if z}
            values = {k: old.report(v, PAIR) for k, v in sets.items()}
            if not np.allclose(sets["fixed"][:, 2], 0):
                raise ValueError("Inventory variance")
            variation = dict(
                means=values,
                versusMean=previous.differences(sets["own"], sets["likely"], PAIR),
                versusFlow=previous.differences(sets["own"], sets["flow"], PAIR),
                ratio=values["own"]["meanAreaDistance"] / values["flow"]["meanAreaDistance"],
            )
            summary = {k: old.report(v) for k, v in trials.items()}
            results[key] = dict(absolute=summary, contrasts=diffs)
            pairs[key] = variation
            checks[key] = gate(diffs, variation, summary["own"], values["fixed"])
            print(
                key,
                "nearest / flow / masked / guided",
                np.round([summary[k]["areaIoUF1"] for k in ("nearest", "flow", "mask-own", "own")], 5),
                "checks",
                checks[key],
                flush=True,
            )
    doc = dict(
        groups=int(len(np.unique(apps))),
        rows=len(apps),
        sibling=int(valid.sum()),
        scores=results,
        sets=pairs,
        checks=checks,
        stamp=draw.signature(),
        review=digest(__file__),
        weights=weights,
        promising=all(all(r.values()) for r in checks.values()),
    )
    base.write(doc, FILE)


if __name__ == "__main__":
    with base.awake(True), threadpool_limits(limits=2):
        run()
