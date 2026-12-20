"""Compare full-set style sampling with and without constrained color learning.

Freeze all configurations and thresholds, then evaluate a single challenger.
The app-disjoint last cohort was previously used for *individual* controls,
not for choosing a joint predictor. Do not update from that evaluation.
"""

from training import bridge_display as display, bridge_review as audit
from training.bridge_review import MODES, SAMPLES, fit, m, base, np, torch, stop, json, sha256
from pathlib import Path
import argparse

DEV = m.OUT / "colors-dev.json"
FINAL = m.OUT / "colors-confirmed.json"


def configuration():
    return {
        **audit.signature(),
        **display.version(),
        "colors": sha256(Path(__file__).read_bytes()).hexdigest(),
    }


def models(device, chosen=None, pilot=False):
    modes = ("plain",) + display.MODES
    nets, weights = {}, {}
    for mode in modes:
        if chosen and mode not in ("plain", chosen[0]):
            continue
        for arch in m.ARCHS:
            if pilot and arch != "pooled":
                continue
            if chosen and arch not in ("pooled", chosen[1]):
                continue
            key = mode + "-" + arch
            if mode == "plain":
                nets[key], weights[key] = audit.model_list(arch, device, pilot)
            else:
                pairs = [
                    fit.load(display.config(mode, arch, s), device, display.version())
                    for s in base.SEEDS[: 1 if pilot else 3]
                ]
                nets[key] = [p for p, _ in pairs]
                weights[key] = [r["sha256"] for _, r in pairs]
    return nets, weights


def fill(batch, lock, noise, models, mode):
    encoded = batch if mode == "plain" else display.transform(batch, mode)
    z = audit.draws(models, encoded, lock, noise)
    if mode == "plain":
        return z
    return preserve(batch, lock, display.decode(z, mode))


def preserve(batch, lock, z):
    # Never transform locked values even by a quantization step.
    return torch.where(lock[:, None, :, None], batch[2][:, None], z) * batch[3][:, None, :, None]


def measure(nets, batch, rng):
    role, geom, style, valid = batch
    n, h = role.shape
    order = torch.rand(n, h, device=role.device, generator=rng)
    noise = torch.randn(n, SAMPLES, h, 10, device=role.device, generator=rng)
    results = {}
    for mode, frac in MODES.items():
        stop()
        lock = m.condition(valid, order, torch.full((n, 1), frac, device=role.device))
        hidden = valid & ~lock
        out = {}

        def score(z):
            if not torch.equal(z[:, 0][lock], style[lock]):
                raise ValueError("Moved anchor")
            return audit.diagnostic(z, style, hidden, valid)

        if frac:
            for name, values in audit.controls(batch, lock):
                out[name] = score(values)
        for name, models in nets.items():
            how, arch = name.split("-")
            draw = fill(batch, lock, noise, models, how)
            out[name] = score(draw)
            if how == "plain":
                projected = preserve(batch, lock, display.decode(draw, "projected"))
                out["projected-" + arch] = score(projected)
        results[mode] = out
    return results


def summarize(chunks, groups):
    idx = np.unique(groups)
    ids = np.random.default_rng(438).integers(0, len(idx), (4000, len(idx)))
    answer = {}
    for mod in MODES:
        data = {}
        for name in chunks[0][mod]:
            v = np.vstack([c[mod][name] for c in chunks])
            if len(v) != len(groups) or not np.isfinite(v).all():
                raise ValueError("Missing sources")
            data[name] = np.stack([v[groups == g].mean(0) for g in idx]).astype("d")
        means = {k: dict(zip(audit.SCORES, d.mean(0).tolist())) for k, d in data.items()}
        deltas = {}
        for name, x in data.items():
            if "-" not in name:
                continue
            method, arch = name.split("-")
            if method not in display.MODES:
                continue
            against = ["projected-" + arch, "plain-" + arch, "projected-pooled", method + "-pooled"]
            if mod != "blank":
                against.extend(["sameRole", "nearest"])
            comp = {}
            for other in set(against) - {name}:
                diff = x - data[other]
                lower, upper = np.quantile(diff[ids].mean(1), [0.025, 0.975], axis=0)
                comp[other] = dict(zip(audit.SCORES, np.stack([lower, upper], 1).tolist()))
            deltas[name] = comp
        answer[mod] = dict(mean=means, difference=deltas)
    return answer


