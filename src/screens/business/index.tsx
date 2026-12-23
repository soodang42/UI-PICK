import type {CSSProperties} from 'react'
import {ArrowRight,CalendarDays,CalendarRange,Check,ChevronLeft,ClipboardPenLine,Handshake,House,PackagePlus,ReceiptText,Scissors,ShoppingBag,Store,TicketCheck,UserRoundPlus,UsersRound,BookOpen} from 'lucide-react'
import type {BlockProps} from '../shared'
import type {El,Project} from '../../types'
import {uid} from '../../data'
import {appointment,groups,money,order,salons,useDemo} from './model'
import type {Props} from './model'
import {Collection,Schedule,Ticket} from './booking'
import {Sell,Delivery,Checkout} from './market'
import {Join,Members,Timetable} from './study'
import './business.css'
export {businessSelection} from './model'

export const businessScenes=[
 {key:'salon',label:'매장 선택',group:'예약',icon:Store,desc:'거리와 평점을 보고 방문할 미용실을 골라요.',variants:['가까운 순','매장 쇼케이스','상점 그리드']},
 {key:'services',label:'서비스 선택',group:'예약',icon:Scissors,desc:'반려견 크기에 따른 서비스 가격과 소요 시간을 비교해요.',variants:['메뉴판','추천 관리','케어 카드']},
 {key:'schedule',label:'방문 일정',group:'예약',icon:CalendarDays,desc:'날짜와 시간을 고르면 상세 화면과 예약증에 함께 반영돼요.',variants:['주간 선택','날짜 포스터','월간 달력']},
 {key:'ticket',label:'예약증',group:'예약',icon:TicketCheck,desc:'선택한 매장과 서비스, 방문 시간을 확인하고 알림을 설정해요.',variants:['모바일 티켓','방문 카드','일정 요약']},
 {key:'market',label:'상품 목록',group:'중고거래',icon:ShoppingBag,desc:'중고 전공책의 상태와 가격을 살펴보고 거래할 책을 선택해요.',variants:['중고 장터','이달의 책','표지 그리드']},
 {key:'sell',label:'판매글 쓰기',group:'중고거래',icon:PackagePlus,desc:'가상 상품의 표지, 제목과 가격을 편집하고 목록에 올려 봐요.',variants:['간편 등록','표지 포스터','상품 편집']},
 {key:'delivery',label:'거래 방법',group:'중고거래',icon:Handshake,desc:'직거래 장소를 고르거나 배송이 가능한 경우 택배로 전환해요.',variants:['수령 방식','약속 지도','거래 카드']},
 {key:'checkout',label:'주문 확인',group:'중고거래',icon:ReceiptText,desc:'배송비와 예시 포인트를 반영해 금액을 확인해요. 실제 결제는 없어요.',variants:['주문 명세','상품 중심','금액 요약']},
 {key:'groups',label:'모임 탐색',group:'스터디',icon:BookOpen,desc:'요일과 관심 분야를 살펴보고 참여할 스터디를 찾아요.',variants:['모집 목록','추천 스터디','주제 카드']},
 {key:'join',label:'가입 신청',group:'스터디',icon:ClipboardPenLine,desc:'예시 프로필을 고르고 활동 목표와 현재 수준을 알려 주세요.',variants:['간단 양식','프로필 소개','목표 카드']},
 {key:'members',label:'참여 멤버',group:'스터디',icon:UsersRound,desc:'역할별 멤버를 살펴보고 각자의 짧은 소개를 읽어 보세요.',variants:['멤버 목록','프로필 표지','멤버 그리드']},
 {key:'timetable',label:'모임 일정',group:'스터디',icon:CalendarRange,desc:'회차별 주제와 시간을 확인하고 참가할 날을 표시해요.',variants:['타임라인','다음 모임','월간 보드']}
]
const paths:Record<string,[string,string,string]>={
 salon:['app-feed','서비스 선택','app-services'],
 services:['app-salon','방문 일정 선택','app-schedule'],
 schedule:['app-services','예약 상세 보기','home'],
 ticket:['home','예약 내역 보기','records'],
 market:['app-feed','상품 상세 보기','home'],
 sell:['app-market','판매글 등록하기','app-market'],
 delivery:['app-chat','주문 확인하기','app-checkout'],
 checkout:['app-delivery','거래 내역 보기','records'],
 groups:['app-feed','모집 상세 보기','home'],
 join:['home','신청하고 멤버 보기','app-members'],
 members:['app-join','모임 일정 보기','app-timetable'],
 timetable:['app-members','참여 내역 보기','records']
}
export function businessBlocks(_p:Project,kind:string,v:number):El[]{
 const scene=businessScenes.find(s=>s.key===kind)
 if(!scene)return []
 const [,label,target]=paths[kind]
 const variant=String(v)
 return [
  {id:uid(),type:'app-'+kind+'-body',label:scene.label,variant,action:'demo'},
  {id:uid(),type:'app-'+kind+'-cta',label,variant,action:'navigate',target}
 ]
}
function Continue({el,go,state,update,info,p}:Props){
 const kind=el.type.split('-')[1],{price}=appointment(state),booking=p.booking||state.booking
 const {product,total}=order(p,state)
 const tags:Record<string,string>={
  salon:salons[state.salon].name,services:price,schedule:booking.time,
  market:money(product.price),delivery:money(total),groups:'매주 '+groups[state.group].day+'요일'
 }
 const submit=()=>{
  if(kind==='sell'){
   const draft=state.draft
   if(!draft.name.trim()||!draft.price){info('책 제목과 판매 가격을 확인해 주세요.');return}
   update({listing:{...draft,name:draft.name.trim()},product:4,points:false})
   info('시연용 판매글을 등록했어요.')
  }
  if(kind==='join'){
   update({joined:state.group,member:4})
   info('시연용 신청서를 작성했어요.')
  }
  go(el.target||paths[kind][2])
 }
 const Icon=kind==='join'?UserRoundPlus:kind==='sell'?Check:ArrowRight
 return <button className="bx-next" onClick={submit}>{tags[kind]&&<small>{tags[kind]}</small>}<b data-edit-label="label">{el.label}</b><Icon size={17}/></button>
}
const screens:Record<string,(props:Props)=>React.ReactNode>={
 salon:Collection,services:Collection,schedule:Schedule,ticket:Ticket,
 market:Collection,sell:Sell,delivery:Delivery,checkout:Checkout,
 groups:Collection,join:Join,members:Members,timetable:Timetable
}
export function BusinessBlock(args:BlockProps){
 const {el,p,live,go}=args
 const [,kind,part]=el.type.split('-')
 const v=el.variant==='1'?1:el.variant==='2'?2:0
 const props={...args,...useDemo(p,live),v}
 const Screen=screens[kind]
 if(!Screen)return null
 const s=el.style||{},cta=part==='cta'
 const style={
  minHeight:s.height,padding:s.pad,fontFamily:s.font,textAlign:s.align,letterSpacing:s.tracking,
  background:cta?undefined:s.bg,borderRadius:s.radius,
  '--bx-size':s.size?s.size+'px':undefined,'--bx-weight':s.weight,
  '--p-r':s.radius!=null?s.radius+'px':undefined,'--p-ink':cta?undefined:s.color,
  '--p-contrast':cta?s.color:undefined,'--p-accent':cta?s.bg:undefined,
  boxShadow:s.shadow?'0 5px 14px #091f3b20':undefined
 } as CSSProperties
 const previous=kind==='schedule'&&!p.screens.some(s=>s.id==='app-services')?'app-search':
  kind==='delivery'&&!p.screens.some(s=>s.id==='app-chat')?'home':paths[kind][0]
 return <div className={'bx bx-'+part+' bx-'+kind} data-v={v} style={style}>
  {cta?<Continue {...props}/>:<>
   <div className="bx-head">
    <button aria-label="이전 화면" onClick={()=>go(previous)}><ChevronLeft size={21}/></button>
    <strong data-edit-label="label">{el.label}</strong>
    {kind==='market'?<button onClick={()=>go('app-sell')} className="bx-sell-link"><PackagePlus size={15}/>판매</button>:
     <button aria-label="앱 홈" onClick={()=>go('app-feed')}><House size={18}/></button>}
   </div>
   <Screen {...props}/>
  </>}
 </div>
}
