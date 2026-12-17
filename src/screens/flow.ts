import type {Project,Screen} from '../types'
import {getScene,scenes,suggestScene,variantOf} from './spec'
import {screenFor} from './blocks'
import {element,uid} from '../data'
import {setLook} from '../visual'

const hex=(key:string)=>['home','records','manage','shipping'].includes(key)?key:'app-'+key
const noAuth=(text:string)=>/(?:로그인|가입|계정|회원)\s*(?:은|이|을|도)?\s*(?:필요\s*없|없|안|제외|생략|빼|하지|없이)|비회원|게스트로/.test(text)
type Preset=[string,string,string,string]
function recipe(p:Project,t:string):Preset{
 if(/포토\s*카드|포카|photocard/i.test(t))return ['포토카드 교환','cards carddetail offer exchanges inbox chat collection','관심 있는 카드를 찾고, 내 카드와 비교한 뒤 교환을 제안해요. 진행 상황과 채팅, 내 앨범도 연결했어요.','Minimal']
 if(/포트폴리오|예약\s*(없이|없고|안|제외)|사진\s*(구경|둘러)/.test(t))return ['작품 탐색','home search saved review','사진을 둘러보고 전후 차이를 비교한 뒤 마음에 드는 작품을 모아요.','Editorial']
 if(p.kind==='book')return ['중고 거래','market home inbox chat delivery checkout records sell','구매자는 상품을 확인하고 판매자와 대화한 뒤 거래 방식을 정해요. 판매글 작성도 넣었어요.','Bento Grid']
 if(p.kind==='pet')return ['미용 예약','salon services schedule home ticket records review','매장과 서비스를 고르고 방문 일정을 정해요. 예약 요청 뒤에는 예약증과 내역을 확인해요.','Minimal']
 if(p.kind==='study')return ['모임 모집','groups home join members timetable inbox chat records','모임을 찾고 가입한 다음 참여 멤버와 일정, 대화를 이어가요.','Illustration']
 if(/배달|음식\s*주문|주문|포장|장바구니|푸드|쇼핑|커머스/.test(t))return ['주문과 배달','map place menu cart track review','매장 탐색부터 메뉴 선택과 장바구니, 주문 진행 상황까지 이어져요.','Diner']
 if(/여행|맛집|지도|카페|관광|커피|산책|장소|길찾기|숙소/.test(t)||p.kind==='cafe')return ['장소 탐색','map place search saved calendar review','위치와 장소 정보를 비교하고, 가고 싶은 곳을 모아 일정에 넣어요.','Boarding Pass']
 if(/운동|건강|루틴|일지|습관|달력|다이어리|기록|일기|러닝|헬스|공부시간|가계부|재정|할 일|일정|체크리스트|플래너/.test(t))return ['생활 기록','calendar routine stats','달력에서 날짜를 정하고 일과를 기록한 뒤 누적 통계를 확인해요.',/운동|러닝|헬스/.test(t)?'Sport':'Diary']
 if(/음악|영상|스트리밍|동영상|오디오|재생|팟캐스트|강의|강좌/.test(t))return ['미디어 감상','search player saved posts article','원하는 콘텐츠를 찾고 재생하고, 다시 볼 항목을 모아 대화를 나눠요.','Modern Dark']
 if(/커뮤니티|게시판|소셜|SNS|글쓰기|블로그|피드|뉴스|댓글|동네/i.test(t))return ['커뮤니티','posts article writer inbox chat','피드를 탐색하고 글과 댓글을 남긴 뒤 개인 대화로 이어져요.','Newsprint']
 if(/채팅|대화|메신저|DM|친구|소개팅/i.test(t))return ['메신저','inbox chat search saved','대화 목록에서 상대를 찾고 메시지를 주고받아요.','City Pop']
 if(/예약|방문|신청/.test(t))return ['일정 예약','search schedule home ticket records','선택할 수 있는 시간을 먼저 보고 신청 내용을 다시 확인해요.','Minimal']
 return ['탐색과 저장','search home saved','정보를 찾고 자세히 살펴본 뒤 필요한 항목을 저장하는 기본 구성으로 시작해요.','Minimal']
}
const opt:[RegExp,string][]=[
 [/채팅|메시지|메신저|대화/,'inbox chat'],[/지도|현재 위치/,'map place'],[/후기|리뷰|별점/,'review'],[/커뮤니티|게시판|댓글/,'posts article writer'],[/달력|캘린더/,'calendar'],[/통계|차트/,'stats'],[/찜|저장|즐겨찾기/,'saved'],[/검색/,'search'],[/결제/,'checkout'],[/장바구니/,'cart'],[/재생|강의/,'player'],[/채팅방/,'chat'],[/판매글/,'sell'],[/공지|알림/,'alerts']]
