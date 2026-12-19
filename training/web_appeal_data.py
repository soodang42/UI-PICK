"""Fetch only public Harvard Dataverse V1 files into the ignored local training folder."""
import csv
import hashlib
import io
import json
from pathlib import Path
import re
from shutil import copyfileobj
from statistics import mean
from urllib.request import urlopen
import zipfile

from PIL import Image

DATA = Path(__file__).resolve().parents[1]/".local/webbeauty"
API = "https://dataverse.harvard.edu/api/"
DOI = "doi:10.7910/DVN/XEYNYW"
FILES = {
    "README-1.txt": (3655372, "ec576218000c5b9167bff0b9a561cb1743a52c8baf347826ca33fc34e158ef7a"),
    "aesthetics.txt": (3654441, "3741f758c1eb3cb9f3803d8d3f36cc0620c7fc7d0039a8df50e910cabfd4563e"),
    "stimuli.zip": (3654444, "7c96278adbd9594d118ab79fa1be37f8440c1edc6e7f963b133ccd0adb57c7dd"),
}


def fetch():
    DATA.mkdir(parents=True, exist_ok=True)
    metadata = DATA/"dataverse.json"
    if not metadata.exists():
        with urlopen(API+"datasets/:persistentId/?persistentId="+DOI, timeout=90) as response:
            metadata.write_bytes(response.read())
    version = json.loads(metadata.read_text(encoding="utf-8"))["data"]["latestVersion"]
    if version["datasetPersistentId"] != DOI or version["license"]["rightsIdentifier"] != "CC0-1.0":
        raise ValueError("Please review the revised dataset or license")
    for name, (file_id, expected) in FILES.items():
        dest = DATA/name
        current = dest if dest.exists() else DATA/(name+".part")
        if current != dest:
            with urlopen(API+"access/datafile/"+str(file_id), timeout=180) as response, current.open("wb") as f:
                copyfileobj(response, f)
        with current.open("rb") as f:
            if hashlib.file_digest(f, "sha256").hexdigest() != expected:
                raise ValueError("Unexpected content in "+name)
        if current != dest:
            current.replace(dest)


def labels():
    (DATA/"stimuli").mkdir(exist_ok=True)
    records, ids = [], set()
    with (DATA/"aesthetics.txt").open(encoding="utf-8", newline="") as f, zipfile.ZipFile(DATA/"stimuli.zip") as archive:
        reader = csv.reader(f, delimiter="\t")
        header = next(reader)
        for filename, *values in reader:
            if not re.fullmatch(r"[a-zA-Z0-9_-]+\.png", filename) or filename in ids:
                raise ValueError("Duplicate or invalid stimulus name")
            ids.add(filename)
            ratings = [float(v) for v in values if v != "NA"]
            if not ratings or len(values) != len(header)-1 or not all(1 <= v <= 7 for v in ratings):
                raise ValueError("Invalid rating row")
            rel = "stimuli/"+filename
            pixels = archive.read(rel)
            with Image.open(io.BytesIO(pixels)) as image:
                image.verify()
            (DATA/rel).write_bytes(pixels)
            uid = filename[:-4]
            records.append([uid, uid, rel, mean(ratings)])
    with (DATA/"labels.csv").open("w", encoding="utf-8", newline="") as f:
        writer = csv.writer(f)
        writer.writerow(("id", "group", "path", "score"))
        writer.writerows(records)
    print(f"{len(records)} local image-rating pairs")


if __name__ == "__main__":
    fetch()
    labels()
