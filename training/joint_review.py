"""Read-only CPU summary of the completed synthetic compatibility study.

Use python -B -m training.joint_review [--json]. Only archived differences,
family codes and run metadata are read. No fitting or trial reconstruction.
Fold and family order can be checked, not the identity of individual pairs
within a family (the original format does not store those identifiers).
"""

import argparse
from functools import lru_cache
from itertools import combinations_with_replacement
import json
from math import factorial
from pathlib import Path

import numpy as np


ROOT = Path(__file__).resolve().parents[1] / ".local/night-1221/joint-choice-v1"
KINDS = ("all", "type", "buttons", "tabs", "layout")
FOLDS = tuple(range(8))
MODELS = ("shallow", "cross", "wide", "little", "additive")
PILOTS = ("sum", "affinity", "relation")
BASE = "baseline"
SEEDS = (139, 221, 653)
ORIGINAL = (769, 827, 1237)
EPOCHS = {"energy": (4, 8, 16, 32, 48, 72), "token": (2, 4, 8, 12, 18, 26), BASE: (36,)}
# Pinned output stamps for this study. Do not read the training matrices to
# reconstruct hashes. These are consistency checks, not independent provenance.
VERSIONS = {
    BASE: "59951481b48379536e501ed4a1d3ebe7ca41946ada0201d32fdfc712d32de9cc",
    "energy": "0284d37f70195765f113d756a413c97d059f6f20a45256c9df862cbac5690ba7",
    "token": "fd83859a346f49ea140d2afa494eca81639b030fb51857f474a6d5302cfc4148",
}
COUNTS = np.array(
    [
        [7327, 9050, 8897, 9083],
        [7383, 9280, 9649, 8843],
        [7452, 9826, 10395, 9174],
        [8100, 9265, 9230, 8807],
        [7892, 9358, 8139, 9155],
        [8338, 9231, 9327, 9043],
        [8832, 9637, 8443, 9026],
        [19125, 22681, 21330, 19880],
    ]
)


def inventory():
    """Require every full study run. Keep the smaller pilot on its own support."""
    expected = {}
    for fold in FOLDS:
        for seed in ORIGINAL:
            expected[ROOT / BASE / f"fold-{fold}-{seed}.npz"] = (BASE, fold, seed)
        for name in MODELS:
            for seed in SEEDS:
                expected[ROOT / f"held-{fold}-{name}-{seed}.npz"] = (name, fold, seed)
        for name in PILOTS:
            for seed in SEEDS:
                expected[ROOT / "token-pilot-v1" / f"{name}-{fold}-{seed}.npz"] = (name, fold, seed)
    files = {p for where in (ROOT, ROOT / BASE, ROOT / "token-pilot-v1") for p in where.glob("*.npz")}
    if files - expected.keys():
        raise ValueError("Unrecognized result file")
    runs = {expected[p]: p for p in files}
    for name, fold, seed in expected.values():
        if name in PILOTS and (fold not in (0, 7) or seed != SEEDS[0]):
            continue
        if (name, fold, seed) not in runs:
            raise ValueError(f"Missing required run {name}/{fold}/{seed}")
    return runs


def family(name):
    return BASE if name == BASE else "token" if name in PILOTS else "energy"


def read(path, mode, fold):
    n = int(COUNTS[fold].sum())
    steps = len(EPOCHS[mode])
    with np.load(path, allow_pickle=False) as f:
        if set(f.files) != {"version", "gaps", "seen", "kind"} or f["version"].item() != VERSIONS[mode]:
            raise ValueError(f"Incompatible experiment {path.name}")
        kind, seen, gaps = f["kind"], f["seen"], f["gaps"]
    if kind.dtype.kind not in "iu" or not np.array_equal(kind, np.repeat(np.arange(4), COUNTS[fold])):
        raise ValueError(f"Family order or pair count changed in {path.name}")
    if (
        seen.dtype.kind not in "iu"
        or seen.shape != ((steps,) if mode == "energy" else ())
        or np.any(seen <= 0)
        or np.any(np.diff(seen.reshape(-1)) <= 0)
    ):
        raise ValueError(f"Invalid training counts in {path.name}")
    if (
        gaps.shape != ((n,) if mode == BASE else (steps, n))
        or gaps.dtype.kind != "f"
        or not np.isfinite(gaps).all()
    ):
        raise ValueError(f"Invalid scores in {path.name}")
    return gaps.reshape(steps, n).astype(np.float64), seen