export function suggestFlow(p:Project){
 const text=p.idea+' '+(p.notes||'')
 const [title,core,why,theme]=recipe(p,text)
 const explicit=(s:string)=>new RegExp('(?:'+s+')\\s*(?:을|를|은|는|도)?\\s*(?:없이|없고|빼|제외|생략|불필요|하지 않|필요 없)').test(text)
 const start=[!explicit('스플래시|첫 화면')?'splash':'',!explicit('온보딩|앱 소개')?'onboard':'',noAuth(text)?'':'login','feed']
 const extras=opt.filter(([re])=>re.test(text)).map(x=>x[1]).join(' ').split(' ')
 const ban=[['inbox chat','채팅|대화'],['saved','찜|저장'],['alerts','알림'],['review','후기|리뷰'],['my','마이페이지|MY'],['settings','설정'],['search','검색'],['checkout','결제'],['sell','판매글'],['cart','장바구니']].filter(([,word])=>explicit(word)).flatMap(([a])=>a.split(' '))
 const all=[...start,...core.split(' '),...extras,'alerts','my','settings']
 const order=[...new Set(all.filter(k=>k&&!ban.includes(k)).map(hex))].filter(id=>getScene(id)||p.screens.some(s=>s.id===id))
 return {order,title,why,theme}
}
export function ordered(p:Project){
 const byId=new Map(p.screens.map(s=>[s.id,s]))
 const active=[...new Set(p.journey)].map(id=>byId.get(id)).filter((s):s is Screen=>!!s)
 return active.length?active:p.screens
}
export function changeOrder(p:Project,ids:string[]){
 const byId=new Map(p.screens.map(s=>[s.id,s]))
 const order=[...new Set(ids)].filter(id=>byId.has(id))
 const positions=new Map(order.map((id,i)=>[id,i]))
 const screens=p.screens.map(s=>{
  const i=positions.get(s.id)
  if(i===undefined)return s
  let cursor=i+1
  while(cursor<order.length&&!s.roles.every(r=>byId.get(order[cursor])!.roles.includes(r)))cursor++
  const next=order[cursor]
  return {...s,elements:s.elements.map(e=>{
   if(e.locked||e.action!=='navigate'||p.routeSettings?.external.includes(e.id))return e
   const linked=e.tag==='journey-next'||/app-(splash-start|onboard-start|onboard-top|login-start|login-guest|feed-feature)$/.test(e.type)
   if(!linked||!next||e.tag==='custom-route')return e
   return {...e,target:next,tag:'journey-next'}
  })}
 })
 return {...p,journey:order,screens,journeyName:p.journeyName||suggestFlow(p).title}
}
// Keep the user's relative order, including screens with no template. Insert
// missing suggestions beside a known neighbour without moving existing pages.
export function proposedOrder(p:Project,suggestions=suggestFlow(p).order){
 if(!p.journey?.length)return suggestions
 const ids=ordered(p).map(s=>s.id)
 for(const [index,id] of suggestions.entries()){
  if(ids.includes(id))continue
  const before=suggestions.slice(index+1).find(k=>ids.includes(k))
  const after=suggestions[index-1]
  const at=after&&ids.includes(after)?ids.indexOf(after)+1:before?ids.indexOf(before):ids.length
  ids.splice(at,0,id)
 }
 return ids
}
export function generateFlow(p:Project,theme?:string){
 const {order:suggestions,title,theme:auto}=suggestFlow(p)
 const order=proposedOrder(p,suggestions.filter(id=>!p.planning?.inactive?.includes(id)))
 const source=theme?setLook(p,theme==='Minimal'&&!/미니멀|깔끔|심플|간결/.test(p.idea)?auto:theme):p
 const screens=source.screens.slice()
 for(const id of order){
  const spec=getScene(id)
  if(!spec||screens.some(s=>s.id===id))continue
  const screen=screenFor(source,spec.key,suggestScene(source,spec.key))
  screens.push(screen)
 }
 const tasks=order.slice(order.indexOf('app-feed')+1).filter(id=>!['app-alerts','app-my','app-settings'].includes(id)).map(id=>screens.find(s=>s.id===id)!.name)
 const plan=!p.journey&&!p.history.length&&(p.kind==='other'||p.kind==='cafe')&&tasks.length?{...source.plan,features:tasks.slice(0,6),flow:tasks}:source.plan
 const fixed=changeOrder({...source,plan,journeyName:title,screens},order)
 return {...fixed,selectedScreen:p.selectedScreen||(p.kind==='other'||p.kind==='cafe'?order[order.indexOf('app-feed')+1]||'app-feed':'home')}
}
export function insertPage(p:Project,screen:Screen,at:number){
 const ids=ordered(p).map(s=>s.id).filter(id=>id!==screen.id)
 ids.splice(Math.min(at,ids.length),0,screen.id)
 const screens=p.screens.some(s=>s.id===screen.id)?p.screens.map(s=>s.id===screen.id?screen:s):[...p.screens,screen]
 return {...changeOrder({...p,screens},ids),selectedScreen:screen.id}
}
export function blankPage(p:Project,label:string,at:number){
 const id=uid(),list=ordered(p),neighbor=list[at-1]??list[at]??p.screens[0]
 const roles=neighbor.roles.slice()
 const accessible=list.filter(s=>roles.every(r=>s.roles.includes(r)))
 const next=list.slice(at).find(s=>roles.every(r=>s.roles.includes(r)))??accessible.find(s=>s.id==='app-feed'||s.id.endsWith('-home'))??accessible[0]
 const elements=[element(uid(),'title',label),element(uid(),'button','다음','navigate',next.id,'journey-next')]
 const settings=p.routeSettings
 const base=settings?.auth.includes(neighbor.id)?{...p,routeSettings:{...settings,auth:[...settings.auth,id]}}:p
 return insertPage(base,{id,name:label,roles,elements},at)
}

