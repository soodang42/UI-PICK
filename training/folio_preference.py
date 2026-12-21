"""Local study of whole-screen preference. No provider, server or UI dependencies."""

import argparse
from hashlib import sha256
from io import BytesIO
from itertools import combinations
import json
from pathlib import Path
import re

import numpy as np
from PIL import Image
from scipy.special import expit

from training.human_gate import read, reference, require, validate

ROOT = Path(__file__).resolve().parents[1]
MODEL = ROOT / ".local/showcase-1221/folio-preference-v1.json"
FEATURES = ("contrast", "chroma", "entropy", "edges", "orientation", "quiet", "peak", "ends")


def screenshot(raw):
    with Image.open(BytesIO(raw), formats=["PNG"]) as source:
        require(source.n_frames == 1 and source.width * source.height <= 20_000_000,
                "단일 화면 PNG가 필요합니다.")
        rgba = source.convert("RGBA")
        paper = Image.new("RGB", rgba.size, "white")
        paper.paste(rgba, mask=rgba.getchannel("A"))
        return paper


def features(screen):
    """Every pixel participates, including the nav and the edges of the frame."""
    rgb = np.asarray(screen.resize((180, 320), Image.Resampling.BILINEAR), dtype=float) / 255
    y = rgb @ np.array([.2126, .7152, .0722])
    bins = np.minimum((rgb * 4).astype(int), 3) @ np.array([16, 4, 1])
    p = np.bincount(bins.ravel()) / bins.size
    p = p[p > 0]
    # Attribute each adjacent difference equally to both of its endpoints.
    dx, dy = np.abs(np.diff(y, axis=1)), np.abs(np.diff(y, axis=0))
    edge = np.zeros_like(y)
    edge[:, :-1] += dx / 2
    edge[:, 1:] += dx / 2
    edge[:-1] += dy / 2
    edge[1:] += dy / 2
    total = max(edge.sum(), 1e-12)
    local_std = y.reshape(16, 20, 9, 20).std(axis=(1, 3))
    return np.array([
        np.ptp(np.percentile(y, [5, 95])),
        np.ptp(rgb, axis=2).mean(),
        -p @ np.log2(p) / 6,
        edge.sum() / (dx.size + dy.size),
        abs(dx.sum() - dy.sum()) / total,
        (local_std < .035).mean(),
        edge.reshape(4, -1).sum(axis=1).max() / total,
        (edge[:40].sum() + edge[-40:].sum()) / total,
    ])


def reviewed(feedback):
    """Repeat visual_preference.preference's binding checks before fitting."""
    manifest = read(ROOT / "training/round01/manifest.json")
    batch, keys = reference(manifest)
    labels = validate(read(feedback), batch, keys, set())
    require(len(labels) == 10 and 2 <= sum(labels.values()) <= 8, "각 응답이 2건 이상인 전체 평가가 필요합니다.")
    requests, captures = set(), set()
    rows, widths, usable = [], [], []
    for case in manifest["cases"]:
        key = case["id"]
        folder = ROOT / ".local/glass" / f"look-rating{key}"
        raw = (folder / "home-1.png").read_bytes()
        require(sha256(raw).hexdigest() == keys[key], "첫 캡처가 다릅니다.")
        original = read(folder / "result.json")
        first = original["variants"][0]
        require(original["idea"] == case["prompt"] and first == read(folder / "received.json")[0]["v"],
                "요청 또는 첫 응답이 다릅니다.")
        screen = screenshot(raw)
        prompt = " ".join(case["prompt"].split()).casefold()
        pixels = (screen.size, sha256(screen.tobytes()).digest())
        require(prompt and prompt not in requests and pixels not in captures, "요청 또는 캡처가 중복됩니다.")
        requests.add(prompt)
        captures.add(pixels)
        rows.append(features(screen))
        controls = [p["w"] for b in first["pages"][0]["blocks"]
                    if b["items"] and (p := b["plane"]) and not p["size"] and not p.get("photo") and p["paths"]]
        widths.append([max(controls, default=0) / 360])
        usable.append(labels[key])
    return np.array(rows), np.array(widths), np.array(usable, dtype=bool)


def score(model, x):
    z = np.clip((x - np.asarray(model["center"])) / model["scale"], -3, 3)
    return z @ model["coef"]


