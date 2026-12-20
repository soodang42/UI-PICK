"""Bidirectional learned proposals to repair an element's geometry.

The trainer sees only numerical annotation coordinates. The model is
permutation equivariant, uses no positional embeddings, and is not given the
answer about which items changed. Existing artwork and user data are untouched.
"""

from training import inventory_fit as fit
from training.inventory_fit import torch, nn, corpus, np, m, OUT
from training.sequence_fit import select_device, write
from torch.nn import functional as F
from safetensors.torch import load_file
from hashlib import sha256
import argparse
import time
import json

Q = corpus.QUANTA
MASK = Q + 1
FOLDER = OUT / "repair"
LIMIT = 96


def source(raw, which, device):
    t, o, flags, split, groups = raw
    lengths = np.diff(o) - 1
    ids = np.flatnonzero((split == which) & (lengths <= LIMIT))
    rows = np.zeros((len(ids), LIMIT, 5), np.int64)
    for j, i in enumerate(ids):
        rows[j, : lengths[i]] = t[o[i] : o[i + 1] - 1]
    return (
        torch.as_tensor(rows, device=device),
        torch.as_tensor(flags[ids], device=device, dtype=torch.float),
        lengths[ids],
        ids,
    )


class Exchange(nn.Module):
    def __init__(self, width, drop):
        super().__init__()
        self.pre = nn.LayerNorm(width)
        self.qkv = nn.Linear(width, 3 * width, bias=False)
        self.proj = nn.Linear(width, width)
        self.mlp = nn.Sequential(
            nn.LayerNorm(width),
            nn.Linear(width, width * 3),
            nn.GELU(),
            nn.Dropout(drop),
            nn.Linear(width * 3, width),
        )
        self.reg = nn.Dropout(drop)

    def forward(self, h, mask):
        n, s, d = h.shape
        q, k, v = self.qkv(self.pre(h)).view(n, s, 3, 4, -1).permute(2, 0, 3, 1, 4).unbind(0)
        a = F.scaled_dot_product_attention(q, k, v, attn_mask=mask)
        h = h + self.reg(self.proj(a.transpose(1, 2).reshape(n, s, d)))
        return h + self.reg(self.mlp(h))


class Reconstruction(nn.Module):
    def __init__(self, width=128, depth=4, drop=0.12):
        super().__init__()
        self.typecode = nn.Embedding(corpus.DIM, width)
        self.positions = nn.ModuleList(nn.Embedding(MASK + 1, width) for j in range(4))
        self.actions = nn.Linear(len(corpus.CONTROL), width, bias=False)
        self.inp = nn.Dropout(drop)
        self.exchange = nn.ModuleList(Exchange(width, drop) for _ in range(depth))
        self.norm = nn.LayerNorm(width)
        self.risk = nn.Linear(width, 1)
        self.given = nn.ModuleList(nn.Embedding(Q + 1, width) for j in range(3))
        self.heads = nn.ModuleList(
            nn.Sequential(
                nn.LayerNorm(width), nn.Linear(width, 2 * width), nn.GELU(), nn.Linear(width * 2, Q + 1)
            )
            for j in range(4)
        )
        for layer in self.modules():
            if isinstance(layer, nn.Embedding):
                nn.init.normal_(layer.weight, std=0.2)

    def context(self, rows, flags):
        h = self.typecode(rows[..., 0]) + self.actions(flags)[:, None]
        for j, embed in enumerate(self.positions):
            h = h + embed(rows[..., j + 1])
        h = self.inp(h)
        mask = (rows[..., 0] != 0)[:, None, None, :]
        for layer in self.exchange:
            h = layer(h, mask)
        return self.norm(h)

    def scores(self, h, target):
        values = []
        for j, head in enumerate(self.heads):
            values.append(head(h))
            if j < 3:
                h = h + self.given[j](target[..., j])
        return torch.stack(values, dim=-2)

    def propose(self, h, temperature=0.0):
        cols = []
        for j, head in enumerate(self.heads):
            logits = head(h)
            if j % 2:
                bound = torch.arange(Q + 1, device=h.device)
                logits = logits.masked_fill(bound <= cols[-1].unsqueeze(-1), -torch.inf)
            else:
                logits = logits[..., :-1]
            if temperature:
                shape = logits.shape
                draw = torch.multinomial((logits.reshape(-1, shape[-1]) / temperature).softmax(1), 1)
                value = draw.view(shape[:-1])
            else:
                value = logits.argmax(-1)
            cols.append(value)
            if j < 3:
                h = h + self.given[j](value)
        return torch.stack(cols, dim=-1)


