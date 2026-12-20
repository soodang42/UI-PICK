"""Joint generation of element appearance. Research only, no screen database.

A partial screen specifies roles, boxes, and optionally one or more locked
elements. A flow predicts the continuous background, ink and stroke descriptors
of *all* remaining visible components at once. No layout ID at inference.
"""

from training import sequence_fit as base, role_pairs as source
from training.role_net import stop
from training.sequence_fit import np, torch
from torch import nn
from collections import defaultdict
import math

ARCHS = ("pooled", "screen", "geometry")
CENTER = (0.5, 0.0, 0.0, 0.5, 0.0, 0.0, -3.3, -5.6, -1.35, -3.0)
SCALE = (2.0, 10.0, 10.0, 2.0, 10.0, 10.0, 1.3, 1.5, 1.5, 1.0)
OUT = source.ROOT / "joint-bridge-v1"
WIDTH = 128
DEPTH = 4


def independent(values, info, minimum=5):
    # Whole screens in the split. Reject any boxes sharing even one native
    # pixel, before forming visible/hidden partitions. No use of appearance.
    rect = source.pixels(values)
    table = defaultdict(list)
    for i, row in enumerate(info):
        table[row[0]].append(i)
    rows = []
    for ids in table.values():
        xy = rect[ids]
        area = (xy[:, 1] - xy[:, 0]) * (xy[:, 3] - xy[:, 2])
        available = np.ones(len(ids), bool)
        kept = []
        for i in np.argsort(area, kind="stable"):
            if available[i]:
                kept.append(ids[i])
                available &= source.disjoint(xy, xy[i])
        if len(kept) >= minimum:
            rows.append(np.sort(kept))
    return rows


def pack(part, device):
    values, info, *_ = source.data(3176, part)
    rows = independent(values, info)
    n = max(map(len, rows))
    index = np.full((len(rows), n), -1, dtype=int)
    for j, ids in enumerate(rows):
        index[j, : len(ids)] = ids
    z = values[index]
    valid = index >= 0
    role = np.where(valid, info[index, 2], 0)
    boxes = z[:, :, :4]
    size = np.maximum(boxes[:, :, [1, 3]] - boxes[:, :, [0, 2]], 1e-4)
    features = np.concatenate((boxes * 2 - 1, (np.log(size) + 2.5) / 2), axis=-1)
    styles = (z[:, :, 4:] - CENTER) * SCALE
    # Padding has no corpus values even if it were accidentally addressed.
    features[~valid] = 0
    styles[~valid] = 0
    result = tuple(
        torch.as_tensor(v, device=device)
        for v in (role, features.astype("f"), styles.astype("f"), valid)
    )
    return result, info[index[:, 0], 1]


def condition(valid, u, frac):
    """frac=0 means no anchors. Positive values retain at least one."""
    count = valid.sum(1, keepdim=True)
    k = torch.where(frac <= 0, 0, (count * frac).long().clamp(min=1))
    rank = u.masked_fill(~valid, 2.0).argsort(dim=1).argsort(dim=1)
    return valid & (rank < k.minimum(count - 1))


def relation(role, geometry):
    a = geometry[:, :, :4]
    centers = (a[:, :, [0, 2]] + a[:, :, [1, 3]]) * 0.5
    widths = geometry[:, :, 4:]
    position = centers[:, :, None] - centers[:, None]
    delta = widths[:, :, None] - widths[:, None]
    align = (a[:, :, None] - a[:, None]).abs()
    repeat = (role[:, :, None] == role[:, None]).float()[..., None]
    # Same edge vs merely close centers, same scale vs same role.
    return torch.cat((position, position.abs(), delta, delta.abs(), torch.exp(-align * 45), repeat), -1)


