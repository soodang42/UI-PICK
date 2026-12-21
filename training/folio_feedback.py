"""Validate folio-vote.v1 locally. No persistence, earlier feedback or released model."""

import argparse
from collections import Counter
from hashlib import sha256
from io import BytesIO
import json
from pathlib import Path
import re
import unicodedata

import numpy as np
from PIL import Image
from scipy.optimize import minimize
from scipy.special import expit

from training.folio_preference import features, screenshot
from training.human_gate import Invalid, read, require

SOURCE = Path(__file__).resolve().parents[1] / ".local/showcase-1221"
REASONS = dict(firstAction=("clear", "unclear"), layout=("coherent", "confusing"),
               finish=("polished", "rough"), art=("resilient", "dependent"))
CHOICES = ("left", "right", "both", "neither")
TRIM = ("\t\n\v\f\r \xa0\u1680\u2028\u2029\u202f\u205f\u3000\ufeff"
        + "".join(chr(i) for i in range(0x2000, 0x200b)))


def digest(data):
    return sha256(data if isinstance(data, bytes) else data.encode("utf-8")).hexdigest()


def packed(data, *, sort=True):
    return json.dumps(data, ensure_ascii=False, sort_keys=sort, separators=(",", ":"), allow_nan=False)


def fields(row, names):
    require(type(row) is dict and set(row) == set(names.split()), "응답 필드가 다릅니다.")


def token(value):
    require(type(value) is str and re.fullmatch("[0-9a-f]{32}", value), "식별자 형식이 다릅니다.")


def local_source(root):
    root = Path(root).absolute()

    def source(number, name):
        # number is checked against 1..3 and name is always generated here.
        path = root / f"round-{number}" / name
        require(path.resolve() == path and not path.is_symlink(), "원본 경로가 바뀌었습니다.")
        if not path.exists():
            return None
        info = path.stat()
        require(path.is_file() and info.st_nlink == 1 and info.st_size <= 8 * 1024**2, "잘못된 원본 파일입니다.")
        return path.read_bytes()
    return source


def image_data(raw):
    with Image.open(BytesIO(raw), formats=["PNG"]) as im:
        require(im.width * im.height <= 2_000_000 and im.n_frames == 1, "정적인 PNG 원본이 필요합니다.")
        im.verify()
    # PNG EXIF access can force decoding, after which verify() is unavailable.
    with Image.open(BytesIO(raw), formats=["PNG"]) as im:
        require(not im.getexif().get(274), "원본 PNG 방향 정보가 있습니다.")
    screen = screenshot(raw)
    return (screen.size, digest(screen.tobytes())), features(screen)


def inventory(rounds, source, images):
    """Rebuild the browser's Map insertion order and exact JSON.stringify key."""
    require(len(rounds) in (2, 3) and all(type(n) is int and 1 <= n <= 3 for n in rounds)
            and len(set(rounds)) == len(rounds), "회차가 잘못됐습니다.")
    groups = {}
    for number in sorted(rounds):
        raw = source(number, "request.txt")
        require(isinstance(raw, bytes) and len(raw) <= 1024**2, "원본 요청이 필요합니다.")
        text = re.sub(r"\r\n?", "\n", raw.decode("utf-8-sig")).strip(TRIM)
        require(text and "\0" not in text, "원본 요청이 잘못됐습니다.")
        request = digest(unicodedata.normalize("NFC", text))
        items = groups.setdefault(request, {})
        found = False
        for index in range(1, 10):
            raw = source(number, f"home-{index}.png")
            if raw is None:
                continue
            require(isinstance(raw, bytes) and len(raw) <= 8 * 1024**2, "PNG 크기가 잘못됐습니다.")
            found = True
            sha = digest(raw)
            if sha not in images:
                images[sha] = image_data(raw)
            if sha in items:
                items[sha]["duplicates"].append(dict(round=number, index=index))
            else:
                items[sha] = dict(key=digest(request + "|" + sha), round=number, index=index,
                                  sha256=sha, duplicates=[])
        require(found, "해당 회차의 홈이 없습니다.")
    rows = [[i["key"], i["round"], i["index"], i["duplicates"]]
            for items in groups.values() for i in items.values()]
    return digest(packed(rows, sort=False)), {k: list(v.values()) for k, v in groups.items()}


