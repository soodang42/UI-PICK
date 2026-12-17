import {useState} from 'react'
import {ArrowDownWideNarrow,Bell,BellRing,CalendarDays,Check,ChevronDown,ChevronLeft,ChevronRight,Clock3,MapPin,PenLine,Star} from 'lucide-react'
import type {Props} from './model'
import {appointment,books,groups,money,salons,services,sizes} from './model'
import {Visual} from './art'

export function Collection({el,state:s,update,v}:Props){
 const kind=el.type.split('-')[1]
 const [sorted,sort]=useState(false)
 const selected=kind==='salon'?s.salon:kind==='market'?s.product:kind==='groups'?s.group:s.service
 const titles:Record<string,string[]>={salon:['연남동 근처','가까운 순','평점순'],groups:['모집 중인 모임','추천순','요일순'],market:['교내 중고책','최근 등록순','낮은 가격순']}
 const entries=kind==='salon'?salons.map((x,i)=>({i,name:x.name,about:x.where+' · '+x.km,tag:x.tag,stat:x.score,sort:-Number(x.score),cover:i})):
  kind==='market'?[...books,...s.listing?[s.listing]:[]].map((x,i)=>({i,name:x.name,about:(i===4?'내 판매글':'상태 '+x.condition)+' · '+x.area,tag:x.condition,stat:money(x.price),sort:x.price,cover:x.cover})):
  kind==='groups'?groups.map((x,i)=>({i,name:x.name,about:'매주 '+x.day+' · '+x.time,tag:x.tag,stat:x.where,sort:'월화수목금토일'.indexOf(x.day),cover:i})):
  services.map((x,i)=>({i,name:x.name,about:(x.duration+15*s.size)+'분 · '+x.tag,tag:x.tag,stat:money(x.price+s.size*8000),sort:x.price,cover:i}))
 if(sorted)entries.sort((a,b)=>a.sort-b.sort)
 else if(kind==='market'&&s.listing)entries.unshift(entries.pop()!)
 if(v===1){
  const idx=entries.findIndex(x=>x.i===selected)
  if(idx>0)entries.unshift(entries.splice(idx,1)[0])
 }
 function pick(i:number){
  if(kind==='market')update({product:i,points:false})
  else if(kind==='services')update({service:i})
  else if(kind==='salon')update({salon:i})
  else if(i!==s.group)update({group:i,member:0,selectedSession:0})
 }
 return <>
  <div className="bx-tools">
   {kind==='services'?<>
    <b><MapPin size={14}/>{salons[s.salon].name}</b>
    <button onClick={()=>update({size:(s.size+1)%3})}>{sizes[s.size]} <ChevronDown size={14}/></button>
   </>:<>
    <b>{kind==='salon'&&<MapPin size={14}/>}{titles[kind][0]} <em>{entries.length}</em></b>
    <button onClick={()=>sort(!sorted)}><ArrowDownWideNarrow size={14}/>{titles[kind][sorted?2:1]}</button>
   </>}
  </div>
  <div className="bx-items">
   {entries.map(({i,name,about,stat,tag,cover})=><button key={i} aria-pressed={selected===i} className="bx-item" onClick={()=>pick(i)}>
    <Visual kind={kind} i={i} cover={cover}/>
    <span className="bx-item-info">
     <small>{tag}</small>
     <b>{name}</b>
     <span>{about}</span>
     <strong>{kind==='salon'&&<Star size={13} fill="#ffb225" color="#ffb225"/>}{stat}</strong>
    </span>
    <i className="bx-check"><Check size={12} strokeWidth={3}/></i>
   </button>)}
  </div>
 </>
}

