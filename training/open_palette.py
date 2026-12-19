"""Build a tiny coordinated color model from MIT daisyUI CSS tokens only."""
import argparse
import base64
import gzip
import hashlib
import io
import json
import math
import os
from pathlib import Path
import re
import sys
import tarfile
import tempfile
import urllib.request

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from server import open_palette as api

REGISTRY = "https://registry.npmjs.org/daisyui/"
VERSION = "5.8.3"
SHA = ("04232c7ca3a0c71616b78b587b31a49fd551ff8214aad9cf151481bc18dabc8d"
       "e7f2c7e4dadd02135a06938c90252b1de71e9b793d68199b7f594bd57843f8d2")
LICENSE_SHA = "8709e3ac65c84637c422dc8082b893d9997fce093751c77b2f1983bf29dbf9ea"
HELDOUT = {"abyss","business","dim","sunset","autumn","cupcake","corporate","fantasy","emerald","nord"}
ACCENTS = ("primary","secondary","accent")
TOKENS = ("base-100","base-200","base-300","base-content", *ACCENTS, *(c+"-content" for c in ACCENTS))


def check(ok, message):
    if not ok:
        raise ValueError(message)


class FixedOrigin(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *args, **kwargs):
        raise ValueError("Registry redirects are not allowed")


def read(path, limit):
    with urllib.request.build_opener(FixedOrigin()).open(REGISTRY + path, timeout=25) as resp:
        raw = resp.read(limit+1)
        check(0 < len(raw) <= limit, "Unexpected response size")
        return raw


def release():
    doc = json.loads(read("latest", 65536))
    version = doc["version"]
    check(doc["name"] == "daisyui" and doc["license"] == "MIT" and
          re.fullmatch(r"5\.[0-9]{1,5}\.[0-9]{1,5}", version), "Unexpected source")
    path = "-/daisyui-" + version + ".tgz"
    check(doc["dist"]["tarball"] == REGISTRY + path, "Unexpected archive")
    alg, digest = doc["dist"]["integrity"].split("-",1)
    sha = base64.b64decode(digest, validate=True).hex()
    check(alg == "sha512" and len(sha) == 128 and (version != VERSION or sha == SHA), "Invalid integrity")
    return version, sha


def parse(css):
    colors = {}
    for line in css.decode("utf8").splitlines():
        if not line.startswith("--color-"):
            continue
        m = re.fullmatch(r"--color-([a-z0-9-]+): oklch\(([0-9.]+)% ([0-9.]+) ([0-9.]+)\);", line)
        check(m and m[1] not in colors, "Unexpected color token")
        l,c,h = map(float, m.groups()[1:])
        check(0 <= l <= 100 and 0 <= c <= .45 and 0 <= h <= 360, "Invalid OKLCH color")
        colors[m[1]] = api.lab(l/100, c, h)
    check(set(TOKENS) <= colors.keys(), "Missing palette token")
    return colors


def themes(raw, version, sha):
    check(len(raw) <= 2_000_000 and hashlib.sha512(raw).hexdigest() == sha, "Archive integrity mismatch")
    with gzip.GzipFile(fileobj=io.BytesIO(raw)) as gz:
        packed = gz.read(12_000_001)
        check(len(packed) <= 12_000_000, "Archive too large")
    rows = {}
    seen = set()
    with tarfile.open(fileobj=io.BytesIO(packed), mode="r:") as t:
        for i, f in enumerate(t):
            check(i < 2500, "Too many members")
            name = f.name
            if name not in ("package/package.json","package/LICENSE") and not name.startswith("package/theme/"):
                continue
            if name.endswith((".js", ".d.ts")):
                continue
            check(f.isfile() and not f.issparse() and 0 < f.size <= 32768 and name not in seen, "Invalid member")
            seen.add(name)
            b = t.extractfile(f).read()
            if name == "package/LICENSE":
                check(hashlib.sha256(b).hexdigest() == LICENSE_SHA, "License changed")
            elif name == "package/package.json":
                doc = json.loads(b)
                check(doc["name"] == "daisyui" and doc["version"] == version and doc["license"] == "MIT",
                      "Invalid package metadata")
            else:
                m = re.fullmatch(r"package/theme/([a-z0-9-]{1,48})\.css", name)
                check(m, "Unknown theme format")
                rows[m[1]] = parse(b)
    check({"package/LICENSE","package/package.json"} <= seen and 35 <= len(rows) <= 120 and HELDOUT <= rows.keys(),
          "Incomplete archive")
    return rows


