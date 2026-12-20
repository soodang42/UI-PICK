"""Generate another layout with a chosen screen as context.

An experiment on numeric role/rectangle sets only. No asset or text is read.
The context belongs to the same app but is a different page. One reference
is sampled without inspecting the unknown coordinates of the requested page.
For paired tests, keep role counts, noise and locked elements exactly fixed.
"""

from training import family_data as data, layout_flow as flow
from training.layout_flow import np, torch, nn, F, base, inv, json, time, sha256, copy, math, corpus
from collections import defaultdict
from threadpoolctl import threadpool_limits
import argparse

ROOT = data.OUT / "transfer-v1"
KINDS = ("blank", "pool", "reference")


def pairs(apps, seed):
    """Random non-self partner per screen. Nothing from another package."""
    rng = np.random.default_rng(seed)
    table = defaultdict(list)
    for i, k in enumerate(apps):
        table[k].append(i)
    refs = np.zeros(len(apps), dtype=int)
    for entries in table.values():
        if len(entries) < 2:
            raise ValueError("No other screen is available")
        shuffled = rng.permutation(entries)
        refs[shuffled] = np.roll(shuffled, 1)
    if np.any(apps[refs] != apps) or np.any(refs == np.arange(len(refs))):
        raise ValueError("Pairing failed")
    return refs


def dataset(part, device):
    x, apps = data.read(part)
    sizes = (x[:, :, 0] != 0).sum(1)
    return torch.as_tensor(x, device=device, dtype=torch.long), apps, sizes


