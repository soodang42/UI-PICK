# UI PICK 모바일 스튜디오

[Chrome에서 실행할 파일](./preview.html) · [앱과 사용 흐름](./manifest.json) · [팀 검토 방법](../review/README.md) · [메뉴와 검색 설계](./UX-REFERENCES.md)

**설치 없이 시작하려면** 저장소를 내려받아 압축을 풀고 `experiments/ui-d/screens/preview.html`을 Chrome으로 여세요. GitHub의 소스 미리보기에서는 실행되지 않습니다. 한 파일만 다른 PC에 옮겨도 앱 화면, 예시 찾기, 요소 교체, 지시서 내보내기를 사용할 수 있습니다.

## 첫 체험

1. **말로 앱 찾기**에 원하는 앱을 입력합니다. 요청에 첫 동작이 빠졌을 때 홈에서 무엇부터 할지 선택하거나 건너뜁니다. 준비된 60개 앱에서 문장과 우선 동작을 비교합니다. 맞지 않으면 직접 다른 앱을 고릅니다.
2. 홈 3안의 첫 동작을 비교합니다. 필름 카메라 대여에서 A는 사진, B는 날짜, C는 두 기종의 비교에서 시작합니다. 개별 안은 크게 열리고 상단 A·B·C로 전환합니다.
3. 앱에서 기종 비교를 열고 Mio 28을 선택합니다. 이틀 합계가 28,000원인 상태로 **요소 바꾸기**에서 비교표를 대조표로 바꿉니다. 표를 잠그고 주요 버튼을 고정 작업 바로 바꿉니다. 바꾼 버튼을 눌러 픽업 시간 선택과 예약 확인까지 진행합니다.
4. 공연장 리허설에서 시간이 겹친 신청을 열고 조정합니다. 새벽열차의 시간을 15시 30분으로 선택해 확정 버튼과 확인창을 바꿉니다. 취소했다가 다시 확정한 뒤 변경 기록을 확인합니다.
5. **말로 바꾸기**에 ‘표를 카드로 바꿔줘’, ‘버튼 크기를 줄여줘’ 등을 입력합니다. 바뀔 값을 보고 적용합니다. 잠겨 있는 요소는 변경하지 않습니다. 작업 이력은 시안마다 분리합니다.
6. **개발 지시서**에서 요청·화면 순서·스타일·선택한 요소와 잠금을 확인하고 복사하거나 MD로 저장합니다. 직접 입력한 요청도 포함하므로 공유 전 내용을 확인하세요.

## 실제 연결 범위

| 위치 | 사용할 수 있는 기능 |
| --- | --- |
| 앱 60개, 홈 180안 | 시작 화면, 앱별 소개, 소셜 로그인 시연, 게스트 진입, MY, 설정, 알림, 정보 관리, 앱에 맞는 연결 화면 |
| 앱별 탐색 | 모든 시안의 메뉴 디자인 교체. 59개 앱의 검색창 교체. 빨래 예보는 날짜와 옷감으로 조건을 선택 |
| 앱 속 추가 기능 | 선택 중인 대상을 이어받는 대화·후기·일정·지원·검표·영수증 등. 앱별로 필요한 위치에 배치 |
| 기본 팀 부품 | 비교표, 주요 버튼, 목록 메뉴, 확인창을 각 3종씩 지원. 카메라·공연장·길찾기는 네 종류, 녹음·포스터는 표를 제외한 세 종류 |
| 추가 팀 부품 | 모든 앱의 설정에서 기존 방식 또는 알림 스위치, 두 가지 선택, 적용 전 확인 방식으로 전환 |
| 디자인 유지 | 앱별 색·폰트·곡률을 상속. 시안별 잠금·저장·실행 취소. 브라우저 저장소 초기화 시 설정이 사라질 수 있음 |

[팀 부품 모음](../parts/preview.html)의 124종은 부품별 독립 체험 수입니다. 그중 위 기본 12종과 알림 3종이 이 통합본에 연결됩니다. 메뉴와 검색 스타일은 각 앱에서 제공하는 별도 옵션입니다. [기존 공개 갤러리](https://uipick-studio-gallery.sacred-boot-1908.chatgpt.site/)는 팀 비공개 부품을 제외한 버전입니다.

## 시연과 실제 서비스의 경계

- 앱 홈은 직접 준비한 시안입니다. 입력 문장과 우선 행동을 기기 안의 규칙으로 해석하며 유료 API나 새로운 모델 훈련은 사용하지 않습니다. 목록 밖의 앱을 즉석에서 생성하지 않습니다.
- 로그인, 결제, 카메라, 메시지, 예약은 시연용 상태입니다. 실제 인증, 결제, 통신, 예약 서버에 연결하지 않습니다.
- 디자인 선호도와 후보 적합도는 별개로 조사합니다. 사람 평가 결과는 [고정 홈 10장](../review/README.md)에서 수거합니다. [추천 실험](../review/day11/STUDY.md)은 독립 요청과 채점 원본이 준비된 뒤에 진행합니다.
- iOS·Android는 Chrome의 기기 크기별 화면 미리보기입니다. 실기기 검증과 제품 서버 적용은 별도 작업입니다.

## 다시 검사하는 방법

Node.js와 저장소 의존성, Chrome이 설치된 PC에서 저장소 최상위 폴더를 기준으로 실행합니다. 첫 명령은 오프라인 파일과 캡처를 다시 만들고 홈·부품 검증과 평가 자료 생성을 진행합니다. 평가를 시작한 버전은 별도 보존하세요.

```powershell
node experiments/ui-d/review/assemble.mjs
node experiments/ui-d/screens/team-integration.test.mjs
node experiments/ui-d/screens/editing.test.mjs
node experiments/ui-d/screens/nav-custom.test.mjs
node --test experiments/ui-d/screens/recommend.test.mjs
node experiments/ui-d/review/cohort.mjs
```

상세 검사는 `experiments/ui-d/screens`에서 실행합니다.

```powershell
node gallery.test.mjs
node account.test.mjs
node social.test.mjs
node launch.test.mjs
node login-matrix.mjs
node navigation.test.mjs
node tap-tabs.test.mjs
node stories.test.mjs
node app-state.test.mjs
node apps/film/test-extensions.mjs
node apps/mission/test-extensions.mjs
node apps/ward/test-extensions.mjs
node member-routes.test.mjs
node flow-memory.test.mjs
```

원본 앱과 계정 기록, 평가 응답, 캡처 묶음은 로컬에 둡니다. [통합 결과](../review/results.md)와 [홈 검사 진행 기록](./progress.json)은 실제 검사로 갱신합니다.
