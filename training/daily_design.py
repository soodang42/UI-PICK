"""Refresh numerical models on GitHub. Never pass runner credentials to dataset readers."""
import argparse
from http.client import HTTPSConnection
import json
import os
from pathlib import Path
import subprocess
import sys
import time
from tempfile import TemporaryDirectory
from urllib.parse import urlencode, urlsplit

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from server.design_learning import SOURCES, bundled, changes, digest, encode, valid

ORIGIN = "https://ui-pick-team-xx56.onrender.com"
STATE = "/team/learning/state"
PUBLISH = "/team/learning/publish"


class ServiceStarting(RuntimeError):
    """A temporary gateway error during an idempotent state read."""


def request(url, bearer, payload=None):
    target = urlsplit(url)
    if target.scheme != "https" or not target.hostname or target.username or target.fragment:
        raise ValueError("HTTPS required")
    client = HTTPSConnection(target.hostname, target.port, timeout=74 if payload == b"{}" else 15)
    try:
        headers = {"Authorization": "Bearer " + bearer, "Accept": "application/json"}
        if payload is not None:
            headers["Content-Type"] = "application/json"
        client.request("GET" if payload is None else "POST",
                       target.path + ("?" + target.query if target.query else ""), body=payload, headers=headers)
        with client.getresponse() as response:
            if response.status != 200:
                # Do not echo the response body, credentials or URL to the runner.
                print("GitHub identity" if payload is None else "Team service", "HTTP", response.status)
                if payload == b"{}" and response.status in {502, 503, 504}:
                    raise ServiceStarting()
                raise RuntimeError("Request failed")
            body = response.read(65537)
            if len(body) > 65536:
                raise ValueError("Excessive packet")
            return json.loads(body)
    finally:
        client.close()


def exchange(path, packet):
    if path not in (STATE, PUBLISH):
        raise ValueError("Unknown destination")
    raw = encode(packet)
    url = os.environ["ACTIONS_ID_TOKEN_REQUEST_URL"]
    audience = ORIGIN + path + "/" + digest(packet)
    token = request(url + ("&" if "?" in url else "?") + urlencode({"audience": audience}),
                    os.environ["ACTIONS_ID_TOKEN_REQUEST_TOKEN"])["value"]
    return request(ORIGIN + path, token, raw)


def refresh(name, previous):
    # Fresh working files per source. No code or packages from the data providers are run.
    with TemporaryDirectory() as tmp:
        old = Path(tmp) / "old.json"
        old.write_bytes(encode(previous))
        out = Path(tmp) / "next.json"
        env = {key: os.environ[key] for key in ("PATH","SYSTEMROOT","TMPDIR","TMP","TEMP","LANG")
               if key in os.environ}
        subprocess.run([sys.executable, "-B", "-X", "utf8", str(ROOT / f"training/open_{name}.py"),
                        "--latest", "--previous", str(old), "--output", str(out)], cwd=ROOT,
                       check=True, timeout=42, env=env, stdin=subprocess.DEVNULL, stdout=subprocess.DEVNULL,
                       stderr=subprocess.DEVNULL)
        return json.loads(out.read_bytes())


def state():
    snapshot = exchange(STATE, {})
    models = snapshot["models"]
    if not valid(models) or snapshot["revision"] != digest(models):
        raise ValueError("Invalid server state")
    return models


def initial_state():
    # A free instance can be starting up when the runner connects. Limit this
    # grace period to fast gateway failures. Never retry a write or rejected proof.
    start = time.monotonic()
    for delay in (6, 14, 24, None):
        try:
            return state()
        except ServiceStarting:
            if delay is None or time.monotonic() - start + delay > 55:
                raise
            print("작업실이 준비 중이라 상태 조회를 다시 시도해요.")
            time.sleep(delay)


def run(output,batch=None):
    output.mkdir(parents=True, exist_ok=True)
    lines = ["## UI PICK 디자인 학습", ""]
    failed = False
    try:
        previous = initial_state()
        connected = True
    except Exception as exc:
        previous = bundled()
        failed = True
        connected = False
        lines.append("작업실 상태를 읽지 못해 저장소의 기본 모델로만 검증했어요. 서버 반영은 건너뛰었어요.")
        print("Read state failed", type(exc).__name__)
    proposed = dict(previous)
    for name in SOURCES:
        label = {"layout": "화면 구성", "palette": "배색"}[name]
        try:
            candidate = refresh(name, previous[name])
            changes(previous, {**previous, name: candidate})
            proposed[name] = candidate
            action = "개선 확인" if previous[name] != candidate else "새로 확인된 개선 없음"
        except Exception as exc:
            action = "확인 실패, 기존 모델 유지"
            print(name, "source check failed", type(exc).__name__)
            failed = True
        lines.append(f"- {label} · {action}")
    if batch:
        try:
            from training.atelier_daily import update
            candidate,report=update(previous.get("atelier"),batch)
            if report["accepted"]:
                changes(previous,{**previous,"atelier":candidate})
                proposed["atelier"]=candidate
            lines.append(f'- 구성 요소 학습 · {report["products"]}개 의뢰, {report["records"]:,}개 합성 사양')
            labels={"art":"매체","type":"글자","geometry":"배치","buttons":"버튼","tabs":"탭","colours":"색"}
            for k,label in labels.items():
                lines.append(f'  - {label} 조건부 예측 오차 {report["before"][k]:.5f} → {report["after"][k]:.5f}')
            lines.append("- 반복 점검용 내부 수치이며, 실제 화면의 사용자 평가는 포함되지 않아요.")
        except Exception as exc:
            failed=True
            print("Atelier training failed",type(exc).__name__)
            lines.append("- 구성 요소 학습 확인 실패 · 이전 가중치 유지")
    updated = changes(previous, proposed)
    if connected:
        try:
            result = exchange(PUBLISH, {"previous":digest(previous), "models":proposed})
            if (result.get("updated") != updated or result.get("revision") != digest(proposed)
                    or state() != proposed):
                raise ValueError("Readback mismatch")
            names = {"layout":"화면 구성","palette":"배색","atelier":"글자·버튼·배치·탭·색"}
            action = "자동 반영 · " + ", ".join(names[x] for x in updated) if updated else "기존 모델 유지"
            lines.append(f"- 팀 작업실 저장 및 재조회 성공 · {action}")
        except Exception as exc:
            print("Publish verification failed", type(exc).__name__)
            lines.append("- 작업실 반영 확인 실패. 아래 결과는 이번에 검증한 후보 기준이에요.")
            failed = True
    layout, colors = proposed["layout"], proposed["palette"]["metrics"]
    lines += ["", f'구성 예제 {layout["samples"]}개 · 개선된 범주 {layout["evaluation"]["wins"]}개',
              f'배색 테마 {colors["themes"]}개 · 평가용 {colors["heldout"]}개 · 예측 오차 {colors["rmse"]:.5f}',
              "", "검증 결과 식별자 " + digest(proposed)[:12],
              "", "이 수치는 구성 요소와 배색의 예측 결과예요. 사람의 만족도는 별도 평가가 필요해요.", ""]
    (output / "models.json").write_bytes(encode(proposed))
    report = "\n".join(lines)
    (output / "training.md").write_text(report, encoding="utf8")
    print(report)
    return int(failed)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output", type=Path, required=True)
    batch=os.environ.get("GITHUB_RUN_ID") if os.environ.get("GITHUB_ACTIONS")=="true" else None
    sys.exit(run(parser.parse_args().output,batch))
