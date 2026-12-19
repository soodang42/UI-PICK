import type { El, Project, Screen } from '../types'
import {layoutLinks} from '../composed/routes'

export const reviewed = '2026-12-16'
const law = 'https://www.law.go.kr/'
const play = 'https://support.google.com/googleplay/android-developer/answer/'
const src = (name:string,url:string,effective='미확인')=>({name,url,effective,reviewed})
const google=(title:string,id:string)=>src('Google Play '+title,play+id+'?hl=ko')
export const sources = {
  privacy:src('개인정보 보호법',law+'법령/개인정보보호법','2026-09-11'),
  child:src('개인정보 보호법 제22조의2',law+'LSW/lsLinkCommonInfo.do?chrClsCd=010202&lsJoLnkSeq=1033215047','2026-09-11'),
  overseas:src('개인정보 보호법 제28조의8',law+'LSW/lsLinkCommonInfo.do?chrClsCd=010202&lsJoLnkSeq=1029334743','2026-09-11'),
  location:src('위치정보법 제9·18·19조',law+'법령/위치정보의보호및이용등에관한법률','2025-10-01'),
  sales:src('전자상거래법 제13·17·18·20조',law+'법령/전자상거래등에서의소비자보호에관한법률','2026-07-21'),
  ai:src('인공지능기본법 제31조',law+'LSW/lsLinkCommonInfo.do?chrClsCd=010202&lsJoLnkSeq=1031810733','2026-07-21'),
  copy:src('저작권법',law+'법령/저작권법','2026-10-29'),
  mark:src('상표법',law+'법령/상표법','2025-11-11'),
  apple:src('Apple App Review Guidelines','https://developer.apple.com/app-store/review/guidelines/'),
  tracking:src('Apple 사용자 개인정보 보호와 데이터 사용','https://developer.apple.com/app-store/user-privacy-and-data-use/'),
  account:google('계정 삭제 요구사항','13327111'),
  content:google('사용자 제작 콘텐츠','9876937'),
  pay:google('결제 정책','9858738'),
  subscription:google('정기 결제','9900533'),
  safety:google('데이터 보안 섹션 정보 제공','10787469'),
  data:google('사용자 데이터','10144311'),
  generated:google('AI 생성 콘텐츠','13985936'),
  console:google('앱 검토 준비','9859455'),
  program:google('개발자 프로그램 정책','18977446'),
  ux:src('W3C WCAG 2.2 · 3.3.4','https://www.w3.org/WAI/WCAG22/Understanding/error-prevention-legal-financial-data.html'),
}
export const caveat='설계 기반 예비 점검입니다. 법률 검토나 스토어 승인 결과를 보장하지 않습니다.'
const unknown='모름'
const yn=['가능','없음',unknown]
export const questions = {
  account:['계정 생성',...yn],
  review:['공개 후기','공개','비공개','없음',unknown],
  payment:['결제 대상','오프라인 미용 예약금','실물 상품','앱 내 유료 사진 필터','자동 갱신 구독','없음',unknown],
  photo:['사진 처리','외부 AI 전송','기기 내 처리','없음',unknown],
  country:['배포 국가','대한민국','기타 국가',unknown],
  program:['결제 프로그램','기본 스토어 결제','대체 프로그램',unknown],
  provider:['AI 제공자','외부 사업자','자체 서버',unknown],
  abroad:['처리 지역','국내만','국외 이전',unknown],
  host:['서비스 서버','국내 서버','해외 서버','서버 없음',unknown],
  ugc:['다른 사용자 콘텐츠','공개 게시물','1:1 채팅','없음',unknown],
  social:['소셜 로그인',...yn],
  personal:['개인정보 처리','이름·연락처','얼굴 사진','기기 식별자','여러 종류','없음',unknown],
  children:['만 14세 미만 이용',...yn],
  sdk:['외부 SDK','광고·추적','분석','없음',unknown],
  gps:['위치 처리','GPS·실시간 공유','주소 직접 입력','없음',unknown],
  seller:['거래 역할','사업자 판매','통신판매중개','개인 간 거래',unknown],
  gen:['생성형 콘텐츠','일반 생성','사실적인 합성물','없음',unknown],
  rights:['외부 소재','이미지·폰트·음악','브랜드·로고','여러 종류','없음',unknown],
  license:['소재 이용 증빙','직접 제작','허락 문서 보유','미확보',unknown],
  field:['특수 분야','의료','금융','아동','게임','성인 콘텐츠','실명 인증','광고성 메시지','없음',unknown],
  submission:['심사 제출 자료','준비 전','준비 중','작성함',unknown],
}
export type Key=keyof typeof questions
export const keys=Object.keys(questions) as Key[]
export const fixes={
  account:{label:'계정 삭제',variants:['설정 목록형','계정 관리 상세형','단계별 삭제 안내형']},
  report:{label:'콘텐츠 신고',variants:['더보기 메뉴형','사유 선택형','단계별 신고형']},
  block:{label:'사용자 차단',variants:['프로필 메뉴형','차단 안내형','단계별 차단형']},
  explain:{label:'사진 전송 안내',variants:['안내 목록형','전송 정보 카드형','단계별 안내형']},
  consent:{label:'전송 허용 선택',variants:['권한 메뉴형','허용 선택형','단계별 확인형']},
  aiReport:{label:'AI 결과 신고',variants:['결과 메뉴형','신고 카드형','단계별 신고형']},
  privacy:{label:'개인정보 관리',variants:['설정 목록형','개인정보 카드형','권리 행사 안내형']},
  location:{label:'위치 사용 선택',variants:['설정 목록형','위치 안내형','단계별 선택형']},
  checkout:{label:'결제 조건 확인',variants:['결제 요약형','비용 상세형','단계별 확인형']},
  guardian:{label:'보호자 확인',variants:['보호자 안내형','아동용 설명 카드형','단계별 보호자 확인형']},
  aiMark:{label:'AI 생성 안내',variants:['생성 전 안내형','결과 표시 카드형','단계별 생성 안내형']},
  plan:{label:'구독 조건과 해지',variants:['구독 관리형','갱신 정보 카드형','단계별 해지 안내형']},
}
export type Fix=keyof typeof fixes
export const states=['설계상 충돌 발견','추가 정보 필요','실제 구현 확인 필요','제출 자료 확인 필요','현재 범위에서 충족','해당 없음','기준 재확인 필요'] as const
type State=0|1|2|3|4|5|6
export const groups=['국내 법령','Apple','Google Play','일반 UX 권장'] as const
type Group=typeof groups[number]
type Ref=keyof typeof sources
export type Hit={screen:Screen;el:El}
export type Rule={
  id:string;group:Group;name:string;state:State;condition:string;impact:string;edit:string;verify:string;basis:string;
  priority:'높음'|'보통';refs:Ref[];section:string;hit?:Hit;fix?:Fix;recheck:string;country:string;platform:string;key?:Key;connected:boolean
}

