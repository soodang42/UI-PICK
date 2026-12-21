"""Learn to discriminate replacement locations in a partially drawn screen.

The candidate list is scored as a set. Neither the location of the true
candidate in the list nor a feature indicating its origin enters a score.
Use a separate model from the coordinate generator. No private project data.
"""

from training import lattice_model as geom
from training.lattice_model import torch, nn, F, base, brief, data, np, Q

SAMPLES = 16
D = 64
OUT = geom.ROOT / "duels-v1"


def relation(a, b):
    """Features for a candidate rectangle and every other visible neighbor."""
    x, y = torch.broadcast_tensors(a, b)
    cx = x[..., ::2] + x[..., 1::2]
    cy = y[..., ::2] + y[..., 1::2]
    size = x[..., 1::2] - x[..., ::2]
    other = y[..., 1::2] - y[..., ::2]
    width = x[..., 1::2].minimum(y[..., 1::2]) - x[..., ::2].maximum(y[..., ::2])
    shared = width.clamp_min(0).prod(-1, keepdim=True)
    area = size.prod(-1, keepdim=True)
    second = other.prod(-1, keepdim=True)
    iou = shared / (area + second - shared).clamp_min(1)
    smaller = shared / area.minimum(second).clamp_min(1)
    gap = torch.cat((x - y, (cx - cy) / 2, size - other, width), -1)
    # Ten measurements with linear and logarithmic resolution, plus
    # overlap, containment and absolute geometry. No slot index.
    return torch.cat(
        (x / Q, y / Q, gap / Q, gap.sign() * gap.abs().log1p() / 4, (gap == 0).float(), iou, smaller), -1
    )


class Scorer(nn.Module):
    def __init__(self):
        super().__init__()
        self.role = nn.Embedding(brief.LABELS + 1, 12)
        self.rel = nn.Sequential(nn.Linear(40 + 24, D), nn.GELU(), nn.Linear(D, D), nn.GELU())
        self.query = nn.Sequential(nn.Linear(12 + 4, D), nn.SiLU(), nn.Linear(D, D))
        self.word = nn.Sequential(
            nn.LayerNorm(brief.D), nn.Dropout(0.25), nn.Linear(brief.D, D), nn.SiLU()
        )
        self.weight = nn.Linear(D, 4)
        self.out = nn.Sequential(
            nn.LayerNorm(4 * D),
            nn.Linear(4 * D, 128),
            nn.SiLU(),
            nn.Linear(128, 48),
            nn.SiLU(),
            nn.Linear(48, 1),
        )

    def forward(self, caption, kind, roles, others, live, pool):
        # A hidden box cannot determine the score of another box.
        p = pool.float()
        context = others.float().masked_fill(~live[..., None], 0)
        d = relation(p[:, :, None], context[:, None])
        i = self.role(kind)
        j = self.role(roles.masked_fill(~live, 0))
        own = i[:, None, None].expand(*d.shape[:-1], -1)
        neighbors = j[:, None].expand(*d.shape[:-1], -1)
        z = self.rel(torch.cat([own, neighbors, d], -1))
        show = live[:, None, :, None]
        maximum = z.masked_fill(~show, -1.0e4).amax(2).masked_fill(~live.any(1)[:, None, None], 0)
        weights = self.weight(z).float().masked_fill(~show, -1.0e5).softmax(2)
        avg = (
            (z.unflatten(-1, (4, D // 4)) * weights.unsqueeze(-1) * show.unsqueeze(-1))
            .sum(2)
            .flatten(-2)
        )
        global_code = self.word(caption)[:, None].expand(-1, p.shape[1], -1)
        object_code = self.query(torch.cat([p / Q, i[:, None].expand(-1, p.shape[1], -1)], -1))
        return self.out(torch.cat([global_code, object_code, maximum, avg], -1)).squeeze(-1).float()


def hidden(net, words, counts, roles, ordinal, known, live, index):
    # Only the latent representation of one concealed slot is required
    # from a masked model. Do not condition on any of its true coordinates.
    if net.axes.copy or net.training:
        raise ValueError("Expected frozen independent-axis decoder")
    cond, start, available = net.state(counts, words, roles, ordinal)
    tokens = geom.components(known).masked_fill(~live[..., None], Q)
    z = torch.cat([net.coord[i](tokens[..., i]) for i in range(4)], -1)
    x = start + net.input(z) + cond[:, None]
    for block in net.blocks:
        x = block(x, cond, available)
    rid = torch.arange(len(x), device=x.device)
    return net.end(x[rid, index])


def propose(net, h, rng, n=SAMPLES, temp=1.0):
    v = h[:, None, :].expand(-1, n, -1)
    noise = torch.rand(len(h), n, 4, Q, device=h.device, generator=rng)
    noise = -(-noise.clamp(1.0e-7, 1.0 - 1.0e-7).log()).log()
    candidate, logp = net.axes(v, None, None, noise=noise, temp=temp)
    likelihood = logp.gather(-1, candidate[..., None]).squeeze(-1).sum(-1)
    return geom.inverse(candidate), likelihood


def unique(pool):
    # A frequently proposed box does not become a more important training
    # case through multiple copies. Called before cross entropy and metrics.
    packed = (pool.long() * torch.tensor([1, 49, 49**2, 49**3], device=pool.device)).sum(-1)
    return ~torch.tril(packed[:, :, None] == packed[:, None, :], diagonal=-1).any(-1)


def supervised(net, args, rng):
    counts, words, roles, ordinal, gold = args
    n, width = roles.shape
    device = roles.device
    rows = torch.arange(n, device=device)
    with torch.no_grad():
        draw = torch.rand(n, width, device=device, generator=rng)
        available = roles > 0
        idx = draw.masked_fill(~available, -1).argmax(1)
        kind = roles[rows, idx]
        live = available & (torch.arange(width, device=device) != idx[:, None])
        h = hidden(net, words, counts, roles, ordinal, gold, live, idx)
        candidates, lprob = propose(net, h, rng)
        # Ground truth is introduced only after the proposals have been
        # drawn. It is scored by exactly the same function as the rest.
        pool = torch.cat([gold[rows, idx, None].long(), candidates], 1)
        keep = unique(pool)
        return (words, kind, roles, gold, live, pool), keep, lprob


def objective(scores, valid):
    logits = scores.masked_fill(~valid, -1.0e5)
    return -F.log_softmax(logits, -1)[:, 0]


def quality(scores, valid):
    alternatives = valid[:, 1:]
    count = alternatives.sum(1)
    rank = (scores[:, :1] > scores[:, 1:]).float() + 0.5 * (scores[:, :1] == scores[:, 1:]).float()
    win = (rank * alternatives).sum(1) / count.clamp_min(1)
    best = scores.masked_fill(~valid, -1.0e5).amax(1, keepdim=True)
    ties = (scores == best) & valid
    top = ties[:, 0] / ties.sum(1).clamp_min(1)
    return torch.stack([win, top, count.float(), objective(scores, valid)], 1)
