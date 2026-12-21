"""Fixed subject-estimator inputs for learning expected visibility loss.

The image cannot be updated by this code. The only action is one setting of
object-position. The target is the difference from a centred viewport.
"""

from dataclasses import dataclass
from pathlib import Path
from training import framing_review as framing
from training.framing_review import (
    PICK,
    DEV,
    base,
    net,
    fit,
    stop,
    digest,
    data,
    metric,
    art,
    json,
    np,
    torch,
    K,
)

ROOT = framing.OUT.parent / "move-v1"
N = 16


@dataclass
class Sample:
    group: np.ndarray
    features: np.ndarray
    truth: np.ndarray
    active: np.ndarray


def teacher():
    batch, manifest = data.load()
    _, source = fit.source(batch, manifest)
    info = json.loads(PICK.read_bytes())
    if framing.source(source) != info["source"] or json.loads(DEV.read_bytes())["frozen"] != digest(
        PICK
    ):
        raise RuntimeError("Teacher source changed")
    return batch, source, info["choice"]


def public_maps(batch, source, choice):
    """One prediction from each seed without that image's object family."""
    scores = np.zeros((len(batch["x"]), len(net.SEEDS), N * N), dtype="f")
    pos = net.TIMES.index(choice["epoch"])
    for j, seed in enumerate(net.SEEDS):
        for k in range(K):
            stop()
            fit.check(k, choice["kind"], seed, source)
            v = data.folds(batch["group"], (k,))[1]
            path = fit.folder(k, choice["kind"], seed)
            with np.load(path / "valid.npz", allow_pickle=False) as z:
                if not np.array_equal(z["ids"], v):
                    raise ValueError("Invalid held-out subjects")
                scores[v, j] = z["outputs"][pos]
    return scores


@torch.inference_mode()
def other_maps(batch, source, choice):
    predictions = []
    x = torch.tensor(batch["x"], dtype=torch.float32).permute(0, 3, 1, 2) / 255
    for seed in net.SEEDS:
        stop()
        m = fit.restore(K, choice["kind"], seed, source, choice["epoch"])
        v = net.predict(m, x).cpu().numpy()
        predictions.append(v.reshape(len(x), N * N))
    return np.stack(predictions, axis=1)


def visible(maps, operator):
    subscripts = "nsm,tpm->ntps" if operator.ndim == 3 else "nsm,ntpm->ntps"
    return np.einsum(subscripts, maps, operator, optimize=True)


def describe(maps, legacy, color, operator):
    # No annotations, file names, task index or group membership.
    if (
        maps.ndim != 3
        or maps.shape[-1] != N * N
        or maps.min() < 0
        or not np.allclose(maps.sum(2), 1.0, atol=1.0e-5)
    ):
        raise ValueError("Invalid probability map")
    avg = maps.mean(1)
    base = np.stack([avg, legacy, color, np.full_like(avg, 1 / (N * N))], axis=1)
    exposure = visible(base, operator)
    origin = exposure[:, :, :1]
    change = exposure - origin

    def broadcast(a):
        return np.broadcast_to(a, change.shape[:3])

    p = visible(maps, operator)
    delta = p - p[:, :, :1]
    # These are geometric proxies only. The truth enters in a separate array.
    channels = [
        *np.moveaxis(np.broadcast_to(origin, exposure.shape), -1, 0),
        *np.moveaxis(change, -1, 0),
        *np.moveaxis(abs(change), -1, 0),
        p.std(-1),
        delta.min(-1),
        delta.max(-1),
        delta.std(-1),
        change[:, :, :, 0] - change[:, :, :, 1],
        change[:, :, :, 0] - change[:, :, :, 2],
        broadcast(np.abs(metric.POS - 0.5)),
        broadcast(change[..., 0].max(2, keepdims=True)),
        broadcast(change[..., 0].min(2, keepdims=True)),
        broadcast(np.square(avg).sum(1)[:, None, None]),
        broadcast(abs(legacy - avg).sum(1)[:, None, None]),
        broadcast(abs(color - avg).sum(1)[:, None, None]),
    ]
    x = np.stack(channels, axis=-1).astype("f")
    if not np.isfinite(x).all() or x.shape[-1] != 24:
        raise ValueError("Bad transfer features")
    return x


def assemble(batch, maps, matrix):
    truth, op, valid = matrix
    start = metric.baselines(batch)
    x = describe(maps, start["legacy"], start["color"], op)
    if truth.shape != x.shape[:-1] or not np.isfinite(truth).all():
        raise ValueError("Wrong observations")
    return Sample(batch["group"], x, truth.astype("f"), valid)


def development():
    """Prior weights are frozen. Only public and training gallery here."""
    public, stamp, control = teacher()
    gallery = art.load("train")
    group_a = assemble(public, public_maps(public, stamp, control), data.matrix(public))
    group_b = assemble(gallery, other_maps(gallery, stamp, control), metric.data("train", gallery))
    if not group_a.active.all() or len(group_a.group) != 1104 or len(group_b.group) != 34:
        raise ValueError("Training inventory changed")
    sig = dict(
        subject=digest(PICK),
        maps=digest(DEV),
        source=digest(__file__),
        protocol=digest(Path(__file__).with_name("move_protocol.md")),
        teacher=control,
        train=art.signature("train"),
        geometry=digest(metric.__file__),
    )
    return group_a, group_b, sig


if __name__ == "__main__":
    torch.set_num_threads(2)
    a, b, v = development()
    for d in (a, b):
        print(d.features.shape, int(d.active.sum()), np.unique(d.group, return_counts=True)[1].tolist())
