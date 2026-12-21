# UI PICK · 모바일 앱 스튜디오

만들고 싶은 앱을 적고 홈 세 안을 비교한 뒤, 선택한 디자인으로 연결 화면을 눌러 보세요. 팀 통합본은 **앱 63개와 홈 189개**를 담고 있습니다. 시안의 수는 운영체제와 색상 차이를 제외한 수입니다.

**[현재 작업과 다음 순서](NEXT.md)**　·　[영상과 독립 평가 파일](review/multi/README.md)　·　[복합 요청 성능과 한계](screens/ranker/compound-report.md)

## 바로 사용하기

1. GitHub에서 [앱 실행 파일](./screens/preview.html)을 열고 **Download raw file**로 내려받으세요. 압축 파일을 받았다면 압축을 풀어 주세요.
2. Chrome으로 파일을 엽니다. 이 파일 하나에 이미지와 글꼴이 포함되어 있어 서버, API 키, 설치가 필요 없어요.
3. **말로 앱 찾기**에서 원하는 앱을 설명합니다. 주제나 첫 행동이 모호하면 질문에 답하고, 추천 이유와 세 가지 홈을 비교하세요. 좁은 창에서는 A·B·C를 눌러 전환합니다.
4. 마음에 드는 안을 고르면 앱 안에서 다음 화면으로 이동할 수 있어요. **요소 바꾸기**에서 교체·잠금·되돌리기를 해 보고, **말로 바꾸기**에서 필요한 기능을 한 문장으로 요청하세요. 변경안을 확인하고 적용해야 반영됩니다.
5. 기능별 추천을 펼치면 동작마다 최대 세 후보가 나타나요. **체험**으로 직접 써 보고 대안을 골라 보세요. 필요 없는 항목은 체크를 해제하고 **선택한 …개 홈에 추가**를 누르세요. 여러 기능의 추가를 한 번에 되돌릴 수 있어요.
6. **홈 바로가기**에서 순서를 바꾸고, 표·체크리스트·메모·타이머 또는 추천 요소를 첫 화면으로 골라 보세요. 차트와 작업 보드도 지원합니다. 기본 기능 23개 중 6개는 홈 위젯으로 펼쳐 놓고 바로 쓸 수 있어요.
7. **편집한 앱 HTML 저장**으로 전체 스튜디오와 선택한 안의 설정을 파일 하나로 전달할 수 있습니다. 받은 사람이 열면 고른 시안에서 시작합니다. 처음 적은 요청과 직접 입력한 항목, 계정 정보는 파일에서 제외됩니다.
8. **개발 지시서**에서 화면 순서, 선택한 요소와 잠금을 검토하고 복사 또는 저장하세요. 같은 탭에서 입력한 요청도 포함되니 공유하기 전에 확인하세요.

[조작 안내](./screens/HANDOFF.md) · [팀 부품 단독 체험](./parts/preview.html) · [시연 영상](./review/day12/full-hd/UI-PICK-demo.mp4) · [지시서 예시](./review/day12/full-hd/sample-brief.md)

## AI 기획을 함께 시험하려면

[PC 전용 실행 안내](./assistant/README.md)에 따라 별도 실험 서버를 켠 경우에만 **AI로 기획하기**가 나타납니다. 전송을 확인하면 OpenAI에 설명을 보내 화면 흐름과 누락된 조건을 정리하고 추가 질문을 받습니다. 이후 선택한 답변과 계획을 기존 홈 찾기와 개발 지시서에 연결합니다. 제안한 모든 화면이 자동으로 구현되지는 않습니다. 실제 호출에는 사용료가 발생할 수 있어요.

## 팀 검토

| 확인할 일 | 자료 또는 방법 |
|---|---|
| 홈 열 장에 사용 의향과 이유 남기기 | [1번](./review/home-round/home-faf39296-r1.html) · [2번](./review/home-round/home-faf39296-r2.html) · [3번](./review/home-round/home-faf39296-r3.html) 중 한 사람당 한 파일을 내려받아 각자 작성합니다. [응답 수거 방법](./review/README.md)을 따르세요. |
| 전체 시안과 팀 기능 살펴보기 | 독립 평가 후 [전체 홈 검토](./review/review.html)와 [통합 결과](./review/results.md)를 확인합니다. |
| 화면 내 교체 확인 | 필름 카메라 대여에서 기종과 금액을, 공연장 리허설에서 팀과 시간을 고른 뒤 비교표나 버튼을 바꿉니다. 선택값 유지, 다른 안으로 변경이 번지지 않는지, 취소 후 복귀를 확인합니다. |
| 추천 실험 준비 | [훈련·평가 절차](./review/day11/STUDY.md)를 따릅니다. 훈련 16그룹의 후보가 준비되면 팀원별로 평가표를 발급하고 점수 80개씩을 CSV로 내려받을 수 있습니다. 홈 사용 의향 JSON과 요소 적합도 CSV는 목적이 다릅니다. 원본 응답과 합의 파일은 저장소에 올리지 마세요. |

## 구현 범위

