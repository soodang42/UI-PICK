"""Offline UI-specific image features for a pairwise preference experiment.

Uses BIG Lab's web-pair encoder. The human-pair checkpoint is deliberately
excluded so that the research evaluation is more meaningful.
"""

import os
from pathlib import Path
import sys
from hashlib import sha256

ROOT = Path(__file__).resolve().parents[1]
for directory in ("torch-deps", "ui-clip-deps"):
    folder = ROOT / ".local" / directory
    if folder.is_dir():
        sys.path.insert(0, str(folder))
os.environ.update(HF_HUB_OFFLINE="1", HF_HUB_DISABLE_TELEMETRY="1", TOKENIZERS_PARALLELISM="false")

from training import discern_data as ds
from training.discern_data import LOCAL, Image, np

REV = "619672e7a6b52f6c0cf5015bb1cb188383457b9b"
WEIGHTS = "01b0a5bad8184f91e27445156a46c2ec128edf6b3834f4903b59c758e7c28cea"
LEXICON = "b556ac8c99757ffb677208af34bc8c6721572114111a6e0aaf5fa69ff0b8d842"
NORM = [0.48145466, 0.4578275, 0.40821073]
SCALE = [0.26862954, 0.26130258, 0.27577711]
QUALITIES = (
    "well-designed",
    "poor design",
    "poor design. bad contrast",
    "poor design. bad alignment",
    "poor design. bad proximity",
    "poor design. bad repetition",
)
# Prespecified, identical for every input. No actual captions or task labels.
CONTEXTS = ("", " a mobile app screen", " user interface", " a web page")


def verified(name, expected):
    path = LOCAL / name
    digest = sha256()
    with path.open("rb") as f:
        for block in iter(lambda: f.read(1024 * 1024), b""):
            digest.update(block)
    if digest.hexdigest() != expected:
        raise ValueError("Unknown encoder or vocabulary")
    return path


def frozen():
    import torch
    from safetensors.torch import load_file
    from tokenizers import Tokenizer
    from transformers import CLIPConfig, CLIPModel

    device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
    torch.set_num_threads(4)
    torch.manual_seed(62)
    cfg = CLIPConfig()
    assert (cfg.vision_config.patch_size, cfg.vision_config.hidden_act) == (32, "quick_gelu")
    net = CLIPModel(cfg)
    net.load_state_dict(load_file(str(verified("interface.safetensors", WEIGHTS))), strict=True)
    net.eval().requires_grad_(False).to(device)
    tokenizer = Tokenizer.from_file(str(verified("interface-words.json", LEXICON)))
    print("offline", device, flush=True)
    return net, tokenizer


def concepts(net, tokenizer):
    import torch

    prompts = [
        [tokenizer.encode("ui screenshot. " + item + "." + c).ids for item in QUALITIES]
        for c in CONTEXTS
    ]
    flat = [row for bundle in prompts for row in bundle]
    w = max(map(len, flat))
    assert all(row[-1] == 49407 and row[0] == 49406 for row in flat)
    ip = torch.tensor([row + [0] * (w - len(row)) for row in flat], device=net.device)
    mask = torch.tensor([[1] * len(row) + [0] * (w - len(row)) for row in flat], device=net.device)
    y = net.get_text_features(input_ids=ip, attention_mask=mask)
    return torch.nn.functional.normalize(y).view(len(CONTEXTS), len(QUALITIES), -1).cpu().numpy()


def segments(image):
    # Evaluate the full long edge, including the end of the last strip.
    w, h = image.size
    n = 224
    factor = n / min(w, h)
    width, height = round(w * factor), round(h * factor)
    image = image.resize((width, height), Image.Resampling.BICUBIC)
    end = max(width, height) - n
    steps = 1 + int(np.ceil(end / n))
    for t in np.linspace(0, end, steps).round().astype(int):
        x, y = (t, 0) if width > height else (0, t)
        yield np.asarray(image.crop((x, y, x + n, y + n)))


def encode(net, images):
    import torch
    import torch.nn.functional as F

    samples = [list(segments(im)) for im in images]
    sizes = [len(z) for z in samples]
    pixels = np.stack([p for group in samples for p in group]).astype("f") / 255
    z = ((pixels - np.array(NORM, dtype="f")) / np.array(SCALE, dtype="f")).transpose(0, 3, 1, 2)
    inp = torch.from_numpy(np.ascontiguousarray(z)).to(net.device)
    token = net.vision_model(pixel_values=inp, output_hidden_states=True)
    whole = net.visual_projection(token.pooler_output)
    # Early layer statistics can encode typography, edges and repeating shapes
    # even when the final contrastive layer is dominated by the product topic.
    early = token.hidden_states[6][:, 1:]
    late = token.last_hidden_state[:, 1:]
    patches = torch.cat([early.mean(1), early.std(1), late.mean(1), late.std(1)], dim=1)
    rows = []
    for blocks, regions in zip(whole.split(sizes), patches.split(sizes)):
        main = F.normalize(blocks.mean(dim=0), dim=0)
        location = blocks[-1] - blocks[0]
        region = regions.mean(0).view(4, -1)
        rows.append((main, location, region))
    return tuple(torch.stack(t).cpu().numpy() for t in zip(*rows))


def path(split):
    return LOCAL / f"ui-vision-1-{split}.npz"


def read(split):
    with np.load(path(split), allow_pickle=False) as obj:
        if (
            obj["encoder"].item() != WEIGHTS
            or obj["lexicon"].item() != LEXICON
            or obj["archive"].item() != ds.PINS[split]
        ):
            raise ValueError("Features from different encoder")
        return {k: obj[k] for k in ("key", "pooled", "location", "patches", "prompts")}


def capture():
    engine = None
    for split in ds.PINS:
        if path(split).exists():
            print(split, len(read(split)["key"]), "unchanged")
            continue
        if engine is None:
            engine, tokenizer = frozen()
            cues = concepts(engine, tokenizer)
        keys = []
        rows = []
        items = []

        def flush():
            rows.append(encode(engine, items))
            items.clear()

        for key, src, image in ds.source_images(split):
            if (LOCAL / "STOP").exists():
                return
            keys.append(key)
            items.append(image)
            if len(items) == 12:
                flush()
                if len(keys) % 120 == 0:
                    print(split, len(keys), flush=True)
        if items:
            flush()
        whole, position, parts = (np.concatenate(m) for m in zip(*rows))
        assert np.allclose(np.linalg.norm(whole, axis=1), 1.0, atol=1e-5)
        assert np.isfinite(parts).all() and np.isfinite(position).all()
        np.savez_compressed(
            path(split),
            key=keys,
            pooled=whole,
            location=position,
            patches=parts,
            prompts=cues,
            encoder=WEIGHTS,
            lexicon=LEXICON,
            archive=ds.PINS[split],
        )
        print(split, len(keys), "complete", flush=True)


if __name__ == "__main__":
    capture()
