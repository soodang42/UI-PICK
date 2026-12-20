"""Generate positions from a brief and an independently sampled inventory.

Only training labels are sorted spatially. Slots at generation are constructed
solely from counts. No slot has information about other roles' coordinates or
their relative position in the source sequence. Research-only mobile geometry.
"""

from training import layout_flow as flow, brief_model as brief, sequence_fit as base
from training.brief_model import torch, nn, np, Path, sha256
from torch.nn import functional as F

WIDTH = 192
BLOCKS = 5
ROOT = brief.data.ROOT / "outline-v1"
MESH = flow.QUANTA


def identity():
    files = [Path(__file__), Path(flow.__file__), Path(brief.__file__)]
    return sha256(b"".join(p.read_bytes() for p in files) + brief.signature().encode()).hexdigest()


def describe(counts, width):
    """Derive per-role ordinal descriptors without a single target rectangle."""
    ends = counts.cumsum(1)
    where = torch.arange(width, device=counts.device).expand(len(counts), width).contiguous()
    idx = torch.searchsorted(ends.contiguous(), where, right=True)
    kind = (idx + 1) * (idx < brief.LABELS)
    inside = idx.clamp(max=brief.LABELS - 1)
    size = counts.gather(1, inside)
    first = where - (ends - counts).gather(1, inside)
    last = size - first - 1
    ordinal = torch.stack(
        [
            ((first + 0.5) / size.clamp_min(1) - 0.5) * 2,
            size.float().log1p(),
            first.clamp_min(0).float().log1p(),
            last.clamp_min(0).float().log1p(),
            (first == 0).float(),
            (last == 0).float(),
        ],
        dim=-1,
    )
    return kind, ordinal.masked_fill((kind == 0)[..., None], 0)


def order_targets(rows):
    raw = np.asarray(rows, dtype=np.int64)
    if raw.ndim != 3 or raw.shape[2] != 5:
        raise ValueError("Expected a batch of rectangles")
    role, left, right, top, bottom = raw.transpose(2, 0, 1)
    active = role > 0
    ok = (0 <= left) & (left < right) & (right <= MESH) & (0 <= top) & (top < bottom) & (bottom <= MESH)
    if np.any(active & ~ok):
        raise ValueError("Outside the grid")
    # Align ordinal i of each role with reading order within that role.
    keys = (bottom, right, left, top, np.where(active, role, brief.LABELS + 1))
    ix = np.lexsort(keys, axis=1)
    sorted_rows = np.take_along_axis(raw, ix[:, :, None], axis=1)
    return sorted_rows * (sorted_rows[..., :1] > 0)


class Field(nn.Module):
    def __init__(self, width=WIDTH, blocks=BLOCKS):
        super().__init__()
        self.register_buffer("mean", torch.zeros(1, brief.D))
        self.register_buffer("frequency", torch.pi * 2 ** torch.arange(-1, 4).float())
        self.register_buffer("times", torch.pi * 2 ** torch.arange(0, 6).float())
        self.note = nn.Sequential(
            nn.LayerNorm(brief.D),
            nn.Dropout(0.18),
            nn.Linear(brief.D, width),
            nn.SiLU(),
            nn.Linear(width, width),
        )
        self.global_code = nn.Sequential(
            nn.Linear(brief.LABELS, width), nn.SiLU(), nn.Linear(width, width)
        )
        self.time = nn.Sequential(nn.Linear(13, width), nn.SiLU(), nn.Linear(width, width))
        self.tag = nn.Embedding(brief.LABELS + 1, width)
        self.index = nn.Sequential(nn.Linear(6 + 10, width), nn.SiLU(), nn.Linear(width, width))
        self.local = nn.Linear(44, width)
        self.layers = nn.ModuleList(flow.SetBlock(width) for _ in range(blocks))
        self.head = nn.Sequential(nn.LayerNorm(width), nn.Linear(width, 4))

    def context(self, counts, caption, kinds, ordinal):
        z = self.note(caption - self.mean)
        global_code = z + self.global_code(counts.float().log1p())
        phase = flow.harmonic(ordinal[..., :1], self.frequency)
        position = self.index(torch.cat([ordinal, phase], -1)) + self.tag(kinds)
        return global_code, position, (kinds > 0)[:, None, None, :]

    def forward(self, h, stage, context):
        global_code, slot, live = context
        time = self.time(torch.cat([flow.harmonic(stage, self.times), stage], -1))
        cond = F.silu(time + global_code)
        local = torch.cat([h, flow.harmonic(flow.bounds(h), self.frequency)], dim=-1)
        x = self.local(local) + slot + cond[:, None]
        for block in self.layers:
            x = block(x, cond, live)
        return self.head(x).float()


def objective(net, counts, text, tags, ordinal, areas, noise, stage, relations=True):
    active = tags > 0
    clean = flow.geometry(areas)
    position = torch.lerp(noise, clean, stage[..., None])
    context = net.context(counts, text, tags, ordinal)
    velocity = net(position, stage, context)
    mse = (velocity - (clean - noise)).square().mean(-1)
    loss = (active * mse).sum(-1) / active.sum(-1).clamp_min(1)
    if relations:
        # Auxiliary geometry supervision is strongest close to the endpoint.
        clean_pred = position + (1 - stage[..., None]) * velocity
        align, separate, spill = flow.relations(areas.float() / MESH, flow.bounds(clean_pred), active)
        loss = loss + stage[:, 0].square() * (0.35 * align + 1.5 * separate + 0.75 * spill)
    return loss


@torch.inference_mode()
def draw(net, counts, text, noise, steps=24):
    """Fixed midpoint integration. Noise determines the width of this batch.
    No per-screen cap. Inputs must have capacity for all generated elements.
    """
    if net.training or steps < 1 or noise.shape[:1] != counts.shape[:1] or noise.shape[-1] != 4:
        raise ValueError("Invalid evaluation")
    if counts.shape[1] != brief.LABELS or (counts < 0).any() or (counts.sum(1) > noise.size(1)).any():
        raise ValueError("Cannot discard a generated element")
    kinds, ordinal = describe(counts, noise.size(1))
    if not noise.size(1):
        return counts.new_empty((len(counts), 0, 5))
    context = net.context(counts, text, kinds, ordinal)
    t = text.new_ones(len(text), 1)
    z = noise
    for i in range(steps):
        half = z + net(z, t * (i / steps), context) * (0.5 / steps)
        z = z + net(half, t * ((i + 0.5) / steps), context) * (1 / steps)
    if not torch.isfinite(z).all():
        raise FloatingPointError("Non-finite samples")
    areas = flow.project(z)
    return torch.cat([kinds[..., None], areas], -1) * (kinds > 0)[..., None]
