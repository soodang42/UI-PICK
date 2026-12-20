"""Freeze three models before inspecting any held-out *localization* labels.

The same 177 public screens were previously measured for a separate rating
prediction task. This is not an untouched sample of new UI PICK designs.
"""

from training import patch_fit as fit, critique_patches as src
from training.patch_fit import torch, np, OUT, SEED, K, H, W
from safetensors.torch import save_file, load_file
from hashlib import sha256
import json
import argparse

FROZEN = OUT / "held-lock.json"
RESULT = OUT / "held-result.json"
EPOCH = 10


def weight(mode, seed):
    return OUT / f"maps-{mode}-{seed}.safetensors"


def digest(path):
    return sha256(path.read_bytes()).hexdigest()


def device():
    torch.set_num_threads(3)
    torch.use_deterministic_algorithms(True)
    return torch.device("cuda" if torch.cuda.is_available() else "cpu")


def freeze():
    if FROZEN.exists() or RESULT.exists():
        raise ValueError("Attribution study is already frozen")
    dev = device()
    ids, groups, y, _, hand, deep = src.read()
    tr = np.arange(len(ids))
    prior = fit.marginal(y, tr)
    buffers = [torch.as_tensor(mat, device=dev) for mat in (hand, deep)]
    lock = dict(
        train=len(tr),
        groups=len(set(groups)),
        methods=fit.SCALES,
        epoch=EPOCH,
        schedule=fit.CYCLES,
        weights={},
        encoder=src.v.DIGEST,
        training=sha256(ids.astype("<i4").tobytes()).hexdigest(),
    )
    for mode in fit.SCALES:
        for seed in SEED:
            dest = weight(mode, seed)
            state = fit.train(mode, seed, tr, None, y, prior, buffers, freeze_at=EPOCH)
            save_file(state, str(dest))
            lock["weights"][dest.name] = digest(dest)
            print(mode, seed, "fitted", flush=True)
    if (src.LOCAL / "STOP").exists():
        return
    with FROZEN.open("x", encoding="utf8") as f:
        json.dump(lock, f, sort_keys=True)


def models(mode, dev):
    lock = json.loads(FROZEN.read_bytes())
    if lock["encoder"] != src.v.DIGEST or lock["epoch"] != EPOCH:
        raise ValueError("Wrong feature encoder or schedule")
    for seed in SEED:
        path = weight(mode, seed)
        if digest(path) != lock["weights"][path.name]:
            raise ValueError("Modified weights")
        params = load_file(str(path), device="cpu")
        offset = params.pop("offset").to(dev)
        stats = []
        for i in range(2 if mode == "scene" else 1):
            stats.append((params.pop(f"mean{i}").to(dev), params.pop(f"scale{i}").to(dev)))
        model = fit.Predictor(mode, sum(len(r[0]) for r in stats) + 6)
        model.load_state_dict(params, strict=True)
        yield model.to(dev).eval().requires_grad_(False), stats, offset


def predict(net, stats, offset, data):
    grid = torch.as_tensor(fit.grid(), device=offset.device)
    results = []
    for j in range(0, len(data[0]), 24):
        layers = []
        for z, (mean, sigma) in zip(data, stats):
            part = torch.as_tensor(z[j : j + 24], device=offset.device).float()
            layers.append(((part - mean) / sigma).clip(-4, 4).permute(0, 3, 1, 2))
        layers.append(grid[None].expand(len(layers[0]), -1, -1, -1))
        logits = net(torch.cat(layers, 1)) + offset[None]
        results.append(logits.flatten(2).softmax(-1).cpu().numpy())
    return np.concatenate(results)


def held():
    if RESULT.exists():
        print("Already recorded")
        return
    cfg = json.loads(FROZEN.read_bytes())
    dev = device()
    _, _, groups, apps, tr, te = src.topics.phone.input_features()
    keys = np.array(src.topics.phone.ordered_ids())
    assert not set(apps[tr]) & set(apps[te]) and not set(groups[tr]) & set(groups[te])
    if sha256(keys[tr].astype("<i4").tobytes()).hexdigest() != cfg["training"]:
        raise ValueError("Split changed")
    subset = keys[te], groups[te]
    folder = OUT / "spatial-held"
    src.capture(subset, folder)
    if (src.LOCAL / "STOP").exists():
        return
    ids, g, y, counts, hand, deep = src.read(subset, folder)
    obs = y.reshape(len(ids), K, H * W)
    values = {}
    for which in cfg["methods"]:
        pred = []
        for net, stats, offset in models(which, dev):
            pred.append(predict(net, stats, offset, (hand, deep)))
        values[which] = np.mean(pred, axis=0)
    base = offset.flatten(1).softmax(-1).cpu().numpy()
    baseline = np.broadcast_to(base, obs.shape)
    table = {"prior": fit.assess("prior", baseline, obs, baseline, g)}
    table.update({k: fit.assess(k, v, obs, baseline, g) for k, v in values.items()})
    table["sceneVsContext"] = fit.assess("scene", values["scene"], obs, values["context"], g)

    def passed(name):
        return all(row[0] > 0 for row in table[name]["all"]["gain95"])

    result = dict(
        eligibleScreens=len(ids),
        groups=len(set(g)),
        apps=len(set(apps[te])),
        labels=counts,
        summary=table,
        lock=digest(FROZEN),
        localized=passed("scene") and passed("sceneVsContext"),
    )
    with RESULT.open("x", encoding="utf8") as f:
        json.dump(result, f, sort_keys=True, allow_nan=False)
    print("marks", counts["marked"]["all"])
    for name, row in table.items():
        print(name, row["all"])


if __name__ == "__main__":
    cli = argparse.ArgumentParser()
    cli.add_argument("action", choices=("freeze", "held"))
    args = cli.parse_args()
    with fit.awake(True):
        freeze() if args.action == "freeze" else held()
