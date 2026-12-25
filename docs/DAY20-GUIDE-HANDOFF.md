# 20일차 수진 작업 인계 · 2026-12-25

## 현재 위치

브랜치 `sujin/day20-guide-verification`은 팀 통합본 `integration/ai-studio-details`의 77b4e55에서 분기했다. 마지막 코드 커밋은 1860f2b다. main 미병합. 작업을 재개할 때 git fetch origin 후 현재 변경 사항과 통합 브랜치의 추가 커밋을 확인한다. 로컬 변경이 있으면 별도 worktree에서 진행한다.

## 완료한 검증

- tests/guide-compare.mjs의 유료 비교에서 10문항 × 분석·검수 2회가 서버의 60초당 12회 한도에 걸릴 수 있어 tests/guide-window.mjs를 추가했다. 응답 완료 기준으로 대기하고 waitMs를 aiMs와 분리한다. 잘못된 예산 값이면 요청을 중지한다. 서버 한도는 변경하지 않았다. 같은 서버에서 다른 사용자가 요청하면 여전히 429가 가능하다.
- node --check tests/guide-compare.mjs 통과. node --test tests/guide-window.test.mjs 3건 통과. python -m unittest server.tests.test_guide 모의 응답 6건 통과.
- 별도 가상 시계 실험으로 100개 시나리오 × 20개 요청 시각을 Python Window.allow에 대입해 모두 허용됨을 확인했다. 실제 API 호출이나 디자인 품질 측정은 없었다.

## 다음 작업 순서

1. 전체 저장소가 있는 PC에서 의존성을 준비하고 위 검사를 재실행한다. 이번 환경은 Git 복제 시 인증서 오류, demo/UI-PICK.html 개별 다운로드 시 연결 종료로 일부 소스만 확인했다.
2. 저장소 루트에서 아래 무료 검사를 실행한다. 결과에서 시안 9개 모두 통과한 문항 수와 실패 ID를 기록한다.

```sh
node build.mjs
node tests/refine-browser.mjs
node tests/guide-browser.mjs
node --import tsx tests/guide-compare.mjs
```

3. 스터디 카페 빈자리 요청으로 기획 다듬기와 바로 만들기 양쪽을 확인한다. 좌석 현황 노출, 타이머 제외, 시안 선택, 편집, 저장 및 내보내기를 확인한다. 19일차에 보고된 서버 테스트 2건의 소수점 오차도 전체 테스트에서 재확인한다.
4. 실제 AI 시험은 미실행. 이 환경에는 OPENAI_API_KEY가 없다. 키를 채팅이나 저장소에 남기지 않는다. 프로젝트 코드 기준 상한은 1회 76.5원, 기본 10문항 20회 1,530원이다. 실제 청구액은 미확인이다. 팀이 예산을 승인한 뒤 로컬 서버의 /api/status에서 사용 가능 여부와 최신 한도, 잔액을 확인한다. 토큰은 기록하지 않는다. 승인된 금액 내에서만 비교 명령에 --live 및 --max-krw=승인금액 옵션을 추가한다. 실패한 요청은 과금 여부 확인 전 재시도하지 않는다.
5. 팀 검토 전 main 병합을 보류한다. 19일차 인계 https://app.notion.com/p/44029234338981de82aee9177a67cf6b
