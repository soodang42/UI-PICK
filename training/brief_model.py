"""Conditional distribution of the complete element inventory of a mobile view.

Tasks use Screen2Words descriptions matched to existing screens. At draw time
no user interface, screen identity, target count or target role is given.
"""

from training import purpose_fit as previous, purpose_data as data
from training.sequence_fit import torch, np
from torch import nn
from torch.nn import functional as F
from pathlib import Path
from hashlib import sha256

OUT = data.ROOT / "brief-inventory-v1"
KINDS = ("marginal", "mixture", "chain")
INPUTS = ("blank", "short", "whole")
LABELS = 13
BINS = data.CAP + 1
D = 384
WIDTH = 192
K = 12


def signature():
    return sha256(Path(__file__).read_bytes() + previous.fingerprint().encode()).hexdigest()


def inventory(rect):
    names = rect[:, :, 0]
    if names.max() > LABELS or names.min() < 0:
        raise ValueError("Unknown component")
    result = np.stack([(names == k).sum(1) for k in range(1, LABELS + 1)], 1)
    if not np.array_equal(result.sum(1), (names > 0).sum(1)):
        raise ValueError("Missing count")
    return result


class Model(nn.Module):
    """Exact joint log likelihood, including absent types."""

    def __init__(self, kind):
        super().__init__()
        if kind not in KINDS:
            raise ValueError(kind)
        self.kind = kind
        self.register_buffer("mean", torch.zeros(1, D))
        self.register_buffer("prior", torch.zeros(LABELS, BINS))
        self.embed = nn.Sequential(
            nn.LayerNorm(D),
            nn.Dropout(0.16),
            nn.Linear(D, WIDTH),
            nn.SiLU(),
            nn.LayerNorm(WIDTH),
            nn.Dropout(0.20),
            nn.Linear(WIDTH, WIDTH),
        )
        self.role = nn.Parameter(torch.randn(LABELS, WIDTH) * 0.2)
        if kind == "mixture":
            self.gates = nn.Linear(WIDTH, K)
            self.regime = nn.Parameter(torch.randn(K, WIDTH) * 0.35)
        if kind == "chain":
            self.start = nn.Parameter(torch.randn(1, 1, WIDTH) * 0.15)
            self.count = nn.Embedding(BINS, WIDTH)
            self.state = nn.GRU(WIDTH, WIDTH, 2, batch_first=True, dropout=0.12)
        self.linear = nn.Sequential(
            nn.LayerNorm(WIDTH),
            nn.Linear(WIDTH, WIDTH),
            nn.GELU(),
            nn.Dropout(0.12),
            nn.Linear(WIDTH, BINS),
        )

    def prepare(self, x, ids, mode, counts):
        self.mean.copy_(previous.center(x, ids, mode))
        # Initial smoothing of every bin uses training counts only.
        hist = F.one_hot(counts, num_classes=BINS).float().sum(0) + 0.25
        self.prior.copy_(hist.log() - hist.sum(-1, keepdims=True).log())

    def context(self, raw):
        return self.embed(raw - self.mean)

    def parallel(self, z):
        origin = z[:, None] + self.role
        if self.kind == "marginal":
            return torch.zeros((len(z), 1), device=z.device), self.linear(origin)[:, None] + self.prior
        if self.kind == "mixture":
            features = origin[:, None] + self.regime[None, :, None]
            return self.gates(z).log_softmax(-1), self.linear(features) + self.prior
        raise ValueError("Sequential model")

    def conditional(self, z, counts):
        # Teacher forcing only for likelihood. The current count and all
        # future counts are withheld even at fit time.
        shifted = torch.cat((self.start.expand(len(z), 1, -1), self.count(counts[:, :-1])), dim=1)
        h, _ = self.state(shifted + self.role + z[:, None])
        return self.linear(h + z[:, None] + self.role) + self.prior

    def loss(self, raw, counts):
        z = self.context(raw)
        if self.kind == "chain":
            logits = self.conditional(z, counts)
            return F.cross_entropy(logits.transpose(1, 2), counts, reduction="none").sum(1)
        gate, logits = self.parallel(z)
        y = counts[:, None, :, None].expand(-1, logits.shape[1], -1, -1)
        logp = logits.log_softmax(-1).gather(-1, y).squeeze(-1).sum(-1)
        return -(gate + logp).logsumexp(-1)

    @torch.inference_mode()
    def sample(self, raw, uniform, temp=1.0):
        if self.training:
            raise ValueError("Disable dropout")
        z = self.context(raw)

        def choose(logits, u):
            # Common random numbers across treatment, ablations and methods.
            p = (logits / temp).softmax(-1)
            return (p.cumsum(-1) < u[..., None]).sum(-1).clamp(max=logits.shape[-1] - 1)

        if self.kind != "chain":
            gate, logits = self.parallel(z)
            k = choose(gate, uniform[:, 0])
            return choose(logits[torch.arange(len(k), device=k.device), k], uniform[:, 1:])
        h = None
        token = self.start.expand(len(z), 1, -1)
        values = []
        for j in range(LABELS):
            context = z[:, None] + self.role[j]
            out, h = self.state(token + context, h)
            draw = choose(self.linear((out + context)[:, 0]) + self.prior[j], uniform[:, j + 1])
            token = self.count(draw[:, None])
            values.append(draw)
        return torch.stack(values, dim=1)


def metrics(x, y):
    """Multiset match, set match, count error and role-wise errors."""
    left = x.sum(-1)
    right = y.sum(-1)
    common = x.minimum(y).sum(-1)
    p = ((x > 0) & (y > 0)).sum(-1)
    matches = (x > 0).sum(-1) + (y > 0).sum(-1)
    return torch.stack(
        (
            2 * common / (left + right),
            2 * p / matches,
            (left - right).abs(),
            (x - y).abs().sum(-1),
            left,
            left < 3,
            left > data.CAP,
            (x == y).all(-1),
        ),
        dim=-1,
    )


def caption(x, idx, mode):
    if mode == "blank":
        return x.new_zeros(len(idx), D)
    source = idx[:, int(mode == "short")]
    if mode not in INPUTS or np.any(source < 0):
        raise ValueError("Unknown caption")
    return x[source]
