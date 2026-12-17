import type {Project} from '../types'

export type Gap={
  id:string
  title:string
  reason:string
  priority:'핵심'|'추천'
  pages:string[]
  after?:string
  group:string
}

// This is a list of screens the demo can actually insert. Keep this module
// independent of the renderer so it can also be used by offline checks.
const terms={
  splash:'스플래시|시작 로고|로고 화면|첫 화면',
  onboard:'온보딩|앱 소개|이용 가이드|사용 안내|튜토리얼',
  login:'로그인|회원 가입|계정 생성|가입 절차|회원 인증',
  feed:'홈 화면|메인 화면|홈 탭',
  search:'검색|검색창|필터|키워드로 찾기',
  saved:'찜|저장한 항목|저장 목록|저장|북마크|즐겨찾기|관심 목록',
  inbox:'채팅 목록|대화 목록|메시지 목록|받은 편지함',
  chat:'채팅방|채팅|쪽지|메신저|메시지|메세지|대화|DM|일대일 상담|1:1 상담',
  alerts:'알림|푸시|리마인더|공지사항',
  review:'후기|리뷰|별점|평점|이용평',
  my:'마이페이지|내 프로필|MY 페이지|나의 정보|내 정보',
  settings:'환경 설정|설정 화면|설정 메뉴|개인 설정|알림 설정',
  cards:'포토카드 탐색|포카 탐색|카드 목록|카드 검색',
  carddetail:'카드 상세|카드 정보|보관 상태|포카 상세',
  offer:'교환 제안|교환 신청|교환 요청|교환 방법',
  exchanges:'교환 내역|교환 현황|교환 상태|교환 취소|제안 취소',
  collection:'내 앨범|앨범|컬렉션|관심 카드|보관함|포카 찜',
  salon:'매장 선택|미용실 선택|지점 선택|미용실 목록',
  services:'서비스 선택|미용 메뉴|가격표|미용 종류|시술 선택',
  schedule:'방문 일정|방문 시간|날짜 선택|시간 선택|예약 날짜|예약 시간',
  ticket:'예약증|예약 확인서|예약 티켓|모바일 티켓',
  market:'상품 목록|장터|매물 목록|책 목록|도서 목록',
  sell:'판매글|판매 등록|상품 등록|책 등록|판매하기',
  delivery:'거래 방법|거래 방식|수령 방법|수령 방식|직거래 장소|약속 장소',
  checkout:'주문 확인|결제|금액 확인|주문 금액|총액',
  groups:'스터디 탐색|모임 탐색|모임 목록|스터디 목록',
  join:'참가 신청|모임 가입|가입 신청|참여 신청|신청서',
  members:'멤버|참가자 목록|참여자 목록|구성원|참여자 소개',
  timetable:'시간표|회차|스터디 일정|모임 일정|참석 여부',
  map:'지도|현재 위치|위치 탐색|근처 매장|주변 가게',
  place:'장소 소개|가게 정보|매장 정보|영업시간|장소 상세',
  menu:'메뉴 선택|메뉴판|메뉴 보기|메뉴 목록|메뉴',
  cart:'장바구니|카트|담은 메뉴',
  track:'주문 추적|배달 추적|주문 현황|주문 상태|진행 상황|배달 상황',
  posts:'게시판|커뮤니티|게시글 목록|소셜 피드',
  article:'게시글 상세|글 상세|본문|댓글|공감',
  writer:'글쓰기|글 작성|게시물 작성|게시글 작성|게시글 등록|포스팅',
  player:'미디어 재생|재생|플레이어|재생 목록|듣기',
  calendar:'달력|캘린더|날짜별 기록',
  routine:'습관 체크|체크리스트|할 일|루틴|완료 표시',
  stats:'통계|차트|그래프|달성률|주간 요약|활동 분석',
  home:'예약 상세|구매 상세|참가 상세|상품 상세|상세 화면|작품 탐색',
  records:'예약 내역|구매 내역|거래 내역|참가 내역|신청 내역|신청 상태|신청 취소|예약 취소|거래 취소',
  shipping:'택배 거래|배송지|운송장|배송 알림|택배|배송'
}
type Key=keyof typeof terms
const keys=Object.keys(terms) as Key[]
const id=(k:Key)=>k==='home'||k==='records'||k==='shipping'?k:'app-'+k
const byId=new Map(keys.map(k=>[id(k),k]))
const first:Key[]=['splash','onboard','login','feed']
const direct='핵심',extra='추천'
const item=(s:string)=>'(?:'+s.replaceAll(' ','\\s*')+')'
const mention=(s:string,t:string)=>new RegExp(item(s),'i').test(t)
// Accept both a single omission and lists such as "리뷰, 채팅과 알림은 빼 줘".
// A new verb or sentence ends the list, so "채팅을 넣고 리뷰만 제외" keeps chat.
const omitTail=String.raw`\s*(?:관련\s*)?(?:기능|버튼|화면|단계|메뉴|항목|절차|서비스|거래|지원|작성|사용|도입|창|과정|방식|표시)?\s*(?:은|는|이|가|을|를|도|만|까지|조차)?\s*(?:전혀\s*|따로\s*|모두\s*|아예\s*|굳이\s*|일단\s*)?(?:없이|없고|없음|없어|없애|없게|제외|삭제|제거|생략|불필요|빼|빼기|빼고|원하지\s*않|필요(?:가|는)?\s*없|하지\s*(?:마|말|않)|(?:지원|추가|허용|포함|사용|제공|처리)하지\s*(?:마|말|않)|넣지\s*(?:마|말|않)|안\s*(?:해|할|하|쓰|넣|보여|받|쓸|돼|되)|금지|비활성)`
const linked=String.raw`(?:\s*(?:,|·|/|와|과|및|이나|나|또는|하고)\s*[가-힣a-z0-9]{1,10}){0,4}`
function declined(s:string,t:string){
  return new RegExp(item(s)+linked+omitTail,'i').test(t)
}

