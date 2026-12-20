"""Freeze a count policy before predicting boxes. No screen in the score input.

A role set selected by a learned utility must beat a randomly sampled
conditional proposal AND a nearest-screen baseline, and retain variation
over repeated draws. A non-learned agreement policy is a separate control.
"""

from training import utility_fit as fit, brief_review as previous
from training.utility_fit import u, first, m, base, torch, np, json, Path, sha256, ROOT
from training.brief_review import ar, group, differences
from collections import defaultdict
from time import monotonic
import argparse

DECODERS = ("raw", "consensus", "score")
DEV = ROOT / "development.json"
FINAL = ROOT / "paired.json"
LABELS = previous.NAMES + ("variation",)
SEEDS = base.SEEDS


def digest(path):
    return sha256(Path(path).read_bytes()).hexdigest()


def signature():
    return dict(
        earlier=previous.signature(),
        review=digest(__file__),
        fit=fit.stamp(),
        initial=digest(previous.DEV),
        seeds=list(SEEDS),
    )


def load(device):
    check = json.loads(previous.DEV.read_bytes())
    if check["inputs"] != previous.signature():
        raise ValueError("Brief data changed")
    kind = check["chosen"]
    models = {}
    hashes = {}
    for mode in m.INPUTS:
        for seed in SEEDS:
            key = f"{mode}/{kind}/{seed}"
            model, d = first.read(mode, kind, seed, device)
            if check["weights"][key] != d["hash"]:
                raise ValueError("Wrong proposal model")
            judge, r = fit.read(mode, seed, device)
            hashes[key] = [d["hash"], r["hash"]]
            models[mode, seed] = (model, judge)
    return models, hashes


def seeds(n, j, device):
    random = torch.Generator(device=device).manual_seed(ar.seedset(j)[2])
    shape = (len(SEEDS), n, m.LABELS + 1)
    first_draw = torch.rand(shape, generator=random, device=device)
    extra = torch.rand((len(SEEDS), n, u.CANDIDATES - 1, m.LABELS + 1), generator=random, device=device)
    return torch.cat((first_draw[:, :, None], extra), dim=2)


def draw(proposer, judge, x, z):
    out = []
    for v, w in zip(x.split(128), z.split(128), strict=True):
        m.data.stop()
        out.append(u.best_three(proposer, judge, v, w))
    return torch.cat(out, dim=1)


def compare(ys, labels):
    # Variation only across seeds for the SAME prompt. Never pool alternate
    # summaries as though they described within-request differences.
    vals = torch.stack([m.metrics(y, labels) for y in ys]).mean(0)
    distances = []
    for i, z in enumerate(ys):
        for v in ys[:i]:
            distances.append(1 - u.agreement(z, v))
    return torch.cat([vals, torch.stack(distances).mean(0)[..., None]], -1).cpu().numpy()


def predictive(mode, control, inputs, epsilon, models):
    variants = [draw(*models[mode, s], inputs, epsilon[k]) for k, s in enumerate(SEEDS)]
    return torch.stack(variants)


def summaries(rows):
    return dict(zip(LABELS, rows.mean(0).tolist()))


def reject_overlap(apps, part):
    for other in ("train", "valid") if part == "test" else ("train",):
        if set(apps) & set(m.data.load(other)[2]):
            raise ValueError("Application leak")


def pin(part, mode, control, j):
    return ROOT / f"{part}-{mode}-{control}-{j}.npz"


def report(control, candidates):
    data = defaultdict(dict)
    for i, name in enumerate(DECODERS):
        data[name] = group(control, candidates[:, i, :])
    return data


def maintain(score, trial):
    # A high average at the cost of near-identical predictions is inadequate.
    return bool(
        score["variation"] >= 0.5 * trial["variation"] and score["sizeError"] < trial["sizeError"]
    )


