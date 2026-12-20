"""Offline frozen visual features for research only. No requests or image output."""

import hashlib
import os
from pathlib import Path
import sys

ROOT = Path(__file__).resolve().parent.parent
LOCAL = ROOT / ".local/night-1221"
DIGEST = "f22797eabf810a75e41de68d378541ebea372122b25c4ce3ef25ff618250c20a"
if (ROOT / ".local/vision-deps").is_dir():
    sys.path.insert(0, str(ROOT / ".local/vision-deps"))
for name in ("OMP_NUM_THREADS", "OPENBLAS_NUM_THREADS", "MKL_NUM_THREADS"):
    os.environ[name] = "1"
import numpy as np
from PIL import Image
import onnxruntime as ort


def engine():
    model = LOCAL / "dinov2-small.onnx"
    if hashlib.sha256(model.read_bytes()).hexdigest() != DIGEST:
        raise ValueError("Expected a pinned encoder")
    opts = ort.SessionOptions()
    opts.intra_op_num_threads = 4
    opts.inter_op_num_threads = 1
    opts.add_session_config_entry("session.intra_op.allow_spinning", "0")
    return ort.InferenceSession(str(model), sess_options=opts, providers=["CPUExecutionProvider"])


def encode_batch(net, imgs, size=(224, 224)):
    normalized = (
        np.stack(
            [np.asarray(image.convert("RGB").resize(size, Image.Resampling.BICUBIC)) for image in imgs]
        ).astype(np.float32)
        / 255.0
    )
    tensor = (
        ((normalized - [0.485, 0.456, 0.406]) / [0.229, 0.224, 0.225]).transpose(0, 3, 1, 2).astype("f")
    )
    tokens = net.run(None, {"pixel_values": tensor})[0]
    pooled = tokens[:, 1:].reshape(len(imgs), size[1] // 14, size[0] // 14, 384)
    # Save summaries and coarse spatial contrasts. No images or network credentials.
    A, B = np.array_split(pooled, 2, axis=1)
    lhs, rhs = np.array_split(pooled, 2, axis=2)

    def avg(a):
        return a.mean(axis=(1, 2))

    return np.stack(
        [tokens[:, 0], avg(pooled), pooled.std(axis=(1, 2)), avg(A) - avg(B), avg(lhs) - avg(rhs)],
        axis=1,
    )


def extract(files, ident, size=(224, 224)):
    cache = LOCAL / ("visual_" + ident + ".npz")
    keys = hashlib.sha256(b"".join(hashlib.sha256(p.read_bytes()).digest() for p in files)).hexdigest()
    if cache.exists():
        data = np.load(cache, allow_pickle=False)
        if (
            data["source"].item() != keys
            or tuple(data["size"]) != size
            or data["encoder"].item() != DIGEST
        ):
            raise ValueError("Changed input data")
        return data["features"]
    net = engine()
    batches = []
    for i in range(0, len(files), 8):
        images = []
        for path in files[i : i + 8]:
            with Image.open(path) as image:
                images.append(image.convert("RGB"))
        batches.append(encode_batch(net, images, size))
    vectors = np.concatenate(batches)
    if not np.isfinite(vectors).all() or vectors.shape != (len(files), 5, 384):
        raise ValueError("Invalid activations")
    np.savez_compressed(cache, features=vectors, source=keys, size=size, encoder=DIGEST)
    return vectors


if __name__ == "__main__":
    from training import graphic_rank as gr

    _, paths = gr.load(False)
    print(extract([gr.DATA / p for p in paths], "taste").shape)
