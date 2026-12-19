import {describePattern} from '../library/registry'
import {isAvatar} from '../character/model'
import {deliveryText,isDeliveryPlan} from './deliveryModel'
import {tools} from './nicheModel'
import type {Action} from '../types'
import type {Blueprint,Planning,PlanItem} from './types'

export type Task={
  tool?:import('../open/design').ActionId
  key:string;name:string;help:string;ui:string[];items:PlanItem[];action?:Action
  button?:string;labels?:string[];quick?:boolean;extras?:string[];quickItems?:PlanItem[];intent?:string
}
type Step={key:string;name:string;help:string;ui:string[];labels?:string[]}
type Recipe={intent:string;topic:RegExp;steps:Step[]}
const fields=(key:string,name:string,help:string,...labels:string[]):Step=>({
  key,name,help,labels,ui:labels.map(()=>'floating-label')
})
const choose=(key:string,name:string,help:string,pattern:string):Step=>({key,name,help,ui:[pattern]})
const day=(name:string,help:string)=>choose('date',name,help,'pro-month')
const progress=(name:string,help:string)=>choose('stats',name,help,'progress-bar')
const deliverySteps:[Step,string][]=[
  [choose('search','메뉴 검색','오늘은 어떤 한 끼를 드시겠어요? 가까운 가게와 메뉴를 찾아보세요.','search-bar'),'메뉴 검색하기'],
  [choose('products','동네 맛집','먹고 싶은 메뉴를 골라 보세요. 주문 예상 시간과 가격도 확인할 수 있어요.','pro-products'),'메뉴 고르기'],
  [choose('cart','장바구니','선택한 메뉴의 수량과 배달비를 확인하세요.','pro-quantity'),'장바구니 보기'],
  [choose('pay','주문 확인','최종 금액을 확인하고 주문 과정을 체험해 보세요.','order-review'),'주문서 보기'],
  [choose('history','배달 현황','주문 접수부터 도착까지 한 단계씩 따라가 보세요.','pro-steps'),'배달 추적하기']
]