const weekdays=['일','월','화','수','목','금','토']
const dateText=(d:Date)=>(d.getMonth()+1)+'월 '+d.getDate()+'일'
const dateOf=(input:string)=>{
 const [month,day]=input.match(/\d+/g)?.map(Number)??[12,18]
 return new Date(month<6?2027:2026,month-1,day||18)
}
const shifted=(d:Date,n:number)=>new Date(d.getFullYear(),d.getMonth(),d.getDate()+n)
const times=['10:30','14:00','16:30']
function visit(p:Props['p'],state:Props['state']){
 if(p.kind==='pet'||p.screens.some(s=>s.id==='app-services'))return {...appointment(state),image:<Visual kind="services" i={state.service}/>}
 return {salon:{name:p.name},service:{name:/상담/.test(p.idea)?'방문 상담':'방문 예약'},duration:30,price:'별도 안내',
  image:<span className="bx-art bx-appointment"><CalendarDays size={32} strokeWidth={1.6}/></span>}
}
export function Schedule({state,update,book,p,v}:Props){
 const booking=p.booking||state.booking
 const d=dateOf(booking.date)
 const first=v===2?new Date(d.getFullYear(),d.getMonth(),1):shifted(d,-d.getDay())
 const days=Array.from({length:v===2?new Date(d.getFullYear(),d.getMonth()+1,0).getDate():7},(_,i)=>shifted(first,i))
 const {salon,service,duration,image}=visit(p,state)
 function select(date:string,time:string){
  const next={date,time}
  update({booking:next});book?.(next)
 }
 function page(by:number){
  const moved=v===2?new Date(d.getFullYear(),d.getMonth()+by,1):shifted(d,by*7)
  if(v===2)moved.setDate(Math.min(d.getDate(),new Date(moved.getFullYear(),moved.getMonth()+1,0).getDate()))
  select(dateText(moved),booking.time)
 }
 return <>
  {v!==2&&<div className="bx-context">{image}<span><b>{service.name}</b><small>{salon.name} · {duration}분</small></span></div>}
  <div className="bx-month">
   <button aria-label={v===2?'이전 달':'이전 주'} onClick={()=>page(-1)}><ChevronLeft size={16}/></button>
   <b>{d.getFullYear()}년 {d.getMonth()+1}월</b>
   <button aria-label={v===2?'다음 달':'다음 주'} onClick={()=>page(1)}><ChevronRight size={16}/></button>
  </div>
  <div className="bx-calendar">
   {weekdays.map(w=><small key={w}>{w}</small>)}
   {days.map((day,i)=><button key={dateText(day)} aria-label={dateText(day)} aria-pressed={dateText(day)===dateText(d)} style={{gridColumnStart:i===0?day.getDay()+1:undefined}} onClick={()=>select(dateText(day),booking.time)}>{day.getDate()}</button>)}
  </div>
  <div className="bx-block-label"><b>방문 시간</b><small>{duration}분 소요</small></div>
  <div className="bx-choices bx-times">
   {times.map(t=><button aria-pressed={t===booking.time} key={t} onClick={()=>select(booking.date,t)}>{t}</button>)}
  </div>
  {v!==2&&<div className="bx-visit"><CalendarDays size={18}/><b>{booking.date} ({weekdays[d.getDay()]})</b><span>{booking.time}</span></div>}
 </>
}
export function Ticket({state,p,go,update,v}:Props){
 const {salon,service,duration,price,image}=visit(p,state)
 const {date,time}=p.booking||state.booking
 const Notify=state.reminder?BellRing:Bell
 return <>
  <div className="bx-ticket-card">
   <div className="bx-ticket-top">
    <span><small>방문 일정 · 시연용</small><b>{date}</b><strong>{time}</strong></span>
    {image}
   </div>
   <div className="bx-ticket-line"/>
   <div className="bx-facts">
    <span><MapPin size={15}/>{salon.name}</span>
    <span><Clock3 size={15}/>{service.name} · {duration}분</span>
    <span>예상 비용 <b>{price}</b></span>
   </div>
   {v===0&&<div className="bx-barcode" aria-hidden="true"/>}
  </div>
  <div className="bx-pair">
   <button onClick={()=>go('app-schedule')}><PenLine size={15}/>일정 변경</button>
   <button aria-pressed={state.reminder} onClick={()=>update({reminder:!state.reminder})}><Notify size={15}/>{state.reminder?'알림 켜짐':'방문 알림'}</button>
  </div>
 </>
}
