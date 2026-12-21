"""Lock a web critic on grouped out-of-fold estimates and check transfer once."""

from training import taste_fit as fit, taste_panel as panel
from training.taste_fit import data, ROOT, K, torch, np, base, core, digest, stop, json
from threadpoolctl import threadpool_limits

LOCK = ROOT / "choice.json"
DEV = ROOT / "development.json"
PANEL = ROOT / "expert.json"
MIX = (0.25, 0.50, 0.75, 1.0)


def signature(frame):
    return dict(learn=fit.stamp(frame), review=digest(__file__), expert=digest(panel.__file__))


def forecasts(batch, k, mode, source):
    readings = []
    for seed in core.SEEDS:
        fit.validate(k, mode, seed, source)
        with np.load(fit.folder(k, mode, seed) / "valid.npz", allow_pickle=False) as z:
            if not np.array_equal(z["held"], batch):
                raise RuntimeError("Wrong validation order")
            v = z["preds"]
            if v.shape != (len(core.TIMES), len(batch)) or not np.isfinite(v).all():
                raise ValueError("Incomplete forecasts")
            readings.append(v)
    return np.stack(readings).mean(0, dtype=float)


def crossfit(frame):
    z = {k: np.zeros((len(core.TIMES), data.N)) for k in core.MODES}
    old = np.zeros(data.N)
    visited = np.zeros(data.N)
    source = fit.stamp(frame)
    for k in range(K):
        stop()
        tr, va = data.split(frame.groups, k)
        visited[va] += 1
        old[va] = data.reference(frame, tr, va)
        for mode in core.MODES:
            z[mode][:, va] = forecasts(va, k, mode, source)
    if not np.all(visited == 1):
        raise ValueError("Missing or repeated validation screens")
    return z, old


def advances(candidate, baseline):
    return (
        all(candidate[k] > baseline[k] for k in ("rho", "accuracy"))
        and candidate["rmse"] < baseline["rmse"]
    )


def metric(f, ids, p):
    return data.evaluate(f.target[ids], p, f.groups[ids], f.source[ids])


def decide(f, z, old):
    ids = np.arange(data.N)
    origin = metric(f, ids, old)
    best = {}
    selected = None
    for mode, series in z.items():
        for i, epoch in enumerate(core.TIMES):
            stop()
            profile = {"mode": mode, "epoch": epoch}
            for w in MIX:
                value = metric(f, ids, old * (1 - w) + series[i] * w)
                row = {**profile, "weight": w, **value}
                if mode not in best or value["rmse"] < best[mode]["rmse"]:
                    best[mode] = row
                if mode == "sham" or not advances(value, origin):
                    continue
                if mode == "transfer" and any(
                    np.mean((z[mode][i] - f.target[ids]) ** 2)
                    >= np.mean((z[control][i] - f.target[ids]) ** 2)
                    for control in ("human", "sham")
                ):
                    continue
                if selected is None or value["rmse"] < selected["rmse"]:
                    selected = row
    return dict(baseline=origin, comparison=best, selection=selected)


def freeze(frame):
    if not LOCK.exists():
        info = decide(frame, *crossfit(frame))
        stop()
        base.write(dict(source=signature(frame), **info), LOCK)
    row = json.loads(LOCK.read_bytes())
    if row["source"] != signature(frame):
        raise RuntimeError("Invalid selection")
    for method, metrics in dict(prior=row["baseline"], **row["comparison"]).items():
        print(method, *(round(metrics[k], 6) for k in ("rmse", "rho", "accuracy", "same")), flush=True)
    print("frozen choice", row["selection"], flush=True)
    return row["selection"]


def refit(frame, choice):
    mode, epoch = choice["mode"], choice["epoch"]
    device = base.select_device()
    batch = fit.prepare(frame, K, device)
    for seed in core.SEEDS:
        fit.fit(batch, K, mode, seed, fit.stamp(frame))
    val = forecasts(batch.valid, K, mode, fit.stamp(frame))[core.TIMES.index(epoch)]
    y0 = data.reference(frame, batch.train, batch.valid)
    w = choice["weight"]
    old = metric(frame, batch.valid, y0)
    new = metric(frame, batch.valid, (1 - w) * y0 + w * val)
    return dict(
        locked=digest(LOCK),
        baseline=old,
        current=new,
        individual=metric(frame, batch.valid, val),
        passed=advances(new, old),
    )


def frozen_models(frame, choice):
    if not json.loads(DEV.read_bytes())["passed"]:
        raise RuntimeError("Development gate failed")
    items = []
    for seed in core.SEEDS:
        mode = choice["mode"]
        fit.validate(K, mode, seed, fit.stamp(frame))
        m = core.Critic(mode).cpu()
        source = fit.folder(K, mode, seed) / f"{choice['epoch']}.safetensors"
        m.load_state_dict(base.load_file(str(source)), strict=True)
        items.append(m.eval())
    return items


def scorer(frame, choice):
    members = frozen_models(frame, choice)
    tr, va = data.split(frame.groups, K)
    global_stats = data.standard(frame.hand[tr])
    local_stats = data.standard(frame.tiles[tr])
    scale = float(frame.target[tr].std())
    center = float(frame.target[tr].mean())

    @torch.inference_mode()
    def inference(global_view, local):
        g = torch.from_numpy(fit.normalize(global_view, global_stats))
        x = torch.from_numpy(fit.normalize(local, local_stats))
        return np.stack([m(g, x)[0].numpy() * scale + center for m in members]).mean(0, dtype=float)

    test = inference(frame.hand[va], frame.tiles[va])
    saved = forecasts(va, K, choice["mode"], fit.stamp(frame))[core.TIMES.index(choice["epoch"])]
    if not np.allclose(test, saved, atol=0.01, rtol=0.0):
        raise ValueError("CPU replay mismatch")

    def predict(rgb):
        from training.appearance_transfer import raw_features, published

        stop()
        g = raw_features(rgb)
        w = choice["weight"]
        return w * inference(g, data.pixels(rgb)) + (1 - w) * published(g)

    return predict


def expert_gate(report):
    return (
        report["visual"]["gain"] > 0
        and report["overall"]["gain"] >= 0
        and all(
            report[k]["candidate"]["accuracy"] >= report[k]["baseline"]["accuracy"]
            for k in ("visual", "overall")
        )
    )


def run():
    stop()
    f = data.collect()
    choice = freeze(f)
    if not choice:
        return
    if not DEV.exists():
        result = refit(f, choice)
        stop()
        base.write(result, DEV)
    report = json.loads(DEV.read_bytes())
    if report["locked"] != digest(LOCK):
        raise RuntimeError("Unmatched refit")
    print("development", report, flush=True)
    if not report["passed"]:
        return
    stop()
    if not PANEL.exists():
        published = panel.evaluate(scorer(f, choice))
        stop()
        base.write(dict(dev=digest(DEV), passed=expert_gate(published), report=published), PANEL)
    ext = json.loads(PANEL.read_bytes())
    if ext["dev"] != digest(DEV):
        raise RuntimeError("Unmatched expert study")
    for key in ("visual", "overall"):
        r = ext["report"][key]
        print(key, r["gain"], r["gain95"], r["wins"])
    print("eligible for published test", ext["passed"])


if __name__ == "__main__":
    with base.awake(True), threadpool_limits(limits=2):
        run()