def check_group(group, expected, assignment):
    require(packed(group["inventory"]) == packed(expected), "원본 목록 또는 중복 위치가 다릅니다.")
    fields(group["unanswered"], "individual pairs")
    missing = group["unanswered"]
    individual, pairs = group["individual"], group["pairs"]
    require(all(type(v) is list for v in (individual, pairs, *missing.values())), "잘못된 응답 목록입니다.")
    keys = {row["key"] for row in expected}
    rated = list(missing["individual"])
    usable = 0
    for row in individual:
        fields(row, "key usable reasons")
        require(type(row["usable"]) is bool and type(row["reasons"]) is dict and
                all(k in REASONS and v in REASONS[k] for k, v in row["reasons"].items()),
                "개별 평가가 잘못됐습니다.")
        rated.append(row["key"])
        usable += row["usable"]
    require(len(rated) == len(keys) and set(rated) == keys, "중복되거나 누락된 개별 평가가 있습니다.")
    appearances = Counter()
    for answered, rows in ((True, pairs), (False, missing["pairs"])):
        for row in rows:
            fields(row, "key left right choice" if answered else "key left right")
            key, a, b = row["key"], row["left"], row["right"]
            token(key)
            require(key not in assignment and a in keys and b in keys and a != b
                    and (not answered or row["choice"] in CHOICES), "비교 대상 또는 선택이 잘못됐습니다.")
            assignment[key] = (a, b)
            appearances.update([a, b])
    # A singleton has no comparison. An odd-sized gallery reuses one item once.
    n = len(keys)
    require((n == 1 and not appearances) or (n > 1 and set(appearances) == keys
            and sum(appearances.values()) == n + n % 2), "잘못된 비교 배정입니다.")
    choices = Counter(row["choice"] for row in pairs)
    computed = dict(originals=sum(1 + len(i["duplicates"]) for i in expected), unique=n,
                    rated=len(individual), usable=usable, needsWork=len(individual)-usable,
                    unrated=len(missing["individual"]), compared=len(pairs), uncompared=len(missing["pairs"]),
                    **{v: choices[v] for v in CHOICES})
    require(packed(group["summary"]) == packed(computed), "요청별 소계가 다릅니다.")
    return computed


def verify(doc, source, cache, images):
    fields(doc, "schema key responseId revision indexBase status summary groups")
    token(doc["responseId"])
    require(doc["schema"] == "ui-pick.folio-vote.v1" and type(doc["indexBase"]) is int
            and doc["indexBase"] == 1 and type(doc["revision"]) is int and 1 <= doc["revision"] < 2**53,
            "버전 규격이 다릅니다.")
    groups = doc["groups"]
    require(type(groups) is list and 1 <= len(groups) <= 3, "요청 묶음이 잘못됐습니다.")
    rounds = set()
    for group in groups:
        fields(group, "requestKey inventory individual pairs unanswered summary")
        for item in group["inventory"]:
            for loc in [item, *item["duplicates"]]:
                number = loc["round"]
                require(type(number) is int and 1 <= number <= 3, "회차가 잘못됐습니다.")
                rounds.add(number)
    batch = tuple(sorted(rounds))
    if batch not in cache:
        cache[batch] = inventory(batch, source, images)
    key, expected = cache[batch]
    require(doc["key"] == key and [g["requestKey"] for g in groups] == list(expected),
            "원본과 비교지의 요청이 다릅니다.")
    assignment, total = {}, Counter()
    for g in groups:
        total.update(check_group(g, expected[g["requestKey"]], assignment))
    state = ("empty" if not total["rated"] + total["compared"] else
             "partial" if total["unrated"] + total["uncompared"] else "complete")
    require(doc["status"] == state and packed(doc["summary"]) == packed(total), "전체 집계가 다릅니다.")
    return key, assignment


def latest(documents, source):
    images, cache, layouts, seen, sessions = {}, {}, {}, {}, {}
    files = 0
    try:
        for doc in documents:
            files += 1
            layout = verify(doc, source, cache, images)
            session, revision = doc["responseId"], doc["revision"]
            require(layouts.setdefault(session, layout) == layout, "같은 세션의 비교 배정이 바뀌었습니다.")
            fingerprint = digest(packed(doc))
            require(seen.setdefault((session, revision), fingerprint) == fingerprint,
                    "같은 버전의 응답이 서로 다릅니다.")
            if session not in sessions or revision > sessions[session]["revision"]:
                sessions[session] = doc
    except (TypeError, KeyError, AttributeError, OSError, SyntaxError, ValueError,
            Image.DecompressionBombError) as exc:
        raise Invalid("원본 또는 응답 형식을 확인하세요.") from exc
    require(sessions, "최소 한 건의 응답 파일이 필요합니다.")
    return list(sessions.values()), images, dict(inputFiles=files, duplicateExports=files-len(seen),
                                                olderRevisions=len(seen)-len(sessions))


