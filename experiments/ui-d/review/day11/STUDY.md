# 11일차 평가 자료 처리

현재 실제 수신량은 요청 0/24그룹, 훈련 후보 0/80쌍, 훈련 평가표 0/3개다. 원본 요청과 평가 파일이 도착하면 아래 입력 형식으로 대응시키고 원본은 그대로 둔다. 아직 팀의 실제 CSV 헤더는 확인하지 못했다. 홈 선호도, 자동 검사 결과와 후보 적합도를 섞지 않는다.

## 훈련 자료 준비

`python -X utf8 experiments/ui-d/review/day11/study.py catalog`로 현재 도감의 동작별 구조 수를 확인한다. split.json의 action에는 버튼 실행, 화면 이동, 하단 선택, 결과 알림, 목록 탐색, 상세 보기, 날짜 선택, 진행 표시 중 하나를 쓴다. 각 후보가 해당 동작과 두 운영체제를 지원하는지, 같은 요청 안에서 structure가 겹치는지 검사한다. 자료 고정 후 훈련 평가표와 합의값이 바뀌면 최종 자료를 열기 전에 중지한다.

아래는 검사기가 읽는 중간 형식이다. 9일차 자료와 10일차 도감 연결본을 받아 ID와 열 이름을 대조한 뒤 로컬 작업 폴더에 둔다. 원본 평가 파일과 합의값은 Git에 올리지 않는다. JSON은 배열, CSV는 헤더 포함 UTF-8을 사용한다.

| 파일 | 내용 |
|---|---|
| split.json | project_id, group_id, action, split만 있는 24개 행. 동작 8종마다 train 2건과 final 1건. 최종 문장과 점수는 제외 |
| train.json | 훈련 16개 요청. 각 요청마다 기존 추천 순서대로 유효 후보 5개. 아래 필드 참고 |
| ratings/*.csv | 3명이 각각 작성한 80행의 훈련 평가. rater_id, project_id, candidate_id, score 열. 점수는 0 부적합, 1 보통, 2 적합. 빈칸은 미평가 |
| consensus.json | 훈련 80쌍에 대해 팀이 직접 합의한 project_id, candidate_id, score와 agreed 값 true. 자동으로 채우지 않음 |

**요청 필드**에 project_id, group_id, goal, role, device, styles, density, fast, candidates를 넣는다. goal과 role은 도감의 actions와 audience에 맞춘 값이다. device는 iOS, Android 또는 both다. styles는 취향 태그 배열이며 미지정이면 빈 배열이다. density는 1 적음, 2 보통, 3 많음이다. fast는 빠른 조작 요구 여부다.

**각 후보**에는 candidate_id, eligible, density를 넣고 빠른 조작이 필요한 경우 steps도 넣는다. 필수 조건을 통과한 도감 후보만 eligible을 true로 표시한다. 조건을 위반하거나 5개가 준비되지 않은 그룹은 보류한다. 후보 순서는 화면에서 섞은 평가 순서와 분리해 기존 추천의 실제 순서를 사용한다.

## 대조와 학습

저장소 루트에서 아래 명령으로 중복, 미평가, 없는 후보, 평가자별 의견 차이를 확인한다. 원본과 합의 파일은 변경하지 않는다.

```powershell
python -X utf8 experiments/ui-d/review/day11/study.py audit .local/day11-input
```

검사 결과의 `locations`에서 파일명과 행 번호를 확인한다. `ambiguous_header`는 중복되거나 비어 있는 열 이름, `column_count`는 머리글과 다른 칸 수를 뜻한다. 이런 파일은 의견 차이 집계에서 제외하고 수정 전까지 학습을 중단한다. 쉼표와 줄바꿈이 든 근거는 큰따옴표로 묶는다. 여러 줄에 걸친 행은 마지막 줄 번호를 사용한다. 행 자체가 빠진 경우에는 요청과 후보 ID로 찾는다.

합의가 끝나면 같은 명령의 audit을 train으로 바꾼다. 훈련 그룹 하나씩을 제외하는 교차검증으로 규제 강도를 선택한다. 같은 요청에서 등급이 다른 후보의 특성 차이만 쌍별 로지스틱 회귀에 사용한다. 취향 태그 충족률, 미지정 여부, 정보량 차이, 빠른 조작 요구 시 조작 횟수와 목적·역할·기기 일치 여부만 계산한다. 상수 특성은 각 훈련 묶음에서 제거한다. ID와 작성자, 근거 문장은 학습 변수에 들어가지 않는다.

훈련에 성공하면 frozen.json에 설정, 계수와 자료 해시를 기록한다. 훈련·시연 문장의 의미 중복 검토와 3인의 실제 독립 평가는 별도로 확인한다. 팀이 합의했는지는 agreed 선언에 의존한다.

## 최종 확인은 한 번만

설정을 고정하고 팀이 확인하기로 한 시점에만 final.json 8그룹, final-consensus.json 40쌍을 별도 준비한다. 형식은 훈련 입력과 같다. 동일한 작업 폴더에서만 명령의 audit을 final로 변경해 실행한다. 열기 직전 final-opened.json을 배타적으로 생성하며 읽기 실패 시에도 자동 재시도하지 않는다. 이 보호는 해당 작업 폴더에서 동작한다.

result.json의 baseline과 new에는 각각 1순위와 상위 3개 안에 2점 후보가 있는 요청 수를 순서대로 기록한다. groups가 전체 요청 수, no_suitable이 적합 후보가 없는 수, eligible_denominator가 나머지 분모다. 동점이면 기존 순서를 유지한다. 한 건 차이만으로 채택하지 않으며 서비스에는 자동 반영되지 않는다.
