"""Train an unordered set generator on public training annotations.

Learn movement from independent noise to a set of boxes, conditioned on a bag
of roles, weak action cues and optionally locked rectangles. No screen index,
canonical position or layout catalogue is given to the denoiser. Only scalar
coordinates are produced by the research code.
"""

from training import sequence_fit as base, inventory_fit as inv
from training.sequence_model import torch, nn, F, corpus, np
from training.refine_screen import source
from hashlib import sha256
import argparse
import copy
import json
import math
import time

ROOT = corpus.OUT / "flow-v1"
QUANTA = corpus.QUANTA
LAYERS = ("independent", "paired", "structural")


def geometry(boxes):
    b = boxes.float() / QUANTA
    center = b.unflatten(-1, (2, 2)).mean(-1)
    length = b[..., 1::2] - b[..., ::2]
    extent = length.clamp_min(1 / QUANTA).log()
    return torch.cat(((center - 0.5) * 3.5, extent + 2.0), -1)


def bounds(params):
    mid = params[..., :2] / 3.5 + 0.5
    size = (params[..., 2:] - 2.0).clamp(-6, 1).exp()
    return torch.stack((mid - size / 2, mid + size / 2), dim=-1).flatten(-2)


def project(params):
    corners = bounds(params)
    keys = (corners * QUANTA).round().long()
    small = keys[..., ::2].clamp(0, QUANTA - 1)
    large = keys[..., 1::2].clamp(1, QUANTA)
    return torch.stack((small, torch.maximum(small + 1, large)), dim=-1).flatten(-2)


def tag_count(code):
    k = F.one_hot(code, corpus.DIM).float().sum(1)
    return torch.log1p(k[:, 1:])


def harmonic(z, frequencies):
    phase = z[..., None] * frequencies
    return torch.cat((phase.sin(), phase.cos()), -1).flatten(-2)


class SetBlock(nn.Module):
    def __init__(self, width):
        super().__init__()
        self.h = width // 32
        self.qkv = nn.Linear(width, 3 * width)
        self.norm1 = nn.LayerNorm(width)
        self.norm2 = nn.LayerNorm(width)
        self.proj = nn.Linear(width, width)
        self.ff = nn.Sequential(
            nn.Linear(width, width * 3), nn.GELU(approximate="tanh"), nn.Linear(width * 3, width)
        )
        self.affine = nn.Linear(width, 4 * width)
        nn.init.zeros_(self.affine.weight)
        nn.init.zeros_(self.affine.bias)

    def forward(self, x, ctx, visible):
        qoffset, qscale, foffset, fscale = self.affine(ctx[:, None, :]).chunk(4, -1)
        z = self.norm1(x) * (qscale + 1) + qoffset
        q, k, v = self.qkv(z).unflatten(-1, (3, self.h, 32)).permute(2, 0, 3, 1, 4).unbind(0)
        z = F.scaled_dot_product_attention(q, k, v, attn_mask=visible)
        x = x + self.proj(z.transpose(1, 2).flatten(2))
        return x + self.ff(self.norm2(x) * (fscale + 1) + foffset)


class Motion(nn.Module):
    def __init__(self, width=192, layers=5):
        super().__init__()
        if width % 32:
            raise ValueError("Width must be a multiple of 32")
        self.tag = nn.Embedding(corpus.DIM, width, padding_idx=0)
        self.lock = nn.Embedding(2, width)
        self.register_buffer("rates", torch.pi * 2 ** torch.arange(-1, 4).float())
        self.register_buffer("time", torch.pi * 2 ** torch.arange(0, 6).float())
        self.condition = nn.Sequential(
            nn.Linear(12 + 1 + len(corpus.CONTROL) + corpus.DIM - 1, width),
            nn.SiLU(),
            nn.Linear(width, width),
            nn.SiLU(),
        )
        self.box = nn.Linear(4 + 4 * 10, width)
        self.core = nn.ModuleList([SetBlock(width) for _ in range(layers)])
        self.out = nn.Sequential(nn.LayerNorm(width), nn.Linear(width, 4))

    def forward(self, z, tags, flags, t, fixed):
        ctx = self.condition(torch.cat((harmonic(t, self.time), t, flags, tag_count(tags)), dim=1))
        x = self.box(torch.cat((z, harmonic(bounds(z), self.rates)), -1))
        x = x + self.tag(tags) + self.lock(fixed.long())
        key = (tags > 0)[:, None, None, :]
        for block in self.core:
            x = block(x, ctx, key)
        return self.out(x)


def coupled(noise, truth, roles, locked):
    # Exchangeable items of the same type: match their vertical ranks on
    # training data only. Sampling uses ordinary Gaussian noise in both cases.
    group = roles + locked.long() * corpus.DIM
    left = (group.float() * 4 + noise[..., 1].tanh()).argsort(1)
    right = (group.float() * 4 + truth[..., 1].tanh()).argsort(1)
    order = torch.gather(left, 1, right.argsort(1))
    return noise.gather(1, order[:, :, None].expand(-1, -1, 4))


