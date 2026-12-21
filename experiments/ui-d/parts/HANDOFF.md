# UI PICK 앱 부품 · 서현

**preview.html을 Chrome으로 열고 두 번째 카메라를 고른 뒤 대여 신청을 눌러 보세요.** C안은 끝까지 밀거나 아래 버튼으로 실행합니다. 각 기기 위의 ⇄에서 선택값을 유지한 채 같은 기능을 바꿉니다. 휴대폰에서는 A·B·C 탭을 누릅니다.

2026-12-21 · 앱 전용 v1.1 · 전달 브랜치 `experiment/d-seohyeon` · 기준 190d46f35190145a9214ad2d2b5ef6fadc566498 · experiments/ui-d/parts/

## 본문 버튼 연결

A안(sh-button-01)은 한 번 누르면 실행됩니다. items에서 value와 일치하는 항목의 detail이 있으면 버튼에 실행 문구와 함께 보입니다. 짧은 가격 또는 시작 시각을 넣고, 실행 문구만 필요하면 detail을 생략합니다. 처리 중에는 부모에서 busy를 유지하세요. 미리보기는 실행 결과를 별도로 표시하며 선택을 바꾸면 이전 결과를 지웁니다.

[카메라 대여 결과](captures/inline-result.png) · [리허설 확정 버튼](captures/inline-stage.png)

## 첫 전달본

| ID | A · 01 | B · 02 | C · 03 | Chrome 모사 |
|---|---|---|---|---|
| sh-button | 본문 실행 · 개선 | 고정 작업 바 · 신규 | 밀기와 탭 · 개선 | 3/3 |
| sh-nav | 하단 탭 · 개선 | 서랍 · 개선 | 제목 전환 · 신규 | 3/3 |
| sh-dialog | 중앙 확인 · 개선 | 하단 확인판 · 개선 | 인라인 · 신규 | 3/3 |
| sh-table | 정렬 표 · 개선 | 전치 대조표 · 신규 | 펼침 목록 · 신규 | 3/3 |

기본 12종 중 신규 구조 5, 기존 유형 개선 7, 원본 그대로 재사용 0, 기능 검사 통과 12, 사람 평가 대기 12, 제외 0. 기존 140개 도감의 등록 수는 유지됩니다. 테마와 운영체제 차이는 별도 부품으로 세지 않았습니다.

## 수진에게

같은 저장소의 experiments/ui-d/parts/에 이 폴더를 그대로 둡니다. 기본 부품은 index.tsx에서 Part와 PartProps를 가져옵니다. styles.css는 자동으로 연결됩니다. preview.tsx는 예제 화면에만 필요합니다.

```tsx
import {Part, type PartProps} from '../parts'
const props: PartProps = {
  id: 'sh-table-02', label: '기종 비교', value: selectedId,
  columns: ['이름','하루 대여료'], rows: cameras,
  onAction(type,key) { if (type === 'select' && key) setSelectedId(key) }
}
return <Part {...props}/>
```

- 선택값, 화면 이동, 처리 중 상태, 확인창 열림, 기록은 부모가 소유합니다. label은 주 행동 또는 영역의 이름입니다. 버튼은 activate, 메뉴는 navigate와 items[].id, 표는 select와 rows[].id, 확인창은 confirm 또는 cancel을 보냅니다. 실행 직후 부모가 busy를 켜고 응답 후 해제합니다. 표시 순서가 달라도 ID는 유지하세요.
- 확인창의 open을 직접 제어하고 열기 버튼 아래에 Part를 둡니다. value에 맞는 items 항목의 label과 detail을 설명에 씁니다. 취소와 완료 때 부모가 open을 끄고 호출 위치로 초점을 돌립니다. 미리보기에서만 BackHandling이 시스템 뒤로가기를 모사합니다. 앱 라우터 연동 시 열린 대화상자의 취소를 화면 이동보다 먼저 처리하세요.
- 고정 작업 바와 하단 메뉴는 스크롤 영역의 마지막 자식으로, 상단 메뉴는 처음에 둡니다. 아래 여백과 scroll-padding을 확보합니다. 기기별 화면에 data-part-viewport를 주면 해당 영역에 대화상자가 뜹니다. 기본은 브라우저 뷰포트입니다.
- 부모가 --ui-bg, --ui-surface, --ui-ink, --ui-muted, --ui-accent, --ui-on-accent, --ui-line, --ui-radius, --ui-font, --ui-gap, --ui-duration을 제공합니다. 단독 실행 기본값이 있습니다. 긴 이름은 줄바꿈되며 열 개수가 틀린 표는 선택을 차단합니다.
- 정민에게는 catalog.json의 12개 실험 ID, 구조·동작·검색어와 baseId를 전달합니다. baseId는 기능 비교용입니다. 수진의 연결 확인 전 sh- 번호를 기존 추천 후보로 쓰지 않습니다.

