import {useState} from 'react'
import {ChevronLeft,ChevronRight,Check,Droplet,BookOpen,Footprints,NotebookPen} from 'lucide-react'
import {Panorama} from './Graphics'
import {tasks,dayKey,dateLabel,addDays,toggle} from './state'
import type {Story} from './state'
type Props=Story&{v:number;title:string;kind:string}
const icons=[Droplet,BookOpen,Footprints,NotebookPen]
const weekdays=Array.from('일월화수목금토')
function Ring({value}:{value:number}){
  return <div className="mo-ring" style={{background:'conic-gradient(var(--p-accent) '+value+'%,var(--mo-line) 0)'}}><b>{value}%</b></div>
}
export function Habits({kind,title,v,s,set}:Props){
  const [filter,choose]=useState(-1)
  const d=s.date,key=dayKey(d),checked=s.checks[key]||[],percent=checked.length*25
  const heading=<strong className="mo-title">{title}</strong>
  const titleBar=<div className="mo-line">{heading}<small>{dateLabel(d)} · {weekdays[d.getDay()]}요일</small></div>
  if(kind==='calendar'){
    const y=d.getFullYear(),m=d.getMonth(),offset=new Date(y,m,1).getDay(),size=new Date(y,m+1,0).getDate()
    const move=(n:number)=>set({date:v===2?addDays(d,n*7):new Date(y,m+n,1)})
    const dates=Array.from({length:v===2?7:size},(_,i)=>v===2?addDays(d,i-d.getDay()):new Date(y,m,i+1))
    return <>{v===1&&<Panorama i={m%3}/>}<div className="mo-period"><button aria-label="이전 기간" onClick={()=>move(-1)}><ChevronLeft size={17}/></button>
      <b>{y}년 {m+1}월</b><button aria-label="다음 기간" onClick={()=>move(1)}><ChevronRight size={17}/></button></div>
      <div className="mo-days">{weekdays.map(w=><small key={w}>{w}</small>)}
        {dates.map((day,i)=><button key={dayKey(day)} aria-label={dateLabel(day)} aria-pressed={dayKey(day)===key}
          style={i===0&&v!==2?{gridColumnStart:offset+1}:undefined} onClick={()=>set({date:day})}>{day.getDate()}{!!s.checks[dayKey(day)]?.length&&<i/>}</button>)}</div>
      <div className="mo-datecard"><Ring value={percent}/><div>{heading}<small>{dateLabel(d)} · 습관 {checked.length}개 완료</small></div><button onClick={()=>set({date:new Date()})}>오늘</button></div>
      {v===2&&<div className="mo-review">{tasks.map((task,i)=><div className="mo-line" key={task}><span>{task}</span><small>{checked.includes(i)?'완료':'예정'}</small></div>)}</div>}</>
  }
  if(kind==='routine')return <>{titleBar}<div className="mo-goal">
    {v===1?<Panorama i={checked.length===4?0:1}/>:<Ring value={percent}/>}<div><b>{checked.length===4?'목표를 다 이뤘어요!':(4-checked.length)+'개 남았어요'}</b>
      <small>{checked.length} / 4 완료 · {percent}%</small></div></div>
    <div className="mo-tasks">{tasks.map((task,i)=>{
      const Icon=icons[i],done=checked.includes(i)
      return <button key={task} aria-pressed={done} onClick={()=>set({checks:{...s.checks,[key]:toggle(checked,i)}})}>
        <Icon size={20}/><b>{task}</b><span>{done&&<Check size={14}/>}</span></button>
    })}</div></>
  const week=Array.from({length:7},(_,i)=>addDays(d,i-6))
  const values=week.map(day=>{const list=s.checks[dayKey(day)]||[];return filter===-1?list.length:Number(list.includes(filter))})
  const sum=values.reduce((a,b)=>a+b,0),max=filter===-1?4:1
  const score=Math.round(100*sum/(7*max))
  const filters=<div className="mo-filters">{['전체','물','독서','산책','일기'].map((name,i)=>
    <button key={name} aria-pressed={i===filter+1} onClick={()=>choose(i-1)}>{name}</button>)}</div>
  const summary=<div className="mo-goal"><Ring value={score}/><div><small>{dateLabel(week[0])} – {dateLabel(d)}</small><b>{sum}회 실천했어요</b>
    <small>{filter===-1?'전체 습관':tasks[filter]} · 주간 달성률</small></div></div>
  const chart=<div className="mo-chart">{values.map((n,i)=><div key={i}><b>{n}</b><span style={{height:(n/max*104+5)+'px'}}/><small>{weekdays[week[i].getDay()]}</small></div>)}</div>
  return <>{titleBar}{v!==1&&summary}{v===1&&<Panorama i={2}/>}{filters}{chart}{v===1&&summary}</>
}
