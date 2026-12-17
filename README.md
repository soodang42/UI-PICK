# UI PICK

앱과 웹을 만들 때 필요한 화면과 UI를 추천받고 직접 비교·편집하는 도구입니다. 하나의 프로젝트에서 iOS와 Android, PC·태블릿·모바일 웹을 함께 설계할 수 있습니다.

**1일차 구현 범위**　프로젝트 관리, 기획서 입력, 공통 설계 형식, 앱·웹 편집과 저장·복원까지 연결했습니다. 현재 추천과 기획 분석은 로컬 규칙으로 동작합니다. 실제 AI 모델 연동과 학습, 계정과 서버 동기화는 이후 작업입니다. API 키 없이 실행할 수 있습니다.

## 설치 없이 열기

1. 초대를 받은 GitHub 계정으로 로그인하고 저장소 초대를 수락합니다.
2. [UI-PICK.html](demo/UI-PICK.html)을 열어 **Download raw file**로 저장합니다. 또는 [전체 ZIP](https://github.com/soodang42/UI-PICK/archive/refs/heads/main.zip)을 내려받아 압축을 풀고 `demo/UI-PICK.html`을 찾습니다.
3. 저장한 HTML을 최신 Chrome으로 엽니다. 처음에 **앱**, **웹사이트**, **앱 + 웹** 중 하나를 선택하고 기획을 입력하거나 파일을 첨부한 뒤 **디자인 시작**을 누릅니다.

앱은 iOS·Android·둘 다를 고릅니다. 동시에 만들 때는 상단의 **앱 편집**과 **웹 편집**을 오갑니다. 웹 편집기의 PC·태블릿·모바일 버튼으로 너비별 열 수와 간격을 저장합니다. **실행**에서 이동 경로를 확인한 뒤 다시 편집할 수 있습니다.

## 각자 PC에서 개발하기

Git, Node.js 24 LTS, pnpm 11, Chrome을 준비합니다. Windows PowerShell에서 스크립트 실행이 차단되면 `pnpm` 대신 `pnpm.cmd`를 사용합니다. pnpm이 설치되지 않았다면 Node.js를 설치한 후 `npm install -g pnpm@11.25.0`을 한 번 실행합니다.

```sh
git clone https://github.com/soodang42/UI-PICK.git
cd UI-PICK
pnpm install --frozen-lockfile
pnpm dev
```

[개발 화면 열기](http://127.0.0.1:5173) · 소스를 편집한 뒤 브라우저를 새로고침하면 다시 빌드됩니다. 종료는 터미널에서 Ctrl+C를 누릅니다. 서버는 이 PC의 루프백 주소에서 편집기만 제공합니다.

| 명령 | 확인할 결과 |
| --- | --- |
| `pnpm check` | TypeScript 오류가 없습니다. |
| `pnpm test` | 설계 형식, 마이그레이션, 추천·진단·시뮬레이션과 내보내기 검사를 실행합니다. |
| `pnpm qa:day1` | 새로 빌드한 단일 파일을 Chrome에서 열어 프로젝트 관리와 앱·웹 저장·복원을 검사합니다. |
| `pnpm qa` | 기존 편집기, 드래그·교체, 복원, 지시서의 브라우저 회귀 검사를 실행합니다. |
| `pnpm build` | 개발용 단일 파일 `dist/index.html`을 만듭니다. |
| `pnpm demo` | 빌드하고 팀 공유용 `demo/UI-PICK.html`까지 갱신합니다. |

## 다음 사람이 이어서 작업할 때

- 노션의 [하루 개발 체크표](https://app.notion.com/p/4392923433898115b043da35b91dc7cc)에서 전날 변경 버전과 인계 메모를 확인합니다. 작업 중인 변경이 없는지 `git status`로 확인하고 `git pull --ff-only origin main`으로 최신 코드를 받습니다.
- 변경을 마치면 검사 명령을 실행하고, 배포할 때 `pnpm demo`로 HTML도 갱신합니다. `git status`에서 변경 파일을 확인하고 작업한 파일만 선택해 커밋한 뒤 `git push origin main`으로 공유합니다. 충돌이 나면 강제 푸시하지 말고 먼저 팀원의 변경을 확인합니다.
- 개발 기록에는 커밋, 확인한 항목, 아직 남은 문제를 적습니다. 개인 기획서, 내보낸 프로젝트 파일, 비밀키는 저장소에 올리지 않습니다.

**코드와 편집한 프로젝트는 별도로 전달합니다.** GitHub에서 새 코드를 받아도 다른 PC에서 만든 설계가 자동으로 나타나지 않습니다. 브라우저·파일 위치·서버 주소가 바뀌면 로컬 저장 공간도 달라질 수 있습니다.

- 보내는 사람은 **지시서 생성 → 원문 선택 → JSON**으로 저장합니다. 첨부 원문은 기본으로 제외됩니다. 원문까지 복원하려면 필요한 항목을 모두 선택하고, 공유 전 포함된 정보와 직접 편집한 문구를 확인합니다.
- 받는 사람은 **내 프로젝트 → JSON 불러오기**로 파일을 선택합니다. 별도 사본으로 열리므로 이전 작업을 덮어쓰지 않습니다.

## 코드 위치

| 작업 | 파일 |
| --- | --- |
| 서비스 진입·프로젝트 저장 | `src/main.tsx`, `src/Home.tsx` |
| 공통 데이터와 변환 | `src/types.ts`, `src/project/model.ts`, [저장 형식](docs/project-v2.md) |
| 입력·기획 파일 읽기 | `src/intake/` |
| UI 도감과 편집 | `src/library/`, `src/Editor.tsx`, `src/screens/` |
| 웹 페이지와 반응형 편집 | `src/web/` |
| 내보내기와 원문 선택 | `src/export/` |
| 자동 검증 | `tests/day1-*`, `tests/empty.mjs`, `tests/intake.mjs`, `tests/dual.mjs` |