def corrupt(rows, gen, style="mix"):
    """Synthetic negatives. Some masks and some valid but misplaced boxes."""
    n, s, _ = rows.shape
    device = rows.device

    def draw(*size):
        return torch.rand(*size, generator=gen, device=device)

    valid = rows[:, :, 0] > 0
    truth = rows[:, :, 1:]
    samples = valid.sum(1)
    frac = 0.06 + 0.35 * draw(n, 1)
    choose = draw(n, s) < frac
    at = (draw(n, 1) * samples[:, None]).long()
    choose.scatter_(1, at, True)
    choose &= valid
    kind = draw(n, s)
    if style == "mask":
        kind *= 0
    elif style == "move":
        kind.fill_(0.72)
    replacement = truth.clone()
    donor = (draw(n, s) * samples[:, None]).long()
    copied = truth.gather(1, donor[..., None].expand(-1, -1, 4))
    x, r, y, b = truth.unbind(-1)
    if style == "move":
        step = (1 + (draw(n, s, 2) * 4).floor()).long()
    else:
        step = (1 + (draw(n, s, 2) * 7).floor()).long()
    step = step * torch.where(draw(n, s, 2) > 0.5, 1, -1)
    u = (x + step[..., 0]).clamp_min(0).minimum(Q - (r - x))
    v = (y + step[..., 1]).clamp_min(0).minimum(Q - (b - y))
    shift = torch.stack([u, u + r - x, v, v + b - y], -1)
    replacement = torch.where((kind < 0.61)[..., None], MASK, shift)
    replacement = torch.where((kind > 0.88)[..., None], copied, replacement)
    output = torch.where(choose[..., None], replacement, truth)
    changed = (output != truth).any(-1) & valid
    return torch.cat([rows[:, :, :1], output], dim=-1), changed


def objective(net, rows, flags, gen):
    noisy, changed = corrupt(rows, gen)
    hidden = net.context(noisy, flags)
    valid = rows[:, :, 0] > 0
    control = noisy[:, :, 1] != MASK
    risk = F.binary_cross_entropy_with_logits(
        net.risk(hidden).squeeze(-1),
        changed.float(),
        reduction="none",
        pos_weight=hidden.new_tensor(5.0),
    )
    decision = (risk * valid * control).sum() / (valid * control).sum().clamp_min(1.0)
    logits = net.scores(hidden, rows[..., 1:])
    costs = F.cross_entropy(logits.view(-1, Q + 1), rows[..., 1:].reshape(-1), reduction="none")
    cost = costs.reshape(*changed.shape, 4).mean(-1)
    return (cost * changed).sum() / changed.sum().clamp_min(1.0) + 0.4 * decision


@torch.no_grad()
def validation(net, dataset):
    net.eval()
    x, flags, sizes, ids = dataset
    generator = torch.Generator(device=x.device).manual_seed(61905)
    scores = {}
    for style in ("mask", "move"):
        totals = []
        for ix, s in m.batches(128, sizes, None):
            rows = x[ix, :s]
            noisy, changed = corrupt(rows, generator, style)
            hidden = net.context(noisy, flags[ix])
            logits = net.scores(hidden, rows[..., 1:])
            raw = F.cross_entropy(logits.view(-1, Q + 1), rows[..., 1:].reshape(-1), reduction="none")
            ce = raw.view(*changed.shape, 4).mean(-1)
            risk = net.risk(hidden).squeeze(-1).masked_fill(rows[:, :, 0] == 0, -torch.inf)
            pick = risk.argmax(1, keepdim=True)
            proposal = net.propose(hidden)
            iou = m.overlaps(proposal, rows[..., 1:])
            before = m.overlaps(noisy[..., 1:], rows[..., 1:])
            pieces = [
                changed.sum(),
                (ce * changed).sum(),
                (iou * changed).sum(),
                (before * changed).sum(),
                (iou > 0.5).logical_and(changed).sum(),
                changed.gather(1, pick).sum(),
                changed.any(1).sum(),
            ]
            totals.append(torch.stack(pieces))
        n, loss, quality, initial, half, hit, denom = torch.stack(totals).sum(0).cpu().tolist()
        scores[style] = dict(
            n=int(n),
            loss=round(loss / n, 5),
            iou=round(quality / n, 5),
            before=round(initial / n, 5),
            half=round(half / n, 5),
            firstHit=round(hit / denom, 5),
        )
    return scores


