"""Conditional neural generation of a screen's inventory and subsequent arrangement.

Learning only. The model can accept a supplied set of required elements. Counts
are derived from the dataset during teacher forcing. Those scores are reported
separately from unconstrained generation with machine-predicted counts.
"""

from training import sequence_model as m
from training.sequence_model import torch, nn, F, np, corpus, DIM, QUANTA, WINDOW, BLANK

NONEMPTY = DIM - 1
# This index defines a numerical factorization of counts. It has no bearing on
# the spatial order, choices of widget, or an assumed number of views.
ORDER = tuple(range(1, DIM))


def counts(raw):
    tokens, offsets, flags, split, groups = raw
    screen = np.repeat(np.arange(len(flags)), np.diff(offsets))
    hist = np.zeros((len(flags), DIM), np.int64)
    np.add.at(hist, (screen, tokens[:, 0]), 1)
    if (hist[:, 0] != 1).any():
        raise ValueError("Expected one end token")
    hist[:, 0] = 0
    return hist


class Prior(nn.Module):
    """A conditional hurdle distribution with an unbounded geometric tail."""

    def __init__(self, width=80, cut=24):
        super().__init__()
        self.hidden = nn.Linear(len(corpus.CONTROL), width)
        self.role = nn.Embedding(DIM, width)
        self.cell = nn.GRUCell(width + 1, width)
        self.head = nn.Sequential(nn.LayerNorm(width), nn.Linear(width, cut + 2))
        self.cut = cut

    def forward(self, flags, hist=None):
        memory = self.hidden(flags).tanh()
        value = torch.zeros_like(flags[:, 0:1])
        terms = []
        generated = []
        for k in ORDER:
            h = torch.cat((self.role.weight[k].expand(len(flags), -1), value), dim=1)
            memory = self.cell(h, memory)
            logits = self.head(memory)
            prob, tail = logits[:, :-1], logits[:, -1]
            if hist is not None:
                count = hist[:, k]
                extra = (count - self.cut).clamp_min(0)
                likelihood = F.cross_entropy(prob, count.clamp_max(self.cut), reduction="none")
                likelihood = likelihood + (count >= self.cut) * (
                    F.softplus(-tail) + extra * F.softplus(tail)
                )
                terms.append(likelihood)
            else:
                count = torch.multinomial(prob.softmax(-1), 1).flatten()
                p = tail.sigmoid().clamp(1.0e-5, 0.99999)
                n = (torch.rand_like(p).clamp_min(1e-7).log() / torch.log1p(-p)).floor().long()
                count = count + torch.where(count == self.cut, n, 0)
                generated.append(count)
            value = count.float().log1p()[:, None]
        if hist is not None:
            return torch.stack(terms, dim=1)
        return torch.stack([torch.zeros_like(count), *generated], dim=1)