const hints:Partial<Record<Key,RegExp>>={
  account:/회원\s*가입|계정\s*(생성|등록|만들)|sign-up/i,
  review:/후기|리뷰|review|comment-thread/i,
  payment:/유료|예약금|결제|구매|구독|checkout|payment/i,
  photo:/사진|이미지|카메라|photo|upload/i,
  ugc:/게시물|게시판|게시글|채팅|chat|post-form|app-(posts|article|writer)-|comment-thread/i,
  social:/소셜\s*로그인|카카오\s*로그인|구글\s*로그인/,
  personal:/연락처|이메일|전화번호|얼굴|실명|배송지|기기 식별자/,
  gps:/GPS|실시간 위치|주소/i, gen:/생성형|이미지 생성|AI\s*(사진|챗봇)/i,
  sdk:/광고\s*SDK|분석\s*SDK|(?:광고|활동|이용자|사용자|앱 간)\s*추적/i,children:/만\s*14세\s*미만|어린이|초등학생/,
  rights:/외부\s*(사진|폰트|이미지|음악|브랜드|로고)|포토카드|포카|app-cards-/,
  host:/해외\s*서버|국내\s*서버|국외\s*(보관|서버)/,abroad:/국외\s*이전|해외\s*전송/,
  seller:/중개|판매자|판매글|사업자|app-(sell|market|cart|checkout)-/,
}
export function inspect(p:Project) {
  const elements=p.screens.flatMap(screen=>screen.elements.map(el=>({screen,el})))
  const access=reachable(p)
  const raw=elements.filter(h=>!h.el.type.startsWith('fix-')&&(!p.journey||access.has(h.screen.id)||p.journey.includes(h.screen.id)))
  const phrase=(h:Hit)=>[h.screen.name,h.el.type,h.el.label,h.el.variant,h.el.action,h.el.overlay?.type,
    ...Object.entries(h.el.parts||{}).filter(([key])=>key.startsWith(h.el.type.slice('app-cards-'.length)+'.')).map(([,part])=>part.text)].join(' ')
  const matches=(key:Key)=>raw.find(h=>hints[key]?.test(phrase(h)))
  const app=[p.idea,...p.plan.features,p.notes||'',...p.roles.map(r=>r.name),...raw.map(phrase)].join(' ')
  const inferred:Partial<Record<Key,string>>={country:'대한민국'}
  if (/(회원\s*가입|계정\s*생성)\s*(불가|없|안|생략|제외)|비회원\s*전용/.test(app)) inferred.account='없음'
  else if(hints.account!.test(app)) inferred.account='가능'
  if (/(?<!비)공개\s*(후기|리뷰)|(후기|리뷰)\s*공개|public-review/.test(app)) inferred.review='공개'
  else if (/비공개\s*(후기|리뷰)|(후기|리뷰)\s*비공개/.test(app)) inferred.review='비공개'
  if (/(?<!비)공개\s*(게시|글|사진|댓글|이미지)|(?:게시물|게시글|댓글)\s*공개|(?<!비공개 )게시판/.test(app)||
    (/app-posts-body/.test(app)&&!/비공개|회원\s*전용/.test(app))) inferred.ugc='공개 게시물'
  else if (/app-chat-messages|chat-bubbles|(?:1:1|개인)\s*채팅/i.test(app)||/채팅(?!\s*(없이|없음|제외|불필요))/.test(app)) inferred.ugc='1:1 채팅'
  if (/유료\s*(사진\s*)?필터|앱\s*내\s*유료/.test(app)) inferred.payment='앱 내 유료 사진 필터'
  else if (/구독|자동\s*갱신/.test(app)) inferred.payment='자동 갱신 구독'
  else if (/미용\s*예약금|오프라인\s*예약금/.test(app)) inferred.payment='오프라인 미용 예약금'
  else if (/실물\s*상품|음식\s*(주문|배달)|app-cart-body/.test(app)) inferred.payment='실물 상품'
  if (/(사진|이미지|얼굴|photo|upload)/i.test(app)&&/외부\s*AI|AI.{0,12}(서버|전송)/i.test(app)) inferred.photo='외부 AI 전송'
  else if (/기기\s*내\s*처리/.test(app)) inferred.photo='기기 내 처리'
  if (hints.social!.test(app)) inferred.social='가능'
  if (/통신판매중개|중개 사업자/.test(app)) inferred.seller='통신판매중개'
  else if (/개인 간 거래|개인간 거래/.test(app)) inferred.seller='개인 간 거래'
  if (hints.children!.test(app)) inferred.children='가능'
  if (hints.personal!.test(app)) inferred.personal=/얼굴/.test(app)?'얼굴 사진':/연락처|전화번호/.test(app)?'이름·연락처':undefined
  if (/GPS|실시간\s*위치/i.test(app)) inferred.gps='GPS·실시간 공유'
  if (/광고\s*SDK|(?:광고|활동|이용자|사용자|앱 간)\s*추적/i.test(app)) inferred.sdk='광고·추적'
  else if (/분석\s*SDK/i.test(app)) inferred.sdk='분석'
  if (/해외\s*서버|국외\s*(보관|서버)/.test(app)) inferred.host='해외 서버'
  else if (/국내\s*서버/.test(app)) inferred.host='국내 서버'
  if (hints.abroad!.test(app)) inferred.abroad='국외 이전'
  if (/외부\s*(사진|폰트|이미지|음악)/.test(app)) inferred.rights='이미지·폰트·음악'
  else if (/외부\s*(브랜드|로고)/.test(app)) inferred.rights='브랜드·로고'
  if (hints.gen!.test(app)) inferred.gen='일반 생성'
  if (/합성물|딥페이크/.test(app)) inferred.gen='사실적인 합성물'
  for(const field of questions.field.slice(1,-2)) if (app.includes(field)) inferred.field=field
  const values={} as Record<Key,string>
  for(const k of keys) {
    const input=p.launch?.[k]
    values[k]=input && questions[k].slice(1).includes(input) ? input : inferred[k] || unknown
  }
  const target=typeof p.launch?.platforms==='string'?p.launch.platforms:'iOS,Android'
  const platforms=['iOS','Android','웹'].filter(s=>target.split(',').includes(s))
  if (!platforms.length) platforms.push('웹')
  const digital=values.payment==='앱 내 유료 사진 필터'||values.payment==='자동 갱신 구독'
  const external=values.photo==='외부 AI 전송'
  const sdk=['광고·추적','분석'].includes(values.sdk)
  const commerce=digital||['오프라인 미용 예약금','실물 상품'].includes(values.payment)||p.kind==='book'||(p.kind==='pet'&&p.screens.some(s=>s.elements.some(e=>e.action==='request')))
  const transfer=external||sdk||values.host==='해외 서버'||inferred.abroad==='국외 이전'
  const rights=values.rights!==unknown&&values.rights!=='없음'
  const stores=platforms.some(v=>v!=='웹')
  const applicable:Partial<Record<Key,boolean>>={submission:stores,social:stores,program:digital&&stores,provider:external,abroad:transfer,seller:commerce,license:rights}
  const enabled=keys.filter(k=>applicable[k]!==false)
  return {platforms,values,inferred,digital,external,sdk,commerce,transfer,rights,enabled,elements,matches,access}
}

