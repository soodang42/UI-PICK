# UI PICK 모바일 앱 스튜디오 인계서

**2026.12.22 · 팀 검토용**　[편집기](../demo/UI-PICK.html) · [49초 조작 영상](mobile/studio.mp4) · [새 홈 평가 파일](mobile/UI-PICK-review.html) · [서버 설정](day3.md)

## 12월 22일 오후 인계

[추가 학습 결과와 남은 11건](MOBILE-LEARNING-DEC22.md) · [15개 앱의 전후 시안 270장](mobile/UI-PICK-compare.html?raw=1)

처음 보는 복합 요청 30개 중 아홉 안 모두 필수 기능과 제외 조건, 지정 스타일을 지킨 요청은 15개에서 19개로 늘었다. 화면 미감은 별도 사람 평가가 필요하다. 이 문서의 기존 영상, 예시 이미지, 10장 평가판과 하단의 이전 실험 결과는 해당 버전의 기록이다.

## 처음 실행하는 사람

1. GitHub에서 편집기 파일의 **Download raw file**을 눌러 저장하고 Chrome에서 연다. 모바일 앱을 설계한다. 새 웹사이트 제작은 막았고 기존 프로젝트는 유지한다.
2. **화면 설계**에서 만들 앱을 설명한다. 아이폰·안드로이드를 함께 선택할 수 있다. 서버와 키 없이 **기기에서 시안 비교**를 누르면 홈 세 장이 나온다. **시안 3개 더 보기**를 두 번 누르면 아홉 장을 비교할 수 있다.
3. **직접 체험**으로 버튼과 화면 전환을 확인한 뒤 **이걸로 시작**을 누른다. 가운데 단말에서 바꿀 요소를 선택하고 왼쪽 **대화**에서 원하는 변경을 적는다. 변경 전후와 적용할 항목을 확인한다. 오른쪽 **레이어·속성**에서 위치, 스타일과 동작을 조절한다.
4. **실행**으로 확인한 뒤 **내보내기**에서 프로젝트 JSON을 보관한다. PC 또는 브라우저 주소가 달라지면 **파일 불러오기**로 이어간다.
5. 서버에서 새로 생성할 때만 설정 안내를 따라 `Start-UI-PICK.cmd`를 실행한다. **디자인 시작** 후 전송 내용을 확인한다. 홈을 고르는 단계에서는 **이 홈으로 만들기**를 누른다. 전송 시 요금이 발생할 수 있다. 연락처, 비밀번호, 민감한 기획은 입력하지 않는다.

| 작업 방식 | 실제로 하는 일 |
| --- | --- |
| 화면 설계 · 기기 비교 | 63개 앱에서 얻은 189개 홈의 특성과 요청을 비교하고 UI 요소를 조합한다. 요청에 따라 화면 수와 기능이 달라진다. 지원하지 않는 기능을 새로 프로그래밍하지는 못한다. |
| 화면 설계 · 서버 | 새 설계 요청은 GPT-6.1 Terra로 통일했다. 자체 모델의 추천 정보와 사용자가 지정한 조건을 참고한다. 실제 서버 설정과 모의 응답 경로를 검사했다. 이번 버전에서 유료 품질 검증은 하지 않았다. |
| 자유 디자인 | 한 장의 독립 HTML을 만들고 간단한 수정과 저장을 한다. 디자인 가이드를 끌 수 있다. 레이어 편집과 앱 프로젝트 내보내기는 위의 화면 설계 경로에서 사용한다. |

[![캠 스터디 앱에서 서로 다른 시작 동작 세 가지](mobile/compare.png)](mobile/compare.png)

[![대화, 앱 미리보기, 레이어와 속성이 열린 편집기](mobile/studio.png)](mobile/studio.png)

[도예 작업 기록 앱의 홈 9장](mobile/nine.png) · [네 가지 내보내기](mobile/transfer.png)

## 편집한 앱 옮기기

**내보내기 → Figma · 앱 코드**에서 선택한다. 화면에 표시한 문구와 이미지는 파일에 포함될 수 있으므로 공유 전에 확인한다.

