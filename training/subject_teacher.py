"""Nested cross-fitting of the foreground teacher. No supervision from UI art."""

from training import subject_data as data
from training.subject_data import np, torch, digest, stop, base, K, ROOT
from torch import nn
from torch.nn import functional as F
from itertools import combinations
from time import monotonic
import json

OUT = ROOT / "teacher"
SEEDS = (151, 367, 739)
STEPS = 45
BLOCKS = tuple(combinations(range(K), 2)) + tuple((i,) for i in range(K))


class Guide(nn.Module):
    def __init__(self):
        super().__init__()
        self.extract = nn.Sequential(
            nn.Conv2d(384, 96, 1), nn.GroupNorm(8, 96), nn.GELU(), nn.Dropout2d(0.25)
        )
        self.interior = nn.Sequential(
            nn.Conv2d(96, 64, 3, padding=1),
            nn.GroupNorm(8, 64),
            nn.GELU(),
            nn.Dropout2d(0.12),
            nn.Conv2d(64, 32, 3, padding=2, dilation=2),
            nn.GroupNorm(4, 32),
            nn.GELU(),
            nn.Conv2d(32, 1, 1),
        )
        self.local = nn.Conv2d(96, 1, 1)

    def forward(self, x):
        raw = F.normalize(x, dim=1) * (384**0.5)
        h = self.extract(raw)
        return (self.local(h) + self.interior(h)).squeeze(1)


def loss(raw, target):
    error = F.binary_cross_entropy_with_logits(raw, target)
    a = raw.sigmoid()
    i = (a * target).sum((1, 2))
    mass = (a + target).sum((1, 2))
    return error + 0.5 * (1 - (2 * i + 1) / (mass + 1)).mean()


def fit(patch, truth, groups, exclude, seed):
    tr, te = data.folds(groups, exclude)
    device = patch.device
    torch.manual_seed(seed)
    p = torch.tensor(tr, device=device)
    model = Guide().to(device=device, memory_format=torch.channels_last)
    opt = torch.optim.AdamW(model.parameters(), lr=0.001, weight_decay=0.1, fused=device.type == "cuda")
    ramp = torch.optim.lr_scheduler.OneCycleLR(
        opt, 0.0012, epochs=STEPS, steps_per_epoch=(len(tr) + 47) // 48, pct_start=0.12
    )
    for _ in range(STEPS):
        stop()
        model.train()
        for ii in p[torch.randperm(len(p), device=device)].split(48):
            h = patch[ii]
            t = truth[ii]
            if torch.rand(1).item() < 0.5:
                h = h.flip(3)
                t = t.flip(2)
            opt.zero_grad(set_to_none=True)
            err = loss(model(h.contiguous(memory_format=torch.channels_last)), t)
            err.backward()
            torch.nn.utils.clip_grad_norm_(model.parameters(), 1.0)
            opt.step()
            ramp.step()
    model.eval()
    with torch.inference_mode():
        out = torch.cat([model(patch[idx]).sigmoid() for idx in np.array_split(te, 12)]).cpu().numpy()
    if not np.isfinite(out).all():
        raise ValueError("Non-finite prediction")
    return te, out


def signature(manifest):
    return dict(
        reader=digest(data.src.__file__),
        data=digest(data.__file__),
        fit=digest(__file__),
        manifest=manifest,
    )


def folder(block):
    if block not in BLOCKS:
        raise ValueError("Bad exclusion")
    return OUT / ("-".join(map(str, block)))


def check(block, groups, stamp):
    f = folder(block)
    meta = json.loads((f / "record.json").read_bytes())
    path = f / "values.npz"
    if meta["stamp"] != stamp or meta["omitted"] != list(block) or meta["sha"] != digest(path):
        raise ValueError("Unmatched training evidence")
    with np.load(path, allow_pickle=False) as z:
        q = z["ids"]
        prob = z["prob"]
        if (
            not np.array_equal(q, data.folds(groups, block)[1])
            or prob.shape != (len(q), 16, 16)
            or not np.isfinite(prob).all()
            or prob.min() < 0
            or prob.max() > 1
        ):
            raise ValueError("Teacher contamination")
    return q, prob, meta["sha"]


def save(inputs, stamp, block):
    _, target, patch, g = inputs
    dest = folder(block)
    dest.mkdir(parents=True, exist_ok=True)
    if (dest / "record.json").is_file():
        check(block, g, stamp)
        return
    start = monotonic()
    maps = []
    for seed in SEEDS:
        ids, prob = fit(patch, target, g, block, seed)
        maps.append(prob)
    prob = np.stack(maps).mean(0)
    path = dest / "values.npz"
    np.savez_compressed(path, ids=ids, prob=prob)
    # This is a diagnostic on a teacher, never a tuning decision or student score.
    t = target[ids].cpu().numpy()
    hard = prob > 0.5
    iou = float(((t * hard).sum((1, 2)) / (t + hard - t * hard).sum((1, 2)).clip(min=1.0e-6)).mean())
    s = round(monotonic() - start, 1)
    base.write(
        dict(stamp=stamp, omitted=list(block), iou=iou, sha=digest(path), seconds=s),
        dest / "record.json",
    )
    print("excluding", block, "scored", len(ids), "IoU", round(iou, 4), "seconds", s, flush=True)


def nested(groups, outer, stamp):
    # Every row given to the student has a map from a teacher that learned
    # on neither the student's outer assessment nor this row's object family.
    if outer not in range(K + 1):
        raise ValueError("Wrong split")
    result = np.zeros((len(groups), 16, 16), dtype="f")
    seen = np.zeros(len(groups), dtype=int)
    marks = {}
    for i in range(K):
        if i == outer:
            continue
        omit = tuple(sorted({i, outer} - {K}))
        idx, prob, sha = check(omit, groups, stamp)
        marks[str(i)] = sha
        mask = groups[idx] == i
        rows = idx[mask]
        result[rows] = prob[mask]
        seen[rows] += 1
    if not np.array_equal(seen, groups != outer):
        raise ValueError("Cross-fit failed")
    return result, marks


def run():
    device = base.select_device()
    batch, manifest = data.load()
    inputs = data.tensors(batch, device)
    stamp = signature(manifest)
    print(device, manifest, flush=True)
    for block in BLOCKS:
        save(inputs, stamp, block)
    for i in range(K + 1):
        nested(batch["group"], i, stamp)
    print("validated all teacher exclusions", flush=True)


if __name__ == "__main__":
    with base.awake(True):
        run()