def paired_rows(groups, images):
    """Raw PNG matches also imply matching decoded pixels. Link transitively."""
    parent, owner, rows = {}, {}, []
    identical = 0

    def root(key):
        while key != parent[key]:
            parent[key] = parent[parent[key]]
            key = parent[key]
        return key

    for group in groups:
        key = group["requestKey"]
        parent.setdefault(key, key)
        lookup = {}
        for row in group["inventory"]:
            pixels, x = images[row["sha256"]]
            lookup[row["key"]] = (pixels, x)
            parent[root(key)] = root(owner.setdefault(pixels, key))
        for pair in group["pairs"]:
            if pair["choice"] not in ("left", "right"):
                continue
            a, b = lookup[pair["left"]], lookup[pair["right"]]
            if a[0] == b[0]:
                identical += 1
                continue
            rows.append((key, a[1], b[1], pair["choice"] == "left"))
    return [(root(key), a, b, win) for key, a, b, win in rows], identical


def fit(rows):
    """Direct winner-minus-loser comparisons only, no cross-product of ratings."""
    require(rows, "좌우 선택이 필요합니다.")
    counts = Counter(k for k, *_ in rows)
    weights = np.array([1 / (len(counts) * counts[k]) for k, *_ in rows])
    x = np.array([[a, b] for _, a, b, _ in rows])
    center = np.average(x.mean(1), axis=0, weights=weights)
    std = np.sqrt(np.average(((x - center)**2).mean(1), axis=0, weights=weights))
    std[std < 1e-12] = 1
    z = np.clip((x-center)/std, -3, 3)
    sign = np.array([1 if win else -1 for *_, win in rows])
    diff = (z[:, 0] - z[:, 1]) * sign[:, None]

    def objective(w):
        margins = diff @ w
        return (weights @ np.logaddexp(0, -margins) + .5 * w @ w,
                w - diff.T @ (weights * expit(-margins)))

    result = minimize(objective, np.zeros_like(center), jac=True, method="L-BFGS-B",
                      options={"gtol": 1e-10, "ftol": 1e-14})
    require(result.success and np.isfinite(result.x).all(), "학습이 수렴하지 않았습니다.")
    return center, std, result.x


def validate_pairs(rows):
    groups = sorted({r[0] for r in rows})
    summary = dict(connectedGroups=len(groups), decisive=len(rows))
    if len(groups) < 2:
        return dict(summary, status="insufficient_groups")
    correct = tied = 0
    macro = []
    for group in groups:
        center, std, w = fit([r for r in rows if r[0] != group])
        scores = []
        for k, a, b, left in rows:
            if k != group:
                continue
            l, r = np.clip((np.array([a, b]) - center)/std, -3, 3) @ w
            margin = (l-r) * (1 if left else -1)
            correct += int(margin > 1e-8)
            tied += int(abs(margin) <= 1e-8)
            scores.append(.5 if abs(margin) <= 1e-8 else float(margin > 0))
        macro.append(float(np.mean(scores)))
    return dict(summary, status="evaluated", correct=correct, predictedTies=tied,
                pairAgreement=(correct + tied/2)/len(rows), groupAgreement=float(np.mean(macro)))


def report(documents, source):
    sessions, images, counts = latest(documents, source)
    groups = [g for doc in sessions for g in doc["groups"]]
    total, reasons = Counter(), Counter()
    for group in groups:
        total.update(group["summary"])
        for row in group["individual"]:
            reasons.update(row["reasons"].values())
    rows, identical = paired_rows(groups, images)
    return dict(**counts, sessions=len(sessions), requests=len({g["requestKey"] for g in groups}),
                individual=dict(rated=total["rated"], usable=total["usable"], needsWork=total["needsWork"],
                                unanswered=total["unrated"],
                                reasons={k: {v: reasons[v] for v in allowed} for k, allowed in REASONS.items()}),
                pairs=dict(compared=total["compared"], **{k: total[k] for k in CHOICES}, unanswered=total["uncompared"],
                           excludedIdentical=identical), validation=validate_pairs(rows))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("responses", type=Path, nargs="+")
    parser.add_argument("--source", type=Path, default=SOURCE)
    args = parser.parse_args()
    try:
        output = report((read(p) for p in args.responses), local_source(args.source))
    except Invalid as exc:
        parser.error(str(exc))
    print(json.dumps(output, allow_nan=False))


if __name__ == "__main__":
    main()