// Check only customer-accessible paths. A label, logout, disabled button or an
// isolated admin page cannot stand in for an interactive action.
export function reachable(p:Project) {
  const ids=new Set<string>()
  for(const role of p.roles.filter(r=>r.id!=='admin')) {
    const screens=p.screens.filter(s=>s.roles.includes(role.id))
    const first=screens.find(s=>s.id===p.journey?.[0])||screens.find(s=>s.id==='home')||screens[0]
    if(!first) continue
    const open=[first], seen=new Set<string>()
    while(open.length) {
      const s=open.pop()!
      if(seen.has(s.id)) continue
      seen.add(s.id); ids.add(s.id)
      const tabs=p.kind==='other'&&/포토\s*카드|포카|photocard/i.test(p.idea)
        ?['app-feed','app-cards','app-collection','app-inbox','app-my']
        :['app-feed','app-search','app-saved','app-inbox','app-my']
      if(tabs.includes(s.id))open.push(...screens.filter(next=>tabs.includes(next.id)&&!seen.has(next.id)))
      if(p.composed){
        const linked=new Set(layoutLinks(s))
        if(s.name!=='시작 화면')for(const t of p.composed.outline?.tabs||[])linked.add(t.target)
        open.push(...screens.filter(n=>linked.has(n.name)&&!seen.has(n.id)))
      }
      for(const e of s.elements) {
        const next=e.action==='navigate' && screens.find(n=>n.id===e.target)
        if(next) open.push(next)
      }
    }
  }
  return ids
}
export function makeFix(fix:Fix,index:number,id=crypto.randomUUID() as string):El {
  return {id,type:'fix-'+fix,tag:'release:'+fix,variant:fixes[fix].variants[index],label:fixes[fix].label,action:'demo'}
}

