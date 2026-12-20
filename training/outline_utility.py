"""Learn expected match of an inventory from a brief, with no target at inference.

For a candidate size n and true total N, multiset F1 is
    2 sum_r min(predicted_r, true_r) / (n + N).
Learn the conditional law of each role's true count reweighted by a/(a+N)
at several anchors a. The total count head supplies its normalizer. The
candidate is judged from the request and numbers only, before any coordinates
are predicted or scored. No inventory or geometry lookup at prediction time.
"""

from training import brief_fit as first
from training.brief_fit import m, base, np, torch, nn, Path, sha256
from torch.nn import functional as F

ANCHORS = (1, 4, 8, 16, 32, 64, 96, 256, 1248)
WIDTH = 192
ROOT = m.data.ROOT / "outline-utility-v1"
CANDIDATES = 24


def signature():
    return sha256(Path(__file__).read_bytes() + first.stamp().encode()).hexdigest()


def agreement(x, y):
    # Pairwise count F1. A pair of empty outputs should not get full credit.
    return 2 * torch.minimum(x, y).sum(-1) / (x.sum(-1) + y.sum(-1)).clamp_min(1)


def consensus(bag):
    # Symmetric unlabeled control. Same draws as the conditional scorer.
    size = bag.shape[1]
    scores = agreement(bag[:, :, None], bag[:, None])
    return (scores.sum(-1) - scores.diagonal(dim1=1, dim2=2)) / (size - 1)


class Utility(nn.Module):
    def __init__(self):
        super().__init__()
        self.register_buffer("mean", torch.zeros(1, m.D))
        self.register_buffer("prior", torch.zeros(len(ANCHORS), m.LABELS, m.BINS))
        self.register_buffer("anchor", torch.tensor(ANCHORS, dtype=torch.float32))
        self.register_buffer("sizebase", torch.zeros(m.BINS))
        self.register_buffer("sizes", torch.arange(m.BINS, dtype=torch.float32))
        self.encode = nn.Sequential(
            nn.LayerNorm(m.D),
            nn.Dropout(0.16),
            nn.Linear(m.D, WIDTH),
            nn.SiLU(),
            nn.LayerNorm(WIDTH),
            nn.Dropout(0.18),
            nn.Linear(WIDTH, WIDTH),
        )
        self.total = nn.Sequential(nn.LayerNorm(WIDTH), nn.Linear(WIDTH, m.BINS))
        self.elements = nn.Parameter(torch.randn(m.LABELS, WIDTH) * 0.24)
        self.length = nn.Sequential(nn.Linear(1, WIDTH), nn.SiLU(), nn.Linear(WIDTH, WIDTH))
        self.head = nn.Sequential(
            nn.LayerNorm(WIDTH),
            nn.Linear(WIDTH, WIDTH),
            nn.GELU(),
            nn.Dropout(0.12),
            nn.Linear(WIDTH, m.BINS),
        )

    def weight(self, totals):
        return self.anchor / (totals[..., None] + self.anchor)

    @torch.no_grad()
    def prepare(self, x, ids, mode, counts):
        self.mean.copy_(m.previous.center(x, ids, mode))
        tot = counts.sum(-1)
        freq = F.one_hot(tot, num_classes=m.BINS).float().sum(0)
        self.sizebase.copy_((freq + 0.1).log())
        weights = self.weight(tot)
        # Train-only smoothed conditional role priors.
        hist = torch.stack(
            [weights.T @ F.one_hot(r, num_classes=m.BINS).float() for r in counts.T], dim=1
        )
        self.prior.copy_((hist + 0.05).log())

    def forward(self, text):
        signal = self.encode(text - self.mean)
        length = self.length((self.anchor.log()[:, None] - 3) / 3)
        h = signal[:, None, None, :] + self.elements + length[:, None, :]
        return self.head(h) + self.prior, self.total(signal) + self.sizebase

    def loss(self, text, true):
        logits, totals = self(text)
        n = true.sum(1)
        likelihood = (
            logits.log_softmax(-1)
            .gather(-1, true[:, None, :, None].expand(-1, len(ANCHORS), -1, -1))
            .squeeze(-1)
        )
        # The factor depends only on the anchor, so it cannot change the
        # population optimum within an anchor.
        weights = self.weight(n) / (self.anchor / (20.0 + self.anchor))
        adjusted = -(likelihood * weights[..., None]).mean(1).sum(-1)
        return adjusted + F.cross_entropy(totals, n, reduction="none")

    def rewards(self, logits, totals):
        # r[b,a,j,k] = expected F1 contribution of putting k elements of
        # role j on a screen with a total of a predicted components.
        prob = logits.softmax(-1)
        smaller = (prob * self.sizes).cumsum(-1)
        larger = 1 - prob.cumsum(-1)
        common = smaller + larger * self.sizes
        beta = totals.softmax(-1) @ self.weight(self.sizes)
        return common * (2 * beta / self.anchor)[:, :, None, None]

    def score(self, text, bag):
        value = self.rewards(*self(text))
        n = bag.sum(-1).clamp_min(1)
        upper = torch.searchsorted(self.anchor, n.float()).clamp(1, len(ANCHORS) - 1)
        lower = upper - 1
        # Interpolate in reciprocal size, exact at the training anchors.
        lo, hi = self.anchor[lower], self.anchor[upper]
        w = (lo.reciprocal() - n.float().reciprocal()) / (lo.reciprocal() - hi.reciprocal())

        def at(i):
            offset = torch.arange(len(bag), device=i.device)[:, None, None]
            role = torch.arange(m.LABELS, device=i.device)
            return value[offset, i[..., None], role, bag].sum(-1)

        return torch.lerp(at(lower), at(upper), w.clamp(0, 1))


@torch.inference_mode()
def pool(net, text, noise):
    n, k = noise.shape[:2]
    if net.training or len(text) != n or noise.shape[-1] != m.LABELS + 1:
        raise ValueError("Incorrect pool")
    repeated = text.repeat_interleave(k, dim=0)
    labels = net.sample(repeated, noise.flatten(0, 1))
    return labels.reshape(n, k, m.LABELS)


@torch.inference_mode()
def best_three(proposer, utility, text, noise):
    if utility.training:
        raise ValueError("Use evaluation mode")
    bag = pool(proposer, text, noise)
    ui = utility.score(text, bag)
    simple = consensus(bag)
    if not (torch.isfinite(ui).all() and torch.isfinite(simple).all()):
        raise ValueError("Invalid forecasts")
    rows = torch.arange(len(text), device=text.device)
    return torch.stack((bag[:, 0], bag[rows, simple.argmax(1)], bag[rows, ui.argmax(1)]))
