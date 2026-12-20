"""Numeric-only audits of what the masked and autoregressive networks learned.

Never renders a home screen. Uses held-out development products for model
selection. The final test screen partition must stay closed until selection.
"""

from training import sequence_fit as fit
from training.sequence_fit import m, corpus, np, torch, OUT
from collections import Counter
from scipy.spatial.distance import jensenshannon
import argparse
import json


def paths(args):
    for method in fit.MODELS:
        for seed in fit.SEEDS[: args.seeds]:
            yield (
                method,
                fit.experiment(fit.parameters(method, args.width, args.layers), seed, args.epochs),
            )


def appraisal(metric, groups):
    """Cluster-paired bootstrap of means, never treating repeated elements as independent."""
    labels = np.unique(groups, return_inverse=True)[1]
    n = np.bincount(labels)
    vals = np.bincount(labels, weights=metric)
    rng = np.random.default_rng(61957)
    blocks = []
    for _ in range(20):
        draw = rng.integers(0, len(n), (100, len(n)))
        blocks.append(vals[draw].sum(axis=1) / n[draw].sum(axis=1))
    return np.quantile(np.concatenate(blocks), [0.025, 0.975]).round(6).tolist()


def validation(raw, args):
    readings = {k: [] for k in fit.MODELS}
    actions = {k: [] for k in fit.MODELS}
    t, o, c, split, g = raw
    ids = np.flatnonzero(split == 1)
    groups = g[ids]
    report = {}
    for name, folder in paths(args):
        with np.load(folder / "development.npz", allow_pickle=False) as z:
            assert np.array_equal(z["ids"], ids)
            readings[name].append(z["measured"])
            actions[name].append(z["without"])
    for name, rows in readings.items():
        mean = np.mean(rows, axis=0)
        avg = np.mean(actions[name], axis=0)
        no = avg[:, 0] + avg[:, 1] - mean[:, 0] - mean[:, 1]
        report[name] = dict(
            values=mean.mean(axis=0).round(6).tolist(),
            noActions=avg.mean(axis=0).round(6).tolist(),
            addedValue=appraisal(no, groups),
        )
    gain = np.mean(readings["sequence"], axis=0) - np.mean(readings["average"], axis=0)
    report["vsAverage"] = [appraisal(r, groups) for r in gain.T]
    print(json.dumps(report))
    return report


@torch.no_grad()
def out_of_context(net, data):
    """Per-element evaluation by first occurrence and position, without true x/y."""
    (x, y, a), lengths, ids = data
    categories = {
        "firstOccurrence": None,
        "repeat": None,
        "firstElement": None,
        "button": None,
        "image": None,
        "field": None,
    }
    family = {
        role: corpus.TYPES.index(typ)
        for role, typ in (("image", "IMAGE"), ("button", "BUTTON"), ("field", "TEXT_INPUT"))
    }
    # Keep a screen-wide set so the first role in a continuation window
    # does not get counted a second time.
    prior = np.zeros((len(ids), m.DIM), dtype=bool)
    history = {}
    labels = y[:, :, 0].cpu().numpy()
    for row, screen in enumerate(ids):
        seen = history.setdefault(screen, set())
        if seen:
            prior[row, sorted(seen)] = True
        seen.update(int(k) for k in labels[row] if k > 0)
    earlier = torch.as_tensor(prior, device=x.device)
    for ix, count in m.batches(120, lengths, None):
        target = y[ix, :count]
        truth = target[:, :, 0]
        state = net.context(x[ix, :count], a[ix])
        predicted = net.readout[0](state).argmax(-1)
        box = net.conditioned_boxes(state, truth.clamp_min(0))
        matched = m.overlaps(box, target[:, :, 1:])
        active = truth > 0
        previous = x[ix, :count, 0]
        has_before = ((truth[:, :, None] == previous[:, None, :]).tril()).any(-1)
        has_before |= earlier[ix].gather(1, truth.clamp_min(0))
        sample = {
            "firstOccurrence": active & ~has_before,
            "repeat": active & has_before,
            "firstElement": active & (previous == corpus.BLANK),
        }
        sample.update({role: truth == which for role, which in family.items()})
        for name, mask in sample.items():
            z = torch.stack(
                [
                    mask.sum(),
                    (mask * (predicted == truth)).sum(),
                    (mask * matched).sum(),
                    (mask * (matched >= 0.5)).sum(),
                ]
            )
            categories[name] = z if categories[name] is None else categories[name] + z
    rows = {}
    for name, a in categories.items():
        n, hit, iou, over = a.cpu().tolist()
        rows[name] = dict(
            n=int(n), kind=round(hit / n, 5), iou=round(iou / n, 5), over=round(over / n, 5)
        )
    return rows


