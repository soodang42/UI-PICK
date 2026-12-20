"""Audit repairs on new model draws. Nothing is displayed, edited or deployed."""

from training import refine_screen as ref, arrangement_quality as quality
from training.refine_screen import torch, np, fit, m, corpus
from training.arrangement_sample import ROOT, candidate, LIMIT
from training.sequence_audit import appraisal
import json


def load_examples(raw, split=1, structure="two"):
    candidates = []
    files = ((0, 0), (1, 0)) if structure == "two" else [(d, r) for d in (0, 1) for r in range(4)]
    first = None
    for kind, run in files:
        indices, tokens, positions = candidate(raw, split, bool(kind), run)
        if first is None:
            first = indices
        assert np.array_equal(first, indices)
        candidates.append([tokens[a:b] for a, b in zip(positions, positions[1:])])
    return first, candidates


def measurements(sets):
    # Recalculate on every alternative. No metric is used as a gradient here.
    values = []
    for group in sets:
        fit.check_stop()
        values.append(np.stack([quality.geometry(r)[1] for r in group]))
    return np.stack(values)


def propose(rows, flags, lengths, nets, mask):
    changes = []
    for ix, last in m.batches(80, lengths, None):
        batch = rows[ix, :last]
        plans = flags[ix]
        slots = torch.arange(len(ix), device=rows.device)
        valid = batch[:, :, 0] > 0
        z = [net.context(batch, plans) for net in nets]
        risks = torch.stack([net.risk(h).squeeze(-1) for net, h in zip(nets, z)]).mean(0)
        sel = risks.masked_fill(~valid, -torch.inf).argmax(1)
        risk = risks[slots, sel]
        original = batch[slots, sel, 1:]
        if mask:
            trial = batch.clone()
            trial[slots, sel, 1:] = ref.MASK
            z = [net.context(trial, plans) for net in nets]
        # Prototype chosen by ensemble mean categorical probability at each
        # coordinate. Only the chosen position changes, never the role.
        states = [h[slots, sel] for h in z]
        dims = []
        for d in range(4):
            logits = torch.stack([net.heads[d](h).softmax(-1) for net, h in zip(nets, states)]).mean(0)
            if d % 2:
                logits = logits.masked_fill(
                    torch.arange(ref.Q + 1, device=rows.device) <= dims[-1][:, None], -1.0
                )
            else:
                logits = logits[:, :-1]
            code = logits.argmax(1)
            dims.append(code)
            if d < 3:
                states = [s + net.given[d](code) for net, s in zip(nets, states)]
        update = batch.clone()
        generated = torch.stack(dims, dim=1)
        update[slots, sel, 1:] = generated
        new_risk = torch.stack([net.risk(net.context(update, plans)).squeeze(-1) for net in nets]).mean(
            0
        )
        delta = ((risks - new_risk) * valid).sum(1)
        changed = (original != generated).any(1)
        changes.append(
            (
                ix,
                sel.cpu().numpy(),
                generated.cpu().numpy(),
                risk.cpu().numpy(),
                delta.cpu().numpy(),
                changed.cpu().numpy(),
            )
        )
    next_rows = rows.cpu().numpy().copy()
    quality_scores = np.zeros((len(rows), 3))
    for ix, p, layout, risk, delta, change in changes:
        next_rows[ix, p, 1:] = layout
        quality_scores[ix] = np.stack([risk, delta, change], axis=1)
    return [row[:k] for row, k in zip(next_rows, lengths)], quality_scores


def padded(rows):
    a = np.zeros((len(rows), LIMIT, 5), np.int64)
    for j, r in enumerate(rows):
        a[j, : len(r)] = r
    return a


@torch.no_grad()
def run():
    dev = fit.fit.select_device()
    raw = corpus.read()
    ids, candidates = load_examples(raw)
    nets = [ref.read(ref.directory(128, 4, 40, seed), dev) for seed in fit.fit.SEEDS]
    initial = measurements(candidates)
    groups = raw[4][ids]
    flags = torch.as_tensor(raw[2][ids], device=dev, dtype=torch.float)
    report = {
        "screens": len(ids),
        "groups": len(set(groups)),
        "initial": initial.mean((0, 1)).round(6).tolist(),
    }
    for mask in (False, True):
        all_scores = []
        after = []
        for block in candidates:
            items = torch.as_tensor(padded(block), device=dev)
            lengths = np.array([len(r) for r in block])
            rows, scores = propose(items, flags, lengths, nets, mask)
            if any(not np.array_equal(a[:, 0], b[:, 0]) for a, b in zip(rows, block)):
                raise ValueError("Modified content inventory")
            all_scores.append(scores)
            after.append(rows)
        final = measurements(after)
        scores = np.stack(all_scores)
        accepted = (scores[:, :, 0] > 0) & (scores[:, :, 1] > 0) & (scores[:, :, 2] > 0)
        revised = np.where(accepted[..., None], final, initial)
        name = "masked" if mask else "visible"
        delta = (initial - revised).mean(axis=0)
        report[name] = dict(
            moves=int(accepted.sum()),
            allowed=int(accepted.size),
            unrestricted=final.mean((0, 1)).round(6).tolist(),
            conditional=revised.mean((0, 1)).round(6).tolist(),
            delta95=[appraisal(v, groups) for v in delta.T],
        )
    fit.fit.write(report, ROOT / "repair-3.json")
    print(json.dumps(report))


if __name__ == "__main__":
    with fit.fit.awake(True):
        run()