def hits(gaps):
    return (gaps > 1.0e-6) + 0.5 * (np.abs(gaps) <= 1.0e-6)


def statistics(gaps, fold):
    # Shape: seeds x epochs x pairs. As in context_fit, average the raw
    # member gaps before computing ensemble accuracy. Also report the mean
    # member accuracy so the marginal effect of ensembling remains visible.
    ensemble = gaps.mean(0)
    scores = np.stack([hits(ensemble), np.logaddexp(0.0, -ensemble), hits(gaps).mean(0)], -1)
    pieces = np.split(scores, COUNTS[fold].cumsum()[:-1], axis=1)
    return np.stack([x.mean(1) for x in [scores, *pieces]], axis=1)


def collect(runs):
    tables, totals, seen = {}, {}, {}
    for name in (BASE, *MODELS, *PILOTS):
        mode = family(name)
        rows = {}
        totals[name] = 0
        for (method, fold, seed), path in sorted(runs.items()):
            if method != name:
                continue
            gap, count = read(path, mode, fold)
            # The new models use a shared pair sampler per seed and fold.
            if not np.array_equal(seen.setdefault((mode, fold, seed), count), count):
                raise ValueError("Unmatched training draws")
            totals[name] += int(count.reshape(-1)[-1])
            rows.setdefault(fold, {})[seed] = gap
        seeds = sorted(next(iter(rows.values())))
        if any(sorted(r) != seeds for r in rows.values()):
            raise ValueError(f"Unbalanced seed coverage for {name}. Finish outstanding runs first.")
        folds = sorted(rows)
        values = np.stack([statistics(np.stack([rows[g][i] for i in seeds]), g) for g in folds])
        tables[name] = (folds, seeds, values)
    return tables, totals


@lru_cache(maxsize=1)
def bootstrap():
    """Enumerate all 8^8 paired fold draws via 6,435 multinomial counts."""
    n = len(FOLDS)
    counts = np.array([np.bincount(t, minlength=n) for t in combinations_with_replacement(FOLDS, n)])
    fac = np.array([factorial(i) for i in range(n + 1)])
    ways = factorial(n) // fac[counts].prod(1)
    if int(ways.sum()) != n**n:
        raise ArithmeticError("Incorrect bootstrap multiplicities")
    return counts, ways


def interval(delta):
    if delta.shape != (8,):
        raise ValueError("Intervals require the complete eight-fold study")
    counts, ways = bootstrap()
    draws = (counts * delta).mean(1)
    index = np.argsort(draws)
    cum = ways[index].cumsum()
    return draws[index[np.searchsorted(cum, np.array([0.025, 0.975]) * cum[-1])]].round(8).tolist()


def joint_band(tables):
    """Sensitivity to searching 5 architectures and 6 epochs on the same folds.

    One common, unstudentized absolute-error cutoff for all 30 accuracy
    contrasts. Keep paired draws aligned across every candidate. This check
    does not account for earlier design iterations or correlations from
    sharing training data across folds and is not a substitute for fresh data.
    """
    counts, ways = bootstrap()
    base = tables[BASE][2][:, 0, 0, 0]
    delta = np.column_stack([tables[m][2][:, :, 0, 0] for m in MODELS]) - base[:, None]
    mean = delta.mean(0)
    centered = delta - mean
    errors = np.einsum("ij,jk->ik", counts, centered) / len(FOLDS)
    peak = np.abs(errors).max(1)
    index = peak.argsort()
    cutoff = float(peak[index[np.searchsorted(ways[index].cumsum(), 0.95 * ways.sum())]])
    winner = int(mean.argmax())
    method, step = divmod(winner, len(EPOCHS["energy"]))
    return dict(
        contrasts=len(mean),
        method=MODELS[method],
        epoch=EPOCHS["energy"][step],
        radius95=round(cutoff, 8),
        lowerAboveZero=int((mean > cutoff).sum()),
        peakGain95=np.round([mean[winner] - cutoff, mean[winner] + cutoff], 8).tolist(),
    )


