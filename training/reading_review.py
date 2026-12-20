"""Same-budget comparison with held prompts and held text widths.

A passing run only certifies pre-generation hint variation. The visual
appeal of a particular generated app is not an output of this experiment.
"""

from training import reading_distance as data, reading_fit as fit
from training.reading_distance import np, sha256, json, atelier, study_prior, ROOT, OUT
from server import visible_components as visible, choice_energy as energy
from server import atelier_release as release
from server.design_learning import CURRENT
from itertools import combinations
from pathlib import Path
import argparse
import time

ARMS = ("current", "extra", "count", "scaled", "learned")
N = 3
FREEZE = OUT / "deck-plan-v1.json"
FINAL = OUT / "deck-check-v1.json"
SCORES = ("near", "mean", "type", "button", "tabs")


def digest(file):
    return sha256(Path(file).read_bytes()).hexdigest()


def plan():
    candidates = [
        Path(__file__),
        Path(data.__file__),
        Path(fit.__file__),
        Path(visible.__file__),
        fit.FILE,
        ROOT / "training/measure_ribbon.mjs",
        ROOT / "training/measure_type.mjs",
        ROOT / "src/composed/RibbonModel.ts",
        ROOT / "src/composed/Canvas.css",
        ROOT / "node_modules/pretendard/dist/web/variable/woff2/PretendardVariable.woff2",
    ]
    return dict(
        weights={p.name: digest(p) for p in candidates},
        source={
            p: digest(ROOT / "server" / (p + ".json"))
            for p in (
                "choice_energy",
                "study_prior",
                "atelier",
                "atelier_release",
                "structural_diversity",
            )
        },
        sizes=[3, 6, 9],
        arms=list(ARMS),
        repeats=N,
    )


def learn():
    metrics = fit.solve()
    if not metrics["passes"]:
        raise ValueError("Insufficient distance calibration")
    return tuple(tuple((i, w) for i, w in enumerate(row) if w > 0) for row in metrics["weights"])


def raw_distance(a, b, groups):
    feature = data.features(a, b)
    return sum(sum(feature[i] for i in indices) / len(indices) for indices in groups) / 3.0


def score(p):
    return energy.merit(p, atelier.likelihood)


def arms(topic, seed, weights):
    rows = study_prior.sample(seed)
    lighting = atelier.atelier_art.probabilities(topic[0]).get("light", {})
    base = atelier.select(rows, seed, lighting)
    options = visible.offers(rows, seed, lighting, atelier._sample)
    old = atelier._difference
    output = [base]

    def distance(a, b):
        return visible.measure(a, b, weights)

    for dist, extra in (
        (lambda a, b: 0.0, True),
        (lambda a, b: raw_distance(a, b, fit.CATEGORIES), False),
        (lambda a, b: raw_distance(a, b, fit.VISIBLE), False),
        (distance, False),
    ):
        alt = visible.select(rows, base, options, score, old, dist, merit_only=extra)
        # Verify projections and prior coverage independently of selection.
        for r, p, q in zip(rows, alt, base, strict=True):
            if visible.collapse(r, p) != data.marks(r, p):
                raise ValueError("Projection mismatch")
            if score(p) < score(q) - 1.0e-10 or visible.guard(p, r) < visible.guard(q, r) - 1.0e-10:
                raise ValueError("Existing score/room regression")
            if any(q[k] != p[k] for k in atelier._evidence(r)):
                raise ValueError("Changed conditioning")
        if not visible.retains(energy.coverage(alt, old), energy.coverage(base, old)):
            raise ValueError("Existing coverage regression")
        output.append(alt)
    # Check all prefixes 2..9 including non-default gallery sizes.
    if not visible.retains(
        visible.summary(rows, output[-1], distance), visible.summary(rows, base, distance)
    ):
        raise ValueError("New distance decreased")
    return rows, output


def scan(decks, pressure):
    # shape [products, repeats, arms, positions, metrics]
    summaries = []
    for prefix in (3, 6, 9):
        i, j = np.array(list(combinations(range(prefix), 2))).T
        z = data.distances(decks[..., i, :], decks[..., j, :])
        d = z.mean(-1)
        summaries.append(
            np.concatenate([d.min(-1, keepdims=True), d.mean(-1, keepdims=True), z.mean(-2)], axis=-1)
        )
    return np.stack(summaries, axis=3), pressure.mean(-2)