export function featureGaps(p:Project):Gap[]{
  const text=[p.idea,p.notes].filter(Boolean).join('. ').replace(/없(?:는|도록|앴|었으면)/g,'없이')
  const goals=[text,...p.plan.features].join('. ')
  const usable=p.screens.filter(s=>s.id!=='manage'&&(!s.roles.length||s.roles.some(r=>r!=='admin')))
  const existing=new Set(usable.map(s=>s.id))
  const flow=[...new Set(p.journey??usable.map(s=>s.id))].filter(s=>existing.has(s))
  const active=new Set(flow)
  const links=new Map<Key,string>()
  const wired=new Map<Key,{source:string;reason:string}>()
  const equivalent=new Map<Key,string>()
  for(const s of usable){
    if(!active.has(s.id))continue
    for(const el of s.elements){
      const target=el.target&&byId.get(el.target)
      if(target&&el.action==='navigate'){
        if(!links.has(target))links.set(target,s.id)
        if(!el.type.startsWith('app-')||el.tag==='custom-route'){
          wired.set(target,{source:s.id,reason:'‘'+s.name+'’에서 ‘'+el.label.slice(0,24)+'’을 누른 다음 살펴볼 화면이에요.'})
        }
      }
      // A hand-built screen may already contain a working template body.
      const match=/^(app-[a-z]+)-(?:body|messages|poster|stack|grid|carousel|film|ticket|story|welcome|identity|threads)$/.exec(el.type)
      const k=match&&byId.get(match[1])
      if(k)equivalent.set(k,s.id)
    }
    if(!byId.has(s.id)){
      const clean=s.name.replace(/\s+/g,'')
      for(const k of keys)if(terms[k].split('|').some(t=>t.replaceAll(' ','')===clean))equivalent.set(k,s.id)
    }
  }
  const live=(k:Key)=>active.has(id(k))?id(k):equivalent.get(k)
  const has=(...ks:Key[])=>ks.some(live)
  const wanted=(k:Key)=>mention(terms[k],goals)
  const off=new Set(keys.filter(k=>declined(terms[k],text)))
  const block=(...ks:Key[])=>ks.forEach(k=>off.add(k))
  const cfg=p.launch||{}
  if(/비회원|게스트(?:로|\s*전용|\s*모드)|계정\s*없이/.test(text)||declined('회원|가입|계정',text)||cfg.account==='없음')block('login')
  if(off.has('chat')||cfg.ugc==='없음')block('inbox','chat')
  if(cfg.review==='없음'||cfg.ugc==='없음'&&cfg.review!=='비공개')block('review')
  if(off.has('posts')||cfg.ugc==='없음'||cfg.ugc==='1:1 채팅'||declined('공개 글|소셜|게시물|공개 게시판',text))block('posts','article','writer')
  if(declined('댓글',text))block('article')
  if(/읽기\s*전용|(?:읽기|구경|열람|보기|둘러보기)만/.test(text))block('writer','review','article')
  if(declined('설정',text))block('settings')
  if(declined('MY|마이 페이지|프로필',text))block('my')
  if(declined('결제',text)||cfg.payment==='없음')block('checkout')
  const shipping=p.rules.shipping&&!off.has('shipping')&&!/직거래\s*만|직거래\s*전용/.test(text)
  if(!shipping)block('shipping')
  const remote=/온라인\s*(?:으로)?\s*만|비대면\s*(?:으로)?\s*만|(?:우편|택배|배송)\s*(?:으로)?\s*만/.test(text)||declined('직거래|대면|만남',text)
  const quiet=declined('예약|방문 예약|신청',text)
  const portfolio=quiet&&p.kind==='pet'||/포트폴리오|사진\s*(?:구경|둘러|감상)/.test(text)||p.screens.some(s=>s.id==='home'&&s.elements.some(e=>e.type==='pro-gallery')&&!s.elements.some(e=>e.action==='request'))
  if(quiet)block('schedule','ticket')
  const photo=/포토\s*카드|포카|photocard/i.test(text)||has('cards','offer','exchanges','collection','carddetail')
  const book=!photo&&p.kind==='book',study=!photo&&p.kind==='study'
  const pet=!photo&&p.kind==='pet'&&!portfolio
  const food=!photo&&!pet&&!study&&!book&&(/배달|음식\s*주문|주문|포장|장바구니|푸드|쇼핑|커머스/.test(text)||has('cart','track'))&&!declined('주문|음식 주문',text)
  const places=!food&&(/여행|맛집|관광|숙소|길찾기|장소\s*(?:찾기|탐색|추천)/.test(text)||p.kind==='cafe'||has('place'))
  const journal=/운동|건강|루틴|일지|습관|다이어리|일기|러닝|헬스|가계부|할\s*일|체크리스트|플래너|생활\s*기록/.test(text)||has('routine','stats')
  const media=/음악|영상|스트리밍|오디오|재생|팟캐스트|강의|강좌/.test(text)||has('player')
  const network=/커뮤니티|게시판|소셜|SNS|글쓰기|블로그|뉴스|댓글/i.test(text)||has('posts','article','writer')||cfg.ugc==='공개 게시물'
  const messenger=/메신저|채팅\s*앱|소개팅|쪽지\s*앱/.test(text)||cfg.ugc==='1:1 채팅'
  const exchange=photo&&!declined('교환|거래',text)&&!/(?:수집|저장|소장|감상|앨범|구경|보기)\s*만/.test(text)
  if(photo){
    if(off.has('saved')&&!wanted('collection'))block('collection')
    block('saved','search')
    if(!exchange&&!network)block('posts','article','writer')
  }
  if(photo&&!exchange)block('offer','exchanges')
  if(book&&(declined('판매|판매자',text)||/구매\s*만|구매자\s*전용/.test(text)))block('sell')
  if(quiet||declined('가입|참여|참가',text))block('join')
  if(declined('시간표|모임 일정|일정',text))block('timetable')
  if(declined('달력|일정',text))block('calendar')

  const result:Gap[]=[]
  const claimed=new Set<Key>()
  const allowed=(k:Key)=>!off.has(k)&&!live(k)&&!claimed.has(k)&&
    (id(k).startsWith('app-')||existing.has(id(k)))&&
    (!p.screens.some(s=>s.id===id(k))||existing.has(id(k)))
  // Split a suggestion at any page already in the journey. This keeps the
  // insertion point valid even when the user removed only the middle page.
  function add(group:string,title:string,reason:string,priority:Gap['priority'],pages:Key[],anchors:Key[]=[]){
    let after=anchors.map(live).find(Boolean)
    let pending:Key[]=[]
    function flush(){
      if(!pending.length)return
      const source=links.get(pending[0])
      const anchor=wired.get(pending[0])?.source||after||source||(!first.includes(pending[0])&&['app-feed','app-login','app-onboard','app-splash'].find(k=>active.has(k)))||undefined
      const pageIds=pending.map(id)
      const requested=pending.some(k=>wanted(k)||wired.has(k))
      const partial=pending.length<pages.length
      result.push({id:'gap-'+pageIds.join('-'),group,title:partial?terms[pending[0]].split('|')[0]:title,reason,
        priority:requested?direct:priority,pages:pageIds,...anchor?{after:anchor}:{}})
      pending=[]
    }
    for(const k of pages){
      const at=live(k)
      if(at){flush();after=at}
      else if(allowed(k)){claimed.add(k);pending.push(k)}
    }
    flush()
  }

  const chat=(priority:Gap['priority'],reason:string,anchors:Key[])=>add('소통','대화 목록과 채팅방',reason,priority,['inbox','chat'],anchors)
  const feedback=(title:string,reason:string,anchors:Key[])=>add('경험 공유',title,reason,extra,['review'],anchors)
  const explore=(title:string,reason:string,priority:Gap['priority']=extra)=>add('탐색',title,reason,priority,['search'],['feed'])
  const save=(title:string,reason:string,anchors:Key[])=>add('다시 찾기',title,reason,extra,['saved'],anchors)
  const location=(title:string,reason:string,priority:Gap['priority'],anchors:Key[])=>add('장소 탐색',title,reason,priority,['map','place'],anchors)
  const board=(title:string,reason:string,priority:Gap['priority'],anchors:Key[])=>add('소식 나누기',title,reason,priority,['posts','article','writer'],anchors)

  if(photo){
    add('포카 탐색','포토카드 탐색과 상세','멤버별로 카드를 찾고 교환 전에 앨범과 보관 상태를 비교해요.',direct,['cards','carddetail'],['feed'])
    if(exchange){
      add('안심 교환','교환 제안과 진행 현황','보낼 카드와 받을 카드를 나란히 보고, 보낸 제안의 상태를 확인하거나 취소해요.',direct,['offer','exchanges'],['carddetail','cards'])
      chat(direct,'교환 상대와 전달 방법이나 만날 시간을 조율할 수 있어요.',['exchanges','offer'])
    }
    add('내 컬렉션','내 포토카드 앨범','멤버별로 보유한 포카를 모아 보고 관심 카드만 골라 볼 수 있어요.',direct,['collection'],['chat','exchanges','carddetail','cards'])
    if(exchange){
      feedback('교환 후기 남기기','교환을 마친 뒤 카드 상태와 소통에 대한 소감을 별점과 함께 남겨요.',['exchanges','chat'])
      if(!remote)location('직거래 장소 고르기','직접 만나는 팬끼리 약속 장소를 정할 때 주변 가게의 거리와 영업시간을 비교해요.',extra,['chat','offer'])
    }
    if(!network)board('팬 게시판','앨범을 정리한 이야기나 수집 팁을 글로 나누고 댓글로 이야기해요.',extra,['collection','cards'])
  }else if(book){
    add('책 거래','중고책 탐색과 상세','책을 고르기 전에 판본과 가격, 필기 상태를 비교할 수 있어요.',direct,['market','home'],['feed'])
    chat(extra,'구매 전에 판매자에게 책 상태와 거래 가능 시간을 물어볼 수 있어요.',['home','market'])
    add('수령 방법',shipping?'직거래·택배 선택':'직거래 장소 선택',shipping?'받는 방법을 고르면 주문 금액에 배송비를 반영할 수 있어요.':'직접 거래할 두 사람이 만날 장소를 고를 수 있어요.',direct,['delivery'],['chat','home','market'])
    if(shipping)add('택배 거래','배송지와 운송장 안내','택배로 받을 때 주소를 입력하고 발송 안내를 확인하는 과정을 보여 줘요.',extra,['shipping'],['delivery','home'])
    add('거래 확인','주문 금액 확인','구매를 결정하기 전에 책값과 예시 포인트 적용 금액을 확인해요.',extra,['checkout'],['shipping','delivery','home'])
    add('거래 확인','구매 내역과 취소',p.rules.approval?'판매자의 승인 여부를 확인하고 구매 요청을 취소할 수 있어요.':'확정한 거래를 다시 확인하고 취소할 수 있어요.',direct,['records'],['checkout','delivery','home'])
    add('판매자','판매글 작성','사용하지 않는 교재의 제목과 가격을 적어 장터에 올려 봐요.',extra,['sell'],['market'])
    explore('제목으로 교재 찾기','책이 많아도 과목이나 제목을 입력해 필요한 교재부터 찾을 수 있어요.')
    save('관심 교재 모아보기','여러 판매글의 가격과 상태를 비교할 때 관심 있는 책만 다시 열어 봐요.',['search','market'])
    feedback('거래 후기','책을 받은 뒤 설명과 실제 상태가 어땠는지 기록해요.',['records','checkout'])
  }else if(study){
    add('스터디 탐색','모임 탐색과 모집 상세','진행 요일과 학습 주제를 비교해 참여할 모임을 고를 수 있어요.',direct,['groups','home'],['feed'])
    add('모임 참여','스터디 가입 신청','참여자의 현재 수준과 목표를 받아 모임에 잘 맞는지 살펴봐요.',direct,['join'],['home','groups'])
    add('모임 참여','참여 멤버 소개','첫 모임 전에 모집자와 참여자의 역할을 확인할 수 있어요.',extra,['members'],['join','home'])
    add('모임 일정','회차별 주제와 참석 표시','진행 주제와 날짜를 보고 참석할 회차를 선택할 수 있어요.',direct,['timetable'],['members','join','home'])
    if(!off.has('join'))add('참여 내역','참가 신청 상태',p.rules.approval?'모집자 승인을 기다리는지, 참가가 확정됐는지 확인해요.':'신청한 모임과 참가 여부를 확인하고 취소할 수 있어요.',direct,['records'],['timetable','join','home'])
    chat(extra,'첫 모임 전에 참여자끼리 준비물이나 진행 방식을 의논해요.',['members','timetable'])
    explore('관심 주제로 모임 찾기','학습하고 싶은 분야를 입력해 모집 목록을 좁혀 봐요.')
    save('관심 스터디 보관','신청 전 후보를 모아 두면 모임 일정을 비교하기 편해요.',['search','groups'])
    if(!network)board('스터디 게시판','모임 공지나 학습 자료를 글로 정리하고 질문을 남길 수 있어요.',extra,['timetable','members'])
  }else if(pet){
    if(!/단일\s*매장|한\s*(?:매장|지점)만|1인\s*미용실/.test(text))add('예약 준비','미용실 고르기','거리가 가까운 미용실부터 살펴보고 방문할 곳을 고를 수 있어요.',direct,['salon'],['feed'])
    add('예약 준비','미용 서비스 비교','반려견 크기에 따라 달라지는 메뉴별 가격과 소요 시간을 확인해요.',direct,['services'],['salon'])
    add('방문 예약','날짜와 시간 선택','미용 전에 보호자가 방문할 수 있는 날짜와 시간대를 골라요.',direct,['schedule'],['services','salon'])
    add('방문 예약','예약 내용 확인',p.rules.approval?'방문 일시와 가격을 확인한 뒤 승인 요청을 보낼 수 있어요.':'즉시 확정하기 전에 날짜와 서비스가 맞는지 확인해요.',direct,['home'],['schedule','services'])
    add('예약 관리','모바일 예약증','방문 전에 선택한 미용실과 서비스, 방문 시간을 한 장으로 보여 줘요.',extra,['ticket'],['home','schedule'])
    add('예약 관리','예약 내역과 취소',p.rules.approval?'신청 뒤 승인 대기와 확정 상태를 구분하고 예약을 취소할 수 있어요.':'확정한 예약을 다시 보고 일정이 바뀌면 취소할 수 있어요.',direct,['records'],['ticket','home'])
    chat(extra,'미용실에 원하는 스타일과 반려견이 불편해하는 부위를 미리 알려요.',['services','salon'])
    save('관심 미용 모아보기','다음 방문 때 다시 고르고 싶은 미용 메뉴를 따로 보관해요.',['services','search'])
    explore('서비스 이름으로 검색','전체 미용과 부분 케어처럼 원하는 메뉴만 빠르게 찾아봐요.')
    feedback('방문 후기 남기기','미용을 마친 뒤 만족한 점과 아쉬운 점을 남길 수 있어요.',['records','ticket'])
  }else if(portfolio){
    add('작품 탐색','미용 작품 모아보기','완성 사진을 크게 보고 미용 전후의 차이를 비교해요.',direct,['home'],['feed'])
    explore('스타일 검색','작품이 많아지면 이름으로 관심 있는 스타일을 좁혀 봐요.')
    save('마음에 든 스타일 보관','다시 보고 싶은 작품을 고르고 모아 볼 수 있어요.',['home','search'])
    chat(extra,'작품을 둘러보다 궁금한 점이 생기면 미용실에 바로 물어볼 수 있어요.',['home','saved'])
  }else if(food){
    location('주문할 가게 찾기','가게의 위치와 영업시간을 확인한 다음 메뉴를 고를 수 있어요.',extra,['feed'])
    add('메뉴 주문','메뉴와 장바구니','먹고 싶은 메뉴를 담고 수량과 수령 방법에 따른 합계를 확인해요.',direct,['menu','cart'],['place','map'])
    add('주문 확인','주문 진행 상황','접수부터 준비와 수령까지 지금 어느 단계인지 확인해요.',direct,['track'],['cart','menu'])
    feedback('주문 후기','수령한 메뉴에 별점을 매기고 소감을 남겨요.',['track','cart'])
    explore('가게·메뉴 검색','주문할 메뉴가 정해져 있다면 찾는 시간을 줄일 수 있어요.')
    save('단골 가게 보관','자주 주문하는 곳을 다시 찾을 때 필요한 단계가 줄어요.',['place','search'])
    chat(extra,'수령 방법을 바꾸거나 준비 시간을 묻고 싶을 때 가게에 문의해요.',['track','cart'])
  }else if(places){
    location('지도와 장소 소개','방문 전 가까운 가게의 위치와 영업시간을 살펴볼 수 있어요.',direct,['feed'])
    explore('장소 이름 검색','알고 있는 장소를 지도에서 하나씩 찾지 않고 이름으로 검색해요.')
    save('방문 후보 저장','나중에 가 보고 싶은 장소를 모아 두면 비교하기 편해요.',['place','search'])
    feedback('방문 후기','다녀온 뒤 분위기와 이용 경험을 한 줄로 남겨요.',['place','saved'])
    if(wanted('menu')||!declined('주문|음식 주문',text))add('방문 준비','가게 메뉴와 가격','방문 전에 어떤 메뉴가 있는지 살펴보고 예상 비용을 가늠해요.',extra,['menu'],['place'])
    if(!network)board('동네 이야기','직접 가 본 장소를 소개하고 이웃에게 추천을 받아 봐요.',extra,['place','saved'])
  }else if(journal){
    add('생활 기록','날짜와 습관 체크','날짜별로 할 일을 확인하고 실천한 습관을 표시할 수 있어요.',direct,['calendar','routine'],['feed'])
    add('활동 분석','일주일 실천 통계','최근 일주일의 실천 횟수를 비교해 자주 놓치는 습관을 찾아봐요.',direct,['stats'],['routine','calendar'])
    if(!network&&!/혼자|비공개|나만|개인용|공유\s*없이/.test(text))board('실천 이야기','함께 습관을 만드는 사람들과 실천한 경험을 나눌 때 유용해요.',extra,['stats','routine'])
  }else if(media){
    explore('콘텐츠 검색','제목이나 주제로 원하는 콘텐츠를 찾을 수 있어요.',direct)
    add('재생','미디어 플레이어','재생과 일시 정지, 원하는 구간으로 이동하는 동작을 직접 체험해요.',direct,['player'],['search'])
    save('다시 듣고 싶은 콘텐츠','다시 찾을 항목을 별도로 모아 둘 수 있어요.',['player','search'])
    feedback('감상평 남기기','감상한 뒤 기억에 남는 점을 별점과 함께 기록해요.',['player','saved'])
  }else if(!network&&!messenger){
    explore('검색으로 찾기','목록 전체를 훑지 않고 원하는 항목을 찾아 상세 내용을 확인해요.')
    if(/예약|방문\s*일정/.test(text)&&!quiet){
      add('방문 예약','방문 일정과 예약증','날짜와 시간을 먼저 고른 뒤 방문 일정을 다시 확인할 수 있어요.',direct,['schedule','ticket'],['search'])
    }else save('관심 항목 보관','다시 보고 싶은 항목을 한곳에 모아 둘 수 있어요.',['search','home'])
  }

  if(network||wanted('posts')||wanted('writer')||wanted('article')){
    board('게시판과 글쓰기','글 목록에서 본문을 읽고, 직접 쓴 글도 목록에서 확인할 수 있어요.',direct,['feed'])
    save('관심 항목 모아보기','나중에 다시 찾을 항목을 모아 둘 수 있어요.',['article','posts'])
  }
  if(messenger||network||wanted('chat')||wanted('inbox')||has('inbox','chat')){
    chat(messenger?direct:extra,'대화 목록에서 상대를 찾아 메시지를 보내고 이전 대화를 이어가요.',['article','posts','feed'])
  }
  if(messenger&&!network&&!photo)board('함께 나누는 소식','여러 사람에게 전할 소식은 글로 남기고 댓글로 의견을 받아요.',extra,['chat'])
  if(wanted('review')||cfg.review==='공개')feedback('후기 작성','경험한 내용을 별점과 짧은 글로 기록해요.',['records','home','place'])
  if(wanted('map')&&!remote)location('장소 찾기','지도에서 위치와 거리를 보고 장소 정보를 살펴봐요.',direct,['feed'])
  if(wanted('calendar')&&!pet&&!study)add('일정','날짜별 기록','달력에서 날짜를 선택하고 그날의 기록을 확인해요.',direct,['calendar'],['feed'])
  if(wanted('stats')&&!journal)add('활동 분석','주간 통계','날짜별 실천 기록을 모아 일주일 동안의 변화를 살펴봐요.',direct,['stats'],['routine','calendar'])
  if(wanted('search')&&!photo)explore('키워드 검색','원하는 키워드로 목록을 좁혀요.')
  if(wanted('saved')&&!photo)save('관심 목록','다시 보고 싶은 항목을 모아 둘 수 있어요.',['search','feed'])
  if(first.some(k=>live(k)||wanted(k))||flow.length){
    if(wanted('splash'))add('첫인상','첫 화면','앱을 열 때 서비스 이름과 첫 이미지를 보여 줘요.',direct,['splash'])
    if(wanted('onboard')||has('splash')&&has('login'))add('첫 사용','첫 사용 안내','처음 온 사람이 주요 동작을 세 장의 설명으로 살펴볼 수 있어요.',extra,['onboard'],['splash'])
    if(wanted('login')||cfg.account==='가능')add('첫 사용','로그인 체험','실제 계정 입력 없이 데모 계정으로 시작하는 화면을 확인해요.',extra,['login'],['onboard','splash'])
    if(has('splash','onboard','login')||wanted('feed'))add('탐색','앱 홈','처음 방문한 사람이 대표 콘텐츠와 주요 기능을 바로 찾을 수 있어요.',direct,['feed'],['login','onboard','splash'])
  }
  if(has('feed','my','chat','track','offer','ticket','records')||wanted('alerts')){
    add('소식','알림 확인',p.rules.approval&&has('records')?'신청한 뒤 상태가 달라졌을 때 새 소식을 확인할 곳이 생겨요.':'새 소식과 아직 읽지 않은 알림을 한곳에서 확인해요.',extra,['alerts'],['records','exchanges','track','chat','feed'])
  }
  if(has('login')||wanted('my')||cfg.account==='가능')add('내 공간','내 정보와 활동','프로필과 자주 찾는 항목으로 돌아가는 경로를 모아 봐요.',extra,['my'],['alerts','records','feed'])
  if(has('my','alerts')||wanted('settings'))add('내 공간','앱 설정','알림과 메시지 미리보기를 내게 맞게 조절하는 화면을 마련해요.',extra,['settings'],['my','alerts'])

  // User-wired navigation can point at a saved screen outside the current
  // flow, or at a template no longer present in the project.
  for(const [k,{reason}] of wired){
    if(!allowed(k))continue
    const title=p.screens.find(s=>s.id===id(k))?.name||terms[k].split('|')[0]
    add('연결 확인',title+' 연결',reason,direct,[k])
  }
  return result.sort((a,b)=>Number(a.priority!==direct)-Number(b.priority!==direct))
}
