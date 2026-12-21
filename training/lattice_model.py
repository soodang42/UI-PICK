"""Learn to fill missing bounding boxes, never retrieve a fixed screen.

Generate discrete coordinates using the note and independently proposed role
counts. The guide branch can also learn alignments from other elements already
sampled inside this new design. It has no gallery of proposals at inference.
"""

from training import outline_fit as prior, outline_model as slots
from training.outline_fit import torch, nn, np, brief, base, data
from torch.nn import functional as F

Q = slots.MESH
D = 224
BLOCKS = 6
KINDS = ("masked", "guides")
ROOT = data.ROOT / "lattice-v1"


def components(box):
    l, r, t, b = box.long().unbind(-1)
    return torch.stack([t, l, b - t - 1, r - l - 1], dim=-1).clamp(0, Q - 1)


def inverse(values):
    t, l, h, w = values.unbind(-1)
    return torch.stack((l, l + w + 1, t, t + h + 1), -1)


class Axes(nn.Module):
    """Factorize the four axes of each candidate without assuming independence."""

    def __init__(self, width, copy):
        super().__init__()
        self.heads = nn.ModuleList(
            [
                nn.Sequential(
                    nn.LayerNorm(width), nn.Linear(width, width), nn.GELU(), nn.Linear(width, Q)
                )
                for _ in range(4)
            ]
        )
        self.em = nn.ModuleList(nn.Embedding(Q, width) for _ in range(3))
        self.mix = nn.ModuleList(
            nn.Sequential(
                nn.LayerNorm(width), nn.Linear(width, width), nn.SiLU(), nn.Linear(width, width)
            )
            for _ in range(3)
        )
        self.register_buffer("grid", torch.arange(Q))
        self.copy = copy
        if copy:
            self.key = nn.Linear(width, 4 * 32)
            self.query = nn.ModuleList(nn.Linear(width, 32) for _ in range(4))
            self.gates = nn.ModuleList(nn.Linear(width, 1) for _ in range(4))

    def forward(self, x, observed, shown, truth=None, noise=None, temp=1.0):
        if (truth is None) == (noise is None):
            raise ValueError("Pass exactly one of labels and samples")
        keys = self.key(x).unflatten(-1, (4, 32)) if self.copy else None
        values = []
        logp = []
        for i in range(4):
            h = x
            logits = self.heads[i](h).float()
            bad = (self.grid + values[i - 2][..., None] >= Q) if i >= 2 else None
            if bad is not None:
                logits = logits.masked_fill(bad, -1.0e5)
            p = F.log_softmax(logits, -1)
            if self.copy:
                # Copy only a coordinate already generated for this screen.
                # Candidate slots with no revealed coordinate get probability 0.
                a = (self.query[i](h) @ keys[:, :, i, :].transpose(-1, -2)).float() * (32**-0.5)
                a = a.masked_fill(~shown[:, None, :], -1.0e5)
                weights = a.softmax(-1) * shown[:, None, :]
                coords = observed[:, None, :, i].expand_as(weights)
                vote = torch.zeros_like(p).scatter_add(2, coords, weights)
                if bad is not None:
                    vote = vote.masked_fill(bad, 0)
                strength = self.gates[i](h).float().sigmoid()
                voted = vote * strength
                p = (
                    (p.exp() * (1.0 - voted.sum(-1, keepdim=True)).clamp_min(0) + voted)
                    .clamp_min(1.0e-12)
                    .log()
                )
                if bad is not None:
                    p = p.masked_fill(bad, -1.0e5)
            if truth is not None:
                value = truth[:, :, i]
            else:
                # Gumbel-max, using separate noise for each axis.
                value = (p / temp + noise[:, :, i]).argmax(-1)
            values.append(value)
            logp.append(p)
            if i < 3:
                x = h + self.mix[i](h + self.em[i](value))
        return torch.stack(values, -1), torch.stack(logp, -2)


