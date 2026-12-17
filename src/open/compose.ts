import {lookupCatalog,inferCatalog} from '../learned/catalog'
import {predictActions} from '../learned/actions'
import type {Planning} from '../planning/types'
import type {Task} from '../planning/generic'
import {specs,actionIds,isAction,openKey,recommendLayout,type ActionId,type Composition} from './design'

// Explicit requests and exclusions take precedence over probable companion actions.
const verb:Record<ActionId,RegExp>={
 search:/검색|찾[기아고는을]|둘러보|조회|탐색|발견하|찾아보|찾는|찾을|(?:항목|조건|종류|재질|색상|가격|주제|지역|분류|목록|장르|분야|종목)(?:별|으로|로|에서).{0,14}(?:골라|고르|고를|선택)|\b(?:search|find|explore)\b/i,
 map:/지도(?!록)|(?<!스)위치|길찾기|주변|동선|경로|근처|어디에|좌표|가까운|핀(?:을)?\s*찍|\b(?:map|location|nearby|route|gps)\b/i,
 record:/기록|등록|남기|남길|적어|적고|작성|입력|일지|메모|일기|노트|적는|쌓아|\b(?:record|log|note|journal|write)\b/i,
 track:/그래프|통계|차트|달성률|성공률|추이|추세|변화|진행률|히스토리|추적|현황|진척|내역|분석|얼마나 했|\b(?:track|trends?|history|chart|tracking|progress)\b/i,
 schedule:/캘린더|예약|날짜|달력|일정|시간표|스케줄|언제 할|며칠|요일|일시를|계획표|\b(?:dates?|calendar|schedule)\b/i,
 alert:/알림|리마인|알려\s*[줘주]|깨워|잊지 않|경고|알람|통지|\b(?:alerts?|notify|remind|notification)\b/i,
 calculate:/계산|합산|환산|단위\s*변환|총액|합계|평균|더하고|더해|\b(?:calculat\w*|sum|convert|average|estimate)\b/i,
 compare:/비교|대조|나란히|견적|차이|어느 쪽|\b(?:compare|comparison|versus)\b/i,
 capture:/촬영|사진|스캔|첨부|업로드|이미지.{0,7}(?:올|담|넣)|찍어|\b(?:scan|photo|camera|upload)\b/i,
 share:/공유|초대|보내|전송|나눠 보|나눠보|\b(?:share|invite|send)\b/i,
 discuss:/댓글|메시지|채팅|대화|소통|토론|의견.{0,5}나누|쪽지|문의|\b(?:chat|messages?|discuss|comments?)\b/i,
 checklist:/체크|할\s*일|점검표|하나씩.{0,4}(?:확인|완료)|준비물|그때마다 표시|\b(?:checklist|tasks?|to-do)\b/i,
 vote:/투표|설문|다수결|의견.{0,3}모으|한 표|\b(?:poll|vote|survey)\b/i,
 timer:/타이머|스톱워치|초시계|카운트다운|시간.{0,7}(?:재[고는기서]|재고|측정)|걸린 시간|소요 시간|분(?:간|씩) 집중|\b(?:timer|stopwatch|timekeeping|countdown)\b/i,
 save:/즐겨찾|보관|찜|북마크|스크랩|모아두|모아 두|관심\s*목록|저장|\b(?:save|bookmark|favorite)\b/i,
 order:/장바구니|주문|구매|결제|\b(?:buy|order|pay|checkout)\b/i,
 review:/평가|리뷰|별점|평점|후기|평을|\b(?:review|rate|rating)\b/i,
 play:/재생|듣[기고는]|들어\s*보|틀어|플레이어|\b(?:audio|play|player|listen)\b/i
}
const companions:Record<ActionId,ActionId[]>={
 search:['save','compare'],map:['search','save'],record:['track','search'],track:['record','compare'],
 schedule:['alert','checklist'],alert:['schedule','record'],calculate:['compare','save'],compare:['save','review'],
 capture:['record','save'],share:['record','discuss'],discuss:['share','vote'],checklist:['schedule','alert'],
 vote:['compare','share'],timer:['record','track'],save:['search','record'],order:['search','track'],
 review:['record','compare'],play:['save','search']
}
const unique=<T,>(input:T[])=>Array.from(new Set(input))
const matches=(text:string)=>actionIds.map(id=>({id,at:text.search(verb[id])})).filter(x=>x.at>=0).sort((a,b)=>a.at-b.at).map(x=>x.id)
const clean=(s:string)=>s.normalize('NFKC').replace(/\s+/g,' ').trim().slice(0,8192)
const focus=(s:string)=>s.length<3?s:s.replace(/(이랑|에서|에게|까지|마다|으로|별로|별|용|끼리|부터|을|를|의|와|과|에|은|는)$/,'')
function subject(text:string){
 const main=text.replace(/^.{0,45}(?:처럼|같은 앱|비슷한 앱|위한 )/,' ').replace(/(?:^| )(?:(?:나는|내가|저는|저희|우리|나만의|여러|쉽게|간단한|새로운|작은|직접|매일|같이|처음|온라인|실시간|다양한|개인|좋은|개인용|스마트|유용한|깔끔한|예쁜|한눈에|하루|오늘|혼자|영어로|한글로|함께|서로|쓰는|보는|사용하는|모든|필요한|전용|모바일|맞춤형|관리하는|관리할|만드는|사람들이|누구나|내|이런|앱에서|할|수|있는|하고|하는|an?|i|want|like|the|build|me|for|to|my|and|that|with|custom|make|app|website|where|people|users) +)+/gi,' ')
   .replace(/(?:앱|웹사이트|어플|사이트|서비스|시스템|도구|플랫폼|프로그램)(?:을|를|이야|에서|으로|인데|이|가|를)?(?:\s|$)/g,' ')
   .replace(/[^\p{L}\p{N} ]+/gu,' ').trim()
 const result:string[]=[]
 for(const word of main.split(/\s+/).slice(0,15)){
   if(!word||word.length>16)continue
   if(result.length&&/^(?:시간을|시간이|소요시간|관리|만드|만들|정리|관련|기능|일지|전용|위치|서비스|플랫폼|기반|조회|찾아|대상|앱|웹)|^(?:용도|과정|내역|작업|작업일지|정보|제작자|사용자|대상자|담당자|전문가|동호인|취미)(?:들|용|을|를)?$/.test(word))break
   if(/^(?:재고|재는|읽어|쓰는|만드는|고장난|버려진|할|줄|일|했을|여러|위한|함께|자주|다른|안|너무|주운|나도|많이|직접|딴|자꾸|하고|저희|우리|나의|지금|위해|다음|누구나|나만의|고칠)$/.test(word)
     ||/(?:도록|다니는데|해주는|았으면|겠어|있는|하고|하고싶은|번째|했을|하지|들용|작가들이|한다면|었으면|하는데|할만한)$/.test(word))continue
   const root=focus(word.replace(/(?:인데|이라고|이라고요|이라서|이에요)$/,''))
   const at=matches(word)[0]
   if(at){
     const left=word.slice(0,word.search(verb[at]))
     if(left.length>=2)result.push(focus(left))
     if(result.length)break
     continue
   }
   if(/^(?:싶|만들|만드|해줘|해주|추천|알려|추가|모아|필요|새로|지금|자동|입력|관리|정리|하고|하기|시간을|걸린|고를|고르고|필요|어떻게|보여|확인|한번|해보|어떤|위치|찾아|이나|기능|사용|나중|보지|나누|중에|때$|같|가장|주로|아주|하기|공간이|사람|저기|거야)/.test(word)
     ||/(?:해주는|들끼리|들이|한테|들이랑|할때|하다가|했으면|고싶은|같은|해서|하는|하면|되는|고있는|하게|한다|하는데|대로)$/.test(word))continue
   if(/(?:에서|위해서|한테|용으로)$/.test(word)&&result.length===0)continue
   if(root.length>=2||word.length===1)result.push(root)
   if(result.length>=4||result.length&&(/[을를]$/.test(word)&&word.length>=3||/으로$/.test(word)))break
 }
 return result.slice(-2).map(w=>w.length>2?w.replace(/(?:들이|장이|단이|관이|팅이|품이|점이)$/,v=>v.slice(0,-1)):w).join(' ').slice(0,14).trim()
}
const strong=/배달|배민|쿠팡이츠|미션|퀘스트|포토\s*카드|포카|도서\s*거래|중고|스터디|포트폴리오|채팅방|메신저|일기장|습관|반려동물|카페\s*추천|플래너|장바구니|요기요|미용|음식\s*주문|대여|승인|접수|교환|판매|관리자|결제|회원\s*가입/
const broad=new Set(['note','health','diary','routine','chat','social','booking'])
export function compose(plan:Planning,selected:string|undefined,reference?:string,learned=false):Composition|undefined{
 if(plan.blueprint||plan.role!=='customer'||(plan.manualIntent&&plan.manualIntent!=='compose'))return
 const items=plan.items.filter(i=>i.status==='confirmed'&&['purpose','feature','screen'].includes(i.kind))
 const text=clean(items.map(i=>i.text).join(' '))
 const manual=plan.manualIntent==='compose'
 if(!text||!manual&&strong.test(text))return
 const blocked=plan.items.filter(i=>i.kind==='exclude'?i.status==='confirmed':i.status==='excluded'||i.status==='pending'&&!items.some(a=>a.text.includes(i.text)))
    .flatMap(i=>matches(i.text))
 const allowed=(a:ActionId)=>!blocked.includes(a)
 const ref=lookupCatalog(text)
 const estimate=ref?undefined:inferCatalog(text)
 const guessed=estimate&&!['인터넷','시스템 도구','연결','미디어','보안'].includes(estimate.category)?estimate:undefined
 const catalog=ref||guessed
 const short=!!reference||/^[a-z0-9 .+-]{2,42}$/i.test(text)
 const referenceOnly=!!reference&&text.slice(reference.length).length<23
 if(!manual&&short&&selected&&(!reference||referenceOnly)&&
    (learned&&!ref||ref?.intent===selected||['inventory','observation','care','practice','maintenance','reading','craft','collection','recipe'].includes(selected)))return
 const direct=matches(text).filter(allowed)
 if(!manual&&/예약|주문|신청|구매/.test(text)&&direct.length<2)return
 const first=plan.answers?.feature?matches(plan.answers.feature):[]
 const predicted=predictActions(text.replace(/스위치/g,'')).filter(isAction).filter(allowed)
 const special=direct.some(k=>['vote','timer','calculate','compare','play','map','checklist'].includes(k))
 if(!manual&&!ref){
   if(selected==='exercise'&&direct.every(k=>['record','track','schedule','share','alert'].includes(k)))return
   if(selected&&!broad.has(selected)&&direct.length<2&&!guessed&&!special)return
   if(selected&&['routine','diary','social','chat'].includes(selected)&&direct.length<2&&!guessed&&!special)return
   if(!catalog&&!direct.length&&!predicted.length&&/^(?:새 프로젝트|새 아이디어|테스트|연습)$/.test(text))return
 }
 const inferred=guessed&&guessed.confidence>.25?guessed:undefined
 const known=ref||inferred
 const shortName=short&&/^[a-z0-9. +-]{2,32}$/i.test(reference||text)&&!/\s\w+\s/i.test(reference||text)
 const noun=referenceOnly||shortName?'':subject(text)
 const topic=plan.customTopic?.trim().slice(0,16)||ref?.category||noun||inferred?.category||'나의 관심사'
 const explicit=unique([...first,...direct]).filter(allowed)
 const extra=known?.actions.filter(isAction)||[]
 const weak=explicit.length===0&&!known&&(!predicted.length||referenceOnly||shortName)
 let actions=unique([...explicit,...extra,...(weak||ref?[]:predicted.slice(0,3))]).filter(allowed)
 if(explicit.length>=2&&!ref)actions=actions.filter(a=>explicit.includes(a)||predicted.includes(a))
 if(!actions.length)actions=(['search','record','save'] as ActionId[]).filter(allowed)
 if(!actions.length)return
 const base=actions[0]
 const fallback=companions[base].filter(a=>allowed(a)&&!actions.includes(a))
 // A single explicit job can still benefit from companion controls. When two
 // or more were specified, don't force an unrelated third job into the flow.
 if(explicit.length<2)actions=unique([...actions,...fallback.slice(0,Math.max(0,3-actions.length))])
 if(plan.customActions?.length)actions=plan.customActions.filter(allowed)
 if(!actions.length)return
 const style=plan.items.filter(i=>i.status==='confirmed'&&i.kind==='preference').map(i=>i.text).join(' ')+' '+text
 const explicitLayout=plan.layoutChoice||(/목록형|리스트형|리스트로|한 줄씩/.test(style)?'list':/표지형|포스터|큰 이미지|히어로/.test(style)?'cover':/도구형|대시보드|격자|타일형/.test(style)?'panel':undefined)
 return {topic,actions,layout:recommendLayout(actions),explicit:explicitLayout,origin:plan.customActions?.length||plan.customTopic?'actions':ref?'catalog':inferred?'inferred':weak?'suggestion':'actions'}
}
const aliases:Partial<Record<ActionId,string[]>>={record:['note'],map:['map'],search:['search'],track:['stats','history'],schedule:['date'],alert:['alerts'],
  compare:['compare'],capture:['gallery','upload'],share:['share'],discuss:['messages','community'],save:['saved'],review:['review'],order:['cart','pay']}