## 확인과 한계

저장소 루트에서 Node 24와 기존 의존성으로 실행합니다.

```powershell
node experiments/ui-d/parts/build.mjs
node experiments/ui-d/parts/check.mjs
node --import tsx --test tests/day2-search.ts
```

기본 도감 검색 7건 통과. check.mjs는 타입, 등록 정보와 Chrome 오프라인 조작을 검사합니다. [버튼](captures/buttons.png) · [이동](captures/navigation.png) · [확인판](captures/sheet.png) · [표](captures/tables.png) · [화면 조건과 대비](captures/checks.json) · [진행 상태](progress.json)

360×800, 375×812, 390×844, 412×915에서 두 OS의 여백과 상태창을 Chrome으로 모사했습니다. 키보드는 가림 영역 모사이며 네이티브 키보드, 가장자리 복귀, 실제 안전 영역, VoiceOver 및 TalkBack은 실기기에서 따로 확인해야 합니다. 세 테마의 기본 글자 대비를 계산했습니다. 화면 구성과 선호도는 사람이 판단합니다. 모의 신청이며 실제 주문·로그인·저장·유료 호출·외부 전송·배포·모델 학습은 없습니다.

## 확장 자료

같은 화면의 기능 검색에서 아래 한글 이름을 입력합니다. 확장 항목은 extensions/index.json으로 분리했으며 extensions/index.tsx에서 Extension을 가져와 기존 PartProps 형식으로 전달합니다. 사용자가 선택한 값은 부모가 value로 다시 내려 줍니다. extensions/demo.tsx에 시험 데이터가 있습니다.

