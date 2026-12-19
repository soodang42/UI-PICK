"""Anonymous metadata-only watchlist. Never import any discovery into training."""
import argparse
from datetime import datetime, timezone
from http.client import HTTPSConnection, HTTPException
import json
from pathlib import Path
import re
from time import monotonic
from urllib.parse import urlencode

HOST = "huggingface.co"
QUERIES = ("ui-design", "web-design", "mobile-ui", "ui-ux", "ui-layout", "ui-kit",
           "ui-preference", "webdev-preference", "web-preference", "design-preference",
           "design-bench", "humancreativity", "ui-aesthetic", "web-aesthetic", "uicrit",
           "design-arena", "landing-page-arena", "creative-ad-design", "graphic-design-preference")
LICENSES = {"cc0-1.0", "cc-by-4.0", "apache-2.0", "mit", "bsd-2-clause", "bsd-3-clause", "isc"}
EXISTING = {"contralabs/humancreativitybenchmark", "contralabs/frontier-design-benchmark",
            "contralabs/creative-ad-design-dataset"}
ID = re.compile(r"[a-zA-Z0-9][a-zA-Z0-9_-]{0,63}/[a-zA-Z0-9](?:[a-zA-Z0-9._-]{0,94}[a-zA-Z0-9])?")
RELEVANT = re.compile(
    r"(?:^|-)(?:ui-?(?:design|layout|kit|crit|preference|aesthetic|ux-?(?:user-?)?flow)"
    r"|(?:mobile|android|ios)-?ui|web-?(?:design|aesthetic|(?:dev-?)?(?:arena-?)?preference)"
    r"|creative-ad-design|design-?(?:creativity-?bench|preference|arena)|landing-?page-?arena)")
UNRELATED = re.compile(r"(?:^|-)(?:seo|agency|action|automation|robot|block-transfer|sft|basics)(?:-|$)")
LIMIT, MAX_BYTES = 50, 256 * 1024
FIELDS = ("private", "gated", "disabled", "lastModified", "tags")


def metadata(query):
    if query not in QUERIES:
        raise ValueError("unknown search")
    params = urlencode(dict(search=query, sort="lastModified", direction=-1,
                            limit=LIMIT, expand=FIELDS), doseq=True)
    # No tokens, ambient proxies, redirect handling, cookies, or remote pagination.
    connection = HTTPSConnection(HOST, timeout=8)
    try:
        connection.request("GET", "/api/datasets?" + params, headers={"Accept": "application/json"})
        response = connection.getresponse()
        if response.status != 200:
            return [], f"HTTP {response.status}"
        if response.headers.get_content_type() != "application/json":
            return [], "JSON 형식이 아님"
        body = response.read(MAX_BYTES+1)
        if len(body) > MAX_BYTES:
            return [], "응답 크기 초과"
        rows = json.loads(body.decode("utf8"))
        if not isinstance(rows, list) or len(rows)>LIMIT or any(
            not isinstance(row, dict) or not isinstance(row.get("id"), str)
            or not all(key in row for key in FIELDS) or not isinstance(row["tags"], list)
            for row in rows
        ):
            return [], "응답 필드 확인 필요"
        return rows, None
    except (OSError, HTTPException):
        return [], "통신 실패 또는 시간 초과"
    except (ValueError, RecursionError):
        return [], "잘못된 JSON"
    finally:
        connection.close()


def clean(uid, license_id, modified):
    if (not isinstance(uid,str) or not ID.fullmatch(uid) or ".." in uid or "--" in uid
            or not isinstance(license_id,str) or license_id not in LICENSES
            or not isinstance(modified,str)
            or not re.fullmatch(r"[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9:]{8}(?:\.[0-9]{1,6})?Z",modified)):
        return None
    try:
        datetime.fromisoformat(modified[:-1])
    except ValueError:
        return None
    owner, name = uid.split("/")
    return dict(owner=owner, name=name, updated=modified, license=license_id,
                url="https://huggingface.co/datasets/"+uid)


def candidate(row):
    if any(row.get(k) is not False for k in ("private", "disabled", "gated")):
        return None
    tags = row.get("tags")
    if not isinstance(tags,list) or not all(isinstance(tag,str) for tag in tags):
        return None
    licenses = {t.lower()[8:] for t in tags if t.lower().startswith("license:")}
    if len(licenses) != 1:
        return None
    record = clean(row.get("id"), licenses.pop(), row.get("lastModified"))
    if not record:
        return None
    name = re.sub(r"[_.]+", "-", record["name"].lower())
    if row["id"].lower() in EXISTING or (RELEVANT.search(name) and not UNRELATED.search(name)):
        return record
    return None


