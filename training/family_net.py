"""Contrastive training to capture shared visual layout conventions.

The only signal in an ordinary pair is that the two different screens appeared
in the same app. There is no aesthetic rating, no prompt and no fixed sequence
of slots. A separate denoising objective learns robustness to small changes.
"""

from training.layout_flow import torch, nn, F, np, corpus, harmonic

ARCHS = ("bag", "mean", "set", "mixed")
DIM = 96


class Look(nn.Module):
    def __init__(self, arch, width=128, layers=3):
        super().__init__()
        if arch not in ARCHS or width % 32:
            raise ValueError("Invalid configuration")
        self.arch = arch
        if arch == "bag":
            self.bag = nn.Sequential(
                nn.Linear(corpus.DIM - 1, width),
                nn.LayerNorm(width),
                nn.GELU(),
                nn.Linear(width, width),
                nn.GELU(),
                nn.Linear(width, DIM),
            )
            return
        self.register_buffer("waves", torch.pi * 2 ** torch.arange(-1.0, 5.0))
        self.kind = nn.Embedding(corpus.DIM, width, padding_idx=0)
        self.box = nn.Sequential(
            nn.Linear(8 * 13, width), nn.LayerNorm(width), nn.GELU(), nn.Linear(width, width)
        )
        self.layers = nn.ModuleList()
        if arch != "mean":
            self.layers.extend(
                nn.TransformerEncoderLayer(
                    width,
                    width // 32,
                    dim_feedforward=3 * width,
                    activation="gelu",
                    dropout=0.06,
                    batch_first=True,
                    norm_first=True,
                )
                for _ in range(layers)
            )
        self.mix = nn.Sequential(
            nn.LayerNorm(width), nn.Linear(width, width), nn.GELU(), nn.Linear(width, width)
        )
        self.out = nn.Sequential(
            nn.LayerNorm(width * 2),
            nn.Linear(width * 2, width * 2),
            nn.GELU(),
            nn.Linear(width * 2, DIM),
        )
        self.pool = nn.Linear(width, 1)

    def vector(self, tags, coords, augment=False):
        live = tags > 0
        if self.arch == "bag":
            m = F.one_hot(tags, corpus.DIM).float().sum(1)[:, 1:]
            return self.bag(m.log1p())
        p = coords.float() / corpus.QUANTA
        if augment:
            # Coordinate changes in a shared anchor system preserve positive
            # widths. Never privilege the source's first element.
            shifts = torch.randn_like(p[..., :2]) * (0.24 / corpus.QUANTA)
            p = p + shifts.repeat_interleave(2, dim=2)
            keep = torch.rand_like(tags, dtype=torch.float)
            one = keep.masked_fill(~live, -1.0).argmax(1, keepdim=True)
            live = live & (keep > 0.13)
            live.scatter_(1, one, True)
        size = p[..., 1::2] - p[..., ::2]
        center = p.unflatten(-1, (2, 2)).mean(-1)
        field = torch.cat([p, size, center], dim=-1)
        x = self.box(torch.cat([field, harmonic(field, self.waves)], -1)) + self.kind(tags)
        for block in self.layers:
            x = block(x, src_key_padding_mask=~live)
        cells = self.mix(x)
        avg = (cells * live.unsqueeze(-1)).sum(1) / live.sum(1, keepdim=True).clamp_min(1)
        score = self.pool(cells).squeeze(-1).masked_fill(~live, -1e4).softmax(1)
        return self.out(torch.cat((avg, (cells * score.unsqueeze(-1)).sum(1)), 1))

    def forward(self, rows, augment=False):
        return F.normalize(self.vector(rows[:, :, 0].long(), rows[:, :, 1:], augment).float(), dim=-1)


def contrast(t, u, temperature=0.09):
    score = t.float() @ u.float().T / temperature
    y = torch.arange(len(t), device=t.device)
    return 0.5 * (F.cross_entropy(score, y) + F.cross_entropy(score.T, y))


def criterion(net, both):
    a, b = net(both, net.arch == "mixed").chunk(2)
    loss = contrast(a, b)
    if net.arch == "mixed":
        c, d = net(both, True).chunk(2)
        # Distinct images from the same app remain positives in the main
        # task; pair the two views of each individual screen separately.
        loss = 0.4 * (loss + contrast(c, d)) + 0.1 * (contrast(a, c) + contrast(b, d))
    return loss


@torch.inference_mode()
def features(model, x):
    model.eval()
    result = []
    for i in range(0, len(x), 256):
        chunk = x[i : i + 256]
        end = int(((chunk[:, :, 0] > 0) * torch.arange(1, chunk.shape[1] + 1, device=x.device)).max())
        if not end or not (chunk[:, :, 0] > 0).any(1).all():
            raise ValueError("Empty screen")
        result.append(model(chunk[:, :end]).cpu().numpy())
    return np.vstack(result)


def score(z, app):
    z = z.astype(float)
    return score_table(z @ z.T, app)


def score_table(similarity, app):
    if similarity.shape != (len(app), len(app)):
        raise ValueError("Unexpected similarity shape")
    # Equal weight to every app. Never compare an example to itself.
    # Split first-place ties evenly. AP uses score thresholds (tie groups).
    _, indices = np.unique(app, return_inverse=True)
    if len(np.unique(app)) < 2:
        raise ValueError("Need at least two independent apps")
    x = np.zeros((len(app), 3), float)
    for i in range(0, len(app), 192):
        end = min(len(app), i + 192)
        v = similarity[i:end].astype(float, copy=True)
        for a, row in enumerate(v):
            j = i + a
            row[j] = -np.inf
            hit = app == app[j]
            hit[j] = False
            top = row == row.max()
            x[j, 0] = hit[top].mean()
            # AP at all unique thresholds. Fast path for real-valued scores
            # and tie-aware precision at the last tied point otherwise.
            order = np.argsort(-row)[:-1]
            good = np.flatnonzero(hit[order])
            if not len(good):
                raise ValueError("No query partner")
            sorted_row = row[order]
            tie = sorted_row[1:] == sorted_row[:-1]
            if tie.any():
                ends = np.searchsorted(-sorted_row, -sorted_row[good], side="right")
                x[j, 1] = (np.cumsum(hit[order])[ends - 1] / ends).mean()
            else:
                x[j, 1] = (np.arange(1, 1 + len(good)) / (1 + good)).mean()
            # Tied rank against all other available screens.
            di = row[hit].mean() if hit.sum() == 1 else np.median(row[hit])
            other = row[~hit & np.isfinite(row)]
            x[j, 2] = (np.count_nonzero(other < di) + 0.5 * np.count_nonzero(other == di)) / len(other)
    agg = np.stack([np.bincount(indices, weights=v) / np.bincount(indices) for v in x.T], axis=1)
    return agg