def batchset(raw, which, device):
    tokens, offsets, actions, split, groups = raw
    hist = counts(raw)
    data, sz, ids = m.dataset(raw, which, device)
    stacks = []
    origins = []
    for i in np.flatnonzero(split == which):
        events = tokens[offsets[i] : offsets[i + 1]]
        consumed = np.eye(DIM, dtype=np.int64)[events[:, 0]].cumsum(0)
        consumed = np.vstack([np.zeros(DIM, dtype=np.int64), consumed[:-1]])
        start = 0
        for x, y in m.chunks(events):
            lo = max(0, start - WINDOW // 2)
            r = hist[i] - consumed[lo : lo + len(x)]
            stacks.append(r)
            origins.append(i)
            start = lo + len(x)
    assert np.array_equal(ids, origins)
    remaining = np.zeros((len(ids), WINDOW, DIM), np.int64)
    for j, r in enumerate(stacks):
        remaining[j, : len(r)] = r
    left = torch.as_tensor(remaining, device=device)
    total = torch.as_tensor(hist[ids], device=device)
    truth = data[1][:, :, 0]
    if not torch.all((truth <= 0) | (left.gather(-1, truth.clamp_min(0)[..., None]).squeeze(-1) > 0)):
        raise ValueError("Missing required element")
    if not torch.all((truth != 0) | (left.sum(dim=-1) == 0)):
        raise ValueError("Unexpected premature ending")
    return (*data, left, total), sz, ids


def choose_role(logits, remaining):
    before = remaining > 0
    mask = torch.cat([~(before[..., 1:]).any(dim=-1, keepdim=True), before[..., 1:]], dim=-1)
    return logits.masked_fill(~mask, -1.0e6)


class Planner(m.Decoder):
    """Choose the next role from a multiset, then align it to its context.

    Relative offsets are learned. The residual and absolute predictions
    compete at each coordinate. A role can start a new grouping anywhere.
    """

    def __init__(self, width=128, layers=4, drop=0.12, relative=True):
        super().__init__("sequence", width=width, layers=layers, drop=drop)
        self.relative = relative
        self.inventory = nn.Sequential(nn.Linear(DIM * 2, width), nn.GELU(), nn.Linear(width, width))
        if relative:
            self.keys = nn.Linear(width, 4 * 32, bias=False)
            self.queries = nn.ModuleList([nn.Linear(width, 32, bias=False) for _ in range(4)])
            self.gates = nn.ModuleList([nn.Linear(width, 1) for _ in range(4)])
            self.delta = nn.ModuleList([nn.Linear(width, 2 * QUANTA + 1) for _ in range(4)])

    def prefix(self, x, flags, remaining, total):
        count = remaining.float().log1p()
        inventory = self.inventory(
            torch.cat((count, total[:, None].float().log1p().expand_as(count)), dim=-1)
        )
        h = self.role(x[:, :, 0])
        for j, layer in enumerate(self.coord):
            h = h + layer(x[:, :, j + 1])
        h = h + self.position(torch.arange(x.shape[1], device=x.device))[None]
        h = h + self.action(flags)[:, None] + inventory
        return self.norm(self.sequence(self.dropout(h)))

    def memory(self, h):
        if not self.relative:
            return None
        return self.keys(h).reshape(*h.shape[:2], 4, 32)

    def select_coord(self, z, x, keys, j):
        # Same-axis edges from the available prefix can serve as anchors.
        # Causal masking forbids consulting later elements in a training row.
        raw = self.readout[j](z)
        if not self.relative:
            return raw
        n, l, width = z.shape
        col = j - 1
        query = self.queries[col](z)
        score = query @ keys[:, :, col, :].transpose(1, 2) / (32**0.5)
        history = x.shape[1]
        row = torch.arange(l, device=x.device) + (history - l)
        seen = torch.arange(history, device=x.device)[None, :] <= row[:, None]
        allowed = seen[None] & (x[:, None, :, 0] != BLANK) & (x[:, None, :, 0] != 0)
        credit = score.masked_fill(~allowed, -1.0e6).softmax(-1)
        # Shift probability by a learned offset from every eligible edge.
        weights = self.delta[col](z).softmax(-1)
        anchors = x[:, :, j][:, None, :].expand(-1, l, -1)
        prior = torch.zeros_like(raw).scatter_add(-1, anchors, credit)
        indexes = torch.arange(QUANTA + 1, device=x.device)
        pieces = weights[:, :, QUANTA + indexes[:, None] - indexes[None, :]]
        # pieces[b,t,location,anchor]
        copy = (pieces @ prior[..., None]).squeeze(-1)
        copy = copy / copy.sum(dim=-1, keepdim=True).clamp_min(1.0e-8)
        gate = self.gates[col](z).sigmoid() * allowed.any(-1, keepdim=True)
        return ((1 - gate) * raw.softmax(-1) + gate * copy).clamp_min(1.0e-12).log()

    def factors_all(self, state, x, target, remaining):
        y = choose_role(self.readout[0](state), remaining)
        z = state
        keys = self.memory(state)
        parts = [y]
        for j in range(1, 5):
            z = z + self.next[j - 1](target[..., j - 1].clamp_min(0))
            parts.append(self.select_coord(z, x, keys, j))
        return parts

    def predicted(self, h, x, role):
        z = h
        keys = self.memory(h)
        cols = [role]
        for j in range(1, 5):
            z = z + self.next[j - 1](cols[-1])
            logits = self.select_coord(z, x, keys, j)
            if j % 2:
                level = logits[..., :-1].argmax(-1)
            else:
                index = torch.arange(QUANTA + 1, device=z.device)
                level = logits.masked_fill(index <= cols[-1][..., None], -torch.inf).argmax(-1)
            cols.append(level)
        return torch.stack(cols[1:], dim=-1)


@torch.no_grad()
def generate(net, flags, counts, temperature=1.0, guard=128):
    # The numeric evaluation guard is reported as censoring, not a screen
    # or feature limit for a user. A partial run is never called complete.
    dev = flags.device
    n = len(flags)
    if (counts < 0).any() or (counts[:, 0] != 0).any():
        raise ValueError("Invalid multiset")
    lim = min(guard, int(counts.sum(-1).max()))
    queue = torch.zeros((n, lim + 1, DIM), device=dev, dtype=torch.int64)
    queue[:, 0] = counts
    tokens = torch.zeros((n, lim + 1, 5), device=dev, dtype=torch.int64)
    tokens[:, 0, 0] = BLANK
    sizes = counts.sum(-1)
    for j in range(lim):
        active = torch.nonzero(sizes > j).ravel()
        lo = m.window_start(j)
        x = tokens[active, lo : j + 1]
        left = queue[active, lo : j + 1]
        state = net.prefix(x, flags[active], left, counts[active])
        memory = net.memory(state)
        z = state[:, -1:, :]
        roles = choose_role(net.readout[0](z), left[:, -1:])
        tag = torch.multinomial((roles[:, 0] / temperature).softmax(-1), 1)
        preds = [tag]
        for k in range(1, 5):
            z = z + net.next[k - 1](preds[-1])
            logits = net.select_coord(z, x, memory, k)[:, 0, :] / temperature
            if k % 2:
                logits[:, -1] = -torch.inf
            else:
                indexes = torch.arange(QUANTA + 1, device=dev)
                logits = logits.masked_fill(indexes <= preds[-1], -torch.inf)
            preds.append(torch.multinomial(logits.softmax(-1), 1))
        tokens[active, j + 1] = torch.cat(preds, dim=1)
        queue[active, j + 1] = left[:, -1] - F.one_hot(tag[:, 0], DIM)
    lengths = sizes.cpu().tolist()
    values = tokens[:, 1:].cpu().tolist()
    return [tuple(map(tuple, row[:s])) for s, row in zip(lengths, values)], sum(s > lim for s in lengths)