| 파일 | 사용법 | 확인 범위 |
| --- | --- | --- |
| Figma 레이어 | ZIP을 풀어 Figma 데스크톱에서 개발 플러그인으로 manifest.json을 가져오고 실행한다. ID 오류가 나면 동봉 안내에 따라 새 Run once 플러그인의 code.js를 교체한다. SVG를 직접 넣어도 된다. | 캠 스터디 4개 화면의 SVG 구조와 플러그인 모의 실행을 검사했다. 실제 Figma 검수는 남았다. 정적인 레이어이며 글꼴과 효과가 달라질 수 있다. |
| Android 프로젝트 | ZIP 안의 안내에 맞춰 JDK와 Android SDK를 준비하고 Windows에서 BUILD-APK.cmd를 실행한다. | 예제 프로젝트로 UI-PICK-debug.apk를 빌드하고 v2·v3 서명을 확인했다. 실기기 미검증. 오프라인 WebView 시제품이며 배포용 서명과 업데이트 관리는 별도다. |
| 앱 화면 코드 | index.html을 열고 screens.js의 화면 데이터와 app.css를 수정한다. | HTML·CSS·JavaScript 기반이다. Android 네이티브 화면 코드나 iOS 설치 파일을 생성하지 않는다. |
| 실행 파일 | HTML 한 개를 Chrome에서 연다. | 편집한 색과 화면 전환을 검사했다. 편집기, AI, 인증·결제·화상통화 서버는 포함되지 않는다. |

## 팀이 판단할 일

[미감 평가 파일](mobile/UI-PICK-review.html)을 한 명이 내려받아 세 사람에게 **같은 파일**을 전달한다. 별도 선정 없이 각 문장의 첫 홈 1장씩 10장을 고정했다. 기기 조합 결과만 평가한다. 각자 다른 기기나 브라우저 프로필에서 수진 A, 서현 B, 정민 C를 선택한다. 이 배정은 중복 코드를 피하기 위한 권장 순서다.

- 서로의 답을 보기 전에 각 홈에 예 또는 아니요를 기록하고 **응답 JSON 저장**을 누른다. 글자와 버튼이 읽히는지, 첫 행동이 분명한지, 실제 앱에 쓰고 싶은지 본다. 사진이 예쁘다는 이유만으로 통과시키지 않는다.
- 한 명이 같은 HTML의 **담당자용 · 응답 3개 집계**에서 세 파일을 함께 선택한다. 화면마다 2명 이상이 예를 선택하면 통과다. 목표는 10장 중 8장이고 **아직 응답을 받지 않았다**.
- 코멘트에 개인 정보가 있을 수 있다. 원본 응답은 저장소에 올리지 말고 동의한 통계만 기록한다. 이 평가판을 보고 고친 결과는 새로운 문장으로 재검증한다.
- 공모전 전에는 다른 PC에서 HTML을 열고 실제 Figma와 Android 기기에서 옮겨 본다. 실제 생성 과정이 필요한 영상은 예산과 전송 범위를 확인한 뒤 녹화한다. 49초 영상은 기기 동작만 보여 준다.

## 무엇을 학습했고 얼마나 나아졌나

자체 모델은 팀이 만든 화면에서 배치·색·크기 관계를 학습한다. 생성 API의 가중치는 바꾸지 않았다. 아래 수치는 각각 다른 성질을 측정한다.

| 대상 | 검증 결과와 한계 |
| --- | --- |
| [설명과 디자인 연결](../training/mobile_directions.py) | 2~4글자 단위 TF-IDF로 7,120개 표현을 학습했다. 같은 63개 앱의 설명을 별도로 검색했을 때 1위 61개, 상위 3개 62개였다. 처음 보는 분야의 정확도는 별도로 측정해야 한다. |
| [화면 구성](../training/visual_homes/) | 189개 홈의 이미지와 구성 요소를 측정했다. 앱 단위 7분할에서 PCA로 압축한 거리와 원래 거리의 상관계수는 0.947이었다. 화면 대비 분포를 NMF로 복원한 평균 제곱 오차는 비교 기준 0.2339에서 0.1360으로 줄었다. |
| [요소 높이](../training/visual_homes/height.py) | 78개 요청과 5개 폭의 실험에 보조 조합을 더해 10,255개 요소를 수집했다. 당시 그룹 검증 대상 8,230개에서 종류별 중앙값의 평균 절대 오차 15.98px, 회귀나무 3.80px이었다. 종류별 채택 전 수치다. 이후 제목 배치가 달라져 다시 수집하면 결과가 달라질 수 있다. |
| [색 조합](../training/mobile_palette/) | 같은 앱의 세 테마를 통째로 뺀 뒤 여섯 보조색을 예측했다. 모드별 중앙값 대비 색 복원 오차가 3.165에서 2.415로 23.7% 줄었다. [추가 강조색 예측](../training/mobile_palette/accents/)과 [사람의 평점 예측](../training/aesthetic_geometry/)은 기준을 통과하지 못해 적용하지 않았다. |

**검사 결과**　내부 63개 설명의 홈 567장을 만들었다. 각 설명 안에서 제목을 포함한 요소 종류의 순서를 세면 61개 설명은 9가지, 2개는 8가지였다. 같은 순서 안에서도 그림과 레이아웃은 다를 수 있다. 제목만 달라져도 순서가 다르게 집계될 수 있다.

