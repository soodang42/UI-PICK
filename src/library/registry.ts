import {structureKey} from './counts'

// Only IDs with an interactive renderer belong here. A group is for browsing;
// replacements must also share the narrower action on the same line.
const groups:Record<string,Record<string,string>>={
 '확인과 취소':{
  '결정 확인':'modal alert-dialog typed-confirmation checklist-dialog',
 },
 '안내와 축하':{
  '결과 알림':'toast snackbar top-banner inline-notice progress-toast success-state',
  '설명 열기':'tooltip popover',
 },
 '아래에서 고르기':{
  '하단 선택':'bottom-sheet action-sheet multi-select-sheet expanding-sheet summary-sheet share-sheet searchable-sheet pro-filter-sheet',
 },
 '날짜와 시간':{
  '날짜 선택':'date-picker pro-dates pro-month pro-week pro-direct pro-wizard',
  '기간 선택':'pro-period',
  '시간 선택':'time-picker pro-slots pro-wheel',
 },
 '콘텐츠 탐색':{
  '목록 탐색':'grid list pro-gallery pro-products pro-thumbnails pro-magazine pro-map-list',
  '더 보기':'infinite-scroll pagination',
  '여러 항목 처리':'batch-inbox',
  '항목 비교':'pro-compare-table',
 },
 '카드와 상세':{
  '상세 보기':'card pro-postcard pro-studio pro-cover pro-profile pro-ticket pro-map flip-card pro-flip accordion',
  '카드 넘기기':'carousel stacked-cards',
 },
 '사진과 파일':{
  '파일 첨부':'file-upload',
  '사진 보기':'pro-zoom pro-comparison',
 },
 '검색과 필터':{
  '검색':'search-bar pro-suggest pro-recent',
  '조건 필터':'pro-chips pro-range',
  '정렬':'pro-sort',
 },
 '메뉴와 이동':{
  '화면 이동':'bottom-navigation pro-dock pro-bridge pro-line sidebar drawer pro-rail',
  '보기 전환':'tab-bar segmented-control pro-segment pro-scroll-tabs',
  '메뉴 선택':'dropdown',
 },
 '버튼과 제스처':{
  '버튼 실행':'primary-button secondary-button loading-button split-button floating-action-button speed-dial pro-go pro-candy pro-aurora pro-split pro-fab',
  '상태 전환':'toggle-button toggle-switch pro-daynight pro-love pro-bell',
  '동작 확인':'slide-to-confirm long-press',
  '밀기':'swipe',
  '끌어 놓기':'drag-and-drop',
  '새로고침':'pull-to-refresh',
 },
 '폼과 가입':{
  '입력 양식':'compact-form step-form',
  '문자 입력':'text-field floating-label live-validation',
  '인증':'verification-code',
  '비밀번호':'password-reveal',
  '주소 검색':'address-suggestions',
  '항목 선택':'checkbox radio-button',
 },
 '대화와 커뮤니티':{
  '대화':'chat-bubbles quoted-reply retry-message comment-thread',
  '반응':'message-reaction',
 },
 '비용과 구독':{
  '요금 비교':'price-table plan-cards',
  '주문 확인':'order-review pro-checkout pro-invoice',
  '수량 변경':'pro-quantity',
  '쿠폰 선택':'coupon-selector',
  '구독 갱신':'renewal-notice',
  '구독 취소':'cancel-subscription',
 },
 '신뢰와 권한':{
  '약관 동의':'consent-group',
  '권한 대안':'permission-fallback',
  '공개 범위':'audience-picker',
 },
 '사용자 평가':{
  '의견 수집':'pro-rating sentiment-survey',
 },
 '진행과 예외':{
  '진행 표시':'skeleton spinner progress-bar pro-steps waiting-queue',
  '빈 상태':'empty-state',
  '실패 안내':'error-state offline-state partial-success sold-out-options',
  '작성 복구':'draft-recovery',
 },
 '첫 사용 안내':{
  '첫 사용':'onboarding-tour feature-tour',
 },
 '전환과 미세 동작':{
  '화면 전환':'fade slide scale',
 }
}

