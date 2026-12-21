"""Day 11 offline experiment. Never read final labels during audit or training."""
import argparse
import csv
import hashlib
import itertools
import json
import math
import subprocess
from collections import Counter, defaultdict
from pathlib import Path

FEATURES = ("goal", "role", "device", "style_fraction", "style_missing",
            "density_gap", "steps_if_fast")
CATALOG = Path("data/ui-catalog.json")
APP_ACTIONS = ("버튼 실행", "화면 이동", "하단 선택", "결과 알림",
               "목록 탐색", "상세 보기", "날짜 선택", "진행 표시")
REGULARIZERS = (0.01, 0.1, 1.0)


def require(condition, message):
    if not condition:
        raise ValueError(message)


def read(path):
    def unique(fields):
        row = dict(fields)
        require(len(row) == len(fields), f"{path.name} JSON 필드 중복")
        return row

    return json.loads(path.read_text(encoding="utf-8-sig"), object_pairs_hook=unique)


def fingerprint(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def rating_hashes(folder):
    return sorted(fingerprint(p) for p in (folder / "ratings").glob("*.csv"))


def load_catalog(path):
    rows = read(path)["items"]
    catalog = {row["id"]: row for row in rows}
    require(len(catalog) == len(rows), "도감 ID 중복")
    return catalog


def supports(item, action):
    return (action in item["actions"] and {"iOS", "Android"}.issubset(item["devices"])
            and valid_id(item["structure"]))


def catalog_check(path=CATALOG):
    catalog = load_catalog(path)
    counts = {}
    for action in APP_ACTIONS:
        rows = [item for cid, item in catalog.items()
                if not cid.startswith("sh-") and supports(item, action)]
        structures = Counter(item["structure"] for item in rows)
        counts[action] = {"candidates": len(rows), "structures": len(structures),
                          "shortfall": max(0, 5 - len(structures))}
    return {"catalog_sha256": fingerprint(path), "items": len(catalog), "actions": counts}


def write_new(path, result):
    with path.open("x", encoding="utf-8") as stream:
        json.dump(result, stream, ensure_ascii=False, indent=2, allow_nan=False)
        stream.write("\n")


def valid_id(x):
    return isinstance(x, str) and x and x.strip() == x


def split_index(records):
    index = {}
    groups = set()
    counts = Counter()
    for row in records:
        require(set(row) == {"project_id", "group_id", "action", "split"},
                "분할표는 요청 ID, 그룹 ID, 동작, 분할 네 열만 허용합니다")
        pid, group, action, split = (row[x] for x in ("project_id", "group_id", "action", "split"))
        require(all(map(valid_id, (pid, group, action))), "요청·그룹·동작 ID 누락")
        require(pid not in index and group not in groups, "요청 또는 그룹 중복")
        require(split in ("train", "final"), "분할 값 오류")
        groups.add(group)
        counts[action, split] += 1
        index[pid] = row
    actions = {a for a, _ in counts}
    require(actions == set(APP_ACTIONS) and all(counts[a, "train"] == 2 and counts[a, "final"] == 1
                                      for a in actions), "동작 8종마다 훈련 2건과 최종 1건 필요")
    return index


def features(req, candidate, item):
    styles = req["styles"]
    require(isinstance(styles, list) and all(map(valid_id, styles)), "취향 태그 오류")
    require(all(valid_id(req[k]) for k in ("goal", "role", "device")), "조건 누락")
    require(req["device"] in ("iOS", "Android", "both"), "기기 오류")
    devices = {"iOS", "Android"} if req["device"] == "both" else {req["device"]}
    require(all(type(x) is int and x in (1, 2, 3) for x in (req["density"], candidate["density"])),
            "정보량은 1~3")
    require(type(req["fast"]) is bool, "빠른 조작 여부 누락")
    steps = candidate["steps"] if req["fast"] else 0
    require(type(steps) is int and steps >= 0, "조작 횟수 오류")
    return (int(req["goal"] in item["actions"]), int(req["role"] in item["audience"]),
            int(devices.issubset(item["devices"])),
            len(set(styles).intersection(item["styles"])) / max(1, len(set(styles))),
            int(not styles), abs(req["density"] - candidate["density"]), steps)


def candidates(rows, index, split, catalog):
    expected = {pid for pid, meta in index.items() if meta["split"] == split}
    roles = {role for item in catalog.values() for role in item["audience"]}
    goals = {goal for item in catalog.values() for goal in item["actions"]}
    groups = {}
    for req in rows:
        pid = req["project_id"]
        require(pid in expected and pid not in groups, "분할 오류 또는 중복 요청")
        require(req["group_id"] == index[pid]["group_id"], "그룹 불일치")
        action = index[pid]["action"]
        require(req.get("split", split) == split and req.get("action", action) == action,
                "요청과 분할표의 동작·분할 불일치")
        require(req["role"] in roles and req["goal"] in goals,
                "요청의 role과 goal을 도감의 audience와 actions 값으로 맞추세요")
        pairs = {}
        structures = set()
        for candidate in req["candidates"]:
            cid = candidate["candidate_id"]
            require(cid in catalog and cid not in pairs and not cid.startswith("sh-"), "후보 누락 또는 중복")
            require(candidate["eligible"] is True, "필수 조건 위반. 유효한 후보 5개를 다시 연결하세요")
            item = catalog[cid]
            require(supports(item, action), f"{pid} / {cid} 동작·지원 기기·구조 확인 필요")
            require(item["structure"] not in structures, f"{pid} / {cid} 구조 중복")
            structures.add(item["structure"])
            pairs[cid] = features(req, candidate, item)
        require(len(pairs) == 5, "요청마다 기존 추천 순서로 후보 5개 필요")
        groups[pid] = pairs
    require(set(groups) == expected, "분할 내 요청 누락")
    return groups


def keys(groups):
    return {(pid, cid) for pid, items in groups.items() for cid in items}


def audit(folder, groups, index=None):
    expected = keys(groups)
    files = sorted(folder.glob("*.csv"))
    readers, issues = set(), Counter()
    scores = defaultdict(list)
    locations = []

    def flag(code, line=None, key=None):
        issues[code] += 1
        entry = {"file": path.name, "issue": code, "line": line}
        if key in expected:
            entry.update(project_id=key[0], candidate_id=key[1])
        locations.append(entry)

    for path in files:
        # DictReader silently overwrites a repeated score column and absorbs
        # surplus fields. Validate the physical CSV before mapping any scores.
        rows = []
        try:
            with path.open(encoding="utf-8-sig", newline="") as stream:
                reader = csv.reader(stream, strict=True)
                header = [column.strip() for column in next(reader, [])]
                if not {"rater_id", "project_id", "candidate_id", "score"}.issubset(header):
                    flag("missing_header", 1)
                    continue
                if len(set(header)) != len(header) or "" in header:
                    flag("ambiguous_header", 1)
                    continue
                malformed = False
                for fields in reader:
                    if not fields:
                        continue
                    if len(fields) != len(header):
                        flag("column_count", reader.line_num)
                        malformed = True
                        continue
                    rows.append((reader.line_num, dict(zip(header, fields, strict=True))))
                if malformed:
                    continue
        except UnicodeDecodeError:
            flag("invalid_utf8")
            continue
        except csv.Error:
            flag("invalid_csv", reader.line_num)
            continue
        people = {r["rater_id"] for _, r in rows}
        if len(people) != 1 or not valid_id(next(iter(people))):
            flag("invalid_rater")
            continue
        person = people.pop().casefold()
        if person in readers:
            flag("duplicate_rater")
            continue
        readers.add(person)
        seen = set()
        for line, row in rows:
            key = row.get("project_id"), row.get("candidate_id")
            if key not in expected:
                flag("unknown_candidate", line)
            elif index and "group_id" in row and row["group_id"] != index[key[0]]["group_id"]:
                flag("wrong_group", line, key)
            elif key in seen:
                flag("duplicate_row", line, key)
            else:
                seen.add(key)
                score = (row.get("score") or "").strip()
                if not score:
                    flag("blank", line, key)
                elif score not in ("0", "1", "2"):
                    flag("invalid_score", line, key)
                else:
                    scores[key].append(int(score))
        for key in sorted(expected - seen):
            flag("missing_row", key=key)
    differing = sorted(k for k, values in scores.items() if len(set(values)) > 1)
    return {"files": len(files), "raters": len(readers), "expected_raters": 3,
            "issues": dict(+issues), "locations": locations, "disagreements": differing,
            "complete": len(files) == len(readers) == 3 and not sum(issues.values())}


def consensus(rows, groups):
    labels = {}
    for row in rows:
        key = row["project_id"], row["candidate_id"]
        require(key not in labels and row["agreed"] is True, "중복 또는 미합의")
        require(type(row["score"]) is int and row["score"] in (0, 1, 2), "합의 등급 오류")
        labels[key] = row["score"]
    require(set(labels) == keys(groups), "후보별 명시적 합의 누락")
    return labels


def pairs(groups, labels):
    for pid, items in groups.items():
        for a, b in itertools.combinations(items, 2):
            if labels[pid, a] != labels[pid, b]:
                yield (pid, a, b) if labels[pid, a] > labels[pid, b] else (pid, b, a)


def dot(x, y):
    return sum(a * b for a, b in zip(x, y, strict=True))


def fit(groups, labels, penalty):
    # Fit scaling on training groups only. Pairwise differences cancel the mean.
    ranges = [max(col) - min(col) for col in zip(*(x for g in groups.values() for x in g.values()))]
    differences = [[(a - b) / span if span else 0 for a, b, span in
                    zip(groups[pid][hi], groups[pid][lo], ranges)]
                   for pid, hi, lo in pairs(groups, labels)]
    require(any(any(d) for d in differences), "등급과 특성이 다른 훈련 후보 쌍 부족")
    w = [0.] * len(ranges)
    for _ in range(120):
        gradient = [penalty * x for x in w]
        for d in differences:
            factor = 1 / (1 + math.exp(dot(w, d))) / len(differences)
            for j, x in enumerate(d):
                gradient[j] -= factor * x
        w = [x - 0.3 * g for x, g in zip(w, gradient)]
    return {name: x / span for name, x, span in zip(FEATURES, w, ranges) if span}


def score(vector, weights):
    return sum(x * weights.get(name, 0) for name, x in zip(FEATURES, vector))


def train(groups, labels):
    comparison = {}
    for penalty in REGULARIZERS:
        hits = []
        for pid, items in groups.items():
            test = {pid: items}
            weights = fit({k: v for k, v in groups.items() if k != pid}, labels, penalty)
            gaps = [score(items[a], weights) - score(items[b], weights) for _, a, b in pairs(test, labels)]
            if gaps:
                hits.append(sum(1 if gap > 0 else 0.5 if gap == 0 else 0 for gap in gaps) / len(gaps))
        require(len(hits) >= 2, "교차 검증할 수 있는 그룹 부족")
        comparison[penalty] = sum(hits) / len(hits)
    best = max(comparison, key=lambda p: (comparison[p], p))
    return {"cv": comparison, "folds_with_pairs": len(hits), "penalty": best,
            "weights": fit(groups, labels, best), "pairs": sum(1 for _ in pairs(groups, labels))}


def evaluate(groups, labels, weights):
    result = {"groups": len(groups), "no_suitable": 0, "baseline": [0, 0], "new": [0, 0]}
    for pid, items in groups.items():
        good = {cid for cid in items if labels[pid, cid] == 2}
        if not good:
            result["no_suitable"] += 1
            continue
        ranked = sorted(items, key=lambda cid: -score(items[cid], weights))
        for method, order in (("baseline", list(items)), ("new", ranked)):
            for i, k in enumerate((1, 3)):
                result[method][i] += int(bool(good.intersection(order[:k])))
    result["eligible_denominator"] = len(groups) - result["no_suitable"]
    result["decision"] = "기존 추천 유지. 팀 검토 전 자동 교체 금지"
    return result


def source_hashes(paths):
    return {p.name: fingerprint(p) for p in paths}


def final_hashes(folder):
    paths = [folder / name for name in ("final.json", "final-consensus.json", "frozen.json")]
    return {**source_hashes(paths),
            "ratings_sha256": sorted(fingerprint(p) for p in (folder / "final-ratings").glob("*.csv"))}


def check_training_votes(folder, groups, index, catalog_path):
    # Legacy reviewer CSVs do not require Node. Newly issued forms must also
    # match this version when someone goes straight to the training command.
    folder_ratings = folder / "ratings"
    report = audit(folder_ratings, groups, index)
    if not report["complete"]:
        return report
    versioned = (folder / "ballots").exists()
    for path in folder_ratings.glob("*.csv"):
        with path.open(encoding="utf-8-sig", newline="") as stream:
            if any(name.strip() == "version" for name in next(csv.reader(stream), [])):
                versioned = True
                break
    if not versioned:
        return report
    if __package__:
        from . import ballot_check
    else:
        import ballot_check
    return ballot_check.check(folder, catalog_path)


def run(folder, mode, catalog_path=CATALOG):
    if mode == "catalog":
        return catalog_check(catalog_path)
    require(mode in {"audit", "train", "final", "verify"}, "알 수 없는 명령")
    split = folder / "split.json"
    training = folder / "train.json"
    agreed = folder / "consensus.json"
    locked = folder / "frozen.json"
    seal = folder / "frozen-stamp.json"
    opened = folder / "final-opened.json"
    result_file = folder / "result.json"
    receipt = folder / "result-stamp.json"
    if mode in ("train", "final"):
        require(not any(p.exists() for p in (opened, result_file, receipt)), "이미 최종 확인을 시작했습니다")
    if mode == "train" and (locked.exists() or seal.exists()):
        raise FileExistsError("이미 설정을 고정했습니다")
    if not split.exists() or not training.exists():
        return {"status": "보류", "needed": "split.json, train.json",
                "train_groups_required": 16, "candidates_required": 80,
                "train_csv_received": len(list((folder / "ratings").glob("*.csv"))),
                "train_csv_required": 3, "final_opened": opened.exists()}
    inputs = (split, training, catalog_path, Path(__file__))
    sources = source_hashes(inputs)
    index = split_index(read(split))
    catalog = load_catalog(catalog_path)
    if mode in ("final", "verify"):
        # Check the model and training inputs before touching any sealed data.
        stamp = read(seal)
        require(stamp == {"frozen": fingerprint(locked)}, "고정 이후 모델 파일 변경")
        frozen = read(locked)
        require(frozen["sources"] == sources, "고정 이후 자료 또는 코드가 바뀌었습니다")
        require(frozen["consensus_sha256"] == fingerprint(agreed), "고정 이후 훈련 합의값 변경")
        require(frozen["ratings_sha256"] == rating_hashes(folder), "고정 이후 독립 평가표 변경")
        if mode == "verify":
            # Integrity check only, never recompute the final metric or bypass a failed first opening.
            require(opened.is_file() and result_file.is_file() and receipt.is_file(), "완료된 최종 결과가 없습니다")
            require(read(opened) == stamp, "최종 확인 표식이 다릅니다")
            require(read(receipt) == {"result": fingerprint(result_file)}, "최종 결과 파일 변경")
            require(read(result_file)["sources"] == final_hashes(folder), "최종 확인 이후 원본 변경")
            return {"status": "확인 완료", "recalculated": False}
        paths = (folder / "final.json", folder / "final-consensus.json")
        ratings = folder / "final-ratings"
        require(all(p.is_file() for p in paths), "최종 파일 미수신")
        require(len(list(ratings.glob("*.csv"))) == 3, "최종 독립 평가 CSV 3개 필요")
        write_new(opened, stamp)
        # No final file, including CSV bytes or a digest, is read before the exclusive marker.
        captured = final_hashes(folder)
        groups = candidates(read(paths[0]), index, "final", catalog)
        report = audit(ratings, groups, index)
        require(report["complete"], "최종 독립 평가 누락·중복 또는 오류 " + str(report["issues"]))
        labels = consensus(read(paths[1]), groups)
        result = evaluate(groups, labels, frozen["model"]["weights"])
        require(captured == final_hashes(folder) and captured["frozen.json"] == stamp["frozen"],
                "최종 확인 중 원본 변경")
        result["sources"] = captured
        result["independent"] = {"raters": report["raters"], "votes": len(labels) * report["raters"],
                                 "disagreements": len(report["disagreements"])}
        write_new(result_file, result)
        write_new(receipt, {"result": fingerprint(result_file)})
        return result

    groups = candidates(read(training), index, "train", catalog)
    ballots = rating_hashes(folder)
    report = check_training_votes(folder, groups, index, catalog_path)
    if mode == "audit":
        return report
    require(report["complete"], "독립 평가 누락·중복 또는 오류")
    consensus_hash = fingerprint(agreed)
    labels = consensus(read(agreed), groups)
    frozen = {"sources": sources, "consensus_sha256": consensus_hash,
              "ratings_sha256": ballots,
              "model": train(groups, labels), "policy": "score=2; top1/top3; stable baseline tie break"}
    require(source_hashes(inputs) == sources and consensus_hash == fingerprint(agreed)
            and ballots == rating_hashes(folder), "훈련 중 자료 변경")
    write_new(locked, frozen)
    write_new(seal, {"frozen": fingerprint(locked)})
    return frozen


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("mode", choices=["catalog", "audit", "train", "final", "verify"])
    parser.add_argument("folder", type=Path, nargs="?")
    args = parser.parse_args()
    if args.mode != "catalog" and not args.folder:
        parser.error("평가 자료 폴더가 필요합니다")
    try:
        print(json.dumps(run(args.folder, args.mode), ensure_ascii=False, indent=2))
    except (KeyError, TypeError, ValueError, OSError, csv.Error, subprocess.SubprocessError) as exc:
        parser.error(str(exc))
