import {BellRing,CalendarDays,Check,ChevronRight,Clock,MapPin,RotateCcw,UserRoundCheck} from 'lucide-react'
import type {Props} from './model'
import {aims,groups,levels,members,profiles} from './model'
import {Avatar,Visual} from './art'

export function Join({state,update}:Props){
 const g=groups[state.group]
 return <div className="bx-form bx-join-form">
  <div className="bx-context">
   <Visual kind="groups" i={state.group}/>
   <span><b>{g.name}</b><small>매주 {g.day}요일 · {g.time}</small></span>
  </div>
  <div className="bx-profile">
   <Avatar i={state.profile+4}/>
   <span><small>시연용 프로필</small><b>{profiles[state.profile]}</b></span>
   <button onClick={()=>update({profile:(state.profile+1)%profiles.length})}><RotateCcw size={13}/>변경</button>
  </div>
  <div className="bx-level">
   <b>현재 수준</b>
   <div className="bx-choices">
    {levels.map((l,i)=><button key={i} aria-pressed={state.level===i} onClick={()=>update({level:i})}>{l}</button>)}
   </div>
  </div>
  <div className="bx-level">
   <b>참여 목표</b>
   <div className="bx-choices">
    {aims.map((a,i)=><button key={i} aria-pressed={state.aim===i} onClick={()=>update({aim:i})}>{a}</button>)}
   </div>
  </div>
  <div className="bx-note"><UserRoundCheck size={17}/><span>“{profiles[state.profile]}입니다. {g.tag} {levels[state.level]} 단계에서 {aims[state.aim]}에 도전해요.”</span></div>
 </div>
}
export function Members({state,update}:Props){
 const people=state.joined===state.group?[...members,{name:profiles[state.profile],tag:'신청자',note:aims[state.aim]+'에 도전해요. ('+levels[state.level]+')'}]:members
 const selected=people[state.member]||people[0]
 const current=people.indexOf(selected)
 const face=(i:number)=>i===4?4+state.profile:i
 return <>
  <div className="bx-member-card">
   <Avatar i={face(current)}/>
   <span><small>{groups[state.group].name}</small><b>{selected.name} <em>{selected.tag}</em></b><span>{selected.note}</span></span>
  </div>
  <div className="bx-block-label"><b>함께하는 사람들</b><small>{people.length}명</small></div>
  <div className="bx-people">
   {people.map(({name,tag},i)=><button key={name} onClick={()=>update({member:i})} aria-pressed={i===current}>
    <Avatar i={face(i)}/><b>{name}</b><small>{tag}</small>{i===current?<Check size={15}/>:<ChevronRight size={15}/>}
   </button>)}
  </div>
 </>
}
export function Timetable({state,update,v}:Props){
 const group=groups[state.group],active=state.selectedSession
 const days=group.topic.map((topic,i)=>{
  const date=new Date(2026,11,group.start+i*7)
  return {topic,month:date.getMonth()+1,day:date.getDate(),key:state.group+'-'+i}
 })
 const current=days[active],picked=state.attending.includes(current.key)
 function toggle(){
  update({attending:picked?state.attending.filter(key=>key!==current.key):[...state.attending,current.key]})
 }
 return <>
  <div className="bx-session">
   <div><small><CalendarDays size={13}/>{group.name}</small><b>{current.month}월 {current.day}일 ({group.day})</b><span><Clock size={13}/>{group.time}<MapPin size={13}/>{group.where}</span></div>
   <Visual kind="groups" i={state.group}/>
  </div>
  <div className="bx-weeks">
   {days.map(({day,month,topic,key},i)=><button key={key} aria-pressed={i===active} onClick={()=>update({selectedSession:i})}>
    <span>{month}/{day}</span><i/><b>{topic}</b>{state.attending.includes(key)&&<Check size={15}/>}
   </button>)}
  </div>
  <button className="bx-attend" onClick={toggle} aria-pressed={picked}>
   {picked?<Check size={16}/>:<BellRing size={16}/>}
   {v===1?current.topic:current.month+'월 '+current.day+'일'} {picked?'참석 예정':'참석 표시'}
  </button>
 </>
}