// A stable, reviewable development subset, independent of display order.
export const coreIds=[
 'modal typed-confirmation checklist-dialog',
 'toast snackbar inline-notice',
 'bottom-sheet action-sheet searchable-sheet',
 'pro-month pro-dates pro-period pro-slots pro-wheel',
 'list grid pagination batch-inbox',
 'card carousel accordion',
 'file-upload pro-zoom',
 'search-bar pro-suggest pro-chips',
 'bottom-navigation sidebar tab-bar',
 'primary-button slide-to-confirm toggle-switch',
 'compact-form step-form verification-code',
 'chat-bubbles quoted-reply',
 'price-table pro-checkout cancel-subscription',
 'consent-group permission-fallback',
 'pro-rating',
 'progress-bar empty-state error-state offline-state',
 'onboarding-tour feature-tour',
 'fade'
].join(' ').split(' ')
const specials:Record<string,string>={
 '되돌리기':'snackbar cancel-subscription',
 '삭제 확인':'modal alert-dialog typed-confirmation checklist-dialog',
 '재입력':'typed-confirmation',
 '체크 확인':'checklist-dialog',
 '자동 닫기':'toast snackbar',
 '여러 개 선택':'checkbox multi-select-sheet pro-filter-sheet pro-chips batch-inbox consent-group',
 '검색':'searchable-sheet address-suggestions',
 '정렬':'dropdown',
 '검색 제안':'address-suggestions pro-suggest',
 '가로 넘기기':'carousel pro-thumbnails stacked-cards',
 '지도':'pro-map pro-map-list',
 '사진 보기':'pro-gallery carousel pro-thumbnails',
 '하단 이동':'bottom-navigation pro-dock pro-bridge pro-line',
 '펼치기':'speed-dial pro-fab dropdown accordion split-button pro-split drawer',
 '재시도':'retry-message error-state offline-state partial-success',
 '답장':'quoted-reply comment-thread',
 '비교':'pro-comparison pro-compare-table price-table plan-cards',
 '단계별 진행':'step-form pro-steps pro-wizard',
 '진행 표시':'progress-toast loading-button',
 '좋아요':'message-reaction toggle-button pro-love',
 '드래그':'drag-and-drop pro-range pro-comparison slide-to-confirm',
 '예약':'pro-dates pro-slots pro-month pro-week pro-wizard pro-period pro-wheel pro-direct date-picker time-picker'
}
const touch=new Set(['pull-to-refresh','long-press','swipe'])
const operations=new Set('batch-inbox sidebar pro-rail pro-compare-table pro-map-list list pagination partial-success pro-sort progress-bar pro-filter-sheet'.split(' '))
const simple=new Set('primary-button modal pro-slots pro-month list inline-notice step-form radio-button pro-steps bottom-navigation error-state'.split(' '))
const visual=new Set('pro-cover pro-studio pro-postcard card pro-magazine pro-gallery pro-thumbnails pro-map pro-products pro-zoom pro-comparison carousel stacked-cards flip-card pro-flip'.split(' '))
export type PatternMeta={
 feature:string;devices:string[];audience:string[];styles:string[];actions:string[];alternatives:string[];core:boolean
}
const entries=new Map<string,PatternMeta>()
// These capabilities change what the user can accomplish. Matching the
// broader feature (such as two kinds of sheet) alone is not interchangeable.
const constraints:Record<string,string>={
 '개별 선택':'radio-button',
 '공유':'share-sheet',
 '요약 확인':'summary-sheet',
 '관심 등록':'pro-profile',
 '날짜와 시간 지정':'pro-wizard pro-direct pro-week',
 '확대':'pro-zoom',
 '전후 비교':'pro-comparison',
 '펼쳐 보기':'accordion',
 '대기 순서':'waiting-queue',
 '오프라인':'offline-state',
 '단계별 입력':'step-form',
 '품절 대처':'sold-out-options',
 '부분 실패':'partial-success'
}
const signature=(id:string)=>Object.entries({...specials,...constraints})
 .filter(([action,line])=>!['예약','진행 표시'].includes(action)&&line.split(' ').includes(id))
 .map(([action])=>action).join('|')
for(const [feature,rows] of Object.entries(groups)){
 for(const [action,line] of Object.entries(rows)){
  const ids=line.split(' ')
  for(const id of ids){
   if(entries.has(id))throw Error('UI 분류 중복 '+id)
   const devices=['iOS','Android','mobile','tablet']
   if(!touch.has(id))devices.push('desktop')
   const audience=operations.has(id)?['관리자','운영자']:['일반 사용자']
   if(simple.has(id))audience.push('초보자','고령층')
   const styles=visual.has(id)?['이미지 중심','감성적인']:operations.has(id)?['정보 중심','촘촘한']:
    simple.has(id)?['간결한','큰 글자 중심']:['기본형']
   const actions=[action,...Object.keys({...specials,...constraints}).filter(k=>(specials[k]||constraints[k]).split(' ').includes(id))]
   entries.set(id,{feature,devices,audience,styles,actions,core:coreIds.includes(id),
    alternatives:ids.filter(other=>structureKey(other)!==structureKey(id)&&signature(other)===signature(id))})
  }
 }
}
export const registeredIds=[...entries.keys()]
export const features=Object.keys(groups)
export function describePattern(id:string){return entries.get(id)}
