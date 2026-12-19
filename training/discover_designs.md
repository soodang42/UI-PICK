# 앱·웹 디자인 자료의 일일 검색

[검색기](discover_designs.py)는 디자인 자료의 새 출처를 찾는 단계다. 학습·배포 과정과 분리돼 있다. GitHub Actions에서 실행하면 개인 PC를 켤 필요가 없다. 유료 모델, 토큰, 로그인은 사용하지 않는다.

## 확인하는 범위

[Hugging Face Hub API](https://huggingface.co/docs/hub/en/api)의 [데이터셋 검색](https://huggingface.co/docs/huggingface_hub/en/package_reference/hf_api#huggingface_hub.HfApi.list_datasets)에서 앱 UI, 웹 디자인, 선호 비교, 평가 자료와 브랜드 그래픽에 관한 고정 검색어 19개를 사용한다. [Vibe Design Arena](https://huggingface.co/datasets/datapointai/vibe-design-arena)와 [Vibe Landing Page Arena](https://huggingface.co/datasets/datapointai/vibe-landing-page-arena)처럼 디자인을 비교해 사람이 고른 결과를 공개한 저장소도 검색한다. 각 검색에서 마지막 변경일 순으로 최대 50개 저장소의 ID와 공개 상태, 접근 제한, 비활성화 여부, 수정일, 태그만 확인한다. 모든 이름이나 과거 자료를 빠짐없이 검색하지는 않는다.

- 공개이고 접근 신청이 필요 없으며 활성 상태인 저장소 중 이름이 디자인 주제와 관련된 후보만 남긴다. 이름이 비슷한 로봇 조작·자동화 등의 자료는 일부 제외한다. 주제 일치와 실제 자료 품질은 별도 확인이 필요하다.
- 2026년 12월 19일 확인한 위 두 Datapoint 저장소는 라이선스가 CC BY 4.0으로 표시돼 있지만 접근 신청을 자동 승인하는 형태(gated=auto)였다. [Hugging Face의 접근 제한 안내](https://huggingface.co/docs/hub/en/datasets-gated)에 따라 이런 자료는 후보에서 제외한다. 접근 신청을 대신하거나 인증을 시도하지 않는다.
- [저장소 라이선스 태그](https://huggingface.co/docs/hub/en/repositories-licenses)가 하나만 선언돼 있고 CC0 1.0, CC BY 4.0, Apache 2.0, MIT, BSD 2-Clause, BSD 3-Clause, ISC 중 하나인 경우에만 표시한다. 여러 검색 결과에서 조건이 충돌하면 제외한다.
- 저장소 소유자와 이름, 선언 라이선스, 수정일, 정해진 도메인으로 다시 만든 링크만 기록한다. 설명문, 파일 목록, 원본, 코드, 이미지에는 접근하지 않는다. HTTPS 검색 주소를 고정하고 리디렉션을 따르지 않으며 요청마다 소켓 대기 8초와 본문 256 KiB의 제한을 둔다. 검색 시작 50초 후부터는 새 요청을 시작하지 않고 미완료 사실을 기록한다. 진행 중인 요청은 별도로 끝날 때까지 기다린다.

## 매일 결과 읽기

이전 JSON이 없으면 처음 발견한 후보를 표시한다. [Human Creativity Benchmark](designer.md)와 [Frontier Design Benchmark](brief_rank.md)는 프로젝트에서 이미 활용한 출처이므로 처음부터 신규에서 뺀다. '신규'는 첫 발견을 의미하며 당일 공개됐다는 뜻은 아니다. 저장소가 가진 데이터 파일이 실제로 달라졌는지 확인하려면 추가 검토가 필요하다.

- current는 오늘 조건을 통과한 ID 목록이며 new와 changed는 각각 처음 관찰한 ID와 기존 메타데이터가 달라진 ID다. recheck는 과거에 확인한 후보가 이번 검색 응답에서 조건을 충족하지 않았거나 정보가 서로 맞지 않은 경우다.
- seen은 현재와 과거의 마지막 유효 메타데이터를 합친 이력이다. 일부 조회가 실패하거나 결과에서 빠진 저장소를 다음 날 다시 신규로 세지 않도록 보존한다. 과거 항목의 현재 접근 상태를 보증하지 않는다.
- status 값은 ok, partial, failed 중 하나다. 일부 검색이 실패하거나 전체 후보가 없거나 이전 JSON이 손상된 경우 errors와 Markdown에 문제를 기록한 후 종료 코드 1을 반환한다. 이전 결과가 손상되면 신규 판별을 중단한다. 이때 기존의 정상 이력을 보존하고 마지막 정상 결과에서 다시 시작한다.

## 학습 후보 검토 순서

먼저 저자와 논문, 원자료 수집·동의 방식, 평가자가 실제 사람인지, 디자이너가 직접 평가했는지, 같은 요청에 대한 선택이었는지 확인한다. 저장소의 선언이 스크린샷, 글꼴, 개별 에셋과 평점에도 적용되는지 확인하고 출처·변경 내역을 남긴다. 권리와 개인정보 검토 후에만 담당자가 원자료와 버전을 지정해 별도 학습 입력을 구성한다. 같은 앱이나 과제의 유사 시안이 학습과 평가에 걸치지 않도록 분리하고 기존 모델과 비교한다. 검색 결과를 직접 학습 데이터로 넘기지 않는다.

## 로컬 재현

Python 표준 라이브러리만 사용한다. 저장소 루트에서 실행한다. 첫 실행에는 이전 파일 경로를 생략할 수 있다.

    python training/discover_designs.py --previous .local/discovery/previous.json --manifest .local/discovery/manifest.json --summary .local/discovery/summary.md
    python -B -m unittest server.tests.test_discover_designs -v

테스트는 외부 연결을 모의 처리한다. 검색 대상 고정, 리디렉션·큰 응답·잘못된 형식 거부, 선언 라이선스 필터링, 이력 보존과 신규 판정을 점검한다.