def history(path):
    if not path or not path.exists():
        return {}
    with path.open("rb") as f:
        raw = f.read(4*1024*1024+1)
    if len(raw)>4*1024*1024:
        raise ValueError()
    previous = json.loads(raw.decode("utf8"))
    if not isinstance(previous,dict) or previous.get("schema")!=1 or not isinstance(previous.get("seen"),list):
        raise ValueError()
    records = {}
    for item in previous["seen"]:
        if not isinstance(item,dict):
            raise ValueError()
        uid = str(item.get("owner"))+"/"+str(item.get("name"))
        safe = clean(uid,item.get("license"),item.get("updated"))
        if safe != item or uid.lower() in records:
            raise ValueError()
        records[uid.lower()] = safe
    return records


def discover(previous):
    issues, found, blocked = [], {}, set()
    try:
        known = history(previous)
    except (ValueError, RecursionError, OSError):
        known = {}
        issues.append("이전 목록을 읽을 수 없어 신규 판별 중지")
    comparable = not issues
    completed = 0
    deadline = monotonic()+50
    for query in QUERIES:
        if monotonic() >= deadline:
            issues.append("검색 시간 초과로 남은 조회를 중지했습니다.")
            break
        rows, error = metadata(query)
        if error:
            issues.append(query+" · "+error)
            continue
        completed += 1
        for row in rows:
            key = row["id"].lower()
            item = candidate(row)
            if item is None or key in found and found[key]!=item:
                blocked.add(key)
            else:
                found[key] = item
    for key in blocked:
        found.pop(key,None)
    if not found:
        issues.append("허용 조건에 맞는 후보가 없어 검색 응답 확인 필요")
    saved = {**known, **found}
    ordered = sorted(found,key=lambda k:(found[k]["updated"],k),reverse=True)
    return dict(schema=1, generated_at=datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
                status="ok" if not issues else "partial" if found else "failed",
                searches=len(QUERIES), completed=completed, errors=issues, current=ordered,
                new=[k for k in ordered if comparable and k not in known and k not in EXISTING],
                changed=[k for k in ordered if k in known and known[k]!=found[k]],
                recheck=sorted(blocked.intersection(known)),
                seen=[saved[k] for k in sorted(saved)])


def summary(report):
    records = {(x["owner"]+"/"+x["name"]).lower():x for x in report["seen"]}
    lines = ["## 앱·웹 디자인 자료 검색", "",
             f'{report["generated_at"]} · 검색 {report["completed"]}/{report["searches"]}건 응답',
             f'현재 후보 {len(report["current"])}개 · 처음 발견 {len(report["new"])}개 · 변경 {len(report["changed"])}개', "",
             "저장소가 선언한 라이선스만 확인했습니다. 사람의 평가 여부와 개별 자료의 권리는 별도 검토가 필요합니다.",
             "원본 파일을 받거나 새 후보로 자동 학습하지 않았습니다.", ""]
    if report["errors"]:
        lines += ["### 검색 문제", ""]+["- "+msg for msg in report["errors"]]+[""]
    if report["recheck"]:
        lines += ["### 이전 후보 중 공개·라이선스 재확인 필요",""]
        lines += ["- \x60"+key+"\x60" for key in report["recheck"]]+[""]
    if report["current"]:
        lines += ["| 구분 | 저장소 | 선언 라이선스 | 수정일 (UTC) |","| --- | --- | --- | --- |"]
    for key in sorted(report["current"],key=lambda k:0 if k in report["new"] else 1 if k in report["changed"] else 2):
        item = records[key]
        label = ("신규" if key in report["new"] else "변경" if key in report["changed"]
                 else "기존 학습 출처" if key in EXISTING else "확인")
        lines.append(f'| {label} | [\x60{item["owner"]}/{item["name"]}\x60]({item["url"]}) | {item["license"]} | {item["updated"][:10]} |')
    return "\n".join(lines)+"\n"


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--previous",type=Path)
    parser.add_argument("--manifest",type=Path,required=True)
    parser.add_argument("--summary",type=Path,required=True)
    args = parser.parse_args(argv)
    result = discover(args.previous)
    for path, text in ((args.summary,summary(result)),(args.manifest,json.dumps(result,ensure_ascii=False,indent=2)+"\n")):
        path.parent.mkdir(exist_ok=True,parents=True)
        path.write_text(text,encoding="utf8")
    print(f'Design discovery {result["status"]} · {len(result["new"])} new, {len(result["errors"])} issues')
    return int(bool(result["errors"]))


if __name__ == "__main__":
    raise SystemExit(main())
