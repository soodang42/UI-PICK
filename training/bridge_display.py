"""Train joint appearance distributions inside the display gamut.

Compare a learned bounded RGB distribution and explicit foreground / background
separation. Both use the same screen encoders as the unbounded comparator.
All operations are on measured numerical descriptors, not artwork.
"""

from training import bridge_fit as fit
from training.bridge_fit import m, base, torch, np
from training.role_layers import CHANNEL, CONE
from pathlib import Path
from hashlib import sha256
import argparse
from functools import lru_cache

MODES = ("rgb", "separated")
EPS = 0.01


@lru_cache(maxsize=4)
def matrices(device, dtype):
    return tuple(
        torch.tensor(a.T.copy(), dtype=dtype, device=device)
        for a in (CHANNEL, CONE, np.linalg.inv(CHANNEL), np.linalg.inv(CONE))
    )


def linear(lab):
    _, _, a, b = matrices(lab.device, lab.dtype)
    return (lab @ a).pow(3) @ b


def oklab(rgb):
    a, b, _, _ = matrices(rgb.device, rgb.dtype)
    return (rgb @ b).clamp(min=0).pow(1 / 3) @ a


def project(lab):
    # Keep luminance & hue. Find representable chroma by contraction toward
    # neutral gray. Only in the separated representation and the projected
    # control. Does not encode preferred colors or synthesize user artwork.
    L = lab[..., :1].clamp(0, 1)
    ab = lab[..., 1:]

    def valid(s):
        value = linear(torch.cat([L, s * ab], dim=-1))
        return ((value >= -1e-6) & (value <= 1.000001)).all(-1, keepdim=True)

    hi = torch.ones_like(L)
    lo = valid(hi).to(L.dtype)
    for _ in range(13):
        mid = (hi + lo) * 0.5
        ok = valid(mid)
        lo = torch.where(ok, mid, lo)
        hi = torch.where(ok, hi, mid)
    return torch.cat((L, ab * lo), -1)


def encode(style, mode):
    raw = style / style.new_tensor(m.SCALE) + style.new_tensor(m.CENTER)
    lab = raw[..., :6].unflatten(-1, (2, 3))
    if mode == "rgb":
        v = linear(lab).clamp(0, 1)
        rgb = torch.where(v <= 0.0031308, v * 12.92, v.pow(1 / 2.4) * 1.055 - 0.055)
        log = torch.log((rgb + EPS) / (1 + EPS - rgb))
        r, g, b = log.unbind(-1)
        # A luminance-like axis and two independent differences prevent
        # neutral colors from dominating all three error terms.
        z = torch.stack([(r + g + b) / 8.4, (r - g) * 0.68, (b - g) * 0.9], -1)
    elif mode == "separated":
        surface, ink = lab[..., 0, 0], lab[..., 1, 0]
        diff = surface - ink
        d = diff.abs().clamp(0.12, 1)
        center = torch.minimum(surface, ink) / (1 - d).clamp(min=0.00001)
        center = torch.where(d > 0.99999, 0.5, center)
        signed = diff.sign() * (0.2 + 1.45 * ((d - 0.12) / 0.88).sqrt())
        z = lab * 10
        z[..., 0, 0] = (center - 0.5) * 2
        z[..., 1, 0] = signed
    else:
        raise ValueError(mode)
    return torch.cat((z.flatten(-2), style[..., 6:]), -1)


def decode(v, mode):
    z = v[..., :6].unflatten(-1, (2, 3))
    if mode == "rgb":
        value, d1, d2 = z.unbind(-1)
        g = (value * 8.4 - d1 / 0.68 - d2 / 0.9) / 3
        log = torch.stack((g + d1 / 0.68, g, g + d2 / 0.9), -1)
        rgb = (log.sigmoid() * (1 + 2 * EPS) - EPS).clamp(0, 1)
        lin = torch.where(rgb <= 0.04045, rgb / 12.92, ((rgb + 0.055) / 1.055).pow(2.4))
        lab = oklab(lin)
    elif mode == "separated":
        f = ((z[..., 0, 0] + 1) * 0.5).clamp(0, 1)
        value = z[..., 1, 0]
        gap = (0.12 + 0.88 * ((value.abs() - 0.2) / 1.45).clamp(0, 1).square()).clamp(min=0.12001)
        low = f * (1.0 - gap)
        raw = z / 10
        raw[..., 0, 0] = torch.where(value >= 0, low + gap, low)
        raw[..., 1, 0] = torch.where(value >= 0, low, low + gap)
        lab = project(raw)
    elif mode == "projected":
        raw = v / v.new_tensor(m.SCALE) + v.new_tensor(m.CENTER)
        lab = project(raw[..., :6].unflatten(-1, (2, 3)))
    else:
        raise ValueError(mode)
    colors = (lab.flatten(-2) - v.new_tensor(m.CENTER[:6])) * v.new_tensor(m.SCALE[:6])
    return torch.cat([colors, v[..., 6:]], -1)


def transform(batch, mode):
    role, geo, x, valid = batch
    return role, geo, encode(x, mode) * valid[..., None], valid


def version():
    return {**fit.version(), "codec": sha256(Path(__file__).read_bytes()).hexdigest()}


def config(mode, arch, seed):
    return {**fit.config(arch, seed, 112, 4), "target": mode}


def main(args):
    device = base.select_device()
    torch.set_float32_matmul_precision("highest")
    train, train_ids = fit.dataset("train", device)
    dev, dev_ids = fit.dataset("dev", device)
    if set(train_ids) & set(dev_ids):
        raise ValueError("Source leak")
    code = version()
    for mode in MODES:
        for batch in (train, dev):
            z = transform(batch, mode)[2][batch[3]]
            rgb = decode(z, mode)
            source = batch[2][batch[3]]
            delta = (rgb - source).abs()
            print(mode, "roundtrip", float(delta.mean()), float(delta.max()), flush=True)
            if delta.mean() > 0.004 or not torch.isfinite(delta).all():
                raise ValueError("Check codec conversion")
    if args.test:
        return
    torch.set_float32_matmul_precision("high")
    for seed in base.SEEDS:
        for mode in MODES:
            for arch in m.ARCHS:
                fit.train(
                    transform(train, mode), transform(dev, mode), config(mode, arch, seed), device, code
                )


if __name__ == "__main__":
    cli = argparse.ArgumentParser()
    cli.add_argument("--test", action="store_true")
    with base.awake(True):
        main(cli.parse_args())