def relations(exact, decoded, valid):
    # Learn observed seams, separations and aligned centers for each set.
    # Do not assume every intersection is invalid: parent/child and overlay
    # relationships stay unconstrained unless separated in the training view.
    keep = valid[:, :, None] & valid[:, None, :]
    keep = keep & ~torch.eye(valid.size(1), device=valid.device, dtype=torch.bool)

    def anchors(b):
        a, c, y, u = b.unbind(-1)
        return torch.stack((a, c, a + c, y, u, y + u), dim=-1)

    def gap(b):
        # Positive when there is space between the two boxes on either axis.
        lo = b[..., ::2]
        hi = b[..., 1::2]
        return (lo[:, :, None, :] - hi[:, None, :, :]).amax(-1)

    def scaled(error, mask):
        return (error * mask).sum((1, 2)) / mask.sum((1, 2)).clamp_min(1)

    learned = anchors(decoded)
    expected = anchors(exact)
    tied = (expected[:, :, None, :] - expected[:, None, :, :]).abs() < 1e-5
    distance = (learned[:, :, None, :] - learned[:, None, :, :]).abs()
    # Only punish departures where there was a shared line in the source.
    difference = (distance * tied).sum(-1) / tied.sum(-1).clamp_min(1)
    alignment = scaled(difference, keep & tied.any(-1))
    margin = gap(exact)
    blank = margin >= -1e-6
    overlap = F.relu(margin.clamp(0, 0.022) - gap(decoded))
    separation = scaled(overlap, blank & keep)
    fixed = decoded.clamp(0, 1)
    spill = ((decoded - fixed).abs().sum(-1) * valid).sum(-1) / valid.sum(-1).clamp_min(1)
    return alignment, separation, spill


def learn(net, data, flags, method, validation=False):
    tags = data[..., 0]
    valid = tags > 0
    clean = geometry(data[..., 1:])
    n = len(data)
    u = torch.rand(n, 1, device=tags.device)
    fraction = torch.rand(n, 1, device=tags.device) * 0.65
    locked = (
        valid
        & (torch.rand_like(tags, dtype=torch.float) < fraction)
        & (torch.rand_like(fraction) < 0.45)
    )
    # Guarantee an unknown element for every screen without fixing an index.
    unknown = torch.rand_like(tags, dtype=torch.float).masked_fill(~valid, -1.0).argmax(-1, keepdim=True)
    locked.scatter_(1, unknown, False)
    noise = torch.randn_like(clean)
    if method in ("paired", "structural"):
        noise = coupled(noise, clean, tags, locked)
    z = torch.lerp(noise, clean, u.unsqueeze(2))
    z = torch.where(locked[..., None], clean, z)
    if not validation:
        flags = flags * (torch.rand_like(flags) > 0.1) * (torch.rand_like(u) > 0.14)
    estimate = net(z, tags, flags, u, locked).float()
    velocity = clean - noise
    mask = (valid & ~locked).float()
    loss = (estimate - velocity).square().mean(-1)
    per = (loss * mask).sum(1) / mask.sum(1).clamp_min(1)
    if method == "structural" and not validation:
        # Absolute error near the end of the path carries layout signal.
        # Intermediate conditional means at high noise need not correspond
        # to a realizable arrangement, so the auxiliary loss fades there.
        decoded = bounds(z + (1 - u[:, :, None]) * estimate)
        decoded = torch.where(locked[..., None], bounds(clean), decoded)
        exact = data[..., 1:].float() / QUANTA
        alignment, overlap, spill = relations(exact, decoded, valid)
        per = per + (2.8 * alignment + 32.0 * overlap + 3.0 * spill) * ((u[:, 0] - 0.36) * 2.5).clamp(
            0.0, 1.0
        )
    return per


def prepare(raw, split, device):
    rows, flags, sizes, ids = source(raw, split, device)
    if len(ids) != (raw[3] == split).sum():
        raise ValueError("Check for exclusions")
    return rows, flags, sizes, ids