def summarize(events):
    # Stop tokens and containers are excluded from the collision count. Pixel
    # intersections do not prove a visual error; nested elements are common.
    if len(events) == 0:
        return np.zeros(6)
    active = [(t, l, r, u, b) for t, l, r, u, b in events if t in (1, 2, 6, 7, 8, 9, 10)]
    partial = 0
    aligned = 0
    for i, (t, l, r, u, b) in enumerate(active):
        any_alignment = False
        for k, x, y, a, c in active[:i]:
            any_alignment = any_alignment or (l == x or r == y or u == a or b == c)
            area = min((y - x) * (c - a), (r - l) * (b - u))
            overlap = max(0, min(y, r) - max(x, l)) * max(0, min(c, b) - max(a, u))
            if area > 0 and 0.25 * area < overlap < 0.95 * area:
                partial += 1
        aligned += int(any_alignment)
    return np.array(
        [
            len(events),
            len({x[0] for x in events}),
            len(events) - len(set(events)),
            partial / max(1, len(active)),
            aligned / max(1, len(active) - 1),
            max(x[-1] for x in events),
        ]
    )


@torch.no_grad()
def sample(net, features, device, temperature, guard=96):
    """Sample latent sequences for statistics only. The evaluation guard marks
    censoring instead of treating an artificial stop as a predicted end."""
    active = torch.arange(len(features), device=device)
    outputs = torch.zeros((len(features), guard + 1, 5), device=device, dtype=torch.int64)
    outputs[:, 0, 0] = corpus.BLANK
    cond = torch.as_tensor(features, device=device, dtype=torch.float)
    for j in range(guard):
        if len(active) == 0:
            break
        context = outputs[active, m.window_start(j) : j + 1, :]
        z = net.context(context, cond[active])[:, -1, :]
        batch = []
        for k, layer in enumerate(net.readout):
            logits = layer(z) / temperature
            if k in (1, 3):
                logits[:, -1] = -torch.inf
            elif k in (2, 4):
                bound = torch.arange(logits.shape[1], device=device)
                logits = logits.masked_fill(bound <= batch[-1][:, None], -torch.inf)
            draw = torch.multinomial(logits.softmax(-1), num_samples=1).squeeze(-1)
            batch.append(draw)
            if k < 4:
                z = z + net.next[k](draw)
        out = torch.stack(batch, dim=-1)
        outputs[active, j + 1, :] = out
        active = active[out[:, 0] != 0]
    results = []
    for row in outputs[:, 1:, :].cpu().tolist():
        seq = []
        for token in row:
            if token[0] == 0:
                break
            seq.append(tuple(token))
        results.append(tuple(seq))
    return results, len(active)


def compare_real(rows, reference):
    groups = Counter(t[0] for row in rows for t in row)
    prev = Counter(t[0] for row in reference for t in row)

    def frequencies(d):
        return [d[j] for j in range(1, m.DIM)]

    stats = np.stack([summarize(r) for r in rows])
    return dict(
        n=len(rows),
        average=stats.mean(0).round(5).tolist(),
        quantileLengths=np.quantile(stats[:, 0], [0.05, 0.25, 0.5, 0.75, 0.95]).tolist(),
        typeDistance=round(float(jensenshannon(frequencies(groups), frequencies(prev), base=2.0)), 6),
        repeated=int((stats[:, 2] > 0).sum()),
        tooShort=int((stats[:, 0] < 3).sum()),
        unique=len(set(rows)),
        lengthAtLeastTen=int((stats[:, 0] >= 10).sum()),
    )


def audit(raw, dev, args):
    results = {}
    tokens, offsets, cond, split, g = raw
    train = np.flatnonzero(split == 0)
    validation = np.flatnonzero(split == 1)
    hold = m.dataset(raw, 1, dev)

    def record(i):
        return tuple(map(tuple, tokens[offsets[i] : offsets[i + 1] - 1].tolist()))

    trainset = {record(i) for i in train}
    chosen = np.random.default_rng(711).choice(validation, size=768, replace=False)
    reference = [record(i) for i in chosen]
    results["real"] = compare_real(reference, reference)
    for mode in fit.MODELS:
        if (corpus.LOCAL / "STOP").exists():
            return
        folder = fit.experiment(fit.parameters(mode, args.width, args.layers), fit.SEEDS[0], args.epochs)
        net, recorded = fit.load(folder, dev)
        stats = out_of_context(net, hold)
        torch.manual_seed(8108)
        sequences = []
        censored = 0
        for part in np.array_split(chosen, 4):
            items, more = sample(net, cond[part], dev, 1.0)
            censored += more
            sequences.extend(items)
        result = compare_real(sequences, reference)
        result.update(
            censored=censored,
            identical=sum(row in trainset for row in sequences),
            exactTen=sum(row in trainset and len(row) >= 10 for row in sequences),
            byRole=stats,
        )
        results[mode] = result
        print(
            mode,
            "numeric probe",
            result["average"],
            result["typeDistance"],
            result["censored"],
            "first",
            stats["firstOccurrence"],
            flush=True,
        )
    return results


if __name__ == "__main__":
    p = argparse.ArgumentParser()
    p.add_argument("--width", type=int, default=128)
    p.add_argument("--layers", type=int, default=4)
    p.add_argument("--epochs", type=int, default=24)
    p.add_argument("--seeds", type=int, choices=(1, 2, 3), default=1)
    p.add_argument("--latent", action="store_true")
    opt = p.parse_args()
    data = corpus.read()
    out = validation(data, opt)
    if opt.latent:
        out["structure"] = audit(data, fit.select_device(), opt)
    fit.write(
        out,
        OUT
        / f"study-{opt.width}-{opt.layers}-{opt.epochs}-{opt.seeds}{'-latent' if opt.latent else ''}.json",
    )
