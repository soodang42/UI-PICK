"""Compare ways of redrawing conflicts. App-level development evidence only."""

from training import lattice_revisit as repair, lattice_review as before
from training.lattice_revisit import (
    draw,
    fit,
    ranking,
    base,
    data,
    np,
    group,
    TRIALS,
    digest,
    json,
    ALL_METRICS,
    rhythm,
    metrics,
    SEEDS,
)
from training.lattice_sample import old, previous, policy, PART
from threadpoolctl import threadpool_limits

OUT = repair.OUT / "evaluation.json"
PLAIN = metrics.COLUMNS
EXTRA = rhythm.COLUMNS


def fixed_roles(layouts):
    # Validate integral roles for *all* nine draws rather than relying on
    # the minimum of floating point pair distances. Even one repeated pair
    # can make that minimum zero.
    if np.any(layouts[..., 0] != layouts[:, :1, :, 0]):
        raise ValueError("Different fixed plans")


def aggregate(rows, apps, do_pairs, fixed=False):
    z = np.stack([item[0] for item in rows], axis=2)
    values = z.reshape(len(apps), TRIALS * len(SEEDS), -1)
    if not do_pairs:
        return values, {}
    w = max(item[1].shape[2] for item in rows)
    padded = [np.pad(t, ((0, 0), (0, 0), (0, w - t.shape[2]), (0, 0))) for _, t in rows]
    layouts = np.stack(padded, 2).reshape(len(apps), len(SEEDS) * TRIALS, w, 5)
    if fixed:
        fixed_roles(layouts)
    distances = old.distances(layouts)
    return values, distances


def collect(mode, plans, source, weights):
    apps = source[2]
    scores = {}
    sets = {}
    for scheme in repair.schemes(mode):
        batches = {}
        for seed in SEEDS:
            data.stop()
            _, parent = fit.read("masked", mode, seed, "cpu")
            _, critic = ranking.read(parent, mode, seed, "cpu")
            weights[f"{mode}-{seed}"] = [parent["sha"], critic["sha"]]
            if scheme == "own":
                f = draw.dest("masked", mode, seed, "own")
                stamp = draw.manifest("masked", mode, seed, scheme, parent, plans)
                prev, raw = draw.read(f, stamp, apps)
                tracks = rhythm.evaluate(raw.reshape(-1, raw.shape[2], 5))
                extended = np.concatenate([prev, tracks.reshape(*prev.shape[:2], -1)], axis=2)
                batches.setdefault("original", []).append((extended, raw))
            for rule in repair.RULES if scheme == "own" else ("learned",):
                token = repair.token(mode, seed, scheme, rule, parent, critic, plans)
                f = repair.path(mode, seed, scheme, rule)
                k = scheme if rule == "learned" else rule
                batches.setdefault(k, []).append(repair.read(f, token, apps))
        for key, pack in batches.items():
            scores[key], sets[key] = aggregate(
                pack, apps, key in ("own", "likely", "fixed", "original"), fixed=key == "fixed"
            )
    for comparator in ("own", "likelihood"):
        # No substitutions of inventory or role. Neither decoder should
        # increase the partial overlap statistic in an individual layout.
        if not np.array_equal(scores["original"][:, :, :2], scores[comparator][:, :, :2]) or np.any(
            scores[comparator][:, :, 5] > scores["original"][:, :, 5] + 1e-8
        ):
            raise ValueError("Structural invariant failed")
    return scores, sets


def stability(summary):
    # Empty families are reported, never counted as evenly spaced triples.
    out = {}
    for d in ("vertical", "horizontal"):
        support = summary[d + "Present"]
        out[d] = {
            k: summary[d + k] / support if support > 0 else None
            for k in ("Even", "Irregular", "Overlap", "Exact")
        }
    return out


def run():
    if OUT.exists():
        raise ValueError("Locked report")
    previous_report = json.loads(before.FILE.read_bytes())
    if previous_report["stamp"] != draw.signature() or previous_report["review"] != digest(
        before.__file__
    ):
        raise ValueError("Changed experiments")
    device = base.select_device()
    plans, source, _, valid = draw.context(device)
    apps = source[2]
    weights = {}
    blank, _ = collect("blank", plans, source, weights)
    absolute = old.report(group(apps, rhythm.evaluate(source[3])), EXTRA)
    real = dict(average=absolute, conditional=stability(absolute))
    result = {}
    checks = {}
    for mode in ("whole", "short"):
        proposal, sets = collect(mode, plans, source, weights)
        proposal["blank"] = blank["own"]
        nearest = group(apps, old.nearest(mode, source, device))
        for size in policy.SIZES:
            data.stop()
            name = f"{mode}-{size}"

            def estimate(z, mask=None):
                return group(apps, z[:, :size].mean(1), mask)

            a = {k: estimate(z) for k, z in proposal.items() if k != "sibling"}
            main = a["own"]
            stats = {k: old.report(v, ALL_METRICS) for k, v in a.items()}
            diffs = {k: previous.differences(main, v, ALL_METRICS) for k, v in a.items() if k != "own"}
            diffs["sibling"] = previous.differences(
                estimate(proposal["own"], valid), estimate(proposal["sibling"], valid), PLAIN
            )
            diffs["nearest"] = previous.differences(main, nearest, PLAIN)
            pair = {k: group(apps, s[size]) for k, s in sets.items() if s}
            if not np.allclose(pair["fixed"][:, 2], 0, rtol=0, atol=1e-12):
                raise ValueError("Different fixed plans")
            means = {k: old.report(v, old.PAIR) for k, v in pair.items()}
            change = {
                k: previous.differences(pair["own"], v, old.PAIR) for k, v in pair.items() if k != "own"
            }
            stage = previous_report["sets"][name]["means"]["flow"]
            ratio = means["own"]["meanAreaDistance"] / stage["meanAreaDistance"]
            fixed = means["fixed"]
            held = stats["own"]
            tests = dict(
                reference=diffs["nearest"]["areaIoUF1"][1] > 0
                and diffs["nearest"]["overlap50F1"][1] > 0,
                position=diffs["original"]["areaIoUF1"][1] > -0.005,
                contribution=diffs["likelihood"]["areaIoUF1"][1] > 0,
                instructions=all(
                    diffs[k]["areaIoUF1"][1] > 0 for k in ("wrong-place", "blank", "sibling", "foreign")
                ),
                conflicts=held["duplicate"] < 0.01
                and held["partial"] < 0.025
                and held["copyTrain"] < 0.01,
                variety=change["likely"]["minimumAreaDistance"][1] > 0 and ratio >= 0.85,
                constant=fixed["minimumAreaDistance"] >= 0.10 and fixed["exactPair"] <= 0.02,
            )
            checks[name] = tests
            result[name] = dict(
                metrics=stats,
                changes=diffs,
                spread=means,
                pairs=change,
                ratio=ratio,
                conditional={k: stability(v) for k, v in stats.items()},
            )
            print(
                name,
                np.round([held[k] for k in ("areaIoUF1", "partial", "duplicate", "aligned")], 5),
                "spread",
                round(ratio, 4),
                "checks",
                tests,
                flush=True,
            )
    doc = dict(
        stamp=repair.signature(),
        review=digest(__file__),
        base=digest(before.FILE),
        screens=len(apps),
        groups=len(np.unique(apps)),
        weights=weights,
        proposal=result,
        real=real,
        checks=checks,
        promising=all(all(a.values()) for a in checks.values()),
    )
    base.write(doc, OUT)


if __name__ == "__main__":
    with base.awake(True), threadpool_limits(limits=2):
        run()
