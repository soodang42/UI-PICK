"""Measure only synthetic WebSight v0.1 renders. Never run HTML or load assets."""
from collections import Counter
import hashlib
import io
from pathlib import Path
import re
import shutil
from tempfile import TemporaryDirectory
import urllib.request

import numpy as np
from PIL import Image
import pyarrow.parquet as pq
from sklearn.cluster import KMeans
from sklearn.preprocessing import StandardScaler

from .visual_data import ROOT

REV = "b11f8172f89c992b56ac702319e02c428cca4a4e"
FILE = "train-00000-of-00071-eb722b04b83e13b7.parquet"
SHA256 = "ba100b1687fc52a6cb6fa6cb7d96d22a0fbd69d686274d1ea9accef85b85e4fd"
SOURCE = "https://huggingface.co/datasets/HuggingFaceM4/WebSight"
ASSET = re.compile(r"https?:|//|data:|url\s*\(|@import|src(?:set)?\s*=|"
                   r"<\s*(?:img|svg|script|link|video|audio|embed|object|canvas|iframe|picture)\b", re.I)
FIELDS = ("luminance", "contrast", "color_range", "color_coverage", "bright", "dark", "asymmetry",
          "top_edges", "middle_edges", "bottom_edges", "top_light", "middle_light", "bottom_light",
          "top_color", "middle_color", "bottom_color")


def verified_path(download):
    path = ROOT / ".local/websight-v01" / FILE

    def verify(candidate):
        with candidate.open("rb") as stream:
            if hashlib.file_digest(stream, "sha256").hexdigest() != SHA256:
                raise ValueError(f"WebSight v0.1 SHA-256 mismatch: {candidate}")

    if path.exists():
        verify(path)
    elif download:
        path.parent.mkdir(parents=True, exist_ok=True)
        with TemporaryDirectory(dir=path.parent) as temp:
            tmp = Path(temp) / FILE
            url = f"{SOURCE}/resolve/{REV}/data/{FILE}"
            with urllib.request.urlopen(url, timeout=120) as response, tmp.open("xb") as stream:
                shutil.copyfileobj(response, stream)
            verify(tmp)
            tmp.rename(path)
    else:
        raise FileNotFoundError(f"{path} missing. Use --download")
    return path


def measure(image):
    # Keep the team's 16 descriptors. Preserve web aspect ratios and trim 5%
    # at both vertical edges instead of stretching wide pages into phone screens.
    w, h = image.size
    height = min(320, max(24, round(96*h/w)))
    small = image.convert("RGB").resize((96, height))
    pad = max(1, round(.05*height))
    rgb = np.asarray(small, dtype=float)[pad:-pad, 4:-4]/255
    lum = rgb @ [.2126, .7152, .0722]
    saturation = np.ptp(rgb, axis=2)
    edges = np.hypot(*np.gradient(lum))
    features = [lum.mean(), lum.std(), saturation.mean(), (saturation > .22).mean(),
                (lum > .88).mean(), (lum < .18).mean(), abs(lum-np.fliplr(lum)).mean()]
    for field in (edges > .08, lum, saturation):
        features.extend(band.mean() for band in np.array_split(field, 3))
    hue, sat, value = np.asarray(small.convert("HSV"), dtype=float).reshape(-1, 3).T/255
    bins = np.histogram(hue, bins=12, range=(0, 1), weights=sat*sat*value)[0]
    dominant = int(bins.argmax()) if bins.sum() > .01*len(hue) else -1
    return features, dominant, hashlib.sha256(small.tobytes()).digest()


def fit(download=False):
    count = Counter()
    groups = {"train": [], "test": []}
    seen = set()
    parquet = pq.ParquetFile(verified_path(download))
    for batch in parquet.iter_batches(batch_size=32, columns=["image", "text"]):
        for row in batch.to_pylist():
            count["rows"] += 1
            if not row["text"] or ASSET.search(row["text"]):
                count["asset_filter"] += 1
                continue
            with Image.open(io.BytesIO(row["image"]["bytes"])) as image:
                if image.width*image.height > 12_000_000 or min(image.size) < 96:
                    count["size_filter"] += 1
                    continue
                vector, hue, digest = measure(image)
            if digest in seen:
                count["duplicate"] += 1
                continue
            seen.add(digest)
            split = "test" if int.from_bytes(digest[:4], "big") % 5 == 0 else "train"
            groups[split].append((vector, hue))

    x, hues = zip(*groups["train"])
    scaler = StandardScaler().fit(x)
    km = KMeans(n_clusters=12, random_state=42, n_init=10).fit(scaler.transform(x))
    test = scaler.transform([v for v, _ in groups["test"]])
    predicted = km.cluster_centers_[km.predict(test)]
    profiles = []
    for i, center in enumerate(scaler.inverse_transform(km.cluster_centers_)):
        votes = Counter(h for h, label in zip(hues, km.labels_) if label == i)
        profiles.append(dict(count=sum(votes.values()), **dict(zip(FIELDS, center.round(5).tolist())),
                             hue_counts=[votes[k] for k in range(12)]))
    report = dict(count, train=len(x), test=len(test), sha256=SHA256,
                  mean_mse=round(float(np.mean(test**2)), 5),
                  prototype_mse=round(float(np.mean((test-predicted)**2)), 5))
    return profiles, report
