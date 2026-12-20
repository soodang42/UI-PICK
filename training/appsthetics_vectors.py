"""Fixed activation study with two local encoders. No remote calls or rendering."""

from training import interface_features as clip, appsthetics_data as ds
from training.appsthetics_data import np, ZipFile, sha256
import time

STORE = ds.ROOT / "uiclip-v1.npz"
VECTORS = ("pooled", "position", "patch", "local", "grid", "baseline")


def signature():
    return sha256((clip.WEIGHTS + clip.LEXICON + ds.DIGEST + ds.digest(ds.INPUT)).encode()).hexdigest()


def load():
    with np.load(STORE, allow_pickle=False) as v:
        if v["version"].item() != signature():
            raise ValueError("Visual encoder signature mismatch")
        return {k: v[k] for k in VECTORS}


def spatial(net, images):
    """7x7 vectors from the middle and final layers of a whole-image pass."""
    import torch

    z = np.stack([np.asarray(im.resize((224, 224), ds.Image.Resampling.BICUBIC)) for im in images])
    rgb = z.astype(np.float32) / 255.0
    y = (rgb - np.asarray(clip.NORM, dtype="f")) / np.asarray(clip.SCALE, dtype="f")
    pixels = torch.as_tensor(np.ascontiguousarray(y.transpose(0, 3, 1, 2)), device=net.device)
    seq = net.vision_model(pixel_values=pixels, output_hidden_states=True)
    a = seq.hidden_states[6][:, 1:]
    b = seq.last_hidden_state[:, 1:]
    return torch.cat([a, b], -1).half().cpu().numpy()


def extract():
    import torch

    start = time.monotonic()
    if STORE.exists():
        print("existing", len(load()["pooled"]))
        return
    if ds.digest(ds.ARCHIVE) != ds.DIGEST:
        raise ValueError("Unexpected data")
    part, _, _, _ = ds.release(ds.INPUT)
    config = signature()
    values = []
    with torch.inference_mode(), ZipFile(ds.ARCHIVE) as archive:
        rows = ds.read_records(archive)
        if not np.array_equal(part, [r[2] for r in rows]):
            raise ValueError("Key order changed")
        net, tokenizer = clip.frozen()
        cues = clip.concepts(net, tokenizer)
        for pos in range(0, len(rows), 8):
            ds.check_stop()
            source = [ds.picture(archive, r[1]) for r in rows[pos : pos + 8]]
            pooled, distance, patch = clip.encode(net, source)
            grid = spatial(net, source)
            signals = np.einsum("nd,qkd->nqk", pooled, cues)
            reference = (signals[:, :, 0] - signals[:, :, 1]).mean(1)
            values.append((pooled, distance, patch, signals, grid, reference))
            if pos % 120 == 0:
                print(pos, round(time.monotonic() - start, 2), flush=True)
    tensors = {key: np.concatenate(cols) for key, cols in zip(VECTORS, zip(*values), strict=True)}
    if any(not np.isfinite(v).all() or len(v) != len(rows) for v in tensors.values()):
        raise ValueError("Bad features")
    ds.save(STORE, version=config, **tensors)
    print("ready", len(rows), round(time.monotonic() - start, 1), flush=True)


if __name__ == "__main__":
    with ds.awake(True):
        extract()