class Mix(nn.Module):
    def __init__(self, arch, dim):
        super().__init__()
        self.arch = arch
        self.norm = nn.LayerNorm(dim)
        self.heads = 4
        if arch == "pooled":
            self.merge = nn.Sequential(nn.Linear(3 * dim, dim), nn.SiLU(), nn.Linear(dim, dim))
        else:
            self.qkv = nn.Linear(dim, 3 * dim)
            self.proj = nn.Linear(dim, dim)
        self.ff = nn.Sequential(
            nn.LayerNorm(dim),
            nn.Linear(dim, 3 * dim),
            nn.SiLU(),
            nn.Dropout(0.04),
            nn.Linear(3 * dim, dim),
        )

    def forward(self, z, context):
        y = self.norm(z)
        n, m, d = y.shape
        if self.arch == "pooled":
            avg = torch.matmul(context, y).reshape(n, 1, d * 2)
            h = self.merge(torch.cat([y, avg.expand(-1, m, -1)], dim=-1))
        else:
            k = self.heads
            q, a, v = self.qkv(y).reshape(n, m, 3, k, d // k).permute(2, 0, 3, 1, 4).unbind(0)
            h = nn.functional.scaled_dot_product_attention(q, a, v, attn_mask=context)
            h = self.proj(h.transpose(1, 2).reshape(n, m, d))
        z = z + h
        return z + self.ff(z)


class Bridge(nn.Module):
    def __init__(self, arch, width=WIDTH, depth=DEPTH):
        super().__init__()
        if arch not in ARCHS:
            raise ValueError("Unknown model")
        self.arch = arch
        self.role = nn.Embedding(16, width)
        self.input = nn.Linear(6 + 10 + 1, width)
        self.phase = nn.Sequential(nn.Linear(9, width), nn.SiLU(), nn.Linear(width, width))
        self.register_buffer("freq", torch.tensor([1.0, 2.0, 3.0, 4.0]) * math.pi)
        self.blocks = nn.ModuleList(Mix(arch, width) for _ in range(depth))
        if arch == "geometry":
            self.edge = nn.Sequential(nn.Linear(13, 32), nn.SiLU(), nn.Linear(32, 4))
        self.read = nn.Sequential(nn.LayerNorm(width), nn.Linear(width, 10))

    def setup(self, role, geom, valid, lock):
        if self.arch == "pooled":
            pool = torch.stack([valid, lock], 1).float()
            return pool / pool.sum(-1, keepdim=True).clamp(min=1)
        bias = (~valid)[:, None, None, :].to(geom.dtype) * (-1e4)
        if self.arch == "geometry":
            bias = bias + self.edge(relation(role, geom)).permute(0, 3, 1, 2)
        return bias

    def forward(self, role, geom, moving, known, z, t, context):
        t = t.reshape(-1, 1)
        phase = self.freq * t
        time = self.phase(torch.cat([t, phase.cos(), phase.sin()], -1))
        h = (
            self.input(torch.cat([geom, z, known.float()[..., None]], -1))
            + self.role(role)
            + time[:, None, :]
        )
        for layer in self.blocks:
            h = layer(h, context)
        return self.read(h) * moving[:, :, None]


def noise_mix(model, batch, u, frac, t, noise):
    role, geom, style, valid = batch
    known = condition(valid, u, frac)
    moving = valid & ~known
    delta = (style - noise) * moving[..., None]
    corrupt = (style - (1 - t.reshape(-1, 1, 1)) * delta) * valid[..., None]
    context = model.setup(role, geom, valid, known)
    predicted = model(role, geom, moving, known, corrupt, t, context)
    # Equal weight per independent screen, avoiding dominance by dense apps.
    return ((predicted - delta).square().mean(-1).sum(1) / moving.sum(1)).mean()


@torch.inference_mode()
def draw(model, batch, known, noise, steps=24):
    """Explicitly mask all unobserved fields before the first network call."""
    role, geom, fields, valid = batch
    if torch.any(known & ~valid):
        raise ValueError("Invalid anchors")
    moving = valid & ~known
    z = torch.where(known[..., None], fields, noise) * valid[..., None]
    context = model.setup(role, geom, valid, known)
    t = torch.zeros(len(z), 1, device=z.device)
    dt = 1.0 / steps
    for i in range(steps):
        t.fill_(i * dt)
        v = model(role, geom, moving, known, z, t, context)
        # Midpoint integration at the same step count for all candidates.
        z = z + dt * model(role, geom, moving, known, z + 0.5 * dt * v, t + 0.5 * dt, context)
    return z