export function composeTasks(plan:Planning,original:Task[]):Task[]{
 const open=plan.composition!
 const active=plan.items.filter(i=>i.status==='confirmed'&&['purpose','feature','screen'].includes(i.kind))
 const custom=new Set(original.filter(t=>t.key.startsWith('custom-')&&t.items.some(i=>i.kind==='screen')))
 const tasks=open.actions.map((id,n):Task=>{
   const [name,button,help,pattern]=specs[id]
   const items=active.filter(i=>i.kind==='purpose'||verb[id].test(i.text)||!n&&!matches(i.text).length)
   return {key:openKey(id),name,help,items,button,quick:!n,ui:[pattern],tool:id,labels:[open.topic]}
 })
 const extras=original.filter(t=>t.action||custom.has(t)||!t.key.startsWith('custom-')&&!actionIds.some(k=>aliases[k]?.includes(t.key)))
 // Preserve the request workflow when the prompt combines appointments
 // or orders with unrelated tools. Do not append a second reservation form.
 const request=extras.find(t=>t.action==='request')
 const submit=tasks.find(t=>t.tool==='order')||tasks.find(t=>t.tool==='schedule'&&/예약/.test(request?.name||active.map(i=>i.text).join(' ')))
 if(request&&submit){
   submit.action=request.action
   submit.name=submit.tool==='order'?'주문 확인':'예약 일정'
   submit.items=unique([...submit.items,...request.items])
   return [...tasks,...extras.filter(t=>t!==request)]
 }
 return [...tasks,...extras]
}
