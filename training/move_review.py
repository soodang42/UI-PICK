"""Choose an exposure action by held training sheet. No final test in this file."""

from training import move_fit as fit
from training.move_fit import data, core, base, torch, np, json, digest, ROOT, stop, FOLDS
from training.move_data import metric, art, framing
from threadpoolctl import threadpool_limits

CHOICE = ROOT / "selection.json"
DEV = ROOT / "development.json"


def aggregate(sample, positions):
    if positions.shape != sample.truth.shape[:2] or positions.dtype.kind not in "iu":
        raise ValueError("Invalid placement sequence")
    y = sample.truth.astype(float)
    v = sample.active
    if (positions < 0).any() or (positions >= y.shape[-1]).any() or not v.any():
        raise ValueError("Invalid placement")
    exposed = np.take_along_axis(y, positions[..., None], axis=-1)[..., 0]
    change = exposed - y[..., 0]

    def mean(a):
        return float(a[v].mean())

    return dict(
        images=int(v.sum()),
        panes=int(change[v].size),
        center=mean(y[..., 0]),
        mean=mean(exposed),
        objective=mean(change - 0.8 * np.maximum(-change - 0.035, 0)),
        gain=mean(change),
        better=mean(change > 0.001),
        worse=mean(change < -0.001),
        moved=mean(positions != 0),
        damaged=mean(change < -0.1),
        worst=float(change[v].min()),
        sheets={
            str(i): float(change[v & (sample.group == i)].mean())
            for i in np.unique(sample.group)
            if np.any(v & (sample.group == i))
        },
    )


def cv(b, sig, mode):
    all_pred = np.zeros((len(core.EPOCHS), *b.truth.shape, 3))
    seen = np.zeros(len(b.truth))
    for k in range(FOLDS):
        _, ids = fit.split(b, k)
        seen[ids] += 1
        outputs = []
        for seed in core.SEEDS:
            stop()
            fit.verify(k, mode, seed, sig)
            with np.load(fit.folder(k, mode, seed) / "held.npz", allow_pickle=False) as z:
                if not np.array_equal(z["ids"], ids):
                    raise RuntimeError("Wrong sheet")
                outputs.append(z["p"].reshape(len(core.EPOCHS), len(ids), *b.truth.shape[1:], 3))
        all_pred[:, ids] = np.mean(outputs, axis=0, dtype=float)
    if not np.all(seen == b.active) or not np.isfinite(all_pred).all():
        raise ValueError("Incomplete cross-validation")
    return all_pred


def allowed(row, control, sham):
    return (
        row["mode"] != "sham"
        and row["objective"] > max(control, sham)
        and row["damaged"] < 0.05
        and min(row["sheets"].values()) > -0.002
        and sum(q > 0 for q in row["sheets"].values()) >= 2
    )


def select(b, sig):
    train = art.load("train")
    matrix = metric.data("train", train)
    ref = metric.baselines(train)
    margins = framing.old.controls(train)
    controls = {k: aggregate(b, metric.outcomes(matrix, p, margins[k])[1]) for k, p in ref.items()}
    records = []
    for mode in core.MODES:
        raw = cv(b, sig, mode)
        for epoch, output in zip(core.EPOCHS, raw, strict=True):
            if mode == "adapt" and epoch <= core.WARM:
                continue
            for weight in (0.0,) if mode == "mean" else core.DAMPING:
                for margin in core.MARGINS:
                    action = core.position(output, weight, margin)
                    records.append(
                        dict(
                            mode=mode, epoch=epoch, damping=weight, margin=margin, **aggregate(b, action)
                        )
                    )
    control = max(0.0, max(r["objective"] for r in controls.values()))
    sham = max(r["objective"] for r in records if r["mode"] == "sham")
    usable = [r for r in records if allowed(r, control, sham)]
    best = max(usable, key=lambda r: r["objective"]) if usable else None
    return dict(
        controls=controls,
        rows=records,
        selected=best,
        margins=margins,
        source=sig,
        review=digest(__file__),
    )


@torch.inference_mode()
def predict(sample, models, stats, choice):
    x = fit.to_device(sample.features, stats, "cpu").flatten(0, 1)
    outputs = []
    for m in models:
        v = m(x)
        outputs.append(torch.cat((v[..., :2], v[..., 2:].sigmoid()), dim=-1).numpy())
    scores = np.mean(outputs, axis=0, dtype=float).reshape(*sample.truth.shape, 3)
    return core.position(scores, choice["damping"], choice["margin"])


def refit(a, b, sig, choice):
    batch = fit.set_data(a, b, FOLDS, base.select_device())
    mode = choice["mode"]
    members = []
    files = []
    for seed in core.SEEDS:
        fit.step(batch, FOLDS, mode, seed, sig)
        fit.verify(FOLDS, mode, seed, sig)
        m = core.Cost().cpu()
        p = fit.folder(FOLDS, mode, seed) / f"{choice['epoch']}.safetensors"
        m.load_state_dict(base.load_file(str(p)), strict=True)
        members.append(m.eval())
        files.append(digest(p))
    return members, files


def assess(batch, maps, mixing, params, choice):
    answers = framing.old.matched("dev", batch, metric.baselines(batch), choice["margins"])
    independent = []
    for tag in answers:
        matrix = metric.data("dev", batch, real=tag == "actual")
        samples = data.assemble(batch, maps, matrix)
        positions = predict(samples, mixing, params, choice["selected"])
        answers[tag]["fit"] = aggregate(samples, positions)
        if tag == "stress":
            for j in range(2):
                one = {**batch, "roi": batch["roi"][:, j : j + 1]}
                truth, _, valid = metric.data("dev", one)
                independent.append(
                    aggregate(data.Sample(samples.group, samples.features, truth, valid), positions)
                )
    flags = framing.old.decision(answers, False)
    flags["markings"] = all(m["gain"] >= 0 for m in independent)
    for title, p in (("previous", framing.initial.DECISION), ("relation", framing.DEV)):
        prior = json.loads(p.read_bytes())["review"]["metrics"]
        flags[title] = all(r["fit"]["gain"] >= prior[k]["fit"]["gain"] for k, r in answers.items())
    return dict(metrics=answers, individual=independent, criteria=flags, eligible=all(flags.values()))


def run():
    stop()
    torch.set_num_threads(2)
    a, b, stamp = data.development()
    sig = fit.source(stamp)
    if not CHOICE.exists():
        base.write(select(b, sig), CHOICE)
    pick = json.loads(CHOICE.read_bytes())
    if pick["source"] != sig or pick["review"] != digest(__file__):
        raise ValueError("Changed model or protocol")
    for mode in core.MODES:
        best = max((r for r in pick["rows"] if r["mode"] == mode), key=lambda q: q["objective"])
        print(
            mode,
            round(best["objective"], 7),
            round(best["gain"], 7),
            round(best["damaged"], 4),
            flush=True,
        )
    print("selected", pick["selected"], flush=True)
    if not pick["selected"] or DEV.exists():
        return
    members, weights = refit(a, b, sig, pick["selected"])
    _, frozen, prior = data.teacher()
    stop()
    batch = art.load("dev")
    maps = data.other_maps(batch, frozen, prior)
    result = assess(batch, maps, members, fit.normal(a.features), pick)
    result.update(weights=weights, locked=digest(CHOICE))
    stop()
    base.write(result, DEV)
    print("development", result["criteria"])
    for key, values in result["metrics"].items():
        print(key, values["fit"])


if __name__ == "__main__":
    with base.awake(True), threadpool_limits(limits=2):
        run()
