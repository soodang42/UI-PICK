"""오프라인 10건 평가. python -B -m training.human_gate manifest.json [review.json ...]"""
import argparse
import json
from pathlib import Path
import re
import sys

TOTAL = 10
GOAL = 8
IDS = tuple(f"{i:02d}" for i in range(1,TOTAL+1))


class Invalid(ValueError):
    """입력값이나 개인 정보를 노출하지 않는 오류."""


def require(condition, message):
    if not condition:
        raise Invalid(message)


def unique_keys(pairs):
    result = {}
    for key,value in pairs:
        require(key not in result, "JSON에 같은 필드가 여러 번 나옵니다.")
        result[key] = value
    return result


def invalid_constant(_value):
    raise Invalid("JSON 표준 밖의 숫자는 허용하지 않습니다.")


def read(path):
    try:
        return json.loads(Path(path).read_text(encoding="utf-8-sig"),
                          object_pairs_hook=unique_keys,parse_constant=invalid_constant)
    except Invalid:
        raise
    except (OSError,ValueError,RecursionError) as exc:
        raise Invalid("UTF-8 JSON 파일을 읽을 수 없습니다.") from exc


def reference(document):
    require(isinstance(document,dict), "시안 목록은 JSON 객체여야 합니다.")
    batch = document.get("batch")
    require(isinstance(batch,str) and 0 < len(batch) <= 256
            and batch.strip()==batch and batch.isprintable(), "묶음 식별자가 잘못됐습니다.")
    cases = document.get("cases")
    require(isinstance(cases,list) and len(cases)==TOTAL, "서로 다른 시안 10개가 필요합니다.")
    keys = {}
    for case in cases:
        require(isinstance(case,dict) and case.get("id") in IDS, "시안 번호는 01부터 10까지입니다.")
        key, digest = case["id"],case.get("sha256")
        require(key not in keys, "시안 번호가 중복됩니다.")
        require(isinstance(digest,str) and re.fullmatch(r"[a-f0-9]{64}",digest),
                "시안 SHA-256은 소문자 16진수 64자리여야 합니다.")
        require(digest not in keys.values(), "같은 시안을 두 번 셀 수 없습니다.")
        keys[key] = digest
    return batch,keys


def validate(document,batch,keys,seen):
    require(isinstance(document,dict) and set(document)=={"batch","reviewer","ratings"},
            "평가 파일의 필드를 확인하세요.")
    require(document["batch"]==batch, "다른 시안 묶음의 평가가 섞였습니다.")
    reviewer = document["reviewer"]
    require(isinstance(reviewer,str) and re.fullmatch(r"[a-zA-Z0-9_-]{8,128}",reviewer),
            "익명 평가자 식별자가 잘못됐습니다.")
    require(reviewer.lower() not in seen, "같은 평가자가 두 번 제출했습니다. 한 파일만 사용하세요.")
    seen.add(reviewer.lower())
    entries = document["ratings"]
    require(isinstance(entries,list) and len(entries)<=TOTAL, "평가 목록 형식이나 개수를 확인하세요.")
    scores = {}
    for entry in entries:
        require(isinstance(entry,dict) and set(entry)=={"id","sha256","usable","reason"},
                "시안별 평가 필드를 확인하세요.")
        key = entry["id"]
        require(key in IDS, "등록되지 않은 시안 번호입니다.")
        require(key not in scores, "같은 시안을 중복 평가했습니다.")
        require(entry["sha256"]==keys[key], "평가한 시안이 목록의 SHA-256과 일치하지 않습니다.")
        require(type(entry["usable"]) is bool, "사용 가능 여부는 true 또는 false만 가능합니다.")
        require(isinstance(entry["reason"],str), "평가 이유는 문자열이어야 합니다.")
        scores[key] = entry["usable"]
    return scores


def report(manifest, reviews):
    batch,keys = reference(manifest)
    seen = set()
    rows = []
    for i,doc in enumerate(reviews,1):
        try:
            rows.append(validate(doc,batch,keys,seen))
        except Invalid as exc:
            raise Invalid(f"평가 파일 {i}번 오류. {exc}") from exc
    if not rows:
        return "평가 대기 중입니다. 제출된 평가가 없습니다."
    if any(len(row)!=TOTAL for row in rows):
        return "\n".join(["전원 평가가 끝나면 결과를 표시합니다."]+
                         [f"평가자 {i} 진행 {len(row)}/{TOTAL}건" for i,row in enumerate(rows,1)])

    def verdict(n,pending=0):
        if n>=GOAL:
            return "통과"
        return "보류" if n+pending>=GOAL else "미달"

    lines = ["개인별 사용 가능 평가 · 10개 중 8개 이상이면 통과"]
    for i,row in enumerate(rows,1):
        n = sum(row.values())
        lines.append(f"평가자 {i} · {n}/{TOTAL}개 ({n/TOTAL:.0%}) · {verdict(n)}")
    lines.append("시안별 과반수 판정")
    counts = {"통과":0,"보류":0,"미달":0}
    for key in IDS:
        n = sum(row[key] for row in rows)
        status = "통과" if n*2>len(rows) else "보류" if n*2==len(rows) else "미달"
        counts[status] += 1
        lines.append(f"시안 {key} · 사용 가능 {n}/{len(rows)}명 · {status}")
    passed,pending = counts["통과"],counts["보류"]
    lines.append(f"과반수 통과 {passed}/{TOTAL}개 · 동점 보류 {pending}개 · 미달 {counts['미달']}개")
    lines.append(f"시안별 과반수 기준 목표 판정 · {verdict(passed,pending)}")
    lines.append("제출한 평가 파일만 집계했습니다. 평가자 실명이나 실제 참여 여부는 확인하지 않습니다.")
    return "\n".join(lines)


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("manifest",metavar="시안목록.json")
    parser.add_argument("reviews",nargs="*",metavar="평가.json")
    args = parser.parse_args(argv)
    try:
        print(report(read(args.manifest),(read(p) for p in args.reviews)))
    except Invalid as exc:
        print(f"집계 중단. {exc}",file=sys.stderr)
        return 2
    return 0


if __name__=="__main__":
    raise SystemExit(main())
