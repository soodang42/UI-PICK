"""Day 3 paired comparison. Only --live makes requests.

Run from the project root: python -m server.benchmark [--live [--retry] | --report | --select]
Share blind.csv only. Keep the provider mapping, call records and keys local.
"""
import argparse
import csv
import hashlib
import json
import re
import secrets
import sqlite3
import time
from collections import Counter
from contextlib import closing
from statistics import median

from .keys import GEMINI, OPENAI, PRIVATE, ROOT, read_key

MODELS = (OPENAI, GEMINI)
DATA = ROOT / "data" / "day3" / "compare.json"
SCORES = ("필수 조건 충족", "실행·편집 성공", "잠금·입력·동작 유지")
FIELDS = ("평가 번호", "요청", "작업", "기기", "이용자", "이미 답한 조건", "수정 가능", "잠금",
          "추천 순서 및 이유", "추가 질문", "수정 내용", *SCORES)
# Provider failures are not evidence of recommendation quality.
STOP = {"auth", "quota", "rate_limit", "network", "timeout", "budget", "missing_key",
        "unavailable", "server", "interrupted", "transport", "http", "provider", "internal"}
QUALITY = {"invalid_json", "unknown_id", "locked", "target", "repeat", "wrong_edit",
           "schema", "duplicate", "invalid_action", "unsafe", "empty"}


def _save(path, data):
    tmp = path.with_suffix(".tmp")
    tmp.write_text(json.dumps(data, ensure_ascii=False, indent=2, allow_nan=False), encoding="utf-8")
    tmp.replace(path)


def _mask(value):
    # The sheet contains only validated, structured fields, never the raw reply.
    text = re.sub(r"(?:sk-|AIza|Bearer\s+)[a-zA-Z0-9_.-]+", "[삭제]", str(value), flags=re.I)
    text = re.sub(r"gpt[\w.-]*|luna|openai|google|gemini|flash-lite|제미나이|루나", "[모델]", text, flags=re.I)
    return text.strip()[:1800]


def _cell(value):
    value = str(value).strip()
    return "'" + value if value.startswith(("=", "+", "-", "@")) else value


def _read_inputs(path, request, catalog):
    rows = json.loads(path.read_text(encoding="utf-8"))
    if len(rows) != 15 or len({r["project_id"] for r in rows}) != 15:
        raise ValueError("비교용 요청 15개가 필요합니다.")
    for row in rows:
        ids = row["candidate_ids"]
        if (not row["project_id"].startswith("trial-") or len(ids) != 5 or len(set(ids)) != 5
                or not set(ids).issubset(catalog) or row["task"] not in ("recommend", "edit", "clarify")):
            raise ValueError("비교 요청 또는 후보 번호를 확인하세요.")
        request.model_validate({**row, "consent": True})
    return rows


def _result(reply, row, catalog):
    code = reply.get("error")
    if code and code not in STOP | QUALITY:
        code = "provider"
    if not code and reply["source"] != "ai":
        code = "unavailable"
    ranked = reply.get("ranking", [])
    ids = [item["id"] for item in ranked]
    questions = reply.get("questions", [])
    edits = reply.get("edits", [])
    if not code:
        locked = {el["id"] for el in row["elements"] if el["locked"]}
        if any(k not in row["candidate_ids"] for k in ids):
            code = "unknown_id"
        elif len(set(ids)) < len(ids):
            code = "duplicate"
        elif len(ids) != 3:
            code = "schema"
        elif any(e["target_id"] in locked for e in edits):
            code = "locked"
        elif any(e["target_id"] not in row["allowed_targets"] for e in edits):
            code = "target"
        elif any(q.strip() in row["answered"] for q in questions):
            code = "repeat"
        elif not {"recommend": ids, "clarify": questions, "edit": edits}[row["task"]]:
            code = "empty"
    clean = {
        "error": code, "valid": not code,
        "structures": len({catalog[k]["structure"] for k in ids}) if not code else 0,
        "ranked_ids": ids if not code else [],
        "usage": {k: reply.get(k) for k in ("cost_krw", "estimated_krw", "latency_ms",
                                            "input_tokens", "output_tokens")},
    }
    if not code:
        clean["review"] = [
            "\n".join(_mask(f"{r['id']} · {catalog[r['id']].get('name','')} · {r['reason']}") for r in ranked),
            "\n".join(map(_mask, questions)),
            "\n".join(_mask(f"{e['target_id']} · {e['property']} = {e['value']}") for e in edits)
        ]
    return clean


def _median(calls):
    values = [r["usage"]["latency_ms"] for r in calls if r.get("usage", {}).get("latency_ms") is not None]
    return median(values) if values else None