export function removalPlan(p:Project,id:string){
 const list=ordered(p), index=list.findIndex(s=>s.id===id)
 const affected=list.filter(s=>s.id!==id).flatMap(s=>s.elements
  .filter(e=>e.action==='navigate'&&e.target===id&&!p.routeSettings?.external.includes(e.id))
  .map(element=>({screen:s,element})))
 const candidates=list.filter(s=>s.id!==id&&affected.every(({screen,element})=>
  element.locked||(s.id!==screen.id&&screen.roles.every(r=>s.roles.includes(r)))))
 const suggested=candidates.find(s=>s.id===list[index+1]?.id)??candidates[0]
 return {affected,candidates,suggested}
}
export function removePage(p:Project,id:string,replacement?:string){
 const list=ordered(p)
 if(list.length<2||!list.some(s=>s.id===id))return p
 const {affected,candidates}=removalPlan(p,id)
 const to=candidates.find(s=>s.id===replacement)
 const next=changeOrder(p,list.filter(s=>s.id!==id).map(s=>s.id))
 // Explicit choices must also survive future reordering. Locked links keep
 // their existing destination, which stays available in the screen library.
 const screens=next.screens.map(s=>{
  const outgoing=affected.filter(a=>a.screen.id===s.id&&!a.element.locked)
  if(!outgoing.length)return s
  return {...s,elements:s.elements.map(e=>{
   const original=outgoing.find(a=>a.element.id===e.id)?.element
   if(!original)return e
   if(!to)return original
   return e.target===to.id?e:{...original,target:to.id,tag:'custom-route'}
  })}
 })
 return {...next,screens,selectedScreen:p.selectedScreen===id?to?.id??next.journey[0]:p.selectedScreen}
}
export function duplicatePage(p:Project,source:Screen){
 const page=structuredClone(source),groups=new Map<string,string>()
 const settings=structuredClone(p.routeSettings)
 page.id=uid()
 let n=1
 do{page.name=source.name+' 복사본'+(n===1?'':' '+n);n++}while(p.screens.some(s=>s.name===page.name))
 for(const e of page.elements){
  const original=e.id
  e.id=uid()
  if(e.target===source.id)e.target=page.id
  if(e.group){
   if(!groups.has(e.group))groups.set(e.group,uid())
   e.group=groups.get(e.group)
  }
  if(settings?.external.includes(original))settings.external.push(e.id)
 }
 if(settings?.auth.includes(source.id))settings.auth.push(page.id)
 if(settings?.ends.includes(source.id))settings.ends.push(page.id)
 return insertPage({...p,routeSettings:settings},page,ordered(p).findIndex(s=>s.id===source.id)+1)
}
