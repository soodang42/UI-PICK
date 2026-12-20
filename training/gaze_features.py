"""UEyes first-second aggregate fixations and stimulus features, no individual data."""

from training import visual_encoder as v, gaze_data as gd
from training.visual_encoder import LOCAL, np, Image
from scipy.ndimage import gaussian_filter, uniform_filter
from hashlib import sha256
from io import BytesIO
from concurrent.futures import ThreadPoolExecutor
import argparse
import zlib

OUT = LOCAL / "observations"
DIMENSIONS = {"mobile": (14, 24), "web": (24, 14)}
FIRST = 3044331783


def measured(path, entry, focus, grid):
    rgb = path.read_bytes()
    if zlib.crc32(rgb) != entry.CRC:
        raise ValueError("Unverified stimulus")
    width, height = grid
    shape = (width * 14, height * 14)
    with Image.open(BytesIO(rgb)) as src, Image.open(BytesIO(focus)) as fix:
        if src.size != fix.size:
            raise ValueError("Stimulus / aggregate dimension mismatch")
        content = src.convert("RGB")
        thumb = np.asarray(content.resize((12, 20), Image.Resampling.BILINEAR))
        sample = np.asarray(content.resize(shape, Image.Resampling.BICUBIC), dtype="f") / 255.0
        # Dots have different area at different screen sizes; each stimulus has
        # unit total mass. This is an aggregate map, not individual point data.
        density = np.asarray(
            fix.convert("L").resize((width * 4, height * 4), Image.Resampling.BOX), dtype="f"
        )
        heat = density.reshape(height, 4, width, 4).mean(axis=(1, 3))
    if heat.sum() == 0:
        return None
    mass = heat / heat.sum()
    # Smooth for fitting only. The held-out scoring uses raw aggregate mass.
    smooth = gaussian_filter(mass, 0.8, mode="reflect")
    manual = statistics(sample, height, width)
    return sample, thumb, mass, smooth, manual


def statistics(rgb, h, w):
    """Coarse luminance and edge statistics, in the same units for either device."""
    light = rgb @ np.array([0.299, 0.587, 0.114], dtype="f")
    color = np.ptp(rgb, axis=-1)
    dy, dx = np.gradient(light)

    def cells(a):
        return a.reshape(h, 14, w, 14).transpose(0, 2, 1, 3).reshape(h, w, -1)

    def one(z):
        a = cells(z)
        mean = a.mean(axis=2)
        with_neighbours = uniform_filter(mean, 5, mode="reflect")
        return (mean, a.std(axis=2), np.abs(mean - with_neighbours), np.abs(mean - mean.mean()))

    return np.stack(
        (
            *one(light),
            *one(color),
            *one(np.abs(dx)),
            *one(np.abs(dy)),
            *one(np.hypot(dx, dy)),
            *one((light < 0.25).astype("f")),
        ),
        axis=-1,
    )


def extract(group, domain, net, archive, blob):
    grid = DIMENSIONS[domain]
    w, h = grid

    def work(name):
        return measured(
            gd.image_path(name),
            archive["images/" + name],
            gd.unpack(blob, FIRST, archive[gd.FIX + name]),
            grid,
        )

    with ThreadPoolExecutor(max_workers=3) as pool:
        rows = list(pool.map(work, group))
    samples = [r[0] if r is not None else np.zeros((h * 14, w * 14, 3), dtype="f") for r in rows]
    z = (
        ((np.stack(samples) - [0.485, 0.456, 0.406]) / [0.229, 0.224, 0.225])
        .astype("f")
        .transpose(0, 3, 1, 2)
    )
    token = net.run(None, {"pixel_values": z})[0][:, 1:].reshape(len(rows), h, w, 384)
    if not np.all(np.isfinite(token)):
        raise ValueError("Nonfinite representation")
    for i, (name, row) in enumerate(zip(group, rows)):
        dest = OUT / (name + ".npz")
        key = sha256(name.encode()).hexdigest()
        if row is None:
            np.savez_compressed(dest, missing=True, key=key, encoder=v.DIGEST)
            continue
        _, thumb, mass, smooth, manual = row
        np.savez_compressed(
            dest,
            missing=False,
            key=key,
            encoder=v.DIGEST,
            mass=mass,
            smooth=smooth,
            hand=manual,
            tokens=token[i].astype("f2"),
            thumb=thumb,
        )


def prepare(held=False):
    OUT.mkdir(exist_ok=True, parents=True)
    archive = gd.index()
    records = gd.labels(archive)
    blob = gd.MAP.read_bytes()
    net = None
    for domain in DIMENSIONS:
        part = "Test" if held else "Train"
        ids = [k for k, label in records.items() if label == (domain, part)]
        files = [k for k in ids if gd.image_path(k).exists()]
        needed = [k for k in files if not (OUT / (k + ".npz")).exists()]
        if needed and net is None:
            net = v.engine()
        for start in range(0, len(needed), 8):
            if (LOCAL / "STOP").exists():
                return
            extract(needed[start : start + 8], domain, net, archive, blob)
        print(domain, part, len(files), "/", len(ids), len(needed), "added", flush=True)


if __name__ == "__main__":
    gate = argparse.ArgumentParser()
    gate.add_argument("--held", action="store_true")
    args = gate.parse_args()
    if args.held and not (LOCAL / "fixation-development.json").exists():
        raise SystemExit("Expected locked development run")
    prepare(args.held)
