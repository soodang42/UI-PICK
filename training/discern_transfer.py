"""Expert choice on unseen UIs using a frozen UI-specific encoder.

A second development study. The official held-out expert evaluation remains
closed unless the new method meets the cross-source and within-source gates.
"""

from training import interface_features as vf, discern_fit as m
from training.discern_data import np, LOCAL, PINS
from scipy.special import expit
from sklearn.model_selection import GroupKFold
from hashlib import sha256
import json
import argparse

FREEZE = LOCAL / "ui-expert-development.json"
REPORT = LOCAL / "ui-expert-held.json"
SLOT = LOCAL / "ui-expert-read.json"
REG = (1.0, 6.0, 36.0)
GROUPS = ("all", "phone", "sameMobile")


def inputs():
    index, cat, group, bucket, sig, hand, deep = m.corpus()
    blocks = [vf.read(k) for k in PINS]
    prompts = blocks[0]["prompts"]
    for block in blocks:
        if not np.allclose(prompts, block["prompts"], atol=1.0e-5):
            raise ValueError("Changed reference text")

    def collect(k):
        out = np.zeros((len(index), *blocks[0][k].shape[1:]))
        for row in blocks:
            out[[index[key] for key in row["key"]]] = row[k]
        return out

    whole, location, patch = [collect(k) for k in ("pooled", "location", "patches")]
    cues = 100.0 * whole @ (prompts[:, 0, None, :] - prompts[:, 1:, :]).mean(axis=0).T
    groups = [index, cat, group, bucket]
    train = m.pairset(*groups, "train")
    dev = m.pairset(*groups, "validation")
    return groups, train, dev, sig, (cues, whole, location, patch, hand, deep)


def feature_sets(images, ix):
    cues, whole, location, patch, hand, deep = images

    def normalized(z):
        z = z - z[ix].mean(axis=0)
        return z / np.linalg.norm(z, axis=1, keepdims=True).clip(1.0e-6)

    def mix(*items):
        return np.column_stack([normalized(z) * weight**0.5 for weight, z in items])

    def unit(z):
        return ((z - z[ix].mean(axis=0)) / z[ix].std(axis=0).clip(1.0e-5)).clip(-3, 3)

    texture = mix(*[(0.25, patch[:, i]) for i in range(4)])
    result = {
        "cue": unit(cues) / np.sqrt(cues.shape[1]),
        "concept": normalized(whole),
        "surface": texture,
        "joint": mix((0.25, whole), (0.15, location), (0.40, texture), (0.20, deep[:, 2])),
    }
    return result


def train_scores(images, cat, pairs, idx):
    left, right, w = [pairs[k][idx] for k in ("a", "b", "w")]
    choices = np.unique(np.r_[left, right])
    views = feature_sets(images, choices)
    source = (cat[:, None] == np.array(m.SOURCES)).astype(float)
    src = source[left] - source[right]
    target = 2 * pairs["y"][idx] - 1
    weights = np.sqrt(w)
    results = {}
    for name, z in views.items():
        # Source bias is a nuisance variable. It is omitted from inference.
        d = z[left] - z[right]
        gram = d @ d.T + 5 * src @ src.T
        val, vec = np.linalg.eigh(weights[:, None] * gram * weights[None, :])
        beta = weights[:, None] * (
            vec @ (((vec.T @ (target * weights))[:, None]) / (val[:, None].clip(0) + REG))
        )
        scores = z @ (d.T @ beta)
        for j in range(len(REG)):
            results[f"{name}.{j}"] = scores[:, j]
    # This reference uses the same fixed prompts for every screen.
    results["prior"] = images[0][:, 0] * 0.25
    return results


def learn_weights(images, cat, pairs):
    """Convex, shrunken nonnegative stacking on out-of-fold differences."""
    from scipy.optimize import minimize

    y = pairs["y"]
    splits = GroupKFold(5, shuffle=True, random_state=5523)
    features = None
    ix = np.arange(len(y))
    names = None
    for tr, va in splits.split(ix, groups=pairs["groups"]):
        predictions = train_scores(images, cat, pairs, tr)
        if names is None:
            names = tuple(predictions)
            features = np.zeros((len(y), len(names)))
        assert set(pairs["groups"][tr]).isdisjoint(pairs["groups"][va])
        for j, name in enumerate(names):
            scores = predictions[name]
            features[va, j] = scores[pairs["a"][va]] - scores[pairs["b"][va]]
    weights = np.zeros(len(y))
    for key, mask in m.bands(pairs).items():
        if key in GROUPS:
            weights[mask] += pairs["w"][mask] / pairs["w"][mask].sum() / len(GROUPS)

    def loss(b):
        z = features @ b
        rho = 0.003
        return (
            float(weights @ (np.logaddexp(z, 0) - y * z) + rho * (b @ b)),
            features.T @ ((expit(z) - y) * weights) + 2 * rho * b,
        )

    fit = minimize(loss, np.zeros(len(names)), bounds=[(0, 3)] * len(names), jac=True, method="L-BFGS-B")
    if not fit.success:
        raise ValueError("Stacking did not converge")
    coef = {k: round(float(c), 7) for k, c in zip(names, fit.x)}
    return coef


def select(images, cat, pairs, coef):
    candidates = train_scores(images, cat, pairs, np.arange(len(pairs["y"])))
    return sum(coef[n] * val * 0.5 for n, val in candidates.items()), candidates["prior"]


def passes(record):
    return all(record[k]["hit"] >= 0.55 and record[k]["loss"] < 0.25 for k in GROUPS)


def run(held=False):
    if held and REPORT.exists():
        print(REPORT.read_text(encoding="utf8"))
        return
    groups, train, dev, signature, images = inputs()
    if held:
        cfg = json.loads(FREEZE.read_bytes())
        if not cfg["eligible"] or cfg["signature"] != signature or m.EVIDENCE.exists():
            raise ValueError("Not eligible for single expert holdout")
        params = cfg["weights"]
    else:
        params = learn_weights(images, groups[1], train)
    z, base = select(images, groups[1], train, params)
    seal = sha256(z.round(7).astype("<f8").tobytes()).hexdigest()
    if held:
        if cfg["scores"] != seal:
            raise ValueError("Scores changed after freezing")
        with SLOT.open("x", encoding="utf8") as f:
            json.dump(dict(seal=seal, model=vf.WEIGHTS), f)
        pair = m.pairset(*groups, "test")
    else:
        pair = dev
    pred = m.apply(pair, z)
    ref = m.apply(pair, base)
    measures = m.score_rows(pair, pred)
    final = dict(
        signature=signature,
        scores=seal,
        train=train["counts"],
        held=pair["counts"],
        weights=params,
        prior=m.score_rows(pair, ref),
        learned=measures,
        eligible=passes(measures),
    )
    if held:
        final["overChance"] = {
            k: m.compare(pair, pred, np.full_like(pred, 0.5), mask)
            for k, mask in m.bands(pair).items()
            if k in GROUPS
        }
        final["verified"] = final["eligible"] and all(
            final["overChance"][k][metric][0] > 0 for k in GROUPS for metric in ("hit", "loss")
        )
    dest = REPORT if held else FREEZE
    if dest.exists() and json.loads(dest.read_bytes()) != final:
        raise ValueError("Do not overwrite existing records")
    dest.write_text(json.dumps(final, allow_nan=False), encoding="utf8")
    print(json.dumps({k: final[k] for k in ("weights", "learned", "eligible")}))


if __name__ == "__main__":
    cli = argparse.ArgumentParser()
    cli.add_argument("mode", choices=("development", "test"))
    run(cli.parse_args().mode == "test")
