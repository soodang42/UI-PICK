import {useEffect,useState} from 'react'
import type {ReactNode} from 'react'
import {CalendarDays,Check,ChevronDown,ChevronLeft,ChevronRight,ChevronUp,Clock3} from 'lucide-react'
import './schedule.css'
type Booking={date:string;time:string}
type Props={id:string;title:ReactNode;compact?:boolean;booking?:Booking;onBooking?:(next:Booking)=>void}
const days=['일','월','화','수','목','금','토']
const times=['10:30','11:30','14:00','15:30','16:30','18:00']
const available=times.filter(t=>t!=='11:30')
const more=(date:Date,n:number)=>new Date(date.getFullYear(),date.getMonth(),date.getDate()+n)
const name=(day:Date)=>(day.getMonth()+1)+'월 '+day.getDate()+'일'
function parse(text:string) {
  const parts=text.match(/(\d+)월\s*(\d+)일/)
  const month=parts?+parts[1]:12
  return new Date(month<7?2027:2026,month-1,parts?+parts[2]:18)
}
const pad=(n:number)=>('0'+n).slice(-2)
const initial={date:'12월 18일',time:'14:00'}

export function Schedule({id,title,booking,onBooking}:Props) {
  const [local,setLocal]=useState<Booking>(booking??initial)
  const current=booking&&onBooking?booking:local
  const selected=parse(current.date)
  const [cursor,jump]=useState(()=>parse(current.date))
  const [step,goto]=useState(0)
  const [end,setEnd]=useState<Date|null>(()=>more(selected,2))
  const [dateInput,setDateInput]=useState('')
  const [timeInput,setTimeInput]=useState('')
  const [error,setError]=useState('')
  const [saved,setSaved]=useState(false)
  const monthly=id==='month'||id==='period'
  const range=id==='period'
  const wizard=id==='wizard'
  const patch=(value:Partial<Booking>)=>{
    const result={...current,...value}
    setLocal(result)
    onBooking?.(result)
  }
  useEffect(()=>{
    const date=parse(current.date)
    jump(date)
    setDateInput(pad(date.getMonth()+1)+'/'+pad(date.getDate()))
    if(range&&end&&end<date)setEnd(null)
  },[current.date])
  useEffect(()=>{setTimeInput(current.time)},[current.time])
  const weekStart=more(cursor,-((cursor.getDay()+6)%7))
  const week=Array.from({length:7},(_,i)=>more(weekStart,i))
  const choose=(date:Date)=>{
    if(range&&!end&&date>=selected){setEnd(date);return}
    if(range)setEnd(null)
    patch({date:name(date)})
  }
  const arrow=(n:number)=>monthly?jump(new Date(cursor.getFullYear(),cursor.getMonth()+n,1)):jump(more(cursor,7*n))
  const nav=(label:ReactNode)=><div className="vs-nav">{label}
    <button aria-label={monthly?'지난달':'지난 주'} type="button" onClick={()=>arrow(-1)}><ChevronLeft size={15}/></button>
    <span aria-live="polite">{cursor.getMonth()+1}월</span>
    <button aria-label={monthly?'다음 달':'다음 주'} type="button" onClick={()=>arrow(1)}><ChevronRight size={15}/></button>
  </div>
  const strip=<div className="vx-schedule">
    {nav(wizard?<b>날짜 선택</b>:title)}
    <div>{week.map((date,i)=><button key={i} type="button" aria-pressed={current.date===name(date)} onClick={()=>choose(date)}
      aria-label={name(date)+' '+days[date.getDay()]+'요일'}>
      <small>{days[date.getDay()]}</small><b>{date.getDate()}</b>
    </button>)}</div>
  </div>
  const slots=<div className="vx-chooser">
    <div>{wizard?<b>시간 선택</b>:title}<Clock3 size={15}/></div>
    <div className="vx-options">{times.map(slot=>
      <button key={slot} type="button" disabled={!available.includes(slot)} aria-pressed={current.time===slot} aria-label={slot+(available.includes(slot)?'':' 마감')} onClick={()=>patch({time:slot})}>{slot}</button>)}</div>
  </div>
  if(id==='dates'||id==='slots')return <div className="vx-surface vs-shell">{id==='dates'?strip:slots}</div>
  if(monthly){
    const first=new Date(cursor.getFullYear(),cursor.getMonth(),1)
    const total=new Date(cursor.getFullYear(),cursor.getMonth()+1,0).getDate()
    return <div className="vx-surface vs-shell">
      {nav(title)}
      <div className="vs-calendar">
        {days.map(day=><small key={day}>{day}</small>)}
        {Array.from({length:first.getDay()},(_,i)=><i key={'pad'+i}/>)}
        {Array.from({length:total},(_,i)=>{
          const date=more(first,i)
          const active=name(date)===current.date||range&&end?.getTime()===date.getTime()
          return <button type="button" key={i} aria-pressed={active} onClick={()=>choose(date)} aria-label={name(date)+' '+days[date.getDay()]+'요일'}
            data-between={range&&end&&date>selected&&date<end||undefined}>{i+1}</button>
        })}
      </div>
      {range&&<div className="vs-summary"><CalendarDays size={14}/>{current.date} ~ {end?name(end):'종료일 선택'}</div>}
    </div>
  }
  if(id==='week')return <div className="vx-surface vs-shell">
    {nav(title)}
    <div className="vs-plan">
      <i/>{week.map(date=><small key={name(date)}>{days[date.getDay()]}<b>{date.getDate()}</b></small>)}
      {times.map(time=><div key={time}>
        <b>{time}</b>
        {week.map(date=><button key={name(date)} type="button" aria-label={name(date)+' '+time}
          aria-pressed={name(date)===current.date&&time===current.time}
          disabled={!available.includes(time)}
          onClick={()=>patch({date:name(date),time})}>{time===current.time&&name(date)===current.date?<Check size={12}/>:null}</button>)}
      </div>)}
    </div>
    <div className="vs-summary" aria-live="polite">{current.date} · {current.time}<span>빗금은 마감</span></div>
  </div>
  if(wizard)return <div className="vx-surface vs-shell">
    <div className="vs-nav">{title}<small>{step+1} / 3</small></div>
    <div className="vs-rail">{[0,1,2].map(i=><span key={i} data-check={i<=step||undefined}/>)}</div>
    {step===0?strip:step===1?slots:<div className="vs-review"><CalendarDays size={20}/><b>{current.date}</b><span>{current.time}</span></div>}
    <div className="vs-buttons">
      {step>0&&<button type="button" onClick={()=>goto(step-1)}>이전</button>}
      <button type="button" onClick={()=>goto((step+1)%3)}>{step===0?'시간 고르기':step===1?'선택 확인':'다시 고르기'} <ChevronRight size={14}/></button>
    </div>
  </div>
  if(id==='wheel'){
    const at=Math.max(available.indexOf(current.time),0)
    const move=(n:number)=>patch({time:available[(at+n+available.length)%available.length]})
    return <div className="vx-surface vs-shell vs-wheel">
      <div>{title}<small>{current.date}</small></div>
      <div onKeyDown={e=>{if(['ArrowUp','ArrowDown'].includes(e.key)){e.preventDefault();move(e.key==='ArrowDown'?1:-1)}}}
        onWheel={e=>{if(Math.abs(e.deltaY)>6)move(e.deltaY>0?1:-1)}}>
        <button type="button" aria-label="이전 시간" onClick={()=>move(-1)}><ChevronUp size={14}/>{available[(at+available.length-1)%available.length]}</button>
        <b aria-live="polite" key={current.time}>{current.time}</b>
        <button type="button" aria-label="다음 시간" onClick={()=>move(1)}><ChevronDown size={14}/>{available[(at+1)%available.length]}</button>
      </div>
    </div>
  }
  function submit(){
    const match=dateInput.match(/^(\d{1,2})[\/.\-](\d{1,2})$/)
    const date=match?parse(match[1]+'월 '+match[2]+'일'):null
    if(!date||!match||date.getMonth()+1!==+match[1]||date.getDate()!==+match[2])return setError('날짜를 12/18처럼 입력하세요.')
    if(!available.includes(timeInput))return setError('가능한 시간은 '+available.join(', ')+'입니다.')
    patch({date:name(date),time:timeInput})
    setError('')
    setSaved(true)
  }
  return <div className="vx-surface vs-shell">
    <div className="vs-nav">{title}<CalendarDays size={16}/></div>
    <div className="vs-manual" onKeyDown={e=>{if(e.key==='Enter')submit()}}>
      <label>월/일<input maxLength={5} aria-label="월과 일" value={dateInput} onChange={e=>{setSaved(false);setDateInput(e.target.value)}}/></label>
      <label>시:분<input maxLength={5} aria-label="시와 분" value={timeInput} onChange={e=>{setSaved(false);setTimeInput(e.target.value)}}/></label>
      <button type="button" onClick={submit}>{saved?<Check size={15}/>:'적용'}</button>
    </div>
    {error&&<small role="alert" className="vs-error">{error}</small>}
  </div>
}