class Comparison:
    def __init__(self, directory, rows, request, catalog):
        self.directory = directory
        self.rows, self.request, self.catalog = rows, request, catalog
        self.log = directory / "runs.json"
        self.sheet = directory / "blind.csv"
        candidates = {key: catalog[key] for row in rows for key in row["candidate_ids"]}
        encoded = json.dumps([rows, candidates], sort_keys=True, ensure_ascii=False).encode()
        fingerprint = hashlib.sha256(encoded).hexdigest()
        if self.log.exists():
            self.record = json.loads(self.log.read_text(encoding="utf-8"))
            if self.record["dataset"] != fingerprint:
                raise ValueError("기존 비교 입력과 일치하지 않습니다.")
        else:
            models = list(MODELS)
            secrets.SystemRandom().shuffle(models)
            self.record = {"dataset": fingerprint, "models": dict(zip(("A", "B"), models)), "calls": []}
        self.calls = self.record["calls"]

    def run(self, service, retry=False, interval=7):
        """Persist an in-flight marker first. A restart never silently re-bills that slot."""
        previous = {(r["index"], r["alias"]): r for r in self.calls}
        aliases = {model: alias for alias, model in self.record["models"].items()}
        for index, row in enumerate(self.rows):
            for model in (MODELS if index % 2 == 0 else MODELS[::-1]):
                alias = aliases[model]
                old = previous.get((index, alias))
                if old and (old["valid"] or not retry):
                    if old["error"] in STOP:
                        return
                    continue
                req = self.request.model_validate({**row, "consent": True})
                if self.calls:
                    time.sleep(interval)
                call = {"index": index, "task": row["task"], "alias": alias,
                        "id": "R-" + secrets.token_hex(6), "retry": bool(old),
                        "valid": False, "error": "interrupted"}
                self.calls.append(call)
                _save(self.log, self.record)
                reply = service.run(req, model, retry=bool(old))
                call.update(_result(reply, row, self.catalog))
                _save(self.log, self.record)
                if call["error"] in STOP:
                    return

    def _grades(self):
        if not self.sheet.exists():
            return {}
        with self.sheet.open(encoding="utf-8-sig", newline="") as stream:
            grades = {}
            for line in csv.DictReader(stream):
                key = line[FIELDS[0]]
                values = [line[name].strip() for name in SCORES]
                if key in grades or any(v not in ("0", "1", "") for v in values):
                    raise ValueError("평가 번호 또는 점수를 확인하세요.")
                grades[key] = values
            return grades

    def _write_sheet(self, records, grades):
        tmp = self.sheet.with_suffix(".tmp")
        with tmp.open("w", encoding="utf-8-sig", newline="") as stream:
            writer = csv.writer(stream)
            writer.writerow(FIELDS)
            for c in sorted(records, key=lambda r: (r["index"], r["id"])):
                if not c["valid"]:
                    continue
                row = self.rows[c["index"]]
                elements = {el["id"]: f"{el['id']} ({el['kind']})" for el in row["elements"]}
                allowed = [elements[key] for key in row["allowed_targets"]]
                locked = [elements[el["id"]] for el in row["elements"] if el["locked"]]
                task = {"recommend": "추천", "edit": "수정", "clarify": "역질문"}[row["task"]]
                writer.writerow(map(_cell, [
                    c["id"], row["text"], task, row["surface"], row["role"], " / ".join(row["answered"]),
                    ", ".join(allowed), ", ".join(locked), *c["review"],
                    *grades.get(c["id"], [""] * len(SCORES))
                ]))
        tmp.replace(self.sheet)

    def report(self):
        grades = self._grades()
        latest = {(r["index"], r["alias"]): r for r in self.calls}
        self._write_sheet(latest.values(), grades)
        result = {}
        for alias in ("A", "B"):
            history = [c for c in self.calls if c["alias"] == alias]
            final = [c for c in latest.values() if c["alias"] == alias and c["error"] not in STOP]
            valid = [c for c in final if c["valid"]]
            scores = [grades[c["id"]] for c in valid if all(grades.get(c["id"], [""]))]
            totals = [sum(int(line[i]) for line in scores) for i in range(len(SCORES))]
            errors = Counter(c["error"] for c in history if c["error"])
            result[alias] = {
                "finished": len(final), "valid": len(valid),
                "first_pass_valid": sum(c["valid"] and not c["retry"] for c in history) if history else None,
                "valid_rate": len(valid) / len(final) if final else None,
                "distinct_alternatives": sum(c["structures"] >= 2 for c in valid) if final else None,
                "graded": len(scores), "required": totals[0] if scores else None,
                "working": totals[1] if scores else None, "preserved": totals[2] if scores else None,
                "errors": dict(errors),
                "retries": sum(c["retry"] for c in history), "calls": len(history),
                "median_ms": _median(history),
                "task_ms": {t: _median(c for c in history if c["task"] == t)
                            for t in ("recommend", "clarify", "edit", "image")},
                **{key: round(sum(c["usage"].get(key) or 0 for c in history if "usage" in c), 6)
                   if any(c.get("usage", {}).get(key) is not None for c in history) else None
                   for key in ("cost_krw", "estimated_krw")}
            }
        complete = all(r["finished"] == 15 for r in result.values())
        proposal = None
        if complete and all(m["valid"] and m["median_ms"] is not None and m["cost_krw"] is not None
                            for m in result.values()):
            def objective(alias):
                m = result[alias]
                unsafe = sum(m["errors"].get(c, 0) for c in ("locked", "target", "wrong_edit", "unsafe"))
                return (-unsafe, m["valid"], m["distinct_alternatives"], -m["retries"],
                        -m["median_ms"], -m["cost_krw"])
            if objective("A") != objective("B"):
                proposal = max(result, key=objective)
        report = {"complete": complete, "models": result, "provisional_alias": proposal,
                  "last_error": self.calls[-1]["error"] if self.calls else None}
        _save(self.directory / "summary.json", report)
        return report

    def select(self, report):
        models = report["models"]
        if not report["complete"] or any(r["graded"] != r["valid"] for r in models.values()):
            return None
        def score(alias):
            r = models[alias]
            safety = r["graded"] - r["preserved"] + sum(
                r["errors"].get(code, 0) for code in ("locked", "target", "wrong_edit", "unsafe"))
            return (-safety, r["required"], r["working"], r["valid"], r["distinct_alternatives"],
                    -r["retries"], -r["median_ms"], -r["cost_krw"])
        eligible = [k for k, r in models.items() if r["required"] and r["working"] and
                    r["preserved"] and r["median_ms"] is not None and r["cost_krw"] is not None]
        if not eligible:
            return None
        winner = max(eligible, key=score)
        if len(eligible) == 2 and score("A") == score("B"):
            return None
        selection = {"model": self.record["models"][winner], "alias": winner,
                     "dataset": self.record["dataset"], "comparison": models,
                     "criteria": "잠금·범위 위반 최소화, 필수 조건, 실행·편집, 유효 응답, 구조 다양성, 재호출, 응답 시간, 비용 순"}
        _save(self.directory.parent / "selected.json", selection)
        return selection["model"]