def summarize(name, table, baseline, training_pairs):
    folds, seeds, values = table
    reference = baseline[folds, 0]
    n = COUNTS[folds]
    counts = np.column_stack([n.sum(1), n])
    full = folds == list(FOLDS)
    trials = []
    for i, epoch in enumerate(EPOCHS[family(name)]):
        metrics = {}
        for j, key in enumerate(KINDS):
            a = values[:, i, j]
            diff = a - reference[:, j]
            rate, nll, single = a.mean(0)
            metrics[key] = dict(
                pairs=int(counts[:, j].sum()),
                accuracy=round(float(rate), 8),
                pooled=round(float(np.average(a[:, 0], weights=counts[:, j])), 8),
                memberAccuracy=round(float(single), 8),
                nll=round(float(nll), 8),
                baselineAccuracy=round(float(reference[:, j, 0].mean()), 8),
                baselineMemberAccuracy=round(float(reference[:, j, 2].mean()), 8),
                gain=round(float(diff[:, 0].mean()), 8),
                gain95=interval(diff[:, 0]) if full else None,
                wins=int((diff[:, 0] > 0).sum()),
                lossChange=round(float(diff[:, 1].mean()), 8),
                lossChange95=interval(diff[:, 1]) if full else None,
                foldAccuracy=a[:, 0].round(8).tolist(),
            )
        trials.append(dict(epoch=epoch, metrics=metrics))
    best = max(trials, key=lambda t: t["metrics"]["all"]["accuracy"])
    loss = min(trials, key=lambda t: t["metrics"]["all"]["nll"])
    return dict(
        folds=folds,
        seeds=seeds,
        trainingPairs=training_pairs,
        exploratoryPeak=best["epoch"],
        lowestLossEpoch=loss["epoch"],
        trials=trials,
    )


def review():
    runs = inventory()
    tables, totals = collect(runs)
    results = {
        name: summarize(name, item, tables[BASE][2], totals[name]) for name, item in tables.items()
    }
    return dict(
        files=len(runs),
        pairCounts=COUNTS.tolist(),
        kindOrder=list(KINDS[1:]),
        pairedComparisons=int(COUNTS.sum()),
        fitsByFamily=dict(
            energy=8 * len(MODELS) * len(SEEDS),
            baseline=8 * len(ORIGINAL),
            token=sum(k[0] in PILOTS for k in runs),
        ),
        results=results,
        jointAccuracySensitivity=joint_band(tables),
        interpretation=[
            "Synthetic within-product swaps, no human aesthetic ratings or rendered screens.",
            "Accuracy is mean across held folds. Pooled weights by comparisons, not independent examples.",
            "Mean seed gaps vs refit dense baseline without graph likelihood. Raw log loss is uncalibrated.",
            "Bootstrap units are paired folds. Shared training sets limit independence.",
            "Peaks chosen on these folds. Pointwise intervals do not adjust for selection.",
            "Joint sensitivity uses centered maximum absolute accuracy errors across the 30 energy settings.",
            "Token pilot on its own support, with fewer seeds. No eight-fold inference for partial runs.",
        ],
    )


def display(result):
    print(
        "files",
        result["files"],
        "runs",
        result["fitsByFamily"],
        "held swaps",
        result["pairedComparisons"],
    )
    print("joint accuracy sensitivity", result["jointAccuracySensitivity"])
    for name, item in result["results"].items():
        trials = item["trials"]
        peak = next(t for t in trials if t["epoch"] == item["exploratoryPeak"])
        scores = peak["metrics"]
        print(
            name, "folds", item["folds"], "seeds", item["seeds"], "training draws", item["trainingPairs"]
        )
        print(
            "  epoch=accuracy/nll",
            " ".join(
                f"{t['epoch']}={t['metrics']['all']['accuracy']:.5f}/{t['metrics']['all']['nll']:.5f}"
                for t in trials
            ),
        )
        main = scores["all"]
        print(
            "  exploratory peak",
            peak["epoch"],
            "pooled",
            main["pooled"],
            "mean member",
            main["memberAccuracy"],
            "delta loss",
            main["lossChange"],
            main["lossChange95"],
        )
        for key, s in scores.items():
            print(
                f"  {key:<8} n={s['pairs']} rate={s['accuracy']:.6f} baseline={s['baselineAccuracy']:.6f}"
                f" delta={s['gain']:+.6f} {s['gain95']} won={s['wins']}/{len(item['folds'])}"
            )
    for line in result["interpretation"]:
        print(line)


if __name__ == "__main__":
    cli = argparse.ArgumentParser()
    cli.add_argument("--json", action="store_true")
    args = cli.parse_args()
    out = review()
    if args.json:
        print(json.dumps(out, allow_nan=False, separators=(",", ":")))
    else:
        display(out)
