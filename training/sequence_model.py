"""A compact generative model for numerical UI layout relationships.

Its next-element distribution sees only a causal prefix and optional action
flags. The five fields of an element factor in the order type, x0, x1, y0, y1.
There are no stored screens, captions, icons, app identifiers or image assets
in the weights. No operator-defined layout templates are supplied.
"""

from training import interface_features as vf  # noqa: F401  # isolates local GPU dependencies and disables network
from training import sequence_data as corpus
from training.sequence_data import np, DIM, QUANTA, WINDOW, BLANK
import os

os.environ.setdefault("CUBLAS_WORKSPACE_CONFIG", ":4096:8")
import torch
from torch import nn
from torch.nn import functional as F

VOCAB = (DIM,) + (QUANTA + 1,) * 4
BOS = (BLANK, 0, 0, 0, 0)
IGNORE = -100
DEPTH = 4


def window_start(step):
    """Starting element of the same chunk the trainer sees for this prediction."""
    if step < 0:
        raise ValueError("Step must be nonnegative")
    stride = WINDOW // 2
    return max(0, step // stride - 1) * stride


def chunks(records, context=WINDOW // 2):
    """Include a prefix for long screens. Every event contributes exactly once."""
    if not 0 <= context < WINDOW:
        raise ValueError("Invalid overlap")
    history = np.vstack([np.array(BOS), records[:-1]])
    start = 0
    while start < len(records):
        lo = max(0, start - context)
        stop = min(len(records), lo + WINDOW)
        x = history[lo:stop]
        y = records[lo:stop].astype(np.int64)
        y[: start - lo] = IGNORE
        yield x, y
        start = stop


def dataset(raw, which, device):
    tokens, offsets, conditions, split, groups = raw
    rows = []
    for i in np.flatnonzero(split == which):
        events = tokens[offsets[i] : offsets[i + 1]]
        for x, y in chunks(events):
            rows.append((i, x, y))
    n = len(rows)
    inputs = np.zeros((n, WINDOW, 5), np.int64)
    targets = np.full_like(inputs, IGNORE)
    labels = np.empty(n, np.int64)
    lengths = []
    for j, (i, x, y) in enumerate(rows):
        inputs[j, : len(x)] = x
        targets[j, : len(y)] = y
        labels[j] = i
        lengths.append(len(y))
    if (targets[:, :, 0] >= 0).sum() != np.diff(offsets)[split == which].sum():
        raise ValueError("Changed training population")
    parts = (inputs, targets, conditions[labels].astype("f"))
    return tuple(torch.as_tensor(a, device=device) for a in parts), np.array(lengths), labels


class Context(nn.Module):
    def __init__(self, width, heads, drop):
        super().__init__()
        if width % heads:
            raise ValueError("Invalid head partition")
        self.heads = heads
        self.qkv = nn.Linear(width, width * 3, bias=False)
        self.pre = nn.LayerNorm(width)
        self.proj = nn.Linear(width, width)
        self.drop = nn.Dropout(drop)
        self.ff = nn.Sequential(
            nn.LayerNorm(width),
            nn.Linear(width, width * 3),
            nn.GELU(),
            nn.Dropout(drop),
            nn.Linear(width * 3, width),
        )

    def forward(self, h):
        n, length, width = h.shape
        q, k, v = (
            self.qkv(self.pre(h)).view(n, length, 3, self.heads, -1).permute(2, 0, 3, 1, 4).unbind(0)
        )
        z = F.scaled_dot_product_attention(q, k, v, is_causal=True)
        h = h + self.drop(self.proj(z.transpose(1, 2).reshape(n, length, width)))
        return h + self.drop(self.ff(h))


class Decoder(nn.Module):
    def __init__(self, arch="sequence", width=128, layers=DEPTH, drop=0.12, condition=True):
        super().__init__()
        if arch not in ("one", "average", "sequence"):
            raise ValueError("Unknown comparison model")
        self.arch = arch
        self.condition = condition
        self.width = width
        self.role = nn.Embedding(DIM + 1, width)
        self.coord = nn.ModuleList([nn.Embedding(QUANTA + 1, width) for _ in range(4)])
        self.position = nn.Embedding(WINDOW, width)
        self.action = nn.Linear(len(corpus.CONTROL), width, bias=False)
        self.dropout = nn.Dropout(drop)
        if arch == "sequence":
            self.sequence = nn.Sequential(*[Context(width, 4, drop) for _ in range(layers)])
        else:
            self.sequence = nn.Sequential(
                nn.Linear(width * (2 if arch == "average" else 1), 2 * width),
                nn.GELU(),
                nn.Dropout(drop),
                nn.Linear(2 * width, width),
            )
        self.norm = nn.LayerNorm(width)
        self.readout = nn.ModuleList(
            [
                nn.Sequential(
                    nn.LayerNorm(width),
                    nn.Linear(width, width * 2),
                    nn.GELU(),
                    nn.Dropout(drop),
                    nn.Linear(width * 2, size),
                )
                for size in VOCAB
            ]
        )
        self.next = nn.ModuleList([nn.Embedding(size, width) for size in VOCAB[:-1]])
        for module in self.modules():
            if isinstance(module, nn.Embedding):
                nn.init.normal_(module.weight, std=0.18)

    def context(self, x, action):
        _, steps, _ = x.shape
        position = torch.arange(steps, device=x.device)
        h = self.role(x[:, :, 0])
        for field, layer in enumerate(self.coord):
            h = h + layer(x[:, :, field + 1])
        h = h + self.position(position)[None]
        if self.condition:
            h = h + self.action(action)[:, None]
        h = self.dropout(h)
        if self.arch == "average":
            hist = h.cumsum(1) / (position[None, :, None] + 1)
            h = torch.cat((h, hist), dim=2)
        return self.norm(self.sequence(h))

    def factors(self, state, target):
        z = state
        heads = []
        for k, head in enumerate(self.readout):
            heads.append(head(z))
            if k < 4:
                z = z + self.next[k](target[..., k].clamp_min(0))
        return heads

    def conditioned_boxes(self, hidden, role):
        """Greedy placement from the known next role, with no true coordinates."""
        z = hidden + self.next[0](role)
        cols = []
        for j in range(1, 5):
            l = self.readout[j](z)
            if j % 2 == 1:
                locate = l[..., :-1].argmax(-1)
            else:
                limit = torch.arange(QUANTA + 1, device=z.device)
                locate = l.masked_fill(limit <= cols[-1][..., None], -torch.inf).argmax(-1)
            cols.append(locate)
            if j < 4:
                z = z + self.next[j](locate)
        return torch.stack(cols, dim=-1)


def objectives(logits, y):
    """Role and the mean of the four coordinate losses have equal influence."""
    active = y[..., 0] > 0
    semantic = y[..., 0] >= 0
    role = F.cross_entropy(logits[0].flatten(0, 1), y[..., 0].reshape(-1), reduction="none").view_as(
        active
    )
    coords = torch.stack(logits[1:], dim=2)
    shape = F.cross_entropy(coords.flatten(0, 2), y[..., 1:].reshape(-1), reduction="none").view(
        *active.shape, 4
    )
    loss = (role * semantic).sum() / semantic.sum().clamp_min(1) + (
        shape.mean(-1) * active
    ).sum() / active.sum().clamp_min(1)
    return loss, role, shape


def overlaps(a, b):
    x0, x1, y0, y1 = a.unbind(-1)
    u0, u1, v0, v1 = b.unbind(-1)
    x = (torch.minimum(x1, u1) - torch.maximum(x0, u0)).clamp_min(0)
    y = (torch.minimum(y1, v1) - torch.maximum(y0, v0)).clamp_min(0)
    return x * y / ((x1 - x0) * (y1 - y0) + (u1 - u0) * (v1 - v0) - x * y).clamp_min(1)


def batches(nmax, lengths, rng):
    # Reduce padding without biasing by application or filename.
    ind = np.argsort(lengths if rng is None else lengths + rng.uniform(-4, 4, len(lengths)))
    cuts = [ind[j : j + nmax] for j in range(0, len(ind), nmax)]
    if rng is not None:
        rng.shuffle(cuts)
    for rows in cuts:
        yield rows, int(lengths[rows].max())


@torch.no_grad()
def evaluate(net, data, mask=False):
    net.eval()
    (x, y, a), sizes, tags = data
    rows = np.empty((len(x), 7), dtype=float)
    for ix, m in batches(128, sizes, None):
        target = y[ix, :m]
        act = a[ix]
        state = net.context(x[ix, :m], act * 0 if mask else act)
        truth = target[:, :, 0]
        heads = net.factors(state, target)
        loss, role, shape = objectives(heads, target)
        greedy = net.conditioned_boxes(state, truth.clamp_min(0))
        match = overlaps(greedy, target[:, :, 1:])
        valid = truth >= 0
        active = truth > 0
        pieces = [
            valid,
            active,
            role,
            active * shape.mean(2),
            valid * (heads[0].argmax(-1) == truth),
            active * match,
            active * (match >= 0.5),
        ]
        rows[ix] = torch.stack([q.sum(1) for q in pieces], dim=1).cpu().numpy()
    idx, back = np.unique(tags, return_inverse=True)
    sums = np.zeros((len(idx), 7))
    np.add.at(sums, back, rows)
    if np.any(sums[:, :2] < 1):
        raise ValueError("Missing screen counts")
    metrics = sums[:, 2:] / sums[:, [0, 1, 0, 1, 1]]
    report = dict(
        zip(
            ("roleNll", "boxNll", "typeHit", "boxIoU", "overHalf"),
            metrics.mean(axis=0).round(6).tolist(),
        )
    )
    return report, metrics, idx