def quantiles(delta):
    rng = np.random.default_rng(53211)
    rows = delta[rng.integers(len(delta), size=(4000, len(delta)))]
    return np.quantile(rows.mean(1), [0.025, 0.975], axis=0).round(7)


def report(values, pressure, changed, gap):
    results = {}
    diffs = {}
    for j, arm in enumerate(ARMS):
        mean = values[:, j].mean(0).round(7)
        results[arm] = dict(
            metric=mean.tolist(),
            pressure=pressure[:, j].mean(0).round(7).tolist(),
            swap=int(changed[j]),
            gain=round(float(gap[j]), 6),
        )
        if arm != "learned":
            delta = values[:, -1] - values[:, j]
            overall = delta[:, :, :2].mean((1, 2))
            diffs[arm] = dict(
                gain=delta.mean(0).round(7).tolist(),
                limits=quantiles(delta).tolist(),
                average=round(float(overall.mean()), 7),
                band=quantiles(overall).tolist(),
            )
    # Prevent counting more draws as an improvement. Require a positive
    # aggregate advantage over each comparator and check every prefix size.
    passes = bool(
        all(row["band"][0] > 0 for row in diffs.values())
        and all(row[0] > 0 and row[1] > 0 for row in diffs["current"]["gain"])
        and np.all(pressure[:, -1].mean(0) <= pressure[:, 0].mean(0) + 0.001)
        and np.min(np.asarray(diffs["current"]["gain"])[:, 2:]) >= -0.002
    )
    return dict(n=len(values), results=results, gains=diffs, passes=passes)


def measure(which, weights):
    subjects = data.products(which)
    start = time.monotonic()
    units = []
    counts = np.zeros(len(ARMS), int)
    quality = np.zeros(len(ARMS))
    token = CURRENT.set(release.for_request(None))
    try:
        for i, topic in enumerate(subjects):
            for rep in range(N):
                data.check()
                seed = "projection comparison / " + which + str(rep) + " " + topic[0]
                rows, group = arms(topic, seed, weights)
                for j, items in enumerate(group):
                    for r, p, q in zip(rows, items, group[0], strict=True):
                        counts[j] += p != q
                        quality[j] += score(p) - score(q)
                        units.append((topic, data.surface(r, p)))
            if (i + 1) % 12 == 0:
                print(
                    "measured products",
                    i + 1,
                    len(subjects),
                    round(time.monotonic() - start, 1),
                    flush=True,
                )
    finally:
        CURRENT.reset(token)
    readings = []
    for width in data.WIDTHS[which]:
        grid, problem = data.measured(units, width)
        dims = (len(subjects), N, len(ARMS), 9, -1)
        readings.append(scan(grid.reshape(dims), problem.reshape(dims)))
        print("computed", len(grid), "width", width, flush=True)
    a, b = [np.stack(blocks).mean((0, 2)) for blocks in zip(*readings, strict=True)]
    check = report(a, b, counts, quality / (len(subjects) * N * 9))
    print(
        which,
        "passed",
        check["passes"],
        {k: v["band"] for k, v in check["gains"].items()},
        check["results"]["learned"]["swap"],
        flush=True,
    )
    return check


def run(mode):
    if FINAL.exists():
        raise ValueError("Already completed review")
    weights = learn()
    key = plan()
    if mode == "confirm":
        frozen = json.loads(FREEZE.read_bytes())
        if key != frozen["plan"] or not frozen["dev"]["passes"]:
            raise ValueError("Invalid precommit")
        payload = dict(plan=key, final=measure("check", weights), selection=digest(FREEZE))
        dest = FINAL
    else:
        if FREEZE.exists():
            raise ValueError("Already frozen")
        payload = dict(plan=key, dev=measure("dev", weights))
        if mode == "inspect":
            print(json.dumps(payload["dev"]["results"]), flush=True)
            return
        if not payload["dev"]["passes"]:
            raise ValueError("Development gate did not pass")
        dest = FREEZE
    with dest.open("x", encoding="utf8") as f:
        json.dump(payload, f, sort_keys=True, allow_nan=False)


if __name__ == "__main__":
    cli = argparse.ArgumentParser()
    cli.add_argument("mode", choices=("inspect", "freeze", "confirm"))
    with data.night.awake(True):
        run(cli.parse_args().mode)
