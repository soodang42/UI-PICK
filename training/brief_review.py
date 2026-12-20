"""App-paired controls for text-to-inventory research.

The original purpose benchmark was previously evaluated by another family
of models. Its final rows are a comparison population, not undisclosed data.
"""

from training import brief_fit as fit, purpose_sample as ar
from training.brief_fit import base, m, previous, data, OUT, sha256, Path, json, np, torch
from collections import defaultdict
import argparse

DEV = OUT / "review-dev.json"
FINAL = OUT / "review-repeat.json"
NAMES = ("countF1", "setF1", "sizeError", "L1", "total", "short", "over", "exact")


def signature():
    return {
        **{
            p.name: sha256(p.read_bytes()).hexdigest()
            for p in (
                Path(__file__),
                Path(ar.__file__),
                Path(previous.__file__),
                Path(data.__file__),
                data.ROWS / "train.npz",
                data.ROWS / "valid.npz",
            )
        },
        "training": fit.stamp(),
    }


def matched(ids, apps, lens, j):
    select, changed, seed = ar.seedset(j)
    own = previous.caption(ids, select)
    other = own[ar.controls(own, apps, lens, changed)]
    within = []
    valid = np.zeros(len(apps), bool)
    rng = np.random.default_rng(changed + 111)
    for i, key in enumerate(own):
        ok = (apps == apps[i]) & (own != key).all(1)
        if not ok.any():
            within.append(i)
            continue
        options = np.flatnonzero(ok)
        distance = abs(lens[own[options]] - lens[key]).sum(1)
        within.append(rng.choice(options[distance == distance.min()]))
        valid[i] = True
    return dict(own=own, foreign=other, sibling=own[within]), valid, seed


def predictions(net, raw, uniform):
    return torch.cat([net.sample(x, u) for x, u in zip(raw.split(192), uniform.split(192), strict=True)])


def neighbor(x, ids, y, query, mode, device):
    if mode == "blank":
        raise ValueError()
    # Use all distinct training descriptions as neighbors. An ambiguous
    # description votes by its first observed screen, never the test target.
    which = ids[:, :, int(mode == "short")]
    image = np.broadcast_to(np.arange(len(ids))[:, None], which.shape)
    u, idx = np.unique(which[which >= 0], return_index=True)
    candidates = x[u]
    rows = torch.tensor(image[which >= 0][idx], device=device)
    ans = []
    for batch in query.split(128):
        data.stop()
        ans.append(y[rows[(batch @ candidates.T).argmax(1)]])
    return torch.cat(ans)


def baseline(part, mode, source, device):
    # Validate the original input arrays, weights and full source hash.
    # Never fit or run a missing comparison here.
    values = []
    for seed in base.SEEDS:
        name = previous.location(mode, 192, 4, 30, seed).name
        if not (ar.OUT / f"{part}-{name}-own.npz").is_file():
            raise FileNotFoundError(name)
        results, _ = ar.trial(mode, seed, part, source, device)
        if results.shape != (len(source[2]), ar.REPEATS, len(ar.COLUMNS)):
            raise ValueError("Incomplete AR predictions")
        values.append(results[:, :, [0, 1, 4]].mean(1))
    return np.stack(values).mean(0)


def group(apps, z, mask=None):
    if mask is None:
        mask = np.ones(len(z), bool)
    return previous.aggregate(z[mask], apps[mask])


def differences(a, b, names=NAMES):
    if len(a) != len(b) or len(a) < 2:
        raise ValueError("Missing app groups")
    diff = a[:, : len(names)] - b[:, : len(names)]
    gen = np.random.default_rng(8233)
    boot = []
    for _ in range(20):
        i = gen.integers(0, len(diff), size=(200, len(diff)))
        boot.append(diff[i].mean(1))
    conf = np.percentile(np.vstack(boot), [2.5, 97.5], axis=0).T
    return {k: [float(mu), *pair.tolist()] for k, mu, pair in zip(names, diff.mean(0), conf)}


def load_models(part, device):
    nets, hashes = {}, {}
    for mode in m.INPUTS:
        for kind in m.KINDS:
            group = []
            for seed in base.SEEDS:
                net, doc = fit.read(mode, kind, seed, device)
                hashes[f"{mode}/{kind}/{seed}"] = doc["hash"]
                group.append(net)
            nets[mode, kind] = group
    return nets, hashes


