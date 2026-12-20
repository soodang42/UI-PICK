"""Learn co-occurrence of UI attributes with explicit tokens and matched noise.

Pilot against exact same pair sets as the small energy networks. One context
per member. No changed-column or other side is available to the scorer.
"""

from training import joint_energy as joint
from training.joint_energy import torch, nn, F, base, np, pair, night, OUT, Path, sha256, time
from threadpoolctl import threadpool_limits
import argparse

RESULTS = OUT / "token-pilot-v1"
CANDIDATES = {
    "sum": ("common", "sum", 0.17),
    "affinity": ("common", "affinity", 0.24),
    "relation": ("extended", "affinity", 0.32),
}
D = 64
STEPS = (2, 4, 8, 12, 18, 26)
BATCH = 512


class Read(nn.Module):
    def __init__(self):
        super().__init__()
        self.heads = 4
        self.qkv = nn.Sequential(nn.LayerNorm(D), nn.Linear(D, 3 * D, bias=False))
        self.down = nn.Linear(D, D)
        self.ff = nn.Sequential(nn.LayerNorm(D), nn.Linear(D, D * 2), nn.GELU(), nn.Linear(D * 2, D))

    def forward(self, x):
        q, k, v = (
            self.qkv(x)
            .reshape(len(x), x.shape[1], 3, self.heads, D // self.heads)
            .permute(2, 0, 3, 1, 4)
        )
        z = F.scaled_dot_product_attention(q, k, v).transpose(1, 2).reshape(len(x), x.shape[1], D)
        x = x + self.down(z)
        return x + self.ff(x)


class Agreement(nn.Module):
    def __init__(self, vocab, fields, mode):
        super().__init__()
        self.mode = mode
        self.features = fields
        self.mask = vocab
        self.token = nn.Embedding(vocab + 1, D, padding_idx=vocab)
        self.bias = nn.Parameter(torch.randn(1, fields, D) * 0.09)
        nn.init.normal_(self.token.weight, std=0.11)
        with torch.no_grad():
            self.token.weight[vocab].zero_()
        if mode == "sum":
            self.blocks = nn.Sequential(Read(), Read(), Read(), nn.LayerNorm(D))
            self.readout = nn.Linear(D, 1, bias=False)
        elif mode == "affinity":
            self.blocks = nn.Sequential(Read(), nn.LayerNorm(D))
            self.readout = nn.Linear(D, D, bias=False)
            self.first = nn.Linear(D, 1, bias=False)
            self.register_buffer("exclude", torch.eye(fields, dtype=torch.bool)[None])
        else:
            raise ValueError("Unknown architecture")

    def forward(self, x):
        z = self.token(x) + self.bias
        active = x != self.mask
        if self.mode == "sum":
            signal = self.readout(self.blocks(z)).squeeze(-1)
            return (signal * active).sum(1) / self.features**0.5
        # Train an interaction score, giving zero direct interaction to a
        # missing value instead of treating missingness as a design feature.
        keys = self.readout(self.blocks(z))
        terms = torch.bmm(keys, z.transpose(1, 2))
        allowed = active[:, :, None] & active[:, None, :] & ~self.exclude
        local = terms.masked_fill(~allowed, 0.0).sum(-1) / self.features**0.5
        return (local + self.first(z).squeeze(-1) * active).sum(1)


def experiments():
    rows = []
    version = []
    # Pin the source now, so that subsequent daily jobs cannot rotate rows
    # beneath any of the held-fold estimators.
    refs = sorted((OUT / "train").glob("batch-*.bin"))
    choose = [pair.COLUMNS.index(k) for k in joint.FIELDSETS["extended"]]
    for file in refs:
        z = file.read_bytes()
        payload = z[64:]
        if (
            z[:32].hex() != pair.data.BASE
            or len(payload) != 7272 * len(pair.COLUMNS)
            or z[32:64] != sha256(payload).digest()
        ):
            raise ValueError("Changed training subset")
        rows.append(pair.unpack(payload, choose))
        version.append(z[32:64].hex())
    if len(set(version)) != 16 or len(rows) != 16:
        raise ValueError("Missing or repeated batch")
    return np.stack(rows), joint.folds.partitions(), version


@torch.no_grad()
def compare(model, x, y):
    model.eval()
    res = []
    for first, second in zip(x.split(384), y.split(384), strict=True):
        a, b = model(torch.cat((first, second))).chunk(2)
        res.append((a - b).float().cpu().numpy())
    result = np.concatenate(res)
    if not np.isfinite(result).all():
        raise ValueError("Invalid gaps")
    return result


def run_one(device, train, held, kind, seed, fold, version):
    dest = RESULTS / f"{kind}-{fold}-{seed}.npz"
    if dest.is_file():
        with np.load(dest, allow_pickle=False) as info:
            if info["version"].item() != version:
                raise ValueError("Stale trial")
        return
    torch.manual_seed(seed)
    rng = np.random.default_rng(seed)
    which, style, drop = CANDIDATES[kind]
    names = joint.FIELDSETS[which]
    a, b, role = joint.holdout(held, fold)
    x, y, z = (joint.encoded(v, names, device) for v in (a, b, train))
    size = int(joint.vocabulary(names)[0].sum())
    net = Agreement(size, len(names), style).to(device)
    opt = torch.optim.AdamW(net.parameters(), lr=0.0018, betas=(0.9, 0.98), weight_decay=0.04)
    sched = torch.optim.lr_scheduler.CosineAnnealingLR(opt, T_max=max(STEPS), eta_min=0.00009)
    fp = device.type == "cuda" and torch.cuda.is_bf16_supported()
    seen = 0
    history = []
    start = time.monotonic()
    for ep in range(1, max(STEPS) + 1):
        joint.stop()
        net.train()
        i, c, j = joint.make_pairs(train, rng, ep)
        if not len(i):
            raise ValueError("No contrasts")
        tensor = torch.as_tensor(np.stack((i, c, j)), device=device)
        for k, chunk in enumerate(tensor.split(BATCH, 1)):
            if k % 36 == 0:
                joint.stop()
            ix, col, donor = chunk
            left = z[ix]
            right = left.clone()
            right[torch.arange(len(ix), device=device), col] = z[donor, col]
            masked = joint.jitter(left, right, size, drop)
            opt.zero_grad(set_to_none=True)
            with torch.autocast(device.type, dtype=torch.bfloat16, enabled=fp):
                plus, minus = net(torch.cat(masked)).chunk(2)
            err = F.softplus(minus.float() - plus.float()).mean()
            err.backward()
            nn.utils.clip_grad_norm_(net.parameters(), 1.5)
            opt.step()
        seen += len(i)
        sched.step()
        if ep in STEPS:
            values = compare(net, x, y)
            history.append(values)
            print(
                kind,
                fold,
                seed,
                ep,
                round(time.monotonic() - start, 1),
                pair.evaluate(values, role)["all"],
                flush=True,
            )
    tmp = dest.with_suffix(".tmp")
    with tmp.open("wb") as f:
        np.savez_compressed(f, seen=seen, version=version, gaps=np.stack(history), kind=role)
    tmp.replace(dest)


def run(args):
    RESULTS.mkdir(parents=True, exist_ok=True)
    rows, groups, hashes = experiments()
    version = joint.digest(
        dict(config=joint.config(hashes), program=sha256(Path(__file__).read_bytes()).hexdigest())
    )
    device = base.select_device()
    for g in args.groups:
        x, test = joint.split(rows, groups, g)
        for method in args.methods or list(CANDIDATES):
            for seed in joint.SEEDS[: args.seeds]:
                run_one(device, x, test, method, seed, g, version)


if __name__ == "__main__":
    cli = argparse.ArgumentParser()
    cli.add_argument("--groups", type=int, nargs="+", choices=range(8), default=[0, 7])
    cli.add_argument("--seeds", type=int, choices=range(1, 4), default=1)
    cli.add_argument("--methods", nargs="+", choices=list(CANDIDATES))
    with night.awake(True), threadpool_limits(limits=2):
        run(cli.parse_args())
