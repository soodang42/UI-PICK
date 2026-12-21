// Catalogue vocabulary stays in the editor. Inside a phone, name the task.
// Navigation owns its own live heading, so it never says “Home” on saved items.
const tasks:Record<string,string>={
 'bottom-sheet':'항목 선택',toast:'관심 목록',snackbar:'최근 기록',
 'action-sheet':'빠른 작업','primary-button':'보관하기','secondary-button':'보관하기',
 'floating-action-button':'내 컬렉션','loading-button':'변경 사항 저장',
 grid:'한눈에 보기',list:'전체 목록',card:'한눈에 보기',accordion:'이용 안내',
 'date-picker':'날짜 선택',skeleton:'둘러보기',spinner:'새로고침',
 'progress-bar':'작업 현황','success-state':'기록 저장','top-banner':'새 소식',
 'inline-notice':'새 기록','progress-toast':'진행 중인 작업','multi-select-sheet':'관심 항목',
 'expanding-sheet':'상세 정보','summary-sheet':'이용 금액','share-sheet':'함께 보기',
 'searchable-sheet':'항목 찾기','split-button':'저장 위치','speed-dial':'내 컬렉션',
 'flip-card':'자세히 보기','waiting-queue':'내 입장 순서','pro-postcard':'오늘의 발견',
 'pro-studio':'오늘의 추천','pro-cover':'이번 주 추천','pro-go':'보관하기',
 'pro-candy':'내 컬렉션','pro-aurora':'나만의 컬렉션','pro-dates':'이번 주 일정',
 'pro-profile':'관심 목록','pro-ticket':'내 일정','pro-map':'찾아가는 길',
 'pro-steps':'작업 현황','pro-month':'날짜 선택','pro-week':'시간 선택',
 'pro-wizard':'날짜와 시간','pro-direct':'일정 추가','pro-gallery':'갤러리',
 'pro-thumbnails':'모아 보기','pro-magazine':'에디터의 추천','pro-products':'상품 둘러보기',
 'pro-map-list':'주변 둘러보기','pro-flip':'자세히 보기','pro-filter-sheet':'상세 검색',
 'pro-split':'저장 위치','pro-fab':'내 컬렉션'
}
export function taskTitle(id:string){
 return tasks[id]
}