- 오프라인 앱 찾기는 문장에서 주제와 우선 행동을 찾아 준비된 홈과 연결합니다. 새 앱을 즉석에서 그리는 기능은 없습니다. 한국어 표현에 따라 요청한 바로가기를 미리 선택하며, 사용자가 선택을 고칠 수 있습니다.
- [요소 추천 실험](./screens/ranker/README.md)은 팀이 합의한 학습용 16개 요청과 80개 점수로 기능 적합도를 학습했습니다. 8가지 동작에 대해 디자인 60종에서 원하는 요소를 찾고 체험합니다. 사용자가 직접 한 화면의 기본 추천을 변경할 수 있습니다. 기존 최종 평가 결과와 구분하여 해석하세요.
- 공연 리허설의 큐 기록, 키보드 키캡 쇼핑, LP 음원 변환에 홈 3안씩을 추가했습니다. 실제 무대 장비나 음반 변환기와 연결하지 않습니다. 기본 버튼 크기 설정은 적용할 주요 버튼이 있는 54개 앱의 홈 129개에 표시됩니다.
- 팀의 기본 교체 부품 12종은 앱 5개, 홈 15안의 54곳에 연결했습니다. 추가로 6가지 기능의 디자인 18종을 연결했습니다. 알림 설정, 받을 소식, 자주 묻는 질문은 63개 앱에서 사용할 수 있어요. 주간 일정은 43개 앱, 초대 대상은 21개 앱에 있습니다. 직접 만든 전용 검색 화면과 날짜 선택 화면은 원래 동작을 유지합니다.
- **요소 바꾸기 → 앱에서 보기**로 해당 화면을 열 수 있습니다. 초대 대상은 멤버 관리에서 **초대**를 한 번 더 누르세요. 검색 정렬은 검색할 항목이 두 개 이상일 때 보여요. 다른 화면에서 입력 중이면 뒤로 돌아온 후 이동하세요.
- iOS와 Android는 Chrome 안의 미리보기입니다. 로그인·결제·연락·예약 등은 가상 동작입니다. 실제 기기와 실서비스 동작은 별도 검증이 필요합니다.
- 디자인과 잠금은 이 브라우저에 남고 처음 쓴 요청은 같은 탭에서만 복원합니다. 파일 주소나 브라우저가 바뀌거나 저장을 허용하지 않으면 복원되지 않을 수 있습니다. 모바일 실험본은 기존 편집기와 서버의 배포 설정을 바꾸지 않습니다.

## 개발 환경에서 다시 검사하기

저장소 최상위 폴더에서 실행합니다. Node.js 24 이상, pnpm, Google Chrome, Python 3.11 이상이 필요합니다. 이미 의존성을 설치했다면 첫 줄을 생략하세요. 새로 설치할 때는 인터넷이 필요합니다.

```powershell
pnpm install --frozen-lockfile
node node_modules/typescript/bin/tsc -p experiments/ui-d/screens
node experiments/ui-d/screens/build.mjs
node experiments/ui-d/screens/capture.mjs
node experiments/ui-d/screens/request-check.mjs
node experiments/ui-d/screens/team-integration.test.mjs --evidence
node experiments/ui-d/screens/editing.test.mjs
node --test --test-concurrency=2 experiments/ui-d/screens/ranker/index.test.mjs experiments/ui-d/screens/recommend.test.mjs experiments/ui-d/screens/assembly.test.mjs experiments/ui-d/screens/recommend-language.test.mjs experiments/ui-d/screens/assembly-language.test.mjs experiments/ui-d/screens/kit-tools.test.mjs experiments/ui-d/screens/kit-preview.test.mjs experiments/ui-d/screens/widget.test.mjs
node experiments/ui-d/screens/portable.test.mjs
node experiments/ui-d/screens/mobile-actions.test.mjs
node experiments/ui-d/screens/plus-editor.test.mjs
node experiments/ui-d/screens/plus-help.test.mjs --all
node experiments/ui-d/screens/plus-members.test.mjs --all-apps
node experiments/ui-d/screens/plus-sort.test.mjs --all
node experiments/ui-d/screens/nav-custom.test.mjs
node experiments/ui-d/screens/touch-targets.test.mjs
node experiments/ui-d/screens/apps/rail/map.test.mjs
node --test experiments/ui-d/review/cohort.test.mjs experiments/ui-d/review/review.test.mjs
python -X utf8 experiments/ui-d/review/day11/test_study.py
```

이 절차는 오프라인 파일과 홈 캡처를 다시 만들며 팀의 최종 평가 결과를 갱신하지 않습니다. 교체 전후 캡처는 `.local/app-evidence/`에 모입니다. **공유한 평가 파일은 최초 배포 당시의 화면을 그대로 담고 있습니다.** 이후 바뀐 체험본과 평가 결과를 섞지 마세요. 같은 빈 평가 파일을 다른 PC에서 복원하려면 `node experiments/ui-d/review/cohort.mjs --restore faf39296`를 실행하세요. 오프라인 실행에는 서버 환경변수가 필요 없습니다. 선택형 분석은 기존 서버의 `OPENAI_API_KEY` 설정을 사용합니다. `review/day11/verify.py`는 이전 Git 커밋을 사용하므로 전체 저장소에서만 실행하세요.