15개 시험 문장 × 3장에서 주요 버튼은 45장 모두 첫 화면에 보였다. 검사한 범위에서 가로 넘침, 잘린 텍스트, 작은 글자, 낮은 대비, 깨진 이미지가 감지되지 않았다. 15개 묶음 모두 요소 순서·탐색 방식·버튼 형태가 달랐고 대략적인 위치 분포까지 다른 묶음은 14개였다. 첫 화면에서 찾은 기능 단어는 전체 132건 중 33건이다. 다음 화면까지 포함한 기능 구현률은 별도로 확인해야 한다.

이전 [복합 요청 실험](../experiments/ui-d/screens/ranker/compound-report.md)의 결과는 기존 추천기의 개발용 수치다. 이 편집기의 미감이나 Terra의 성능으로 인용하지 않는다.

## 비교 카드의 실제 크기까지 확인한 결과

아래 수치는 **버튼 면적이 95% 넘게 보이고 하단 메뉴가 덮는 면적이 5% 미만**인 횟수다. 버튼을 선택하기 쉬운지, 문구가 적절한지, 디자인이 마음에 드는지는 별도 판단이 필요하다.

| 검사 | 이전 | 보정 후 |
| --- | ---: | ---: |
| 팀 63개 앱과 도예 요청 1개 × 홈 9장, PC 갤러리 | 542 / 576 | 576 / 576 |
| 높이 보정에 넣지 않은 개발용 문장 15개 × 홈 9장, PC 1440×1000 | 129 / 135 | 135 / 135 |
| 같은 135장, PC 1240×800 | 129 / 135 | 135 / 135 |
| 같은 135장, 모바일 390×844 | 128 / 135 | 135 / 135 |

[높이 보정 모델](../training/visual_homes/FOLDS.md)은 제목이 별도로 있는지와 첫 구성 요소에 따라 버튼을 놓을 공간을 추정한다. 내부 실험의 홈 순서 합계 574/576은 보정 전후 같았다. 별도 개발 문장의 순서 합계는 134/135다. 향수 기록 요청에서 두 안의 요소 순서가 겹쳤고 일부 행동 문구가 일정 확인처럼 지나치게 일반적이었다. 다음에는 기능 이름과 목적지를 함께 살펴야 한다.

[제목 크기·굵기를 예측한 실험](../training/visual_homes/hierarchy/README.md)은 55개 앱에서 중앙값보다 종합 오차가 1.8% 커져 채택하지 않았다. 사람에게 전달할 평가 파일은 18de0bedbafd 버전이다. 높이 보정 후 다시 캡처한 첫 홈 10장의 이미지가 모두 같아 응답 호환을 유지했다.

## 개발자 재현 절차

Node 24, 프로젝트 의존성, Chrome을 준비한다. 저장소 루트에서 아래를 실행한다. Python 학습 패키지는 서버 환경과 분리해 설치한다.

```powershell
node node_modules/typescript/bin/tsc --noEmit
node build.mjs --demo
node --import tsx --test 'tests/*.ts'
node --import tsx tests/mobile-decks.mjs
node tests/mobile-only.mjs
node tests/mobile-nine.mjs
node tests/mobile-design-audit.mjs release
node tests/mobile-fold.mjs
node tests/mobile-fold.mjs 1440
node tests/mobile-fold.mjs 1240
node tests/mobile-fold.mjs 390
node tests/studio-edit-transfer.mjs
node tests/studio-insert.mjs
node tests/direct-flow.mjs
node tests/direct-frame.mjs
node tests/composed.mjs
```

TypeScript 단위 검사 240개 통과. 서버 검사는 353개 중 352개 통과, 실제 DB 왕복 1개 건너뜀. 실험 모델을 다시 만들 때는 아래 순서를 쓴다. 결과를 검토하기 전에 저장소의 가중치를 교체하지 않도록 별도 작업 사본에서 실행한다.

```powershell
node training/visual_homes/capture.mjs
python training/visual_homes/fit.py
python training/visual_homes/balance.py
python -m training.mobile_structure.train
python -m training.mobile_directions
python training/mobile_actions/train.py
python training/home_contrast/train.py
python training/mobile_collections/fit.py
node training/visual_homes/blocks.mjs
python training/visual_homes/height.py
python training/visual_homes/folds.py
node training/mobile_palette/train.mjs
node training/mobile_palette/test.mjs
node build.mjs --demo
```

[학습 환경](../training/requirements.txt) · [서버 환경](../server/requirements.txt) · [평가 문장](../tests/fixtures/mobile-hand-review.json)

새 평가판은 `node tools/mobile-review.mjs`로 .local/mobile-review/ 아래에 생성한다. 기존 양식과 응답을 섞지 않는다. 수동 재채점으로 기존 독립 평가 점수를 덮어쓰지 않는다. 키·사용 내역·개인 파일·서명 키를 커밋하지 않는다.