@torch.inference_mode()
def run(part):
    start = monotonic()
    final = part == "test"
    dest = FINAL if final else DEV
    if dest.exists():
        raise ValueError("Frozen review")
    dev = json.loads(DEV.read_bytes()) if final else {}
    if final:
        # The spatial study must be frozen as well, before opening the repeat.
        from training import outline_review

        if not dev["eligible"] or signature() != dev["signature"] or not outline_review.ready():
            raise ValueError("No complete decision")
    device = base.select_device()
    torch.set_float32_matmul_precision("highest")
    models, weights = load(device)
    if final and weights != dev["weights"]:
        raise ValueError("Model changed")
    text, ids, apps, truth = first.inputs(part, device)
    reject_overlap(apps, part)
    tr, ti, _, labels = first.inputs("train", device)
    lens = ar.lengths(part, ids)
    scores = defaultdict(list)
    limited = defaultdict(list)
    stored = {}
    mask = []
    for j in range(ar.REPEATS):
        selection, valid, _ = previous.matched(ids, apps, lens, j)
        mask.append(valid)
        eps = seeds(len(ids), j, device)
        for mode in m.INPUTS:
            for ctrl, caption in selection.items():
                if mode == "blank" and ctrl != "own":
                    continue
                x = m.caption(text, caption, mode)
                if ctrl == "own" and mode != "blank":
                    nn = previous.neighbor(tr, ti, labels, x, mode, device)
                    scores[mode, "nn"].append(m.metrics(nn, truth).cpu().numpy())
                pred = predictive(mode, ctrl, x, eps, models)
                if pred.shape != (len(SEEDS), len(DECODERS), len(ids), m.LABELS):
                    raise ValueError("Missing screens")
                stat = compare(pred, truth)
                scores[mode, ctrl].append(stat)
                if ctrl in ("own", "sibling") and mode != "blank":
                    limited[mode, ctrl].append(np.where(valid[None, :, None], stat, 0))
                path = pin(part, mode, ctrl, j)
                with path.with_suffix(".tmp").open("wb") as f:
                    np.savez_compressed(f, ids=caption, apps=apps, y=pred.cpu().numpy().astype("u1"))
                path.with_suffix(".tmp").replace(path)
                stored[path.name] = digest(path)
            print(part, j, mode, round(monotonic() - start, 1), flush=True)
    groups = {
        k: report(apps, np.mean(v, 0).transpose(1, 0, 2))
        for k, v in scores.items()
        if k[1] not in ("nn", "sibling")
    }
    stats = {
        f"{mode}-{ctrl}": {key: summaries(z) for key, z in indexed.items()}
        for (mode, ctrl), indexed in groups.items()
    }
    valid_count = np.sum(mask, 0)
    good = valid_count > 0
    comp = {}
    eligible = {}
    for mode in ("whole", "short"):
        nn = group(apps, np.mean(scores[mode, "nn"], 0))
        stats[f"{mode}-nearest"] = dict(zip(previous.NAMES, nn.mean(0).tolist()))

        def neighbor(ctrl):
            return np.sum(limited[mode, ctrl], 0) / np.maximum(1, valid_count[None, :, None])

        own, sibling = neighbor("own"), neighbor("sibling")
        cond = groups[mode, "own"]
        for i, name in enumerate(DECODERS):
            key = mode + "-" + name
            z = cond[name]
            check = {
                "nearest": differences(z, nn),
                "consensus": differences(z, cond["consensus"], LABELS),
                "raw": differences(z, cond["raw"], LABELS),
                "blank": differences(z, groups["blank", "own"][name], LABELS),
                "foreign": differences(z, groups[mode, "foreign"][name], LABELS),
                "sibling": differences(group(apps, own[i], good), group(apps, sibling[i], good), LABELS),
            }
            comp[key] = check
            eligible[key] = all(
                check[a]["countF1"][1] > 0 for a in ("raw", "nearest", "blank", "foreign", "sibling")
            ) and maintain(summaries(z), summaries(cond["raw"]))
            print(key, np.round(z.mean(0)[[0, 1, 2, 8]], 5), eligible[key], flush=True)
    # Freeze ONE choice across both text conditions; do not pick per prompt.
    possible = [d for d in DECODERS if all(eligible[k + "-" + d] for k in ("short", "whole"))]
    chosen = (
        dev["choice"]
        if final
        else max(
            possible or ["raw"],
            key=lambda d: sum(stats[k + "-own"][d]["countF1"] for k in ("short", "whole")),
        )
    )
    success = chosen in possible
    print("policy", chosen, "passes", success, flush=True)
    base.write(
        dict(
            eligible=success,
            choice=chosen,
            criteria=eligible,
            n=len(apps),
            groups=len(set(apps)),
            sibling=int(good.sum()),
            summary=stats,
            comparisons=comp,
            weights=weights,
            signature=signature(),
            outputs=stored,
        ),
        dest,
    )


if __name__ == "__main__":
    p = argparse.ArgumentParser()
    p.add_argument("part", choices=("valid", "test"))
    with base.awake(True):
        run(p.parse_args().part)
