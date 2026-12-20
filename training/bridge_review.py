"""Conditional sample calibration on previously unobserved screens.

No best-of-N, no human preference claim. Predict whole blocks with none, one
or a quarter of components visible. Evaluate the joint ensemble including
both within-screen style coherence and diversity of valid-looking draws.
"""

from training import bridge_fit as fit
from training.bridge_fit import m, base, np, torch, stop, json, sha256
from training.role_layers import CONE, CHANNEL
from pathlib import Path
import argparse

PLAN = m.OUT / "dev-check.json"
FINAL = m.OUT / "confirmed.json"
MODES = {"blank": 0.0, "one": 0.001, "quarter": 0.25}
SAMPLES = 9
STEPS = 24
SETTINGS = dict(epochs=112, repeats=4)
SCORES = (
    "energy",
    "surface",
    "ink",
    "stroke",
    "relations",
    "paletteGap",
    "lowContrast",
    "outOfBounds",
    "spread",
)


def signature():
    return {
        **fit.version(),
        "review": sha256(Path(__file__).read_bytes()).hexdigest(),
        "draws": SAMPLES,
        "steps": STEPS,
        "settings": SETTINGS,
    }


def model_list(arch, device, pilot):
    loaded = [
        fit.load(fit.config(arch, s, **SETTINGS), device, fit.version())
        for s in base.SEEDS[: 1 if pilot else 3]
    ]
    return [x for x, _ in loaded], [info["sha256"] for _, info in loaded]


def diagnostic(z, actual, unknown, valid):
    """z shape (screen, sample, element, feature), normalized OKLab and log glyphs."""
    z, actual, unknown, valid = [x.float() for x in (z, actual, unknown, valid)]
    if not torch.isfinite(z).all():
        raise ValueError("Non-finite sample")
    n, k, h, d = z.shape
    count = unknown.sum(1)
    if count.min() < 1:
        raise ValueError("Needs hidden targets")
    labels = actual[:, None]

    def energy(y, reference, weights):
        diff = (y - reference) * weights[:, None, :, None].sqrt()
        flat = diff.flatten(2) / (weights.sum(1) * y.shape[-1]).sqrt()[:, None, None]
        # Empirical ensemble energy including diagonal terms, k held constant.
        first = torch.linalg.vector_norm(flat, dim=2).mean(1)
        second = torch.cdist(flat, flat).mean((1, 2))
        return first - 0.5 * second, second

    def distance(y, ref):
        return energy(y, ref, unknown)[0]

    whole, spread = energy(z, labels, unknown)
    surface = distance(z[:, :, :, :3], labels[:, :, :, :3])
    ink = distance(z[:, :, :, 3:6], labels[:, :, :, 3:6])
    stroke = distance(z[:, :, :, 6:], labels[:, :, :, 6:])
    # Contrast, gamut and palette relationships in the original color space.
    allz = torch.cat((z, labels), dim=1)
    raw = allz / torch.tensor(m.SCALE, device=z.device) + torch.tensor(m.CENTER, device=z.device)
    colors = raw[:, :, :, :6].reshape(n, k + 1, h, 2, 3)
    rgb = (colors @ torch.tensor(np.linalg.inv(CHANNEL).T, device=z.device)).pow(3)
    rgb = rgb @ torch.tensor(np.linalg.inv(CONE).T, device=z.device)

    def fraction(mask):
        return (mask.float() * unknown[:, None, :]).sum(2).mean(1) / count

    bounds = fraction(((rgb[:, :k] < -0.02) | (rgb[:, :k] > 1.02)).any(-1).any(-1))
    weak = fraction(abs(raw[:, :k, :, 0] - raw[:, :k, :, 3]) < 0.12)
    # All unordered pairs involving at least one hidden item. A duplicate-only
    # prediction gets large errors for real contrast between different roles.
    i, j = torch.triu_indices(h, h, 1, device=z.device)
    pair = (valid[:, i] * valid[:, j]) * (unknown[:, i] + unknown[:, j]).clamp(max=1)
    relation = (allz[:, :, i, :] - allz[:, :, j, :]).abs()
    relative = energy(relation[:, :k], relation[:, k:], pair)[0]
    pair_error = torch.linalg.vector_norm(colors[:, :, i] - colors[:, :, j], dim=-1).mean(-1)
    mean = (pair_error * pair[:, None]).sum(2) / pair.sum(1)[:, None]
    gap = (mean[:, :k].mean(1) - mean[:, k]).abs()
    return (
        torch.stack([whole, surface, ink, stroke, relative, gap, weak, bounds, spread], 1).cpu().numpy()
    )


def controls(data, locked):
    role, box, style, valid = data
    if not locked.any(-1).all():
        raise ValueError("No observation to copy")
    # Simple controls are forbidden from reading the true hidden fields.
    xy = box[:, :, :4].reshape(*role.shape, 2, 2).mean(-1)
    center = torch.cdist(xy, xy)
    height = abs(box[:, :, 5, None] - box[:, None, :, 5])
    diff = role[:, :, None] != role[:, None, :]
    for name, metric in [("nearest", center), ("sameRole", height + diff * 0.65 + center * 0.15)]:
        j = metric.masked_fill(~locked[:, None, :], 1e6).argmin(2)
        pred = torch.gather(style, 1, j[..., None].expand(-1, -1, style.shape[2]))
        ans = torch.where(locked[..., None], style, pred) * valid[..., None]
        yield name, ans[:, None].repeat(1, SAMPLES, 1, 1)