|기능|폴더|세 가지 방식|부모로 보낼 값|
|---|---|---|---|
|목록 탐색|list|세로 목록 · 페이지 탐색 · 색인과 본문|select · 항목 ID|
|상세 카드|detail|앞뒤 카드 · 접이식 상세 · 가로 카드|select · 항목 ID|
|사진 탐색|photo|미리보기 띠 · 사진 격자 · 한 장씩 넘기기|select · 항목 ID|
|검색|search|즉시 검색 · 검색 후 보기 · 추천어 검색|select · 검색어|
|필터|filter|조건 칩 · 목록에서 적용 · 필터 펼침|select · 조건 ID 또는 빈 값|
|정렬|sort|간편 선택 · 순서 바꾸기 · 정렬 목록|select · 정렬 키|
|날짜 선택|date|날짜 띠 · 날짜 넘기기 · 달력 입력|select · YYYY-MM-DD|
|시간 선택|time|시간표 · 시간 조절 · 시간 입력|select · HH:mm|
|로딩|loading|뼈대와 취소 · 진행 막대 · 원형 대기|select · stop / retry|
|결과 알림|feedback|되돌리기 배너 · 완료 카드 · 알림 상세|select · undo / restore|
|오류 복구|recovery|인라인 재시도 · 연결 점검 · 임시 유지와 복구|select · retry / draft|
|빈 화면|empty|첫 항목 추가 · 시작 가이드 · 예시로 시작|select · create / example|
|권한 안내|permission|사전 설명 · 기능 선택 · 단계별 동의|select · allow / skip|
|다중 선택|multi|체크 목록 · 선택 칩 · 두 목록 사이 이동|select · JSON ID 배열|
|단계별 입력|steps|한 칸씩 입력 · 펼침 단계 · 미리보기와 입력|select · 이름과 메모 JSON|
|파일 선택|file|기본 선택기 · 확인 후 첨부 · 끌어놓기와 선택|select · 파일명 또는 빈 값|
|프로필|profile|명함 선택 · 아바타 목록 · 한 사람씩 보기|select · 사용자 ID|
|채팅 목록|chat|대화 목록 · 새 대화 우선 · 최근 대화 카드|select · 대화 ID|
|메시지 입력|message|한 줄 보내기 · 긴 글 작성 · 빠른 답장|select · 메시지 원문|
|알림함|inbox|읽음 체크 · 묶음 처리 · 개별 알림 펼침|select · 읽은 ID의 JSON 배열|
|설정|settings|켜기 스위치 · 두 가지 선택 · 변경 후 적용|select · on / off|
|좋아요|like|목록 반응 · 사진 위 반응 · 즐겨찾기 관리|select · JSON ID 배열|
|북마크|bookmark|저장 목록 · 카드 위 저장 · 보관함 관리|select · JSON ID 배열|
|친구 초대|invite|바로 초대 · 검색 후 선택 · 선택 후 확인|select · 모의 초대 ID|
|주간 달력|week|주간 띠 · 일정 목록 · 하루씩 넘기기|select · 날짜 ID|
|목표 진행률|goal|단계 막대 · 원형 진행률 · 달성 칸 채우기|select · 달성 수|
|타이머|timer|디지털 카운트다운 · 원형 남은 시간 · 구간별 진행|select · 상태와 종료 시각 또는 남은 초|
|체크리스트|checklist|확인 목록 · 하나씩 완료 · 진행 상태별 목록|select · 완료 ID의 JSON 배열|
|통계 요약|stats|지표 타일 · 요약표 · 지표 선택기|select · 지표 ID|
|차트 탐색|chart|세로 막대 · 가로 막대 · 추이선과 탐색기|select · 기준 ID|
|수량 조절|quantity|수량 단추 · 한 번에 선택 · 슬라이더|select · 수량 문자열|
|범위 조절|range|두 슬라이더 · 구간 드롭다운 · 예산 구간과 조절|select · 하한-상한|
|지도 탐색|map|지도 핀 · 주소 목록과 지도 · 경로 따라가기|select · 위치 ID|
|캠 미리보기|cam|화면 위 전환 · 참여 전 설정 · 장치 카드|select · on / off|
|오디오 구간 선택|audio|파형 슬라이더 · 초 단위 입력 · 구간 프리셋|select · 시작-종료 초|
|촬영 전후 비교|before-after|좌우 대조 · 경계선 이동 · 번갈아 보기|select · before / after|

확장 108개 중 기존 유형 개선 90개, 신규 18개입니다. 기존 코드 그대로 재사용 0개, 제외 0개입니다. 총 120개는 자동 조작 검사만 통과했고 모두 사람 평가 대기입니다.

확장 ID별로 화면 조작, 선택값, 교체와 초기화를 확인했습니다. 긴 한글, 빈 상태, 실패 후 재시도, 비활성, 로딩과 키보드 가림은 모사 환경입니다. 사진과 무대는 직접 그린 예제입니다. 파일은 이름만 표시합니다. 로딩, 권한, 전송과 복구는 실제 서버나 기기를 쓰지 않습니다.

## 최종 전달 시 확인할 점