def fit(x, y):
    """Newton solve for mean pair logistic loss + ||w||² / 2, no intercept."""
    x, y = np.asarray(x, dtype=float), np.asarray(y, dtype=bool)
    require(x.ndim == 2 and y.shape == (len(x),) and y.any() and not y.all() and np.isfinite(x).all(),
            "양쪽 평가가 있는 유한 특성 행렬이 필요합니다.")
    center, scale = x.mean(0), x.std(0)
    scale[scale < 1e-12] = 1.
    z = np.clip((x - center) / scale, -3, 3)
    d = (z[y, None] - z[~y]).reshape(-1, x.shape[1])
    w = np.zeros(x.shape[1])
    identity = np.eye(len(w))
    for _ in range(40):
        prob = expit(-d @ w)
        gradient = w - d.T @ prob / len(d)
        if np.max(np.abs(gradient)) < 1e-10:
            break
        hessian = identity + (d.T * (prob * (1 - prob))) @ d / len(d)
        w -= np.linalg.solve(hessian, gradient)
    else:
        raise ArithmeticError("순위 모형이 수렴하지 않았습니다.")
    return dict(center=center.tolist(), scale=scale.tolist(), coef=w.tolist())


def leave_pairs(x, y):
    """Fit once for each excluded positive/negative pair, including scaling."""
    wins = ties = pairs = 0
    for i in np.flatnonzero(y):
        for j in np.flatnonzero(~y):
            keep = np.ones(len(y), dtype=bool)
            keep[[i, j]] = False
            model = fit(x[keep], y[keep])
            good, bad = score(model, x[[i, j]])
            pairs += 1
            wins += int(good - bad > 1e-8)
            ties += int(abs(good - bad) <= 1e-8)
    return dict(pairs=pairs, wins=wins, ties=ties, agreement=(wins + ties / 2) / pairs)


def evaluate(x, widths, y):
    require(y.dtype == bool and 2 <= y.sum() <= len(y) - 2, "각 응답이 둘 이상 필요합니다.")
    observed, baseline = leave_pairs(x, y), leave_pairs(widths, y)
    # Exact conditional null, including the observed allocation. Pairs are not
    # independent as each screen occurs in more than one pair.
    count = tail = 0
    for subset in combinations(range(len(y)), int(y.sum())):
        shuffled = np.zeros_like(y)
        shuffled[list(subset)] = True
        tail += int(leave_pairs(x, shuffled)["agreement"] >= observed["agreement"])
        count += 1
    acc = observed["agreement"]
    candidate = acc >= .75 and acc - baseline["agreement"] >= .05 - 1e-12 and tail / count <= .05
    return dict(screens=len(y), screen=observed, width=baseline, permutations=count, tail=tail,
                p=tail / count, independent_validation_candidate=candidate)


def rank(folder, model):
    require(model.get("features") == list(FEATURES), "다른 특성으로 학습한 파일입니다.")
    rows = []
    for path in folder.iterdir():
        match = re.fullmatch(r"home-([1-9][0-9]*)\.png", path.name, re.I)
        if match and path.is_file():
            value = float(score(model, features(screenshot(path.read_bytes()))))
            rows.append(dict(slot=int(match[1]), score=value))
    require(rows, "home-번호.png 파일이 필요합니다.")
    return sorted(rows, key=lambda r: (-r["score"], r["slot"]))


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    commands = cli.add_subparsers(dest="command", required=True)
    commands.add_parser("study").add_argument("--feedback", type=Path, required=True)
    commands.add_parser("rank").add_argument("folders", type=Path, nargs="+")
    args = cli.parse_args()
    if args.command == "study":
        x, widths, y = reviewed(args.feedback)
        result = evaluate(x, widths, y)
        # Full-data refit is for local diagnostics on other folders only.
        model = dict(features=list(FEATURES), **fit(x, y))
        MODEL.parent.mkdir(exist_ok=True, parents=True)
        MODEL.write_text(json.dumps(model, allow_nan=False) + "\n", encoding="utf-8")
    else:
        model = read(MODEL)
        result = [rank(folder, model) for folder in args.folders]
    print(json.dumps(result, allow_nan=False))


if __name__ == "__main__":
    main()
