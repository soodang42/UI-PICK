import type {Project,Screen} from '../types'
import {categories,type Pattern} from './catalog'
import {describePattern} from './registry'
import {easyName} from './directory'
import {structureKey} from './counts'
export {describePattern,coreIds,features,registeredIds} from './registry'

type Device='iOS'|'Android'|'desktop'|'tablet'|'mobile'
export type SearchInput={
 query:string;project?:Project;screen?:Screen;surface?:'app'|'web';device?:Device
 role?:'admin'|'customer';category?:number;feature?:string;requiredActions?:string[]
 preferred?:string[];limit?:number;dedupe?:boolean
 visualDensity?:'airy'|'compact'
}
type Hit={item:Pattern;reason:string;feature:string;structure:string}
const normalize=(s:string)=>s.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,'')
const ambiguous:Record<string,string[]>={
 알림:['잠깐 보이는 메시지','되돌리기','상단 배너','알림 시간 스위치'],
 확인:['삭제 확인','체크리스트 확인창','밀어서 확인','주문 항목 검토'],
 선택:['날짜 선택','시간 선택','여러 개 선택','라디오 버튼'],
 사진:['사진 첨부','사진을 옆으로 넘기기','전체 화면 확대','전후 비교'],
 메뉴:['하단 내비게이션','사이드바','드롭다운','작업 메뉴'],
 취소:['실행 취소','구독 해지','삭제 확인'],
 카드:['정보 카드','일정 티켓','뒤집는 카드','요금제 카드'],
 검색:['검색창','실시간 검색 제안','최근 검색','검색형 시트'],
 버튼:['주요 버튼','플로팅 버튼','하트 리액션','밀어서 확인'],
 예약:['날짜 선택','시간 선택','기간 선택','단계별 선택'],
 팝업:['아래에서 올라오는 창','가운데 뜨는 창','삭제 확인','잠깐 보이는 메시지']
}
// Specific verbs and objects come before broad topics. These map user intent
// to executable IDs, never to code, generated UI or unregistered placeholders.
const intents:[RegExp,string][]=[
 [/구독.*(취소|해지|복원)/,'cancel-subscription'],
 [/(임시|쓰던|작성).*(복구|살리|이어)/, 'draft-recovery'],
 [/복구|되돌|실행취소|다시살리|원상복/, 'snackbar'],
 [/재입력|다시입력.*확인|삭제.*(직접입력|글자|타이핑)/,'typed-confirmation'],
 [/체크.*확인|확인.*체크/,'checklist-dialog'],
 [/삭제|탈퇴.*확인|위험.*(작업|경고)/,'alert-dialog typed-confirmation checklist-dialog modal'],
 [/밀어.*(확|결제)|슬라이드.*확/,'slide-to-confirm'],
 [/길게누|꾹눌|롱프레스/,'long-press'],
 [/당겨.*새로|아래로당기/,'pull-to-refresh'],
 [/(아래|밑|하단).*(창|올라|팝업|시트)|바텀시트/,'bottom-sheet action-sheet expanding-sheet multi-select-sheet searchable-sheet summary-sheet'],
 [/잠깐|잠시.*(알림|메시지|안내)|사라지.*(안내|알림|메시지)/,'toast'],
 [/상단.*(안내|알림|배너)/,'top-banner'],
 [/팝업|확인창|대화상자/,'modal alert-dialog bottom-sheet typed-confirmation checklist-dialog action-sheet popover toast'],
 [/인증.*(번호|코드)|otp/,'verification-code'],
 [/비밀.*(보|숨)|비번/,'password-reveal'],
 [/주소.*(추천|검색|자동)/,'address-suggestions'],
 [/검색.*(제안|자동|추천)|자동완성/,'pro-suggest address-suggestions'],
 [/최근.*검색|검색.*기록/,'pro-recent'],
 [/필터|조건.*(좁|골|고르)/,'pro-chips pro-filter-sheet pro-range'],
 [/가격.*(범위|조절)/,'pro-range'],
 [/가격.*비교|요금.*비교/,'price-table plan-cards'],
 [/여러.*(선택|고르|골라)|다중선택/,'checkbox multi-select-sheet pro-filter-sheet batch-inbox'],
 [/(가격|요금|비용).*(카드|표)|요금제/,'plan-cards price-table'],
 [/가입.*(단계|한번에하나)|단계.*(입력|가입)/,'step-form'],
 [/댓글|답글/,'comment-thread quoted-reply'],
 [/인용|답장/,'quoted-reply comment-thread'],
 [/(채팅|대화|메시지|전송).*(실패|재시도|다시)/,'retry-message'],
 [/채팅|메신저|말풍선대화/,'chat-bubbles quoted-reply message-reaction retry-message'],
 [/권한.*(거절|거부|대안|없이)/,'permission-fallback'],
 [/인터넷.*(없이|끊|안)|오프라인|네트워크.*(실패|끊|오류)/,'offline-state'],
 [/사진.*(옆|넘)|가로.*사진.*넘|이미지.*넘/,'carousel pro-thumbnails stacked-cards'],
 [/(사진|작품|이미지).*(구경|둘러|살펴|모아|탐색)|포트폴리오/,'pro-gallery pro-thumbnails pro-magazine grid carousel'],
 [/(사진|문서|파일|이미지).*(첨부|올리|업로드)|업로드/,'file-upload'],
 [/전후.*비교|사진.*비교/,'pro-comparison'],
 [/사진.*(크게|확대)|전체화면.*확대/,'pro-zoom'],
 [/하단.*(탭|이동|메뉴)|아래.*메뉴/,'bottom-navigation pro-dock pro-bridge pro-line'],
 [/옆.*메뉴|세로.*메뉴/,'sidebar pro-rail drawer'],
 [/고정.*버튼|떠있.*버튼|플로팅.*버튼/,'floating-action-button speed-dial pro-fab'],
 [/좋아요|하트|찜하기/,'pro-love toggle-button message-reaction'],
 [/기간.*(선택|고르)|시작일.*종료일/,'pro-period'],
 [/(한달|월간).*(보기|달력|날짜)|달력.*한달/,'pro-month date-picker'],
 [/시간.*(선택|고르|골라|예약)|시간대|몇시/,'pro-slots time-picker pro-wheel'],
 [/달력|날짜|예약일/,'pro-month pro-dates date-picker pro-direct pro-week pro-wizard pro-period'],
 [/예약(?!없이|제외|안함)/,'pro-dates pro-month pro-wizard pro-slots pro-week date-picker'],
 [/맨처음|첫사용|온보딩|처음.*(앱|사용|안내|설명)/,'onboarding-tour feature-tour'],
 [/진행.*(표시|얼마|확인)|얼마나.*(남|진행)|로딩/,'progress-bar pro-steps skeleton spinner progress-toast'],
 [/결과.*없|빈화면|아무것도없/,'empty-state'],
 [/별점|평가.*남기|만족도/,'pro-rating sentiment-survey'],
 [/관리자.*(일괄|한번에)|여러.*한번에/,'batch-inbox'],
 [/^(목록|리스트)$/,'list grid pro-magazine pro-thumbnails pro-gallery pro-products pro-map-list batch-inbox infinite-scroll pagination'],
 [/^(이동|메뉴|내비게이션|네비게이션)$/,'bottom-navigation tab-bar sidebar drawer pro-scroll-tabs pro-dock pro-bridge pro-rail dropdown pro-line'],
 [/^(입력|폼|양식)$/,'text-field floating-label live-validation compact-form step-form verification-code password-reveal address-suggestions'],
 [/^버튼$/,'primary-button secondary-button loading-button toggle-button split-button speed-dial floating-action-button pro-go pro-aurora pro-candy pro-fab pro-split pro-invoice slide-to-confirm'],
 [/^카드$/,'card pro-ticket flip-card stacked-cards pro-map pro-profile pro-checkout pro-cover pro-postcard pro-studio plan-cards']
]
function wordsFor(query:string){
 const clean=query.replace(/(해\s*줘|하고\s*싶어|보여\s*줘|하고\s*싶은|추천해?\s*줘|만들어\s*줘)/g,' ')
 return clean.split(/\s+/).map(normalize).filter(Boolean)
}
const contextSignals:[RegExp,string,string][]=[
 [/예약|일정|스케줄/,'날짜와 시간','일정을 정하는 흐름'],
 [/쇼핑|가격|결제|구독|주문|구매/,'비용과 구독','가격과 결제를 검토하는 흐름'],
 [/메시지|채팅|커뮤니티|대화/,'대화와 커뮤니티','대화와 피드백을 주고받는 흐름'],
 [/검색|필터|찾기/,'검색과 필터','원하는 항목을 찾는 흐름'],
 [/사진|이미지|갤러리|포트폴리오/,'콘텐츠 탐색','콘텐츠를 둘러보는 흐름'],
 [/가입|로그인|신청서|인증/,'폼과 가입','사용자 정보를 입력하는 흐름'],
 [/온보딩|첫사용|시작하기/,'첫 사용 안내','기능을 처음 익히는 흐름'],
 [/권한|약관|동의/,'신뢰와 권한','사용자가 권한을 결정하는 흐름'],
 [/실패|오류|로딩|진행/,'진행과 예외','작업 상태를 알려주는 흐름']
]
export function searchCatalog(catalog:Pattern[],input:SearchInput){
 const p=input.project, surface=input.surface??p?.activeSurface??(p?.surface==='web'?'web':'app')
 const device=input.device??(surface==='web'?p?.web?.viewport??'desktop':p?.device==='Android'?'Android':'iOS')
 const currentPage=surface==='web'?p?.web?.pages.find(page=>page.id===p.web?.selectedPage):undefined
 const screen=normalize((currentPage?.name??input.screen?.name)??'')
 const brief=normalize([p?.idea,p?.notes].join(' '))
 const noReservation=/예약(없이|안함|제외|없고|불필요)/.test(brief)
 const context=brief+normalize(p?.plan.features.join(' ')??'')
 const audience=input.role??(input.screen?.roles.length===1&&input.screen.roles[0]==='admin'||/관리자|운영자/.test(screen)?'admin':'customer')
 const q=normalize(input.query),words=wordsFor(input.query)
 const accessible=/어르신|고령|시니어|큰글|노인|초보/.test(q+context)
 const visual=/사진|포트폴리오|갤러리|화보/.test(q+context)
 const intent=intents.find(([re])=>re.test(q))?.[1].split(' ')
 const clarify=Object.hasOwn(ambiguous,q)?ambiguous[q]:[]
 const scores:{hit:Hit;score:number}[]=[]
 let unknown=0,unsupported=0,incompatible=0,filtered=0
 for(const item of catalog){
  const {id}=item,meta=describePattern(id)
  if(!meta||('implemented' in item&&item.implemented===false)){unknown++;continue}
  const {feature,actions}=meta
  const exact=[id,item.name,item.en,easyName(item)].some(s=>normalize(s)===q)
  const haystack=normalize([item.name,item.en,easyName(item),item.alias,item.description,item.use,categories[item.category],feature,...actions,...meta.styles,...meta.audience].join(' '))
  const rank=intent?.indexOf(id)??-1
  const match=haystack.includes(q)||words.length>0&&words.every(word=>haystack.includes(word))
  if(q&&!exact&&(intent?rank<0:!match))continue
  if(!meta.devices.includes(device)||surface==='app'&&!['iOS','Android'].includes(device)||surface==='web'&&['iOS','Android'].includes(device)){unsupported++;continue}
  if(input.requiredActions?.some(action=>!actions.includes(action))){incompatible++;continue}
  if(input.feature&&feature!==input.feature||input.category!==undefined&&input.category>=0&&item.category!==input.category){filtered++;continue}
  let score=id===input.query.trim()?700:exact?500:rank>=0?250-rank*4:0
  if(q&&normalize(item.alias).includes(q))score+=25
  const preferred=input.preferred?.indexOf(id)??-1
  const reasons:string[]=[]
  for(const [re,group,reason] of contextSignals)if(group===feature&&(re.test(screen)||re.test(context))&&!(noReservation&&group==='날짜와 시간')){
   score+=re.test(screen)?38:14;reasons.push(reason)
  }
  if(accessible&&meta.audience.includes('고령층')){score+=22;reasons.push('단계가 분명해야 하는 화면')}
  if(visual&&meta.styles.includes('이미지 중심')){score+=17;reasons.push('이미지가 중요한 구성')}
  if(audience==='admin'&&meta.audience.includes('관리자')){score+=55;reasons.unshift('여러 항목을 검토하는 관리자 화면')}
  if(audience==='customer'&&meta.audience.includes('관리자'))score-=6
  if(device==='desktop'&&['sidebar','pro-rail','pro-compare-table','grid'].includes(id)){score+=6;reasons.push('넓은 PC 화면')}
  if(device!=='desktop'&&['bottom-sheet','bottom-navigation','pro-dock','pro-dates'].includes(id)){score+=5;reasons.push('터치로 조작하는 작은 화면')}
  if(meta.core)score+=1
  if(input.visualDensity==='compact'&&meta.styles.some(s=>s==='정보 중심'||s==='촘촘한')){score+=12;reasons.push('선택 영역의 높은 정보 밀도')}
  if(input.visualDensity==='airy'&&meta.styles.some(s=>s==='간결한'||s==='큰 글자 중심')){score+=12;reasons.push('선택 영역의 넉넉한 여백')}
  // Preserve the editor's curated order for a specific screen or design brief.
  if(!q&&preferred>=0)score=1000-preferred
  const reason=reasons.length?reasons[0]+'에 적합해요. '+item.pro:item.use+' · '+item.pro
  scores.push({score,hit:{item,feature,structure:structureKey(id),reason}})
 }
 if(q||input.dedupe!==false)scores.sort((a,b)=>b.score-a.score)
 const seen=new Set<string>(),results:Hit[]=[]
 for(const {hit} of scores){
  const key=input.dedupe===false?hit.item.id:hit.structure
  if(seen.has(key))continue
  seen.add(key);results.push(hit)
  if(input.limit&&results.length>=input.limit)break
 }
 const emptyReason=results.length?'':filtered?'분류나 기능 필터를 풀면 일치하는 UI가 있어요.':
  incompatible?'필수 동작을 모두 지원하는 UI가 없어요. 필요한 동작을 확인해 주세요.':
  unsupported?'현재 기기에서 지원하지 않는 동작이에요. 미리보기 기기를 바꿔 보세요.':
  unknown===catalog.length?'실행 가능한 UI가 등록되어 있지 않아요.':'일치하는 표현을 찾지 못했어요. 하려는 동작을 짧게 적어 보세요.'
 return {results,clarify,emptyReason}
}