@torch.inference_mode()
def run(part):
    final = part == "test"
    if (FINAL if final else DEV).exists():
        raise ValueError("Frozen results")
    dev = json.loads(DEV.read_bytes()) if final else {}
    if final and (not dev["eligible"] or dev["inputs"] != signature()):
        raise ValueError("Not eligible")
    device = base.select_device()
    torch.set_float32_matmul_precision("highest")
    nets, hashes = load_models(part, device)
    if final and hashes != dev["weights"]:
        raise ValueError("Model changed")
    x, ids, apps, y = fit.inputs(part, device)
    source = ar.inputs(part, device)
    if not np.array_equal(apps, source[2]) or not np.array_equal(ids, source[1]):
        raise ValueError("Mismatched input rows")
    if final and set(apps) & set(data.load("valid")[2]):
        raise ValueError("App overlap across validation and test")
    lens = source[5]
    a, b, g, c = fit.inputs("train", device)
    if set(g) & set(apps):
        raise ValueError("App overlap")
    scores = defaultdict(list)
    likelihood = defaultdict(list)
    relatives = defaultdict(list)
    for j in range(ar.REPEATS):
        data.stop()
        selected, valid, seed = matched(ids, apps, lens, j)
        print(part, j, "counterfactuals", int(valid.sum()), flush=True)
        # Paired random numbers across methods, independent streams per seed.
        random = torch.Generator(device=device).manual_seed(seed)
        u = torch.rand((len(base.SEEDS), len(y), m.LABELS + 1), generator=random, device=device)
        for si in range(len(base.SEEDS)):
            draw = c[(u[si, :, 0] * len(c)).long()]
            scores["reference"].append(m.metrics(draw, y).cpu().numpy())
        for mode in m.INPUTS:
            variants = {
                k: m.caption(x, v, mode) for k, v in selected.items() if mode != "blank" or k == "own"
            }
            if mode != "blank":
                nn = neighbor(a, b, c, variants["own"], mode, device)
                scores[f"{mode}-nearest"].append(m.metrics(nn, y).cpu().numpy())
            for kind in m.KINDS:
                key = f"{mode}-{kind}"
                for si, model in enumerate(nets[mode, kind]):
                    for control, text in variants.items():
                        z = predictions(model, text, u[si])
                        measure = m.metrics(z, y).cpu().numpy()
                        scores[f"{key}-{control}"].append(measure)
                        if control in ("sibling", "own") and mode != "blank":
                            relatives[f"{key}-{control}"].append(
                                np.where(valid[:, None], measure, np.nan)
                            )
                        if control == "own":
                            loss = torch.cat(
                                [model.loss(r, t) for r, t in zip(text.split(192), y.split(192))]
                            )
                            likelihood[key].append(-loss)
    summaries = {k: group(apps, np.mean(v, 0)) for k, v in scores.items() if not k.endswith("-sibling")}
    nll = {}
    for key, log in likelihood.items():
        loss = (
            -(
                torch.stack(log).reshape(ar.REPEATS, len(base.SEEDS), len(y)).logsumexp(1)
                - np.log(len(base.SEEDS))
            )
            .mean(0)
            .cpu()
            .numpy()
        )
        nll[key] = float(group(apps, loss[:, None]).mean())
    chosen = (
        dev["chosen"]
        if final
        else min(m.KINDS, key=lambda k: np.mean([nll[f"{mode}-{k}"] for mode in ("short", "whole")]))
    )
    differences_by_mode = {}
    for mode in ("short", "whole"):
        key = f"{mode}-{chosen}"
        orig = summaries[f"{key}-own"]
        contrasts = {}
        for label in ("reference", f"blank-{chosen}-own", f"{key}-foreign", f"{mode}-nearest"):
            contrasts[label] = differences(orig, summaries[label])
        prior = group(apps, baseline(part, mode, source, device))
        contrasts["previous"] = differences(orig, prior, NAMES[:3])
        own = np.array(relatives[f"{key}-own"])
        swaps = np.array(relatives[f"{key}-sibling"])
        have = np.isfinite(own[:, :, 0]).sum(0)
        ok = have > 0

        def mean(z):
            return group(apps, np.nansum(z, 0) / np.maximum(1, have[:, None]), ok)

        contrasts["sibling"] = differences(mean(own), mean(swaps))
        differences_by_mode[mode] = dict(
            contrast=contrasts,
            ar=prior.mean(0).tolist(),
            siblingScreens=int(ok.sum()),
            siblingApps=len(set(apps[ok])),
        )
        print(
            mode,
            chosen,
            np.round(orig.mean(0), 4),
            np.round(prior.mean(0), 4),
            {k: np.round(v["countF1"], 5).tolist() for k, v in contrasts.items()},
            flush=True,
        )
    eligible = all(
        differences_by_mode[name]["contrast"][ref]["countF1"][1] > 0
        for name in ("short", "whole")
        for ref in (f"blank-{chosen}-own", f"{name}-{chosen}-foreign", f"{name}-nearest")
    )
    record = dict(
        part=part,
        n=len(apps),
        groups=len(set(apps)),
        inputs=signature(),
        weights=hashes,
        nll=nll,
        chosen=chosen,
        comparisons=differences_by_mode,
        summary={k: dict(zip(NAMES, v.mean(0).tolist())) for k, v in summaries.items()},
        eligible=eligible,
    )
    print("eligible", eligible)
    base.write(record, FINAL if final else DEV)


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("part", choices=("valid", "test"))
    with base.awake(True):
        run(parser.parse_args().part)