def batch(n, sizes, rng):
    for ind, m in base.m.batches(n, sizes, rng):
        yield ind, min(96, ((m + 7) // 8) * 8)


@torch.inference_mode()
def outcomes(net, validation, method, device):
    x, a, sizes, _ = validation
    total = []
    with torch.random.fork_rng(devices=[device] if device.type == "cuda" else []):
        torch.manual_seed(661009)
        for ix, n in batch(144, sizes, None):
            total.append(learn(net, x[ix, :n], a[ix], method, True))
    return float(torch.cat(total).mean())


@torch.inference_mode()
def generate(net, roles, flags, fixed, observed, steps, initial=None, progress=False):
    z = initial if initial is not None else torch.randn((*roles.shape, 4), device=roles.device)
    if observed is not None:
        locked = geometry(observed)
    elif fixed.any():
        raise ValueError("Locked elements must be observed")
    else:
        locked = torch.zeros_like(z)
    z = torch.where(fixed[:, :, None], locked, z)
    n = len(roles)

    def velocity(point, t):
        step = point.new_full((n, 1), t)
        return net(point, roles, flags, step, fixed).float().masked_fill(fixed[:, :, None], 0.0)

    for k in range(steps):
        if progress:
            inv.check_stop()
        v = velocity(z, k / steps)
        z = z + velocity(z + v * (0.5 / steps), (k + 0.5) / steps) / steps
    if not torch.isfinite(z).all():
        raise ValueError("Diverging integration")
    boxes = project(z)
    live = (roles > 0) & ~fixed
    over = ((bounds(z) < -1e-6) | (bounds(z) > 1.0 + 1e-6)).any(-1) & live
    if observed is not None and not torch.equal(boxes[fixed], observed[fixed].long()):
        raise ValueError("A pinned box has changed")
    return torch.cat((roles[:, :, None], boxes), dim=-1), over.sum(1) / live.sum(1).clamp_min(1)


def folder(args, seed):
    return ROOT / f"{args.method}-{args.width}-{args.layers}-{args.epochs}-{seed}"


def save_model(net, dest):
    temp = dest.with_suffix(".partial")
    digest = inv.descriptor(net, temp)
    temp.replace(dest)
    return digest


def load(folder, device):
    cfg = json.loads((folder / "results.json").read_bytes())
    file = folder / "best.safetensors"
    if base.signature() != cfg["source"] or sha256(file.read_bytes()).hexdigest() != cfg["weights"]:
        raise ValueError("Incompatible flow checkpoint")
    net = Motion(**cfg["params"]).to(device)
    net.load_state_dict(base.load_file(str(file)), strict=True)
    return net.eval(), cfg


def train(train_set, val_set, device, args, seed):
    dest = folder(args, seed)
    dest.mkdir(exist_ok=True, parents=True)
    if (dest / "results.json").exists():
        _, cfg = load(dest, device)
        print("existing", dest.name, cfg["best"], flush=True)
        return
    rng = np.random.default_rng(seed)
    torch.manual_seed(seed)
    params = dict(width=args.width, layers=args.layers)
    net = Motion(**params).to(device)
    shadow = copy.deepcopy(net).eval().requires_grad_(False)
    opts = torch.optim.AdamW(net.parameters(), lr=0.00048, weight_decay=0.02, betas=(0.9, 0.98))
    rows, flags, lengths, ids = train_set
    log = []
    top = math.inf
    dtype_ok = device.type == "cuda" and torch.cuda.is_bf16_supported()
    start = time.monotonic()
    window = math.ceil(len(rows) / args.batch)
    all_steps = window * args.epochs
    print("training", dest.name, "steps", all_steps, device, "bf16", dtype_ok, flush=True)
    for epoch in range(1, args.epochs + 1):
        inv.check_stop()
        losses = []
        for step, (idx, n) in enumerate(batch(args.batch, lengths, rng)):
            if step % 15 == 0:
                inv.check_stop()
            it = (epoch - 1) * window + step + 1
            opts.param_groups[0]["lr"] = 0.00048 * min(
                it / (window * 3), 0.08 + 0.92 * (1 + math.cos(math.pi * it / all_steps)) / 2
            )
            opts.zero_grad(set_to_none=True)
            with torch.autocast(device.type, dtype=torch.bfloat16, enabled=dtype_ok):
                value = learn(net, rows[idx, :n], flags[idx], args.method)
            value.mean().backward()
            nn.utils.clip_grad_norm_(net.parameters(), 1.5)
            opts.step()
            with torch.no_grad():
                torch._foreach_lerp_(
                    list(shadow.parameters()), list(net.parameters()), max(0.008, 1 / min(125, it))
                )
            losses.append(value.detach())
        loss = float(torch.cat(losses).mean())
        score = outcomes(shadow, val_set, args.method, device)
        if not math.isfinite(loss + score):
            raise ValueError("Nonfinite validation loss")
        metrics = dict(
            epoch=epoch,
            training=round(loss, 6),
            validation=round(score, 6),
            seconds=round(time.monotonic() - start, 1),
        )
        log.append(metrics)
        if score < top:
            digest = save_model(shadow, dest / "best.safetensors")
            best = metrics
            top = score
        record = dict(
            params=params,
            source=base.signature(),
            method=args.method,
            seed=seed,
            weights=digest,
            best=best,
            history=log,
            training=len(rows),
            dev=len(val_set[0]),
        )
        base.write(record, dest / "progress.json")
        if epoch % 8 == 0 or epoch in (1, 3, args.epochs):
            print(dest.name, metrics, flush=True)
    base.write(record, dest / "results.json")


if __name__ == "__main__":
    p = argparse.ArgumentParser()
    p.add_argument("--method", choices=LAYERS, required=True)
    p.add_argument("--epochs", default=96, type=int)
    p.add_argument("--width", default=192, type=int)
    p.add_argument("--layers", default=5, type=int)
    p.add_argument("--batch", default=128, type=int)
    p.add_argument("--seeds", default=1, type=int, choices=(1, 2, 3))
    args = p.parse_args()
    with base.awake(True):
        device = base.select_device()
        raw = corpus.read()
        tr, va = (prepare(raw, k, device) for k in (0, 1))
        for seed in base.SEEDS[: args.seeds]:
            train(tr, va, device, args, seed)