def gates(s, name):
    mode, arch = name.split("-")
    one = s["one"]["difference"][name]
    refs = ["sameRole", "nearest", "projected-pooled"]
    if arch != "pooled":
        refs.append(mode + "-pooled")
    # Better joint prediction than the simpler models. A physical constraint
    # alone is not sufficient. Preserve spread relative to the direct flow.
    return dict(
        joint=all(one[b][k][1] < 0 for b in refs for k in ("energy", "relations")),
        bounded=all(s[t]["mean"][name]["outOfBounds"] < 0.0001 for t in MODES),
        contrast=all(s[t]["mean"][name]["lowContrast"] <= 0.01 for t in MODES),
        precision=all(
            s[t]["mean"][name]["energy"] <= s[t]["mean"]["projected-" + arch]["energy"] + 0.01
            for t in MODES
        ),
        dispersion=all(
            s[t]["mean"][name]["spread"] >= 0.85 * s[t]["mean"]["projected-" + arch]["spread"]
            for t in MODES
        ),
    )


@torch.inference_mode()
def main(args):
    pilot = args.mode == "pilot"
    final = args.mode == "confirm"
    device = base.select_device()
    torch.set_float32_matmul_precision("highest")
    record = configuration()
    if (final and FINAL.exists()) or (not pilot and not final and DEV.exists()):
        raise ValueError("Existing results")
    if final:
        dev = json.loads(DEV.read_bytes())
        if dev["signature"] != record or not dev["selected"]:
            raise ValueError("Check the development gate")
    chosen = dev["selected"].split("-") if final else None
    nets, weights = models(device, chosen, pilot)
    if final and any(dev["weights"][a] != v for a, v in weights.items()):
        raise ValueError("Weights changed")
    batch, groups = fit.dataset("final" if final else "dev", device)
    if final:
        for part in ("train", "dev"):
            if set(groups) & set(m.source.data(3176, part)[1][:, 1]):
                raise ValueError("Shared app")
    if pilot:
        groups = groups[:36]
        batch = tuple(b[: len(groups)] for b in batch)
    rng = torch.Generator(device=device).manual_seed(7163 if final else 4261)
    chunks = []
    for i, block in enumerate(fit.subsets(batch, torch.arange(len(groups), device=device), 12)):
        if i % 6 == 0:
            print("measuring", 12 * i, flush=True)
        chunks.append(measure(nets, block, rng))
    report = summarize(chunks, groups)
    status = {name: gates(report, name) for name in report["one"]["difference"]}
    candidates = [k for k, v in status.items() if all(v.values())]
    selected = (
        dev["selected"]
        if final
        else min(candidates, key=lambda k: report["one"]["mean"][k]["energy"], default=None)
    )
    for name, values in report["one"]["mean"].items():
        print(name, [round(x, 5) for x in values.values()], flush=True)
    print("selected", selected, "eligible", selected in candidates, flush=True)
    if not pilot:
        base.write(
            dict(
                signature=record,
                weights=weights,
                report=report,
                criteria=status,
                selected=selected,
                eligible=selected in candidates,
                groups=len(set(groups)),
                screens=len(groups),
                elements=int(batch[3].sum()),
            ),
            FINAL if final else DEV,
        )


if __name__ == "__main__":
    p = argparse.ArgumentParser()
    p.add_argument("mode", choices=("pilot", "freeze", "confirm"))
    with base.awake(True):
        main(p.parse_args())