const offices:Record<string,string>={
  '의료':'식품의약품안전처와 보건복지부에 진료 기능과 의료기기 분류 자료',
  '금융':'금융위원회에 거래 흐름과 사업자 인허가 자료',
  '아동':'개인정보보호위원회에 아동 대상 기능과 보호자 확인 자료',
  '게임':'게임물관리위원회에 게임 내용과 등급 분류 자료',
  '성인 콘텐츠':'방송미디어통신심의위원회에 콘텐츠 분류와 접근 제한 자료',
  '실명 인증':'개인정보보호위원회에 인증 근거와 식별정보 보관 자료',
  '광고성 메시지':'한국인터넷진흥원에 발송 문안과 수신 동의 기록',
}
// The cache lasts only as long as the caller retains its last inspection. Never
// put prior inspection signatures or user preferences in the exported project.
const inputs=new WeakMap<Rule,string>()
export function checkRelease(p:Project,previous:Rule[]=[]):Rule[] {
  const ctx=inspect(p)
  const {platforms,values:v,digital,external,sdk,commerce,transfer,rights,enabled,elements,matches}=ctx
  const scope=platforms.join(' · '),kr=v.country==='대한민국'
  const access=ctx.access
  const rows:Rule[]=[]
  const prior=new Map(previous.map(r=>[r.id,r]))
  const basis=(key?:Key)=>key?(p.launch?.[key]?'직접 답변':key==='country'?'국내 기본값':matches(key)?'화면 단서':v[key]===unknown?'조건 미입력':'기획 단서')+' · '+questions[key][0]+' '+v[key]:'대상 선택'
  function add(id:string,group:Group,name:string,state:State,condition:string,impact:string,edit:string,verify:string,refs:Ref[],section='',key?:Key,fix?:Fix) {
    const platform=group==='Apple'?'iOS':group==='Google Play'?'Android':scope
    const missing=group==='국내 법령'&&!kr
    if(missing && state!==5) {state=v.country===unknown?1:6;condition='국내 기준만 내장 · '+v.country+' 미검토'}
    const candidates=fix?elements.filter(h=>h.el.type==='fix-'+fix):[]
    const evidence=key&&(matches(key)||key==='license'&&matches('rights')||key==='abroad'&&(matches('host')||matches('photo')||matches('sdk'))||key==='account'&&elements.find(h=>h.el.type==='app-login-start')||undefined)
    const fingerprint=JSON.stringify([id,platform,v.country,condition,state,basis(key),edit,verify,evidence?.screen.id,evidence?.screen.name,evidence?.el.id,evidence?.el.label,
      candidates.map(({el,screen})=>[screen.id,screen.name,access.has(screen.id),el.id,el.variant,el.action,el.tag,el.label])])
    const old=prior.get(id)
    if(old && inputs.get(old)===fingerprint){rows.push(old);return}
    const linked=fix&&candidates.find(h=>h.el.action==='demo' && h.el.tag==='release:'+fix && h.el.label.trim() &&
      fixes[fix].variants.includes(h.el.variant||'') && access.has(h.screen.id) &&
      (fix!=='account'||(!/로그아웃|비활성화/.test(h.el.label)&&/삭제|탈퇴/.test(h.el.label))) &&
      (fix!=='report'&&fix!=='aiReport'||/신고/.test(h.el.label)) && (fix!=='block'||/차단/.test(h.el.label)) &&
      (fix!=='explain'||/안내|설명|전송|공유/.test(h.el.label))&&(fix!=='consent'||/허용|동의|선택/.test(h.el.label)))
    const hit=linked||candidates[0]||evidence||undefined
    if (linked && state===0) state=4
    const result:Rule={id,group,platform,name,state,condition,impact,edit,verify,refs,section,hit,fix,key,connected:!!linked,country:v.country,
      priority:state===0||state===6||id.endsWith('server')?'높음':'보통',
      basis:linked&&state===4?'연결된 시연 동작':state===0&&candidates.length?'배치된 UI의 경로·문구·동작 확인':basis(key),
      recheck:fix&&state===4?'수정 UI가 이어지는 화면에서 끝까지 실행하고 실제 처리·제출은 별도로 검증하세요.':fix&&state===0?'일반 이용자가 들어갈 수 있는 화면에 '+fixes[fix].label+' 동작을 연결하고 실행해 보세요.':key?questions[key][0]+' 조건을 갱신하고 관련 증거를 다시 대조하세요.':'제출 직전에 실제 빌드와 최신 원문을 대조하세요.'}
    inputs.set(result,fingerprint)
    rows.push(result)
  }
  const law=(id:string,name:string,state:State,condition:string,impact:string,edit:string,verify:string,refs:Ref[],section='',key?:Key,fix?:Fix)=>add('KR-'+id,groups[0],name,state,condition,impact,edit,verify,refs,section,key,fix)
  const maybe=(k:Key)=>v[k]===unknown?1:v[k]==='없음'?5:2
  const photoData=external||v.photo==='기기 내 처리'
  law('data','개인정보 수집과 삭제',photoData||sdk||v.account==='가능'?2:maybe('personal'),'개인정보를 처리하는 경우','불필요한 수집과 보유가 이어질 수 있어요.','필수·선택 항목, 목적별 처리 근거, 처리방침과 권리 행사 경로를 분리하세요.','최소 수집, 보유 기간, 파기 로그와 공개 문서를 대조하세요. 일괄 동의를 전제하지 마세요.',['privacy'],'제15·16·21·30조','personal','privacy')
  law('child','아동과 법정대리인',maybe('children'),'만 14세 미만 아동의 개인정보 처리에 동의가 필요한 경우','아동과 보호자가 처리 내용을 이해하기 어려울 수 있어요.','쉬운 설명과 보호자 확인 절차를 설계하세요.','동의가 필요한지 먼저 검토하고 법정대리인 동의와 확인 기록을 점검하세요. 스토어 연령등급은 별개예요.',['child'],'','children','guardian')
  law('sdk','외부 SDK 전송',maybe('sdk'),'광고·분석 SDK가 개인정보에 접근할 때','예상 밖의 수집이나 공유가 발생할 수 있어요.','목적과 수신자, 처리 항목을 표시하세요.','SDK 버전별 네트워크 로그와 위탁·제3자 제공 관계를 검토하세요.',['privacy'],'제17·23·26조','sdk')
  law('retention','외부 AI 수신자와 사진 보관',external?v.provider===unknown?1:2:5,'외부 AI 전송 · '+v.provider,'식별 가능한 사진이 외부에 남을 수 있어요.','수신자와 전송 항목, 목적, 보관 기간과 거부 경로를 전송 전에 보여주세요.','개인정보 여부, 민감정보 해당성, 위탁과 제공 구분, 허용 근거 및 실제 삭제 로그를 대조하세요.',['privacy'],'제15·17·21·23·26조','photo','explain')
  law('abroad','국외 이전 여부와 근거',transfer?v.abroad===unknown?1:2:5,'서버 '+v.host+' · 처리 지역 '+v.abroad,'실제 저장·접근 국가와 고지가 다를 수 있어요.','국외 이전 시 적용 근거에 따른 정보와 문의 경로를 표시하세요.','위탁 계약, 접속 국가, 실제 전송 로그를 검토하세요. 외부 전송만으로 국외 이전을 단정하지 않아요.',['overseas'],'','abroad')
  law('gps','개인위치정보 처리',v.gps==='주소 직접 입력'?5:maybe('gps'),'개인위치정보를 직접 수집하거나 이용·제공할 때','거부한 사용자가 기능을 이용하기 어려울 수 있어요.','사용 목적과 제공 상대를 알리고 주소 직접 입력을 제공하세요.','사업 유형과 신고 대상, 동의·통지 요건을 관할기관 및 전문가와 확인하세요.',['location'],'','gps','location')
  law('sales','거래 조건과 환불',commerce?v.seller===unknown?1:2:5,'거래 역할 · '+v.seller,'계약과 환불 주체가 불명확해질 수 있어요.','사업자 정보, 총액, 추가 비용, 갱신·해지, 취소 절차를 노출하세요.','판매자·중개자·개인 간 거래를 구별하고 청약철회 예외, 실제 환불 및 분쟁 책임을 검토하세요.',['sales'],'','seller','checkout')
  law('gen','AI 이용 고지와 결과 표시',maybe('gen'),'생성형 AI 서비스 · '+v.gen,'합성물의 출처를 오인할 수 있어요.','AI 이용 사전 안내와 생성 결과 표시 위치를 분리하세요.','사업자 역할, 시행령과 예외를 검토하세요. 사실적인 합성물은 별도 표시 기준도 확인하세요.',['ai'],'','gen','aiMark')
  law('rights','외부 소재와 상표',rights&&v.license===unknown?1:maybe('rights'),'외부 자산 또는 브랜드를 사용하는 경우 · 증빙 '+v.license,'앱 배포 권한이 부족할 수 있어요.','출처와 허락 표시가 필요한 위치를 정하세요.','개별 이용허락 문서에서 상업적 이용, 임베딩, 수정·재배포를 확인하고 유사 상표와 초상권은 별도로 검토하세요.',['copy','mark'],'',rights?'license':'rights')
  if(v.field!=='없음'&&v.field!==unknown) law('field',v.field+' 분야 미검토',6,'내장 공식 기준의 범위 밖','기능에 따라 신고나 별도 인허가 여부가 달라져요.','출시 전에 적용 대상을 구분하세요.',offices[v.field]+'를 제시해 전문가와 확인하세요.',[],'','field')
  const publicUGC=v.review==='공개'||v.ugc==='공개 게시물'
  const chat=v.ugc==='1:1 채팅'
  const hasUGC=publicUGC||chat
  const reason=[v.review==='공개'?'공개 후기':'',v.ugc==='공개 게시물'||chat?v.ugc:''].filter(Boolean).join(' · ')||'공개 게시물·후기 또는 개인 간 대화가 있을 때'
  const ugcKey=v.review==='공개'?'review':'ugc'
  for(const apple of [true,false]) {
    if(!platforms.includes(apple?'iOS':'Android'))continue
    const g=apple?groups[1]:groups[2]
    function store(id:string,name:string,state:State,condition:string,impact:string,edit:string,verify:string,article:string,googleRef:Ref,key?:Key,fix?:Fix){
      add((apple?'IOS-':'PLAY-')+id,g,name,state,condition,impact,edit,verify,[apple?'apple':googleRef],apple?article:'',key,fix)
    }
    const account=v.account==='가능'
    const shareState=!external?5:v.provider==='자체 서버'?2:0
    if(apple&&elements.some(h=>h.el.type==='app-login-start'))store('access','로그인 없이 이용할 수 있는 범위',2,'로그인 화면이 포함된 설계','계정과 무관한 기능도 가입이 필요할 수 있어요.','계정이 필요한 기능과 둘러볼 수 있는 범위를 구분하세요.','주요 계정 기반 기능이 있는지, 로그인 전 접근과 개인정보 요청의 필요성을 확인하세요.','5.1.1(v)','console','account')
    store('delete','앱 내 계정 삭제 경로',account?0:5,'계정 생성 지원 시','이용자가 삭제 요청을 시작하지 못할 수 있어요.','접근 가능한 화면에 계정 삭제 경로를 연결하세요. 로그아웃과 비활성화는 제외해요.','로그인 강제 필요성, 본인 확인과 실제 요청 전송을 검토하세요.','5.1.1(v)','account','account','account')
    store('server','서버 계정·연관 데이터 삭제',account?2:5,'계정 생성 지원 시','화면에서만 삭제된 것처럼 보일 수 있어요.','처리 상태와 보관 예외를 안내하세요.','테스트 계정으로 삭제하고 연관 데이터 파기, 법정 보존분, 재로그인 결과를 확인하세요.','5.1.1(v)','account','account')
    if(!apple){
      store('web','외부 웹 삭제 요청 경로',account?2:5,'앱에서 계정을 만들 수 있는 경우','앱을 삭제한 이용자가 요청하기 어려워요.','외부에서 접근할 수 있는 삭제 요청 페이지를 준비하세요.','앱을 설치하지 않은 브라우저에서 삭제 요청이 접수되는지 확인하세요.','','account','account')
      store('web-link','Play Console 삭제 링크',account?3:5,'계정 생성 지원 시','등록 정보와 삭제 경로가 다를 수 있어요.','웹 삭제 주소와 설명을 확인하세요.','Play Console에 제출한 데이터 삭제 주소와 연결 결과를 대조하세요.','','account','account')
    }
    store('social','소셜 로그인과 접근',v.social==='가능'?apple?2:3:5,'외부 로그인 사용 시','동등한 경로나 심사 접근이 빠질 수 있어요.',apple?'대체 인증 선택지를 검토하세요.':'제한 기능에 들어가는 방법을 안내하세요.',apple?'주 계정 인증에 해당하는지와 예외, 대안의 개인정보 보호 조건을 확인하세요.':'실제 인증과 심사용 접근 방법을 대조하세요.','4.8','console','social')
    store('report','콘텐츠·사용자 신고',publicUGC||apple&&chat?0:5,reason,'부적절한 게시물을 신고하기 어려워요.','신고 대상과 사유를 고를 수 있게 하세요.','신고 접수와 운영 도구 전달을 확인하세요.','1.2','content',ugcKey,'report')
    store('block','사용자 차단',hasUGC?0:5,reason,'원치 않는 상호작용이 계속될 수 있어요.','상대 프로필에 차단 동작을 연결하세요.','상대 계정의 메시지와 게시물이 실제로 제한되는지 양쪽에서 확인하세요.','1.2','content',ugcKey,'block')
    store('moderate','콘텐츠 관리 절차',hasUGC?2:5,reason,'신고를 접수해도 조치가 지연될 수 있어요.','게시 전 약관과 운영 연락처를 제공하세요.','필터링, 신고 접수, 처리 담당자, 대응·차단 기록을 검토하세요.','1.2','content',ugcKey)
    store('physical','실물·오프라인 서비스 결제',commerce&&!digital&&v.payment!==unknown&&v.payment!=='없음'?2:5,'앱 밖에서 소비하는 상품 또는 서비스','구매 방식이 상품 유형과 맞지 않을 수 있어요.','현장 서비스와 디지털 부가 기능의 가격을 구분하세요.',apple?'앱 내 구입 외의 결제 수단인지 확인하세요.':'실물·오프라인 서비스 대금에 Play 결제를 사용하지 않는지 확인하세요.','3.1.3(e)','pay','payment','checkout')
    store('digital','디지털 기능 결제',digital?v.country===unknown||v.program===unknown?1:v.country!=='대한민국'?6:2:5,'앱 안에서 사용 · '+v.country+' · '+v.program,'지역과 프로그램에 따라 구매 절차가 달라져요.','가격과 구매 복원 경로를 검토하고 구독은 갱신 조건과 해지도 표시하세요.','기본 스토어 결제 적용 여부와 대체 프로그램의 대상·자격·예외 및 실제 구매와 복원을 확인하세요.','3.1.1~3.1.3','pay','payment','checkout')
    if(v.payment==='자동 갱신 구독')store('subscription','구독과 해지 안내',2,'자동 갱신 구독을 제공할 때','다음 청구 시점과 제공되는 혜택을 오해할 수 있어요.','제공 혜택과 가격, 청구 주기, 자동 갱신 조건과 관리 경로를 표시하세요.',apple?'지속적인 가치와 구매 전 안내, 중복 구독 방지 및 대상 기기에서의 이용을 확인하세요.':'정기 결제 조건을 가입 전에 보여 주고 취소 절차가 실제로 작동하는지 확인하세요.','3.1.2','subscription','payment','plan')
    if(sdk) add(apple?'IOS-tracking':'PLAY-sdk',g,apple?'추적과 ATT 권한':'SDK와 데이터 보안 양식',2,'외부 SDK · '+v.sdk,
      '제출한 목적과 실제 데이터 사용이 다를 수 있어요.',
      apple?'추적에 해당하는지 구분하고, 동의 거절 후에도 접근 가능한 화면을 설계하세요.':'SDK가 수집·공유하는 데이터와 목적을 설명하고 제출할 항목을 정리하세요.',
      apple?'타사 앱·웹과 연결되는 추적 여부와 예외를 먼저 확인하고 해당 시 ATT 권한 요청·거절 전후의 전송을 검증하세요.':'SDK 설정별 전송 내역과 Play Console 데이터 보안 양식의 수집·공유·보호 응답을 대조하세요.',
      apple?['apple','tracking']:['safety','data'],apple?'5.1.2(i)':'','sdk')
    store('privacy','개인정보 공개와 권한',3,'스토어 제출 전','기기 권한과 제출 정보가 다를 수 있어요.','개인정보처리방침 링크와 권한 사용 목적을 제공하세요.',apple?'최소 권한, 추적 시 ATT 적용, 실제 SDK 전송과 개인정보 공개 정보를 대조하세요.':'SDK와 데이터 보안 양식, 민감 권한과 눈에 띄는 고지·동의 필요성을 확인하세요.','5.1','data',undefined,'privacy')
    store('share','사진 전송 전 설명',shareState,'외부 AI로 사진 전송 · '+v.provider,'수신자와 목적을 모른 채 사진을 보낼 수 있어요.','전송 전에 수신자와 목적을 설명하세요.','개인정보 포함 여부와 실제 전송 순서, 예외를 검토하세요.','5.1.2(i)','data','photo','explain')
    store('allow','외부 AI 전송 허용',shareState,'외부 AI로 사진 전송 · '+v.provider,'거부 경로가 누락될 수 있어요.','허용과 거부 선택을 분리하세요.',apple?'제3자 AI에 개인정보를 공유하는 경우 명시적 허용과 전송 차단을 확인하세요.':'이용자가 예상하지 못한 민감한 처리인지, 사전 공개·동의 요건이 적용되는지 검토하세요.','5.1.2(i)','data','photo','consent')
    store('gen','AI 생성물 안전 대책',v.gen!==unknown&&v.gen!=='없음'?2:5,'생성형 콘텐츠를 제공할 때','제한 콘텐츠를 생성하거나 노출할 수 있어요.','신고와 운영 문의 경로를 표시하세요.','적용 범위와 예외, 제한 콘텐츠 방지와 신고 검토 절차를 확인하세요.','1.1·1.2·5.1','generated','gen')
    if(!apple)store('gen-report','AI 생성물 인앱 신고',v.gen!==unknown&&v.gen!=='없음'?0:5,'정책 대상 AI 생성 콘텐츠 제공 시','사용자가 앱을 나가지 않고 신고하기 어려워요.','결과 옆에 신고 수단을 두세요.','신고 처리와 필터 개선 절차의 실제 연결을 확인하세요.','','generated','gen','aiReport')
    store('submit','심사 접근과 제출 정보',3,'스토어 제출 전 · 자료 '+v.submission,'심사 중 핵심 기능에 진입하기 어려울 수 있어요.','실제 동작과 화면 캡처, 지원 정보를 맞추세요.',apple?'테스트 계정, 서버 연결과 지원 연락처를 확인하세요.':'앱 액세스, 광고 여부, 대상 연령, 콘텐츠 등급과 등록정보를 대조하세요.','2.1·2.3','console','submission')
    store('quality','완성도와 콘텐츠 권리',2,'스토어 제출 전','반복·모방 또는 사용권 문제가 생길 수 있어요.','서비스 고유 기능과 출처를 명확히 보여주세요.','빌드에서 최소 기능, 반복 콘텐츠, 사칭 및 지식재산 증빙을 검토하세요.','4.1·4.2·4.3·5.2','program')
    store('version','제출 시점의 정책 변경',6,'정책은 확인일 이후 변경될 수 있으며 항목별 시행일은 미확인입니다.','스토어 제출 시점에 새 규칙이 적용될 수 있어요.','현재 앱의 배포 국가와 출시 일정을 확인하세요.','최신 원문과 개정 공지, 지역별 예외와 유예 기간을 다시 대조하세요.','가이드라인 전체','program')
  }
  const missing=enabled.filter(key=>v[key]===unknown && (p.launch?.[key]===unknown || ['account','review','payment','photo','country','ugc','social','gen','field','rights','host'].includes(key)))
  for(const key of missing)add('ASK-'+key,groups[3],questions[key][0]+' 확인',1,'입력 또는 화면만으로 적용 여부가 불명확해요.','관련 점검 범위를 확정할 수 없어요.','앱 조건에서 답을 선택하세요.','실제 기능 목록과 조건을 대조하세요.',[],'',key)
  if(kr===false)add('region',groups[0],'배포 국가와 적용 법령',v.country===unknown?1:6,'대한민국 외 국가 미검토','국가별 요건을 놓칠 수 있어요.','출시 지역을 확인하세요.','해당 관할의 법령과 플랫폼 약관을 전문가와 검토하세요.',[],'','country')
  add('UX-confirm',groups[3],'중요 동작의 실수 방지',commerce||v.account==='가능'?2:5,'금전 거래 또는 데이터 삭제 시','실수로 확정할 수 있어요.','검토·수정, 확인 또는 실행 취소 경로를 제공하세요.','키보드와 터치로 완료 전 오류를 수정할 수 있는지 확인하세요.',['ux'],'','payment','checkout')
  return rows
}
export function buildChecklist(platforms:string[]) {
  return [
    '기기 실행 · 충돌·데이터 손실, 오류 복구, 실제 권한과 거부 후 대체 동작',
    '데이터 · 네트워크·SDK 전송 기록, 보관·삭제 증거와 공개 문서의 일치',
    '소재 · 출처, 사용권 증빙과 필요한 권리자 표시',
    ...platforms.includes('iOS')?[
      'iOS 빌드 · 서명, 기기별 동작, 로그인·서버 연결과 권한 요청',
      'App Store Connect · 심사용 접근, 앱 개인정보, 연령 등급, 화면 캡처와 지원 연락처',
    ]:[],
    ...platforms.includes('Android')?[
      'Android 빌드 · 서명, 제출 당시 대상 API 기준, 권한과 테스트 트랙 자격',
      'Play Console · 앱 액세스, 광고 선언, 대상 연령, 콘텐츠 등급, 데이터 보안과 제출 양식',
    ]:[],
  ]
}
export function releaseLines(p:Project) {
  const ctx=inspect(p), rows=checkRelease(p).filter(r=>r.state!==5)
  const refs=[...new Set(rows.flatMap(r=>r.refs))]
  const lines=[
    caveat, '내장 기준으로 점검 · '+reviewed+' · '+ctx.platforms.join(' / ')+' · '+ctx.values.country,
    '설계상 충돌 '+rows.filter(r=>r.state===0).length+'건 · 미확인 '+rows.filter(r=>![0,4].includes(r.state)).length+'건',
    '앱 조건 · '+ctx.enabled.map(k=>questions[k][0]+' '+ctx.values[k]).join(' / '),
    ...rows.map(r=>'['+r.id+'] '+r.group+' '+r.section+' · '+r.name+' · '+states[r.state]+' · 영향 '+r.priority+' · '+r.basis+(r.hit?' · '+r.hit.screen.name+' / '+r.hit.el.label:'')+' · '+(r.state===0?r.edit+' '+r.recheck+' ':r.state===4?'연결만 확인됨. ':'')+r.verify+(r.refs.length?' ('+r.refs.map(ref=>sources[ref].name).join(', ')+')':'')),
    '실제 환경에서 별도 검증 · 아래 항목은 모두 미검증입니다.',
    ...buildChecklist(ctx.platforms).map(line=>'□ '+line),
  ]
  lines.push('출시 전 공식 원문과 지역별 예외를 다시 확인하세요.',...refs.map(id=>sources[id].name+' · 확인 '+reviewed+' · 시행 '+sources[id].effective+' · '+sources[id].url))
  return lines
}