def split(rows):
    # Group all accent choices by parent. Block identical surface ramps across splits.
    def ramp(name):
        return tuple(rows[name][k] for k in TOKENS[:3])
    check(not {ramp(k) for k in HELDOUT} & {ramp(k) for k in rows if k not in HELDOUT},
          "Duplicate color family across split")
    train, test = [], []
    for name, row in sorted(rows.items()):
        for role in ACCENTS:
            y = row["base-200"] + row["base-content"] + row[role+"-content"]
            (test if name in HELDOUT else train).append((row["base-100"], row[role], y))
    return train, test


def fit(train):
    # Solve all nine ridge regressions together by pivoted elimination.
    rows = [(api.basis(bg, a), y) for bg, a, y in train]
    n = len(rows[0][0])
    columns = list(zip(*(x + list(y) for x,y in rows)))
    matrix = [[sum(a*b for a,b in zip(columns[i], col)) + (.12 if i == j and i else 0.)
               for j,col in enumerate(columns)] for i in range(n)]
    for i in range(n):
        pivot = max(range(i,n), key=lambda j: abs(matrix[j][i]))
        matrix[i], matrix[pivot] = matrix[pivot], matrix[i]
        matrix[i] = [x/matrix[i][i] for x in matrix[i]]
        for j in range(n):
            if j != i:
                matrix[j] = [x-matrix[j][i]*y for x,y in zip(matrix[j], matrix[i])]
    return [[round(x,9) for x in row] for row in list(zip(*matrix))[n:]]


def evaluate(test, predict):
    errors = [(a-b)**2 for bg, accent, target in test for a,b in zip(target,predict(bg,accent))]
    return round(math.sqrt(sum(errors)/len(errors)),8)


def build(rows, version, sha, previous=None):
    train, test = split(rows)
    w = fit(train)
    means = {}
    for mode in (False,True):
        y = [target for bg,_,target in train if (bg[0] > .6) == mode]
        check(len(y) >= 9, "Too few training examples")
        means[mode] = [sum(col)/len(col) for col in zip(*y)]
    def score(weights):
        return evaluate(test, lambda bg,a: api.predict(weights,bg,a))
    metrics = dict(themes=len(rows), train=len(rows)-len(HELDOUT), heldout=len(HELDOUT),
                   rmse=score(w), baseline_rmse=evaluate(test,lambda bg,_: means[bg[0] > .6]))
    model = dict(schema=1, source="daisyui", version=version, sha512=sha, weights=w, metrics=metrics)
    if previous and (metrics["rmse"] >= score(previous["weights"]) or
                     metrics["rmse"] >= previous["metrics"]["rmse"] or
                     metrics["rmse"] >= .95*metrics["baseline_rmse"]):
        return previous
    check(api.valid_model(model), "Candidate failed validation")
    return model


def refresh(output, previous=None, latest=False, archive=None):
    old = None
    if previous is not None:
        check(previous.is_file() and previous.stat().st_size < 65536, "Invalid previous model")
        prior = previous.read_bytes()
        old = json.loads(prior)
        check(api.valid_model(old), "Previous model failed validation")
    version, sha = release() if latest else (VERSION,SHA)
    if old:
        check(tuple(map(int,version.split("."))) >= tuple(map(int,old["version"].split("."))), "Version rollback")
        check(old["version"] != version or sha == old["sha512"], "Source changed without version bump")
    if old and old["sha512"] == sha and not archive:
        model = old
    else:
        if archive:
            check(archive.stat().st_size <= 2_000_000, "Archive too large")
        raw = archive.read_bytes() if archive else read("-/daisyui-" + version + ".tgz", 2_000_000)
        rows = themes(raw, version, sha)
        if old:
            check(len(rows) >= old["metrics"]["themes"], "Source shrank")
        model = build(rows, version, sha, old)
    content = prior if old is model else (json.dumps(model,sort_keys=True,indent=2)+"\n").encode()
    if not output.exists() or output.read_bytes() != content:
        output.parent.mkdir(parents=True, exist_ok=True)
        with tempfile.NamedTemporaryFile(dir=output.parent, delete=False) as tmp:
            tmp.write(content)
        try:
            os.replace(tmp.name, output)
        finally:
            Path(tmp.name).unlink(missing_ok=True)
    return model


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--output", type=Path, default=api.PATH)
    parser.add_argument("--previous", type=Path)
    source = parser.add_mutually_exclusive_group()
    source.add_argument("--archive", type=Path)
    source.add_argument("--latest", action="store_true")
    args = parser.parse_args()
    result = refresh(**vars(args))
    print("daisyui", result["version"], api.metrics(result))
