# UI PICK · 다음 작업자 인계서

2026년 12월 22일 · 모바일 앱 스튜디오 D

[실행 파일](screens/preview.html) · [검토 영상과 평가 HTML](review/multi/README.md) · [검증 기록](screens/ranker/compound-report.md) · [팀 노션](https://app.notion.com/p/4392923433898149b1dcf5761dd19a02) · [하루 개발 체크표](https://app.notion.com/p/4392923433898115b043da35b91dc7cc)

## 첫 10분

1. 작업 트리·브랜치·열린 PR부터 확인한다. 아래 명령은 저장소 최상위에서 실행한다. 새 PC는 팀 저장소의 최신 `main`을 내려받는다. 커밋이 다르면 이 문서와 최신 변경을 대조한다. 인계받은 PC의 미커밋 파일은 보존한다.
2. 제출 대상은 `experiments/ui-d/`다. `screens/preview.html`을 Chrome에서 연다. 편집기는 브라우저에서 동작하고 설계 대상은 iOS·Android 앱이다. 별도 실험 폴더인 루트 `src/`, `demo/`, `training/`에서 모바일 시연을 시작하지 않는다.
3. [검토 영상에서 쓴 요청](review/multi/sample-brief.md)을 넣어 **월간 달력·여러 조건 필터·토스트**가 따로 나타나는지 확인한다. 월간 달력을 주간으로 변경하고 필터를 제외한 뒤 두 항목만 추가한다. 각 기능을 실행하고 지시서와 저장한 HTML을 다시 확인한다. 이 문장은 연습에 썼다.
4. 개인 키가 없어도 위 작업은 된다. 실제 외부 AI 기획은 [별도 PC용 기획 안내](assistant/README.md)를 따른다. 과금 동의가 없는 상태에서는 아래의 모의 검사까지만 실행한다.

```powershell
git status -sb
git fetch origin --no-tags
git log -3 --oneline origin/main
git branch -r --no-merged origin/main
```

## 현재 제품 구조

| 위치 | 역할 |
| --- | --- |
| [screens](screens/HANDOFF.md) | 홈 189안, 실제 앱별 이동과 조작, 편집, 저장·복원, 개발 지시서 |
| [assistant](assistant/README.md) | 사용자 동의 시 요청을 읽고 이름·요구사항·질문·화면 흐름을 기획한다. 결과가 기존 홈 탐색에 들어간다. |
| [추천 연결](screens/recommendKit.ts) | `planKit`이 기본 기능 23개, [명칭 해석](screens/catalogList.ts), [동작 분석](screens/ranker/semantic.ts)을 합친다. |
| [분리기](screens/ranker/multi.ts) · [문맥](screens/ranker/context.ts) | 여러 기능, 함께 동작하는 설명, 제외·수정 요청을 구분한다. |
| [후보 선택](screens/PlanPicks.tsx) | 미리 체험, 개별 대안 변경, 선택 일부만 함께 적용하고 되돌린다. |
| [스타일](screens/visual/index.ts) | 기존 홈의 특성을 바탕으로 추가 요소 표현을 조정한다. 사람이 고른 설정을 보존한다. |
| [팀 부품](parts/HANDOFF.md) · [평가](review/multi/README.md) | 교체 부품과 현재 평가 파일. 124개 부품과 추천 대상 83개는 별도의 집계다. |
| [기존 순위 실험](review/day11/README.md) · [이전 영상](review/day12/README.md) | 과거 상태를 담은 기록이다. 기존 ‘미수신’ 문구는 최신 평가 상태가 아니다. |

## 다음 작업 순서

1. **[11일차 · 새 검증](https://app.notion.com/p/4392923433898105abf3f95c720c7683)** — 세 사람이 같은 버전의 `recommend.html`에서 실제 말투로 새 문장을 평가한다. 먼저 정답을 선택한 다음 결과를 열고 실패도 그대로 보관한다. 권장 분량은 1인 5문장이다. 개인 JSON 세 개를 `summary.html`에서 합친다. 같은 방식으로 `design.html`에서 각자 10장을 평가하고 해당 파일의 팀 집계 기능을 쓴다. 두 결과를 합치지 않는다.
2. **한 문장에서 여러 기능을 제대로 나누는지 확인한다.** v3의 새 mix28 시험 80문장 중 첫 후보로 65개가 전체 통과했다. 세 동작은 15/20, 같은 종류 두 가지는 8/10이다. 이전 field26과 field27은 오답을 확인해서 이제 개발용이다. mix28은 아직 개별 오답을 열지 않았다. 오답을 열고 고치면 반드시 새 시험을 따로 준비한다. 이 두 유형은 실제 팀 평가에서 따로 묶어 확인한다. 하나의 UI가 하는 여러 행동과 독립 요청을 구별하고, 필요한 것보다 많이 추천해도 실패로 기록한다. 추천 평가판 `ac8ff736f855`와 미감 평가판 `85f73202b41285cf4d8e`를 사용한다. 예전 버전에서 받은 표와 새 표는 섞지 않는다.
3. **실패를 수정한다.** 분리 문제는 `multi-features.ts`, `learn-multi.mjs`, `multi.ts`와 `context.ts`의 predicateBreak, 의미 문제는 `terms.ts`, `train-intent.mjs`, `semantic.ts`, 앱 기능 중복은 `recommendKit.ts`에서 재현한다. 새 표현을 같은 유형의 다른 주제와 반례로 작성한다. 정답 문장 자체를 조건문에 넣지 않는다. 디자인은 실패한 화면을 재현하고 같은 위젯을 밝고 어두운 다른 앱에도 적용한다. [검증 절차](screens/ranker/compound-report.md)를 다시 실행한다.
4. **[12일차 · 실제 AI 화면 녹화](https://app.notion.com/p/43929234338981ca9866c78223e2b71e)** — 실제 기획 호출과 모의 검사를 구분한다. 현 75.8초 영상은 오프라인 보조 자료다. 승인된 환경에서 실제 입력과 출력, 추천부터 적용까지 녹화하고 전체 5분 이내로 편집한다.
5. **[13일차 · 서류와 소스](https://app.notion.com/p/439292343389819182a4d9bf525c196e) → [14일차 · 다른 PC 검수와 접수](https://app.notion.com/p/43929234338981f59006f5db1758c0b9)** — 실제 작동하는 범위를 설명한다. [공식 양식과 공고](https://home.sjcu.ac.kr/computer/news/notice.do?articleNo=139448&mode=view)를 대조하고 대표자가 제출한다. 검토본을 제출했다고 기록하지 않는다.

## 재현과 변경

Node.js 24, Chrome, 프로젝트 의존성이 필요하다. 의존성이 설치돼 있으면 첫 명령을 건너뛴다. `--full`은 화면 전체 검수도 실행한다. 두 번 모두 실행할 필요는 없다.

```powershell
pnpm install --frozen-lockfile
node experiments/ui-d/screens/verify-multi.mjs --full
```

별도 기획 경로의 무과금 확인은 서버 패키지가 있는 Python 환경에서 진행한다. 브라우저 검사는 모의 응답을 사용한다.

```powershell
node experiments/ui-d/screens/build.mjs --assistant
node node_modules/typescript/bin/tsc -p experiments/ui-d/assistant
python -B experiments/ui-d/assistant/test_serve.py -v
node experiments/ui-d/assistant/browser.mjs
```

작업 트리가 깨끗한 사본에서만 산출물을 다시 만든다. 아래는 학습 데이터 또는 화면을 실제로 수정했을 때 필요한 명령이다. 바뀐 모델만 재학습한다. 스타일 라벨은 새 앱을 추가할 때 함께 검수한다.

```powershell
Set-Location experiments/ui-d/screens
node ranker/audit-data.mjs
node ranker/train-intent.mjs --write --validate
node ranker/learn-multi.mjs --write --validate
node visual/train.mjs --write
node build.mjs
node capture.mjs
node ranker/field/build.mjs --output ../review/multi/recommend.html
node ranker/field/build-summary.mjs
node visual/review.mjs --output ../review/multi/design.html
node verify-multi.mjs --full
```

홈을 다시 만든 뒤에는 전체 63개 미리보기를 포함한다. 요청 분류기를 바꾸면 추천 평가판도 같은 소스로 묶는다. 배포본이 달라졌다면 촬영한 장면을 대조하고, 다른 버전으로 받은 투표를 섞지 않는다. 내보내기 파일에서 평가 원문과 개인 입력이 없는지 확인한다.

## 지켜야 할 경계

- 최초 훈련 c1fa6668과 최종 c86999d7의 3인 평가 및 1차 모델 비교는 종료했다. 이전 최종표를 다시 학습·선정에 쓰지 않는다. 이전 external 80문장은 개발용으로 전환했다. field26 80문장은 새 시험으로 따로 확인했다. 새로운 독립 검증에는 새 문장을 쓴다.
- 사람의 미감 목표는 세 명 중 두 명이 그대로 사용한다고 본 화면 8/10이다. 분류 일치율·합성 시험·클릭 검사가 이 결과를 대신하지 않는다.
- 이 파일은 홈을 자유 생성하거나 모든 기능을 운영 수준으로 구현하지 않는다. 결제·소셜 로그인·카메라는 체험 흐름이다. API 키, 개인정보, 사용자 평가 원문, 서명, 임시 캡처 등은 커밋하지 않는다.
- 인계 시점에 `experiment/ui-design-profiles`에는 별도 편집기 작업 dca21df가 남아 있다. 관련 결과물을 받았다는 기록과 브랜치 전체를 병합했다는 말은 구분한다. 해당 변경은 팀원과 검토 후 별도 PR에서 처리한다. 기존 브랜치와 작업 중인 파일을 지우지 않는다.
