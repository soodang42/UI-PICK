"""One-thread evaluation on the development split only. No rendering or fitting.

Primary endpoint: buttons. A positive result requires paired error reductions
in angle and OKLab vs both fixed prior and photo cue, and an association test
against random linkage. The mixed cohort is secondary and shares applications.
"""

from training import chroma_fit as f
from training.chroma_fit import np, json, src, threadpool_limits


REVIEW = f.OUT / "review-v1.json"
METRICS = ("angle", "oklab", "loss", "within30")
TRIALS = 19_999


def verify(train, dev):
    if set(train["group"]) & set(dev["group"]):
        raise ValueError("Repeated application groups")
    tiles = [f.sha256(t.tobytes()).digest() for batch in (train, dev) for t in batch["rgb"]]
    if len(tiles) != len(set(tiles)):
        raise ValueError("Duplicated tile")


def load_model(study, channel, plan):
    filename = f.OUT / f"{study}-{channel}-v1.npz"
    if f.digest(filename) != plan["studies"][study][channel]["digest"]:
        raise ValueError("Unexpected model")
    with np.load(filename, allow_pickle=False) as z:
        if set(z.files) != {"palette", "origin", "intercept", "slopes"}:
            raise ValueError("Invalid estimator")
        return f.Ridge(**dict(z))


def scores(target, prediction):
    a, b = f.distance(target, prediction)
    return np.stack([a, b, a / 90 + b / 0.2, a <= 30], -1)


def matching(v):
    i = np.arange(len(v))
    return v[i, i]


def other_weights(group):
    # Each target sees every other group with equal weight.
    mask = group[:, None] != group
    if len(np.unique(group)) < 2:
        raise ValueError("Need at least two groups")
    w = mask * f.mass(group)
    return w / w.sum(1, keepdims=True)


def association(matrix, group):
    """Monte Carlo one-sided random-link test. Repeated groups disallow it."""
    n = len(group)
    if n != len(set(group)):
        return None
    rng = np.random.default_rng(519)
    random_links = rng.random((TRIALS, n)).argsort(axis=1)
    shuffled = matrix[np.arange(n), random_links].mean(1)
    observed = np.diag(matrix).mean()
    return float((1 + (shuffled <= observed + 1e-12).sum()) / (TRIALS + 1))


def groups_mean(v, group):
    return np.stack([v[group == g].mean(0) for g in np.unique(group)])


def stats(table, group):
    rows = {k: groups_mean(v, group) for k, v in table.items()}
    n = len(np.unique(group))
    draw = np.random.default_rng(813).integers(0, n, size=(10_000, n))
    result = {}
    for name, values in rows.items():
        means = dict(zip(METRICS, values.mean(0).tolist()))
        if name != "color":
            delta = rows["color"] - values
            lo, hi = np.quantile(delta[draw].mean(1), [0.025, 0.975], axis=0)
            means["colorMinusThis95"] = dict(zip(METRICS, np.column_stack([lo, hi]).tolist()))
        result[name] = means
    return result


def histogram(target):
    angle = np.degrees(np.arctan2(target[:, 2], target[:, 1])) % 360
    return np.histogram(angle, bins=np.arange(13) * 30)[0].tolist()


def shared(target, rgb):
    # Observational check only, never used for model selection or prediction.
    pixels = f.lab(rgb).reshape(len(rgb), -1, 3)
    return np.stack([((np.linalg.norm(pixels - c, axis=-1) <= 0.03).sum(1) >= 5) for c in target])


def diagnostics(train, current, table):
    x0, y0, g0 = train
    x, y, groups = current
    joint = shared(y, x)
    present = np.diag(joint)
    z = x.reshape(len(x), -1).astype(float) / 255
    a = x0.reshape(len(x0), -1).astype(float) / 255
    rms = np.array([np.sqrt(((a - t) ** 2).mean(1).min()) for t in z])
    r = f.distance(y, y0)[1].min(1)
    info = dict(
        train=len(y0), trainGroups=len(np.unique(g0)), dev=len(y), devGroups=len(np.unique(groups)),
        hueBinsTraining=histogram(y0), hueBinsDev=histogram(y),
        devNearTrainRGB=int((rms <= 0.02).sum()), minimumRGBDistance=float(rms.min()),
        devNearTrainTarget=int((r <= 0.01).sum()), targetInTile=int(present.sum()),
        targetInMismatchedRate=float(f.mass(groups) @ (joint * other_weights(groups)).sum(1)),
    )
    for key, mask in (("present", present), ("absent", ~present)):
        info[key] = dict(screens=int(mask.sum()))
        if mask.any():
            for name in ("prior", "photo", "color"):
                val = groups_mean(table[name][mask], groups[mask]).mean(0)
                info[key][name] = dict(zip(METRICS, val.tolist()))
    return info


def evaluate(train, dev, study, plan):
    original = f.sample(train, study)
    current = f.sample(dev, study)
    rgb, y, group = current
    desc, cue = f.describe(rgb)
    models = {k: load_model(study, k, plan) for k in f.CHANNELS}
    if not all(np.array_equal(net.palette, original[1]) for net in models.values()):
        raise ValueError("Changed training source")
    prior = models["color"].prior(len(rgb))
    choices = {k: net.predict(desc[k]) for k, net in models.items()}
    choices.update(prior=prior, photo=f.photo(cue, prior))
    losses = {k: scores(y, z) for k, z in choices.items()}
    table = {k: matching(v) for k, v in losses.items()}
    # Exact expected errors for an input-independent draw from train labels.
    table["chance"] = np.einsum("ijm,j->im", scores(y, original[1]), f.mass(original[2]))
    # Swapping inputs is equivalent to swapping the fixed model's predictions.
    # Average over all other groups instead of reporting one lucky permutation.
    wrong = other_weights(group)
    for k in ("color", "photo"):
        table[k + "Mismatched"] = np.einsum("ijm,ij->im", losses[k], wrong)
    report = stats(table, group)
    p = association(losses["color"][:, :, 2], group)
    supported = all(
        report[k]["colorMinusThis95"][m][1] < 0
        for k in ("prior", "photo") for m in ("angle", "oklab")
    ) and p is not None and p < 0.05
    return dict(summary=report, randomLinkP=p, meetsCriteria=supported,
                uniqueColorPredictions=len(np.unique(choices["color"], axis=0)),
                photoFallback=int((np.linalg.norm(cue[:, 1:], axis=1) < 0.035).sum()),
                diagnostics=diagnostics(original, current, table))


def main():
    src.check_stop()
    plan = json.loads(f.PLAN.read_bytes())
    if plan["signature"] != f.signature():
        raise ValueError("Training inputs changed")
    signature = dict(review=f.digest(__file__), plan=f.digest(f.PLAN), dev=f.digest(f.OUT / "dev.npz"))
    if REVIEW.exists():
        if json.loads(REVIEW.read_bytes())["signature"] != signature:
            raise ValueError("Existing review differs")
        print("Already evaluated")
        return
    train, dev = f.read("train"), f.read("dev")
    verify(train, dev)
    reports = {}
    for study in f.STUDIES:
        src.check_stop()
        result = evaluate(train, dev, study, plan)
        reports[study] = result
        print(study, "p", result["randomLinkP"], "passes", result["meetsCriteria"])
        for name, row in result["summary"].items():
            print(name, [round(row[k], 5) for k in METRICS])
    f.archive(REVIEW, dict(signature=signature, studies=reports))


if __name__ == "__main__":
    with threadpool_limits(1):
        main()
