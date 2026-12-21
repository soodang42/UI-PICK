"""Check exported Day 11 training ballots without writing files or opening final data."""
import argparse
import csv
import json
import subprocess
from pathlib import Path

if __package__:
    from . import ballot, study
else:
    import ballot
    import study

COLUMNS = {"rater_id", "project_id", "candidate_id", "score", "version"}


def inspect_csv(path, version, report):
    """Check the export-specific contract. study.audit owns scores and coverage."""
    def issue(code, line=None):
        report["issues"][code] = report["issues"].get(code, 0) + 1
        report["locations"].append({"file": path.name, "issue": code, "line": line})

    with path.open(encoding="utf-8-sig", newline="") as stream:
        reader = csv.reader(stream, strict=True)
        columns = next(reader, [])
        if len(columns) != len(COLUMNS) or set(columns) != COLUMNS:
            issue("invalid_columns", 1)
            return
        person, revision = columns.index("rater_id"), columns.index("version")
        count = 0
        wrong_person = wrong_version = None
        for row in reader:
            if not row:
                continue
            count += 1
            if len(row) != len(columns):
                continue  # Already flagged by study.audit.
            if row[person] not in ballot.RATERS and wrong_person is None:
                wrong_person = reader.line_num
            if row[revision] != version and wrong_version is None:
                wrong_version = reader.line_num
        report["rows"][path.name] = count
        if count != report["expected_rows"]:
            issue("row_count")
        if wrong_person is not None:
            issue("unexpected_rater_id", wrong_person)
        if wrong_version is not None:
            issue("version_mismatch", wrong_version)


def check(folder, catalog_path=study.CATALOG, *, template=None):
    ratings = folder / "ratings"
    split, train = folder / "split.json", folder / "train.json"
    for path in (folder, ratings, split, train, catalog_path):
        ballot.no_link(path)
    files = sorted(ratings.glob("*.csv"))
    expected = len(ballot.RATERS)
    missing = [path.name for path in (catalog_path, split, train) if not path.is_file()]
    if len(files) != expected:
        missing.append(f"ratings/*.csv 정확히 {expected}개")
    if missing:
        return {"status": "수정 필요" if len(files) > expected else "보류",
                "complete": False, "files": len(files), "expected_raters": expected,
                "needed": missing}
    for path in files:
        ballot.no_link(path)
        study.require(path.is_file(), "ratings 폴더에는 일반 CSV 파일을 넣어 주세요")

    # Use the issuer's validated snapshot for both the version and the 80 expected pairs.
    version, _, requests = ballot.prepare(folder, catalog_path, template)
    groups = {req["project_id"]: req["candidates"] for req in requests}
    report = study.audit(ratings, groups)
    report.update(version=version, expected_rows=len(study.keys(groups)), rows={})
    unreadable = {entry["file"] for entry in report["locations"]
                  if entry["issue"] in ("invalid_utf8", "invalid_csv")}
    for path in files:
        if path.name not in unreadable:
            inspect_csv(path, version, report)
    report["complete"] = report["complete"] and not report["issues"]
    report["status"] = "입력 확인 완료" if report["complete"] else "수정 필요"
    return report


def main():
    parser = argparse.ArgumentParser(description="팀원 3명의 훈련 평가 CSV를 읽기 전용으로 검사합니다.")
    parser.add_argument("folder", type=Path)
    args = parser.parse_args()
    try:
        report = check(args.folder)
    except (ValueError, TypeError, KeyError, OSError, csv.Error, subprocess.SubprocessError) as exc:
        report = {"status": "검사 실패", "complete": False, "error": str(exc)}
    print(json.dumps(report, ensure_ascii=False, indent=2))
    return 0 if report["complete"] else 1


if __name__ == "__main__":
    raise SystemExit(main())
