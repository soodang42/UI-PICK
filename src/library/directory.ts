import {categories,type Pattern} from './catalog'
import {behaviorKey,structureKey} from './counts'
import {describePattern,registeredIds} from './registry'

// Keep familiar product names visible alongside the words a first-time designer uses.
const plain:Record<string,string>={
 modal:'가운데서 결정을 묻는 창','alert-dialog':'위험한 작업을 다시 묻는 창','typed-confirmation':'단어를 써야 확인되는 창',
 'checklist-dialog':'모두 체크한 뒤 확인하는 창',toast:'잠시 보이는 결과 안내',snackbar:'바로 되돌릴 수 있는 알림',
 tooltip:'아이콘 옆 도움말',popover:'버튼 옆에 뜨는 작은 도구 상자','inline-notice':'본문에 남아 있는 안내',
 'bottom-sheet':'아래에서 올라오는 선택 창','action-sheet':'아래에서 동작 고르기','searchable-sheet':'아래 창에서 검색해 고르기',
 'multi-select-sheet':'아래 창에서 여러 개 선택','expanding-sheet':'높이를 바꾸는 아래 창','summary-sheet':'아래에서 펼치는 요약',
 'share-sheet':'공유할 곳 고르기','pro-month':'한 달을 한눈에 보기','pro-dates':'한 주에서 날짜 고르기',
 'pro-period':'시작일과 종료일 고르기','pro-slots':'가능한 시간 고르기','pro-wheel':'돌려서 시간 맞추기',
 list:'위아래로 한 줄씩 보기',grid:'여러 칸으로 나눠 보기',pagination:'페이지 번호로 이동','batch-inbox':'여러 건 한꺼번에 처리',
 card:'눌러서 자세히 보는 카드',carousel:'옆으로 넘겨 보는 사진',accordion:'눌러서 펼치고 접기',
 'file-upload':'내 기기에서 파일 고르기','pro-zoom':'사진 크게 보기','search-bar':'검색어 입력하기',
 'pro-suggest':'입력하는 동안 검색어 추천','pro-chips':'원하는 조건만 골라 보기','bottom-navigation':'화면 아래 고정 메뉴',
 sidebar:'화면 옆 세로 메뉴','tab-bar':'위쪽 탭으로 내용 바꾸기',drawer:'옆에서 펼치는 메뉴',
 'primary-button':'다음 행동을 강조하는 버튼','slide-to-confirm':'밀어서 실수 없이 확정','toggle-switch':'켜고 끄는 스위치',
 'floating-action-button':'화면 위에 떠 있는 버튼','speed-dial':'누르면 펼쳐지는 버튼','loading-button':'기다리는 동안 중복 클릭 막기',
 'compact-form':'한 화면에서 입력 완료','step-form':'한 단계씩 나눠 입력','verification-code':'인증번호 입력 칸',
 'chat-bubbles':'대화 주고받기','quoted-reply':'이전 메시지에 답장하기','price-table':'요금제 차이 비교',
 'pro-checkout':'주문 내용과 금액 보기','cancel-subscription':'구독 끊기와 되살리기','consent-group':'동의할 약관 고르기',
 'permission-fallback':'권한을 거절한 뒤 다른 방법 안내','pro-rating':'별을 눌러 점수 주기',
 'progress-bar':'얼마나 끝났는지 막대로 보기','empty-state':'내용이 없을 때 다음 행동 안내','error-state':'실패한 작업 다시 시도하기',
 'offline-state':'인터넷 연결이 끊겼을 때 안내','onboarding-tour':'처음 쓰는 사람을 위한 안내','feature-tour':'기능을 짚어 주는 도움말',
 fade:'천천히 나타나는 효과',skeleton:'내용이 뜰 자리를 미리 표시',spinner:'기다리는 동안 도는 표시',
 'segmented-control':'한 줄에서 보기 방식 선택','radio-button':'하나만 고르기',checkbox:'체크해서 선택하기'
}
export const easyName=(item:Pattern)=>plain[item.id]||item.name

// The same static metadata can be consumed by the upcoming Python server.
// No user project, attachment, recent choice or local path is read here.
export function directory(catalog:Pattern[]){
 const ids=new Set(catalog.map(item=>item.id))
 if(ids.size!==catalog.length||registeredIds.some(id=>!ids.has(id)))throw Error('UI 등록 번호가 중복되거나 누락됐어요.')
 const items=catalog.map(item=>{
  const meta=describePattern(item.id)
  if(!meta)throw Error('분류되지 않은 UI '+item.id)
  const {id,name,en,use,alias,description,pro,con,warning,access}=item
  return {id,name,en,easyName:easyName(item),alias,category:categories[item.category],...meta,
   structure:structureKey(id),behavior:behaviorKey(id),use,description,pro,con,warning,access}
 })
 return {version:1,items}
}