// Use controls that accept the project's own labels. A shopping basket, sample
// product list or appointment form is a poor stand-in for a personal journal.
const recipes:Recipe[]=[
  {intent:'music',topic:/음원|플레이리스트|오디오|음악\s*감상|팟캐스트|밴드랩|스트리밍|music/i,steps:[
    choose('search','노래 찾기','아티스트나 곡 이름으로 음악을 찾아 보세요.','search-bar'),
    fields('note','새 플레이리스트','함께 듣고 싶은 곡들을 하나의 목록에 담아 보세요.','목록 이름','첫 번째 곡'),
    choose('share','같이 듣기','친구에게 함께 들을 목록을 공유하세요.','share-sheet')
  ]},
  {intent:'chat',topic:/대화방|메신저|채팅방/,steps:[
    choose('search','친구 찾기','대화 상대를 이름으로 검색하세요.','search-bar'),
    choose('messages','대화방','대화창을 열고 메시지를 보내 보세요.','chat-bubbles'),
    choose('alerts','알림 설정','메시지를 받을 시간을 정해 주세요.','pro-bell')
  ]},
  {intent:'social',topic:/동네\s*이야기|소셜\s*네트워크/,steps:[
    choose('community','새 소식','최근 게시물을 읽고 의견을 남겨 보세요.','comment-thread'),
    fields('note','게시물 쓰기','이웃에게 전하고 싶은 이야기를 남겨 보세요.','제목','본문'),
    choose('share','친구 초대','함께 이야기하고 싶은 사람에게 공유하세요.','share-sheet')
  ]},
  {intent:'shopping',topic:/쇼핑몰|쇼핑\s*앱|온라인\s*스토어/,steps:[
    choose('search','상품 찾기','관심 있는 상품을 검색하세요.','search-bar'),
    choose('filter','선호 조건','원하는 조건을 선택하세요.','pro-chips'),
    choose('cart','수량 확인','필요한 만큼 담고 합계를 확인하세요.','pro-quantity')
  ]},
  {intent:'booking',topic:/시간대\s*신청/,steps:[
    day('방문 날짜','방문하기 좋은 날을 골라 보세요.'),
    choose('slots','남은 시간','가능한 시간을 선택하세요.','pro-slots'),
    fields('contact','방문 정보','방문할 인원과 미리 알려둘 사항을 적어 주세요.','인원','요청 사항')
  ]},
  {intent:'collection',topic:/수집품|수집하는|수집\s*(?:관리|목록|앱)|컬렉션|콜렉션|우표|피규어|소장품|도감|collectible/i,steps:[
    fields('note','소장품 등록','어떤 물건을 소장하고 있나요?','소장품 이름','시리즈와 번호'),
    choose('upload','소장품 사진','내 소장품을 구분하기 쉬운 사진을 선택하세요.','file-upload'),
    fields('storage','보관 카드','다음에 찾기 쉽도록 보관 장소와 현재 상태를 적어 두세요.','보관 위치','보존 상태'),
    fields('wanted','수집 희망 목록','다음으로 모으고 싶은 물건은 무엇인가요?','찾는 물건','원하는 상태')
  ]},
  {intent:'observation',topic:/자연\s*관찰|탐조|조류|곤충|야생|생태|별자리|천체|관측|관찰\s*일지|birding/i,steps:[
    fields('note','현장 관찰 일지','발견한 대상의 이름과 눈에 띄는 특징을 적어 보세요.','관찰 대상','색과 형태 등 특징'),
    {key:'date',name:'관찰 시점',help:'언제 관찰했는지 날짜와 시간을 선택하세요.',ui:['date-picker','time-picker'],labels:['관찰 날짜','발견 시간']},
    fields('site','현장 환경','관찰한 장소와 날씨를 함께 남겨 두세요.','관찰 장소','날씨와 주변 환경'),
    choose('upload','현장 사진','기기에서 관찰 대상을 담은 사진을 선택하세요.','file-upload')
  ]},
  {intent:'practice',topic:/악기|피아노|바이올린|플루트|기타\s*연습|드럼|연주|보컬|음악\s*연습|악보|piano|guitar/i,steps:[
    fields('note','오늘 연습할 곡','어떤 곡의 어느 부분을 집중적으로 연습할까요?','곡 이름','연습할 마디'),
    progress('구간 반복','연습 구간을 한 번 마칠 때마다 눌러 네 번을 채워 보세요.'),
    fields('tempo','연습 노트','잘된 부분과 다음에 다시 연습할 부분을 정리하세요.','현재 빠르기 (BPM)','다음 연습 목표'),
    day('연습 일정','다음 연습 날짜를 정하세요.')
  ]},
  {intent:'maintenance',topic:/기기\s*관리|정비|점검|수리|소모품|부품\s*교체|차량\s*관리|maintenance/i,steps:[
    fields('note','기기 등록','점검할 기기와 식별할 수 있는 모델을 입력하세요.','기기 이름','모델명'),
    fields('inspection','점검 내역','확인한 증상과 조치 내용을 한곳에 남기세요.','발견한 문제','조치 내용'),
    day('다음 정비','다시 상태를 확인할 날짜를 고르세요.')
  ]},
  {intent:'inventory',topic:/재고|재물\s*조사|창고|입출고|입고|출고|비품|자재|inventory/i,steps:[
    fields('products','재고 품목','재고를 확인할 품목과 보관 위치를 입력하세요.','품목명 또는 품번','보관 위치'),
    fields('manage','입출고 관리','이번에 들어온 수량과 나간 수량을 적어 두세요.','입고 수량','출고 수량'),
    fields('stock','재주문 기준','남은 수량을 확인하고 언제 재주문할지 정하세요.','현재 수량','최소 보유 수량'),
    day('재고 조사일','다음 실사 날짜를 고르세요.')
  ]},
  {intent:'craft',topic:/뜨개|코바늘|대바늘|도예|자수|가죽공예|공예|수예|바느질|퀼트|목공|knit|crochet/i,steps:[
    fields('note','제작 중인 작품','작품 이름과 사용할 재료를 적어 보세요.','작품 이름','재료와 도구'),
    fields('craft','작업 수첩','이어 만들 수 있도록 멈춘 지점과 다음 순서를 남겨 두세요.','마지막 작업 위치','이어서 할 작업'),
    choose('upload','작품 사진','현재까지 만든 모습을 사진으로 확인하세요.','file-upload'),
    day('완성 목표일','작품을 완성할 날을 정하세요.')
  ]},
  {intent:'finance',topic:/가계부|용돈|지출|수입|수익|소득|월급|저축|예산|소비\s*습관|income|expense|budget/i,steps:[
    fields('note','입출금 기록','금액과 사용처를 적어 이번 달 돈의 흐름을 정리하세요.','금액 (원)','수입원 또는 사용처'),
    day('거래 달력','입금이나 지출을 살펴볼 날짜를 선택하세요.'),
    fields('budget','월별 예산','한 달에 쓸 금액과 따로 모아 둘 금액을 정해 보세요.','생활비 한도 (원)','목표 저축액 (원)')
  ]},
  {intent:'recipe',topic:/레시피|냉장고|요리|식재료|recipe/i,steps:[
    fields('note','남은 재료','냉장고에 있는 재료와 남은 양을 적으세요.','재료 이름','남은 양'),
    fields('recipe','요리 수첩','오늘 만들 메뉴와 조리할 때 참고할 내용을 적으세요.','메뉴 이름','조리 방법'),
    day('소비 기한','재료를 언제까지 사용할 수 있는지 표시하세요.')
  ]},
  {intent:'meal',topic:/식단|식사|음식|칼로리|영양|끼니|meal|diet/i,steps:[
    fields('note','오늘의 식사','이번 끼니에 먹은 메뉴와 양을 적어 보세요.','메뉴','섭취량'),
    {key:'meal',name:'다음 끼니',help:'식사 시간과 준비할 음식을 정하세요.',ui:['time-picker','floating-label'],labels:['식사 시간','준비할 음식']},
    day('식단 달력','식단을 계획할 날짜를 선택하세요.')
  ]},
  {intent:'routine',topic:/습관|루틴|매일\s*실천|할\s*일|목표\s*관리|투두|플래너|계획표|habit|routine|to-?do|planner/i,steps:[
    progress('오늘의 실천','오늘 할 일 네 가지를 마칠 때마다 하나씩 완료해 보세요.'),
    {key:'note',name:'새 습관',help:'반복할 행동과 하루 중 실천할 시간을 정하세요.',ui:['floating-label','time-picker'],labels:['실천할 일','실천 시간']},
    day('실천 달력','습관을 돌아볼 날짜를 고르세요.')
  ]},
  {intent:'reading',topic:/독서|읽은 책|서재|책\s*추천|독후감|reading/i,steps:[
    fields('note','읽고 있는 책','지금 읽고 있는 책과 마지막으로 읽은 쪽을 표시하세요.','책 제목','페이지'),
    fields('quote','독서 노트','다시 읽고 싶은 문장과 내 생각을 남겨 보세요.','기억에 남는 구절','내 생각'),
    day('독서 달력','책을 읽은 날짜를 선택하세요.')
  ]},
  {intent:'study',topic:/학습|공부|영어|단어|어휘|외국어|강의|수강|복습|암기|퀴즈|시험|듀오링고|learning|flashcard/i,steps:[
    fields('note','오늘의 학습','오늘 배울 주제와 기억할 내용을 적어 보세요.','학습 주제','핵심 내용'),
    progress('복습 진도','복습할 내용을 네 부분으로 나누고 한 부분씩 완료하세요.'),
    day('복습 일정','다시 공부할 날짜를 달력에서 고르세요.')
  ]},
  {intent:'exercise',topic:/운동|러닝|조깅|걷기|산책|달리기|헬스|피트니스|workout|fitness/i,steps:[
    fields('note','운동 일지','어떤 운동을 얼마나 했나요?','운동 종목','운동 시간 (분)'),
    progress('세트 체크','한 세트를 마칠 때마다 눌러 오늘의 네 세트를 채워 보세요.'),
    day('운동 계획','다음 운동 날짜를 선택하세요.')
  ]},
  {intent:'diary',topic:/일기|감정|기분|다이어리|일상\s*기록|diary|journal|mood/i,steps:[
    fields('note','오늘의 일기','기억하고 싶은 순간을 짧은 글로 남겨 보세요.','오늘의 제목','기억에 남는 일'),
    fields('mood','마음 돌아보기','지금의 감정과 그 이유를 적어 보세요.','지금 기분','기분을 바꾼 순간'),
    day('일기 달력','돌아보고 싶은 하루를 선택하세요.')
  ]},
  {intent:'care',topic:/반려동물|반려견|반려묘|강아지|고양이|동물\s*돌봄|급여량|먹이|햄스터/,steps:[
    fields('note','돌봄 일지','오늘의 상태와 챙겨 준 일을 적으세요.','이름','상태와 돌봄 내용'),
    {key:'meal',name:'식사와 물',help:'먹이를 준 시각과 양을 확인하세요.',ui:['time-picker','floating-label'],labels:['급여 시각','먹은 양']},
    day('다음 돌봄','다시 챙겨 줄 날짜를 정하세요.')
  ]},
  {intent:'garden',topic:/식물|화분|정원|물\s*주기|텃밭|식집사|gardening/i,steps:[
    fields('note','돌봄 일지','오늘의 상태와 챙겨 준 일을 적으세요.','이름','상태와 돌봄 내용'),
    day('다음 돌봄','다시 챙겨 줄 날짜를 정하세요.'),
    choose('time','돌봄 시간','하루 중 돌볼 시간을 선택하세요.','time-picker')
  ]},
  {intent:'travel',topic:/여행|관광|나들이|캠핑|여정|trip|travel/i,steps:[
    fields('note','여행지 정하기','방문할 도시와 꼭 들를 장소를 적어 보세요.','목적지','방문할 곳'),
    day('출발 날짜','여행을 시작할 날을 선택하세요.'),
    fields('packing','짐 꾸리기','이번 여행에 필요한 물건을 나눠 정리하세요.','기내 가방','위탁 수하물')
  ]},
  {intent:'sleep',topic:/수면|취침|기상 시간|잠자기|sleep/i,steps:[
    {key:'note',name:'수면 기록',help:'잠이 든 시각과 아침에 일어난 시각을 고르세요.',ui:['time-picker','time-picker'],labels:['취침 시간','기상 시간']},
    fields('feeling','아침 컨디션','일어난 직후 몸 상태와 수면의 질을 적어 보세요.','컨디션','잠들기 전 활동'),
    day('기록 시점','수면을 돌아볼 날짜를 선택하세요.')
  ]},
  {intent:'health',topic:/추적|측정|트래[킹커]|건강|체중|혈압|수분|track|monitor/i,steps:[
    fields('note','측정 기록','이번에 확인한 값과 단위를 함께 적어 주세요.','측정 항목','측정값과 단위'),
    {key:'date',name:'기록 시점',help:'기록한 날짜와 시간을 고르세요.',ui:['date-picker','time-picker'],labels:['기록 날짜','기록 시간']},
    fields('goal','목표 설정','현재 수치와 비교할 기준을 정하세요.','목표 수치','목표 기간')
  ]},
  {intent:'note',topic:/메모|기록|자료|아이디어|관찰|노트|일지|수첩|note/i,steps:[
    fields('note','새 메모','다시 찾고 싶은 내용을 간단한 제목과 함께 남겨 보세요.','제목','내용'),
    fields('folder','주제별 정리','함께 묶어 둘 메모의 분류와 키워드를 정하세요.','분류','키워드'),
    day('기록 달력','메모를 돌아볼 날짜를 선택하세요.')
  ]}
]