def draws(nets, data, lock, noise):
    role, geom, fields, valid = data

    def expand(batch):
        return tuple(torch.repeat_interleave(b, SAMPLES // len(nets), dim=0) for b in batch)

    batch = expand(data)
    jobs = []
    for net, e in zip(nets, noise.chunk(len(nets), 1), strict=True):
        (keep,) = expand([lock])
        y = m.draw(net, batch, keep, e.flatten(0, 1), steps=STEPS)
        if not torch.equal(y[keep], batch[2][keep]):
            raise ValueError("Moved a locked element")
        jobs.append(y.reshape(len(role), -1, *y.shape[1:]))
    return torch.cat(jobs, dim=1)


def run_batch(nets, batch, rng):
    role, geom, style, valid = batch
    n, h = role.shape
    order = torch.rand(n, h, device=role.device, generator=rng)
    noise = torch.randn(n, SAMPLES, h, 10, device=role.device, generator=rng)
    ans = {}
    for mode, frac in MODES.items():
        stop()
        lock = m.condition(valid, order, torch.full((n, 1), frac, device=role.device))
        rows = {}
        if frac:
            for name, z in controls(batch, lock):
                rows[name] = diagnostic(z, style, valid & ~lock, valid)
        for name, models in nets.items():
            z = draws(models, batch, lock, noise)
            rows[name] = diagnostic(z, style, valid & ~lock, valid)
        ans[mode] = rows
    return ans


def aggregate(chunks, groups):
    rng = np.random.default_rng(218)
    summary = {}
    index = np.unique(groups)
    bootstrap = rng.integers(0, len(index), size=(4000, len(index)))

    def ci(a, b):
        diff = a - b
        return np.percentile(diff[bootstrap].mean(1), [2.5, 97.5], axis=0).T.tolist()

    for mode in MODES:
        results = {}
        for name in chunks[0][mode]:
            data = np.vstack([c[mode][name] for c in chunks])
            if len(data) != len(groups) or not np.isfinite(data).all():
                raise ValueError("Broken coverage")
            results[name] = np.stack([data[groups == g].mean(0) for g in index]).astype(np.float64)
        mean = {k: dict(zip(SCORES, d.mean(0).tolist())) for k, d in results.items()}
        pairs = {
            a: {b: dict(zip(SCORES, ci(results[a], d))) for b, d in results.items() if a != b}
            for a in results
            if a in m.ARCHS and a != "pooled"
        }
        summary[mode] = {"average": mean, "differences": pairs}
    return summary


def gate(summary, arch):
    # Primary test is completing an entire screen with one frozen style.
    # Require evidence of predictive and relational gain over copy & pooling.
    s = summary["one"]
    d = s["differences"][arch]
    primary = all(
        d[b][k][1] < 0 for k in ("energy", "relations") for b in ("pooled", "nearest", "sameRole")
    )
    noanchors = (
        summary["blank"]["average"][arch]["energy"]
        <= summary["blank"]["average"]["pooled"]["energy"] + 0.01
    )
    quarter = (
        summary["quarter"]["average"][arch]["energy"]
        <= summary["quarter"]["average"]["pooled"]["energy"] + 0.01
    )
    return bool(primary and noanchors and quarter)


@torch.inference_mode()
def main(args):
    pilot = args.mode == "pilot"
    final = args.mode == "confirm"
    device = base.select_device()
    if (final and FINAL.exists()) or (not pilot and not final and PLAN.exists()):
        raise ValueError("Frozen run already exists")
    names = m.ARCHS[: args.archs] if pilot else m.ARCHS
    nets, weights = {}, {}
    for name in names:
        nets[name], weights[name] = model_list(name, device, pilot)
    config = dict(signature=signature(), weights=weights)
    if final:
        dev = json.loads(PLAN.read_bytes())
        if not dev["eligible"] or config != dev["configuration"]:
            raise ValueError("Not ready for the last comparison")
    batch, groups = fit.dataset("final" if final else "dev", device)
    if final:
        for part in ("train", "dev"):
            if set(groups) & set(m.source.data(3176, part)[1][:, 1]):
                raise ValueError("Shared source")
    if pilot:
        groups = groups[: args.limit]
        batch = tuple(b[: len(groups)] for b in batch)
    seed = 7163 if final else 4261
    rng = torch.Generator(device=device).manual_seed(seed)
    chunks = []
    for i, sub in enumerate(fit.subsets(batch, torch.arange(len(groups), device=device), 12)):
        if i % 8 == 0:
            print("measuring", i * 12, flush=True)
        chunks.append(run_batch(nets, sub, rng))
    scores = aggregate(chunks, groups)
    eligible = [a for a in names if a != "pooled" and gate(scores, a)]
    selected = (
        dev["selected"]
        if final
        else min(eligible, key=lambda a: scores["one"]["average"][a]["energy"], default=None)
    )
    for mode in MODES:
        for k, d in scores[mode]["average"].items():
            print(mode, k, [round(v, 5) for v in d.values()], flush=True)
    print("selection", selected, "passes", selected in eligible, flush=True)
    if not pilot:
        base.write(
            dict(
                configuration=config,
                scores=scores,
                selected=selected,
                eligible=selected in eligible,
                groups=len(set(groups)),
                screens=len(groups),
                elements=int(batch[3].sum()),
                seed=seed,
            ),
            FINAL if final else PLAN,
        )


if __name__ == "__main__":
    p = argparse.ArgumentParser()
    p.add_argument("mode", choices=("pilot", "freeze", "confirm"))
    p.add_argument("--archs", type=int, choices=(1, 2, 3), default=3)
    p.add_argument("--limit", type=int, default=48)
    with base.awake(True):
        main(p.parse_args())
