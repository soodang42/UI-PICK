"""Read only the four reviewed Google Research CSVs. See training/visual.md."""
import csv
import hashlib
import io
import urllib.request
from collections import defaultdict
from pathlib import Path
from statistics import mean

ROOT = Path(__file__).resolve().parents[1]
SCREEN = "053a4a1c4737969def99fd36084d7adf3715798f"
CRIT = "adc92136cdaecf6a5c8bb85af08594dd9271eb00"
HASHES = {
    "train": "b72f4e217eefb4be19a7df3843faface942978d037b6505cd4a9a93d4aac1690",
    "valid": "a1f5928168d2dc71e70f41f8dcd7cc8f855d76bde709ddfd4b58e4660aa18457",
    "test": "db247ac02ce875c49c3429ae0bdfef0039cacc663598c61b7541f24342537f98",
    "uicrit": "148646535e0dc5c89a6bac44e050a60e209a258f638e90f4578724f77882d8ce",
}


def verified_csv(key, download=False, cache=ROOT / ".local"):
    expected = HASHES[key]
    if key == "uicrit":
        folder, repo, revision, name = "uicrit", "uicrit", CRIT, "uicrit_public.csv"
    else:
        folder, repo, revision, name = "screenai", "screen_annotation", SCREEN, key + ".csv"
    path = cache / folder / name
    missing = not path.exists()
    if missing and download:
        url = f"https://raw.githubusercontent.com/google-research-datasets/{repo}/{revision}/{name}"
        with urllib.request.urlopen(url, timeout=90) as response:
            data = response.read()
    else:
        if missing:
            raise FileNotFoundError(f"{path} missing. Run fit_visual.py --download")
        data = path.read_bytes()
    if hashlib.sha256(data).hexdigest() != expected:
        raise ValueError(f"SHA-256 mismatch for {name}. Check source and license before updating.")
    if missing:
        path.parent.mkdir(exist_ok=True, parents=True)
        with path.open("xb") as stream:
            stream.write(data)
    return csv.DictReader(io.StringIO(data.decode("utf-8-sig"), newline=""))


def ratings(rows):
    # Each screen has equal weight even when the number of raters varies.
    grouped = defaultdict(list)
    for row in rows:
        score = int(row["aesthetics_rating"])
        if not 1 <= score <= 10:
            raise ValueError("Out-of-range aesthetics rating")
        grouped[row["rico_id"]].append(score)
    return {key: mean(scores) for key, scores in grouped.items()}, sum(map(len, grouped.values()))