- **기능 40개** 메뉴에서 그룹별로 찾거나 오른쪽 상단에 한글 기능명을 입력합니다. ⇄는 해당 자리의 부품만 교체합니다. 세 칸은 각자 고유한 상태를 가지고 있어 서로의 값을 바꾸지 않습니다. 기기 너비와 테마는 세 칸에 함께 적용합니다. 화면이 좁으면 실제 표시 폭은 선택한 폭보다 작아질 수 있습니다.
- 확장 부품 선택의 결과는 부모가 받은 select 값으로 보관합니다. 검색어와 선택한 날짜는 다른 기능에 갔다 돌아와도 남습니다. 시험 조건과 사례를 바꾸거나 초기화, 새로고침하면 값이 지워집니다. 작성 중인 메시지와 아직 적용하지 않은 입력, 펼침과 정렬 상태는 부품 교체 때 유지하지 않습니다. 실제 앱에서는 필요한 상태를 부모가 관리합니다.
- 확장은 실험용 컴포넌트입니다. extensions/demo.tsx는 상황별 샘플을 공급합니다. 시간과 숫자의 범위, 예시 약도의 위치 3곳, 메신저·알림 수신 예시와 입력 안내는 제품 연결 시 실제 도메인 데이터에 맞게 조정해야 합니다. 사용자의 파일 내용, 마이크, 카메라와 위치는 읽지 않습니다.
- [검색](captures/search.png) · [다중 선택](captures/multi.png) · [차트](captures/chart.png) · [약도](captures/map.png) · [오디오](captures/audio.png). 기능별 구조와 간단한 사용 예시를 비교할 수 있습니다.

| 실험 분류 | 신규 구조 | 기존 유형 개선 | 원본 재사용 | 자동 검사 통과 | 사람 평가 대기 |
|---|---:|---:|---:|---:|---:|
| 기본 4계열 | 5 | 7 | 0 | 12 | 12 |
| 확장 36계열 | 18 | 90 | 0 | 108 | 108 |
| 총 40계열 | 23 | 97 | 0 | 120 | 120 |

신규·개선은 기존 도감의 가까운 기능과 비교한 제작 분류입니다. 개선 효과에 대한 사람 평가나 선호 결과는 미측정입니다. 기존 도감에 새로 등록한 수와 모델 학습에 사용한 수는 모두 0개입니다. 이 단계에서는 4·5번째 안을 추가하지 않았습니다. 사용성이 낮은 방식을 평가한 다음 실제로 다른 손동작이 필요한 기능부터 검토합니다.

### 재현과 확인 범위

- check.mjs로 타입과 카탈로그를 확인하고 브라우저 조작, 오류 복구, 단독 React 렌더링과 좁은 화면 검사를 실행합니다. 원래 도감의 기존 검색 회귀 검사는 별도 명령입니다.
- 기본 12종은 OS 여백 2종 × 폭 4종 × 조건 3종으로 288개 배치를 점검했습니다. 확장 108종은 OS 여백 2종 × 폭 4종으로 864개 배치를 점검했습니다. 각 부품의 조작은 대표 조건에서 수행했습니다. 조작별 모든 조합을 시험하지는 않았습니다.
- mobile.mjs는 터치 입력을 켠 좁은 Chrome에서 탭으로 120개 ID에 접근해 화면과 부품의 가로 넘침을 검사하고 기본 12종의 주 행동을 탭합니다. [좁은 화면 기록](captures/mobile.json)을 확인하세요. contract.mjs는 미리보기와 별도인 React 렌더링에서 미등록 ID, 테마 속성, 열 누락을 확인합니다.
- 다음 검토는 수진의 홈에 실제로 삽입하고, iOS·Android 실기기에서 뒤로가기와 키보드, 동작 중복, 터치 영역을 확인하는 일입니다. 서현과 팀원들의 미감 평가는 비워 두었습니다. 실기기 통과 수는 0, 미확인 수는 120입니다.

배포와 외부 전송 없이 로컬에서만 작업했습니다. 최종 인계용 ZIP은 저장소 루트에서 `python -X utf8 -B experiments/ui-d/parts/package.py`로 다시 만들 수 있습니다.