export function recipeForText(text:string):string|undefined{
  return deliveryText(text)?'delivery':recipes.find(r=>r.topic.test(text))?.intent
}

// Keep the server contract closed even when replaying imported project data.
const allowed=new Set(('search-bar text-field pro-chips pro-map-list pro-month pro-dates pro-slots pro-gallery pro-products '+
  'pro-compare-table pro-comparison accordion list grid file-upload step-form chat-bubbles comment-thread pro-rating pro-steps '+
  'progress-bar pro-quantity order-review batch-inbox toggle-switch checklist-dialog pro-bell pro-profile pro-love pro-range').split(' '))
export function supportedBlueprint(value:unknown):Blueprint|undefined{
  const b=value as Blueprint
  const short=(v:unknown,n:number)=>typeof v==='string'&&v.trim().length>0&&Array.from(v).length<=n&&!/[\r\n\u0000]/.test(v)
  const validPattern=(id:string)=>allowed.has(id)&&describePattern(id)?.devices.includes('desktop')
  if(!b||!short(b.name,24)||!Array.isArray(b.screens)||b.screens.length<3||b.screens.length>7)return
  if(b.accent!==undefined&&(typeof b.accent!=='string'||!/^#[0-9a-f]{6}$/i.test(b.accent)))return
  if(b.avatar!=null&&!isAvatar(b.avatar))return
  for(const s of b.screens){
    if(!s||!short(s.title,28)||typeof s.description!=='string'||!s.description.trim()||!short(s.action,22)||
       !['customer','admin','both'].includes(s.role)||!validPattern(s.pattern))return
    if(s.components===undefined)continue
    if(!Array.isArray(s.components)||s.components.length>2)return
    const unique=new Set([s.pattern])
    for(const c of s.components){
      if(!c||!validPattern(c.pattern)||!short(c.label,26)||unique.has(c.pattern))return
      unique.add(c.pattern)
    }
  }
  return b
}
const compact=(value:string)=>value.normalize('NFKC').replace(/[^\p{L}\p{N}]/gu,'').toLowerCase()
// A reordered suggestion should keep its original edits, never inherit the
// previous occupant's controls simply because it now has the same index.
function stableId(name:string){
  let value=2166136261
  for(const c of compact(name))value=Math.imul(value^c.codePointAt(0)!,16777619)
  return 'ai-'+(value>>>0).toString(36)
}
type Match=[string,RegExp,string,string,string[]]
// A shared input does not imply sign-up, and a date picker is not a booking.
// These aliases only identify the capabilities that the renderer provides.
const capability:Record<string,string>={
  'pro-dates':'date','pro-range':'filter','batch-inbox':'manage','text-field':'note','order-review':'pay'
}
export function enrichTasks(plan:Planning,admin:boolean,original:Task[],features:Match[],forbidden:(key:string,re:RegExp)=>boolean,projectName:string){
  const confirmed=plan.items.filter(i=>i.status==='confirmed')
  const purpose=confirmed.filter(i=>i.kind==='purpose')
  const denied=plan.items.filter(i=>i.kind==='exclude'?i.status==='confirmed':i.status==='excluded')
    .map(i=>compact(i.text.replace(/제외|없이|하지 않|없음|금지|불필요|빼고|기능|화면/g,''))).filter(t=>t.length>1)
  const pending=plan.items.filter(i=>i.status==='pending'&&['feature','screen'].includes(i.kind))
  const blocked=(key:string,re:RegExp)=>forbidden(key,re)||pending.some(i=>re.test(i.text))&&!original.some(t=>t.key===key)
  const matches=(text:string,key:string,pattern?:string)=>features.filter(([k,re,,,ids])=>
    k===key||re.test(text)||!!pattern&&(capability[pattern]===k||ids.includes(pattern)&&!['admin','manage','note','request','signup'].includes(k)))
  const omit=(text:string,key:string,pattern?:string)=>denied.some(t=>compact(text).includes(t))||
    matches(text,key,pattern).some(([k,re])=>blocked(k,re))
  const drafts:Task[]=[]
  const covered=new Set<Task>()
  const delivery=!admin&&isDeliveryPlan(plan)
  const allowedForRole=(text:string,pattern:string)=>{
    if(plan.auth!=='required'&&/로그인|회원\s*가입|인증|계정 만들/.test(text))return false
    if(!admin&&(pattern==='batch-inbox'||/관리자|운영자|승인하기|승인 처리|반려 처리|검수|정산|재고 관리/.test(text)))return false
    if(admin&&(/결제하기|신청하기|예약하기|구매하기|장바구니|내 예약|회원가입/.test(text)||['order-review','pro-quantity'].includes(pattern)))return false
    return !(plan.answers?.approval==='즉시 확정'&&/승인|반려/.test(text))
  }
  const add=(step:Step,button?:string,pattern?:string,components:{pattern:string;label:string}[]=[])=>{
    const text=step.name+' '+(button||'')
    if(omit(text+' '+step.help,step.key,pattern)||drafts.some(t=>t.key===step.key||t.name===step.name))return
    const connect=(label:string,key:string,id?:string)=>{
      const keys=matches(label,key,id).map(([k])=>k)
      const linked=original.filter(t=>!covered.has(t)&&!t.action&&(
        t.key===key||keys.includes(t.key)||compact(label).includes(compact(t.name))||
        t.key.startsWith('custom-')&&compact(t.name).includes(compact(label))))
      linked.forEach(t=>covered.add(t))
      return linked.flatMap(t=>t.items)
    }
    const quickItems=[...purpose,...connect(text,step.key,pattern)]
    const task:Task={...step,button,quick:true,items:[...quickItems],quickItems,ui:[...step.ui]}
    if(components.length){
      task.labels=[step.name]
      task.extras=[]
      for(const c of components){
        const label=c.label.trim()
        if(!allowedForRole(label,c.pattern)||omit(label,'',c.pattern)||task.ui.includes(c.pattern))continue
        task.ui.push(c.pattern)
        task.labels.push(label)
        task.extras.push(c.pattern)
        task.items.push(...connect(label,'',c.pattern))
      }
    }
    drafts.push(task)
  }
  for(const screen of plan.blueprint?.screens||[]){
    if(screen.role!=='both'&&screen.role!==(admin?'admin':'customer'))continue
    const name=screen.title.trim(),text=name+' '+screen.action
    if(!compact(name)||/^(?:(?:고객|관리자|이용자|사용자|운영자)용?)?(?:홈|메인|로그인|로그아웃|home|login|signin)(?:화면|페이지)?$/.test(compact(name)))continue
    if(!allowedForRole(text,screen.pattern))continue
    add({key:stableId(name),name,help:screen.description.trim(),ui:[screen.pattern]},screen.action.trim(),screen.pattern,screen.components)
  }
  if(!drafts.length&&delivery)for(const [step,button] of deliverySteps)add(step,button,step.ui[0])
  // A blueprint can supply the design for a confirmed action, never the
  // permission or action itself. Attach the existing operation exactly once.
  for(const task of original){
    if(!task.action)continue
    if(delivery&&task.action==='request'&&!/예약|대여|접수|신청/.test(task.name)&&plan.answers?.approval!=='관리자 승인'){
      // The food demo has its own order lifecycle. A generic reservation
      // form would create a second submission unrelated to the cart.
      const order=drafts.find(t=>t.ui.includes('order-review')||t.ui.includes('pro-checkout'))
      if(order||forbidden('pay',/결제|구매/)){
        order?.items.push(...task.items)
        covered.add(task)
        continue
      }
    }
    const re=features.find(([key])=>key===task.key)![1]
    const candidates=drafts.filter(t=>!t.action&&re.test(t.name+' '+t.button)&&
      (task.action!=='request'||!/취소|내역|현황|목록|이력/.test(t.name)))
    const target=candidates.find(t=>/하기|제출|확정|처리/.test(t.name+' '+t.button))||candidates.at(-1)
    if(!target)continue
    target.action=task.action
    target.items.push(...task.items)
    target.key=task.key
    target.ui=[...new Set([...target.ui,...task.ui.filter(id=>id!=='pro-dates'||!target.ui.includes('pro-month'))])]
    covered.add(task)
  }
  const source=[...purpose,...confirmed.filter(i=>i.kind==='feature'&&!/관리자|운영자/.test(i.text))].map(i=>i.text).join(' ')
  const model=recipes.find(r=>r.intent===plan.intent)
  const direct=recipes.find(r=>r.topic.test(source))
  // A clear domain beats incidental matches. In particular, "record", "track"
  // and "diary" are common to most of the specialized workflows.
  const preferred=model&&(plan.manualIntent||Object.hasOwn(tools,model.intent))?model:
    direct&&!['note','health','diary'].includes(direct.intent)?direct:model||direct
  const recipe=admin&&preferred?.intent!=='inventory'?undefined:preferred
  const essential=original.some(t=>t.action||['exchange','cart','pay','signup'].includes(t.key)||
    t.key==='products'&&recipe?.intent!=='inventory')
  if(!drafts.length&&!essential){
    if(recipe){
      for(const step of recipe.steps){
        if(recipe.intent==='care'&&step.key==='meal'&&/식물|화분|분갈이|플란타|planta/i.test(source)){
          add({key:'water',name:'물 주기',help:'마지막으로 물을 준 시각과 양을 기록해요.',ui:['time-picker','floating-label'],labels:['물 준 시간','물의 양']})
        }else add(step)
      }
      if(drafts.length)for(const task of original){
        if(task.key==='history'&&/추적/.test(source)||task.key.startsWith('custom-')&&recipe.topic.test(task.name)&&
           /^(?:새 )?(?:습관|루틴|식단|식사|운동|일기|수입|지출|학습|목표)(?: 관리| 추가| 만들기)?$/.test(task.name)){
          covered.add(task)
          drafts[0].items.push(...task.items)
        }
      }
    }else if(original.length<2){
      const subject=projectName.trim().slice(0,14)||'나의 프로젝트'
      if(!original.length)add(admin?choose('manage','업무 정리','처리할 항목을 골라 정리하세요.','batch-inbox'):
        fields('note',subject+' 시작','가장 먼저 다룰 주제와 원하는 결과를 적어 보세요.','주제','원하는 결과'))
      const extra=admin?fields('note','업무 메모','담당할 일과 참고할 내용을 정리하세요.','처리할 일','참고 사항'):
        fields('next','다음 할 일','다음 단계에서 할 일을 정하고 필요한 준비물을 적어 두세요.','할 일','준비할 것')
      if(!original.some(t=>t.key===extra.key))add(extra)
      if(!original.length)add(day('일정 계획','다음 단계를 진행할 날짜를 고르세요.'))
      if(original.length)return [{...original[0],quick:true},...drafts]
    }
  }
  const remaining=original.filter(t=>!covered.has(t))
  // The dedicated quick tool is confined to the home preview. Opening the
  // actual screen still shows the exact selectable components and labels.
  if(drafts.length&&recipe&&!essential&&!delivery&&Object.hasOwn(tools,recipe.intent)&&
    !plan.answers?.feature&&!omit(tools[recipe.intent as keyof typeof tools].title,'')){
    drafts[0].intent=recipe.intent
  }
  if(!drafts.length&&!essential&&remaining.length)remaining[0]={...remaining[0],quick:true}
  const top=remaining.find(t=>t.items.some(i=>i.source==='answer'&&i.text.startsWith('첫 화면 · ')))
  return top?[{...top,quick:true},...drafts,...remaining.filter(t=>t!==top)]:[...drafts,...remaining]
}