class Read(nn.Module):
    """Reference tokens are separate from editable tokens and never move."""

    def __init__(self, width):
        super().__init__()
        self.width = width
        self.lookup = nn.Sequential(nn.LayerNorm(width), nn.Linear(width, width))
        self.kv = nn.Sequential(nn.LayerNorm(width), nn.Linear(width, width * 2))
        self.combine = nn.Linear(width, width)
        self.weight = nn.Parameter(torch.full((width,), 0.15))

    def prepare(self, x):
        return self.kv(x).unflatten(-1, (2, self.width // 32, 32)).permute(2, 0, 3, 1, 4).unbind(0)

    def forward(self, x, kv, allow):
        q = self.lookup(x).unflatten(-1, (self.width // 32, 32)).transpose(1, 2)
        att = F.scaled_dot_product_attention(q, *kv, attn_mask=allow)
        return x + self.weight * self.combine(att.transpose(1, 2).flatten(2))


class Companion(flow.Motion):
    def __init__(self, kind, width=256, layers=8):
        super().__init__(width=width, layers=layers)
        if kind not in KINDS:
            raise ValueError("Unknown mode")
        self.kind = kind
        if kind != "blank":
            self.encode = nn.Sequential(
                nn.Linear(width, width), nn.SiLU(), nn.Linear(width, width), nn.LayerNorm(width)
            )
            self.hint = nn.Linear(width, width, bias=False)
        self.stages = nn.ModuleDict(
            {str(i): Read(width) for i in range(1, layers, 2)} if kind == "reference" else {}
        )

    def reference(self, rows, mask=None):
        if self.kind == "blank" or rows is None:
            return None
        ids = rows[..., 0]
        live = ids > 0
        if mask is not None:
            live = live & mask
        z = flow.geometry(rows[..., 1:])
        coord = flow.harmonic(rows[..., 1:].float() / flow.QUANTA, self.rates)
        x = self.encode(self.box(torch.cat([z, coord], -1)) + self.tag(ids))
        avg = (x * live[:, :, None]).sum(1) / live.sum(1, keepdims=True).clamp_min(1)
        return self.hint(avg), {k: m.prepare(x) for k, m in self.stages.items()}, live[:, None, None, :]

    def forward(self, z, tags, flags, t, fixed, context=None):
        ctx = self.condition(
            torch.cat((flow.harmonic(t, self.time), t, flags, flow.tag_count(tags)), dim=1)
        )
        if context is not None:
            ctx = ctx + context[0]
        x = self.box(torch.cat((z, flow.harmonic(flow.bounds(z), self.rates)), -1))
        x = x + self.tag(tags) + self.lock(fixed.long())
        key = (tags > 0)[:, None, None, :]
        for i, block in enumerate(self.core):
            x = block(x, ctx, key)
            layer = str(i)
            if context is not None and layer in self.stages:
                x = self.stages[layer](x, context[1][layer], context[2])
        return self.out(x)

    def condition_on(self, rows, mask=None):
        context = self.reference(rows, mask)
        return lambda *values: self(*values, context=context)


def step(model, data, choice, idx, training):
    inputs, _, sizes = data
    refs = choice[idx]
    n = int(sizes[idx].max())
    m = int(sizes[refs].max())
    x = inputs[idx, :n]
    context = inputs[refs, :m]
    # The same dropout variates are consumed by every baseline. Always
    # retain one non-padding reference element when a reference is present.
    visibility = torch.rand(context.shape[:2], device=x.device)
    valid = context[:, :, 0] > 0
    best = visibility.masked_fill(~valid, -1.0).argmax(dim=1, keepdim=True)
    mask = (visibility > 0.11).scatter_(1, best, True)
    bound = model.condition_on(context, mask if training else None)
    clues = torch.zeros((len(idx), len(corpus.CONTROL)), device=x.device)
    return flow.learn(bound, x, clues, "structural", validation=not training)


@torch.no_grad()
def estimate(model, held, device):
    x, apps, sizes = held
    losses = []
    with torch.random.fork_rng(devices=[device] if device.type == "cuda" else []):
        for draw in (4901, 124909):
            torch.manual_seed(draw)
            ids = pairs(apps, draw)
            scores = torch.zeros(len(x), device=device)
            for rows, n in flow.batch(128, sizes, None):
                scores[rows] = step(model, held, ids, rows, False)
            losses.append(scores)
    return float(torch.stack(losses).mean())


def fingerprint():
    return [sha256((data.OUT / f"{part}.npz").read_bytes()).hexdigest() for part in ("train", "valid")]


def folder(kind, width, layers, epochs, seed):
    return ROOT / f"{kind}-{width}-{layers}-{epochs}-{seed}"


def load(path, device):
    cfg = json.loads((path / "completed.json").read_bytes())
    weights = path / "best.safetensors"
    if cfg["source"] != fingerprint() or sha256(weights.read_bytes()).hexdigest() != cfg["weights"]:
        raise ValueError("Unrecognized paired model")
    network = Companion(**cfg["params"])
    network.load_state_dict(base.load_file(str(weights)), strict=True)
    return network.to(device).eval(), cfg


def fit(train, held, args, seed, kind, device):
    dest = folder(kind, args.width, args.layers, args.epochs, seed)
    dest.mkdir(exist_ok=True, parents=True)
    if (dest / "completed.json").exists():
        _, cfg = load(dest, device)
        if cfg["batch"] != args.batch:
            raise ValueError("Unexpected batch")
        print("done", dest.name, flush=True)
        return
    source = fingerprint()
    x, groups, sizes = train
    torch.manual_seed(seed)
    params = dict(kind=kind, width=args.width, layers=args.layers)
    model = Companion(**params).to(device)
    target = copy.deepcopy(model).eval().requires_grad_(False)
    optimizer = torch.optim.AdamW(model.parameters(), lr=0.00042, betas=(0.9, 0.98), weight_decay=0.024)
    warmup = 4
    steps = math.ceil(len(x) / args.batch)
    active = device.type == "cuda" and torch.cuda.is_bf16_supported()
    log = []
    top = math.inf
    start = time.monotonic()
    print(
        "start",
        dest.name,
        device,
        int(sum(p.numel() for p in model.parameters())),
        len(x),
        len(held[0]),
        flush=True,
    )
    torch.manual_seed(seed + 2218)
    for e in range(1, args.epochs + 1):
        inv.check_stop()
        refs = pairs(groups, seed + e * 123)
        values = []
        rng = np.random.default_rng(seed + e * 9903)
        cost = np.maximum(sizes, sizes[refs])
        model.train()
        for j, (idx, n) in enumerate(flow.batch(args.batch, cost, rng)):
            if j % 12 == 0:
                inv.check_stop()
            it = (e - 1) * steps + j + 1
            ratio = it / (steps * args.epochs)
            lr = 0.00042 * min(
                it / (steps * warmup), 0.07 + 0.93 * 0.5 * (1.0 + math.cos(ratio * math.pi))
            )
            optimizer.param_groups[0]["lr"] = lr
            optimizer.zero_grad(set_to_none=True)
            with torch.autocast(device.type, dtype=torch.bfloat16, enabled=active):
                per = step(model, train, refs, idx, True)
                value = per.mean()
            value.backward()
            nn.utils.clip_grad_norm_(model.parameters(), 1.5)
            optimizer.step()
            with torch.no_grad():
                torch._foreach_lerp_(
                    list(target.parameters()), list(model.parameters()), 1.0 / min(it, 155)
                )
            values.append(per.detach())
        if e > 4 and e % 3 and e != args.epochs:
            continue
        loss = float(torch.cat(values).mean())
        val = estimate(target, held, device)
        if not math.isfinite(loss + val):
            raise ValueError("Nonfinite loss")
        info = dict(
            epoch=e,
            train=round(loss, 6),
            score=round(val, 6),
            seconds=round(time.monotonic() - start, 2),
        )
        if val < top:
            top = val
            best = info
            digest = flow.save_model(target, dest / "best.safetensors")
        log.append(info)
        result = dict(
            source=source,
            params=params,
            weights=digest,
            seed=seed,
            history=log,
            best=best,
            batch=args.batch,
        )
        base.write(result, dest / "progress.json")
        if e % 15 == 0 or e in (1, 3, args.epochs):
            print(dest.name, info, best["epoch"], flush=True)
    base.write(result, dest / "completed.json")


def launch(args):
    device = base.select_device()
    train, held = (dataset(k, device) for k in ("train", "valid"))
    if set(train[1]) & set(held[1]):
        raise ValueError("Shared packages")
    for seed in base.SEEDS[: args.seeds]:
        for kind in KINDS if args.kind == "all" else [args.kind]:
            fit(train, held, args, seed, kind, device)


if __name__ == "__main__":
    cli = argparse.ArgumentParser()
    cli.add_argument("--kind", choices=(*KINDS, "all"), default="all")
    cli.add_argument("--width", type=int, default=256)
    cli.add_argument("--layers", type=int, default=8)
    cli.add_argument("--seeds", type=int, choices=(1, 2, 3), default=1)
    cli.add_argument("--batch", type=int, default=128)
    cli.add_argument("--epochs", type=int, default=180)
    with base.awake(True), threadpool_limits(limits=2):
        launch(cli.parse_args())