class Net(nn.Module):
    def __init__(self, kind, width=D, layers=BLOCKS):
        super().__init__()
        if kind not in KINDS or width % 32:
            raise ValueError("Unrecognized architecture")
        self.register_buffer("mean", torch.zeros(1, brief.D))
        self.register_buffer("frequency", torch.pi * 2 ** torch.arange(-1, 4).float())
        self.sentence = nn.Sequential(
            nn.LayerNorm(brief.D),
            nn.Dropout(0.16),
            nn.Linear(brief.D, width),
            nn.SiLU(),
            nn.Dropout(0.1),
            nn.Linear(width, width),
        )
        self.plan = nn.Sequential(nn.Linear(brief.LABELS, width), nn.SiLU(), nn.Linear(width, width))
        self.role = nn.Embedding(brief.LABELS + 1, width)
        self.order = nn.Sequential(nn.Linear(16, width), nn.SiLU(), nn.Linear(width, width))
        self.coord = nn.ModuleList(nn.Embedding(Q + 1, width // 4) for _ in range(4))
        self.input = nn.Linear(width, width)
        self.blocks = nn.ModuleList(slots.flow.SetBlock(width) for _ in range(layers))
        self.end = nn.LayerNorm(width)
        self.axes = Axes(width, kind == "guides")

    def state(self, counts, words, kinds, ordinal):
        global_code = self.sentence(words - self.mean) + self.plan(counts.float().log1p())
        frequency = slots.flow.harmonic(ordinal[..., :1], self.frequency)
        slot = self.role(kinds) + self.order(torch.cat([ordinal, frequency], -1))
        return F.silu(global_code), slot, (kinds > 0)[:, None, None, :]

    def forward(self, state, coords, shown, truth=None, noise=None, temp=1.0):
        cond, start, active = state
        tokens = coords.masked_fill(~shown[..., None], Q)
        observed = coords.masked_fill(~shown[..., None], 0)
        z = torch.cat([self.coord[i](tokens[..., i]) for i in range(4)], -1)
        x = start + self.input(z) + cond[:, None]
        for block in self.blocks:
            x = block(x, cond, active)
        return self.axes(self.end(x), observed, shown, truth, noise, temp)


def mask(tags, rng=None):
    n, w = tags.shape
    args = dict(generator=rng, device=tags.device)
    z = torch.rand(n, 1, **args)
    # Include complete synthesis and partial layouts. Hide at least one
    # active element per nonempty row regardless of length.
    chance = torch.where(z < 0.27, 0.0, (z - 0.27) / 0.73)
    active = tags > 0
    v = torch.rand(n, w, **args).masked_fill(~active, -1)
    return active & (v < chance) & (v < v.amax(1, keepdim=True))


def objective(net, counts, words, kinds, ordinal, areas, shown):
    true = components(areas)
    state = net.state(counts, words, kinds, ordinal)
    _, logp = net(state, true, shown, truth=true)
    err = -logp.gather(-1, true[..., None]).squeeze(-1).mean(-1)
    active = (kinds > 0) & ~shown
    # Include an ordinal term so neighboring grid points are not as
    # expensive as reversing a composition.
    p = logp.exp().cumsum(-1)
    y = (torch.arange(Q, device=err.device) >= true[..., None]).float()
    loss = err + 1.5 * (p - y).square().mean((-1, -2))
    return (loss * active).sum(1) / active.sum(1).clamp_min(1)


@torch.inference_mode()
def draw(net, counts, words, width, seed, steps=12, temp=0.86):
    if (
        net.training
        or steps < 1
        or temp <= 0
        or not 0 <= width
        or counts.shape != (len(words), brief.LABELS)
        or (counts < 0).any()
        or (counts.sum(1) > width).any()
    ):
        raise ValueError("Invalid generation settings")
    if width == 0:
        return counts.new_zeros((len(words), 0, 5))
    kinds, ordinal = slots.describe(counts, width)
    state = net.state(counts, words, kinds, ordinal)
    live = kinds > 0
    shown = torch.zeros_like(live)
    coords = torch.zeros((*live.shape, 4), dtype=torch.long, device=counts.device)
    rng = torch.Generator(device=counts.device).manual_seed(seed)
    length = live.sum(1, keepdim=True)
    for j in range(steps):
        r = torch.rand(*live.shape, 4, Q, device=counts.device, generator=rng)
        noise = -(-r.clamp(1.0e-7, 1.0 - 1.0e-7).log()).log()
        pred, logp = net(state, coords, shown, noise=noise, temp=temp)
        confidence = logp.gather(-1, pred[..., None]).squeeze(-1).mean(-1)
        # First place elements for which the model has strongest evidence.
        # Later choices may align to those, never to an unobserved target.
        confidence = confidence.masked_fill(shown | ~live, -torch.inf)
        rank = confidence.argsort(1, descending=True).argsort(1)
        need = ((length * (j + 1) + steps - 1) // steps) - shown.sum(1, keepdim=True)
        add = live & ~shown & (rank < need)
        coords = torch.where(add[..., None], pred, coords)
        shown |= add
    if not torch.equal(shown, live):
        raise ValueError("Unfilled slots")
    return torch.cat([kinds[..., None], inverse(coords)], dim=-1) * live[..., None]