def directory(width, depth, epochs, seed):
    return FOLDER / f"{width}-{depth}-{epochs}-{seed}"


def read(folder, device):
    info = json.loads((folder / "summary.json").read_bytes())
    if (
        info["source"] != fit.fit.signature()
        or info["weights"] != sha256((folder / "weights.safetensors").read_bytes()).hexdigest()
    ):
        raise ValueError("Unexpected weights")
    net = Reconstruction(**info["params"])
    net.load_state_dict(load_file(str(folder / "weights.safetensors")))
    return net.to(device).eval().requires_grad_(False)


def experiment(raw, dev, params, epochs, seed, train, valid):
    folder = directory(params["width"], params["depth"], epochs, seed)
    if (folder / "summary.json").exists():
        read(folder, dev)
        return
    folder.mkdir(exist_ok=True, parents=True)
    rng = np.random.default_rng(seed)
    torch.manual_seed(seed)
    noise = torch.Generator(device=dev).manual_seed(seed + 634)
    net = Reconstruction(**params).to(dev)
    opt = torch.optim.AdamW(net.parameters(), lr=0.0006, betas=(0.9, 0.985), weight_decay=0.025)
    rows, inputs, sizes, ids = train
    sched = torch.optim.lr_scheduler.OneCycleLR(
        opt, max_lr=0.0009, total_steps=epochs * ((len(rows) + 79) // 80), pct_start=0.1
    )
    best = float("inf")
    record = []
    for epoch in range(1, epochs + 1):
        timer = time.monotonic()
        net.train()
        for j, (batch, s) in enumerate(m.batches(80, sizes, rng)):
            if j % 20 == 0:
                fit.check_stop()
            x = rows[batch, :s]
            act = inputs[batch]
            act = act * (torch.rand_like(act) > 0.15)
            opt.zero_grad(set_to_none=True)
            loss = objective(net, x, act, noise)
            loss.backward()
            torch.nn.utils.clip_grad_norm_(net.parameters(), 1.0)
            opt.step()
            sched.step()
        metric = validation(net, valid)
        measured = sum(v["loss"] for v in metric.values())
        if not np.isfinite(measured):
            raise ValueError("Nonfinite error")
        if measured < best:
            best = measured
            winner = epoch
            stamp = fit.descriptor(net, folder / "weights.safetensors")
        record.append(metric)
        write(record, folder / "history.json")
        if epoch in (1, epochs) or not epoch % 5:
            print(
                folder.name,
                epoch,
                "mask",
                metric["mask"]["iou"],
                "shift",
                metric["move"]["iou"],
                "first",
                metric["move"]["firstHit"],
                round(time.monotonic() - timer, 1),
                "sec",
                flush=True,
            )
    write(
        dict(
            params=params,
            weights=stamp,
            source=fit.fit.signature(),
            epochs=epochs,
            seed=seed,
            chosen=winner,
            metrics=record[winner - 1],
        ),
        folder / "summary.json",
    )


if __name__ == "__main__":
    cli = argparse.ArgumentParser()
    cli.add_argument("--width", type=int, choices=(96, 128, 192), default=128)
    cli.add_argument("--depth", type=int, choices=(3, 4, 6), default=4)
    cli.add_argument("--epochs", type=int, choices=(20, 40, 60), default=40)
    cli.add_argument("--seeds", type=int, choices=(1, 2, 3), default=1)
    cmd = cli.parse_args()
    with fit.fit.awake(True):
        raw = corpus.read()
        dev = select_device()
        train = source(raw, 0, dev)
        valid = source(raw, 1, dev)
        for seed in fit.fit.SEEDS[: cmd.seeds]:
            experiment(raw, dev, dict(width=cmd.width, depth=cmd.depth), cmd.epochs, seed, train, valid)