def main(argv=None):
    parser = argparse.ArgumentParser(description="UI PICK 3일차 모델 비교")
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument("--live", action="store_true", help="비교용 15건만 두 모델에 실제 전송")
    mode.add_argument("--report", action="store_true", help="저장한 결과와 채점표로 집계")
    mode.add_argument("--select", action="store_true", help="채점 완료 후 모델 결정")
    parser.add_argument("--retry", action="store_true", help="--live와 함께 직전 실패 건도 한 차례 재시도")
    args = parser.parse_args(argv)
    if args.retry and not args.live:
        parser.error("--retry는 --live와 함께 사용하세요.")
    from .contracts import Request, CATALOG
    rows = _read_inputs(DATA, Request, CATALOG)
    if not (args.report or args.select):
        from .service import Service
        available = {model: bool(read_key(model)) for model in MODELS}
        service = Service()
        print(json.dumps({"keys_present": available, "requests": len(rows),
                          "budget": service.budget.status()}, ensure_ascii=False))
        if not args.live:
            return 0
        if not all(available.values()):
            print("두 모델의 키를 확인하세요. 요청을 보내지 않았습니다.")
            return 2
    directory = PRIVATE / "benchmark"
    directory.mkdir(parents=True, exist_ok=True)
    with closing(sqlite3.connect(directory / "lock.sqlite", timeout=0)) as mutex:
        mutex.execute("BEGIN IMMEDIATE")
        bench = Comparison(directory, rows, Request, CATALOG)
        if args.live:
            try:
                bench.run(service, retry=args.retry)
            finally:
                report = bench.report()
        else:
            report = bench.report()
        print(json.dumps(report, ensure_ascii=False))
        if args.select:
            selected = bench.select(report)
            if selected:
                print("선정 모델", selected)
                return 0
            print("모델 선정 보류. 양쪽 실행 결과와 blind.csv의 세 항목(0 또는 1), 동점 여부를 확인하세요.")
            return 2
        if args.live and not report["complete"]:
            print("중단된 비교입니다. 원인을 해결한 뒤 --live --retry로 다시 시도하세요.")
            return 2
        return 0


if __name__ == "__main__":
    try:
        raise SystemExit(main())
    except KeyboardInterrupt:
        raise SystemExit("사용자가 중단했습니다. 저장된 결과는 --report로 확인하세요.") from None
    except Exception:
        raise SystemExit("중단했습니다. 동시 실행 여부, 비교 자료와 저장 파일 접근 권한을 확인하세요.") from None
