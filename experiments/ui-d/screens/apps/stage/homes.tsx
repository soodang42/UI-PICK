import {MyEntry} from '../../account'
import React, {useState} from 'react'
import {ArrowRight, ArrowUpRight, CalendarRange, Check, CheckCheck, ChevronDown, ChevronLeft, ChevronRight, Clock3, Drum, Guitar, History, Inbox, Layers, LibraryBig, ListMusic, Mic2, Music2, Piano, Search, TriangleAlert, Undo2} from 'lucide-react'
import {Floor} from './floor'
import {type Block, clash, clock, collision, dayName, rooms, weekdays, when} from './fixtures'

export type Shared = {day:number;setDay:(d:number)=>void; entries:Block[];pick:(entry:Block,preferred?:number,at?:number)=>void;list:()=>void;log:()=>void;find:()=>void;calendar:()=>void; undo:()=>void; changed:string}
const countWaiting=(entries:Block[])=>entries.filter(x=>!x.confirmed).length
const music=[Guitar,Drum,Music2,Mic2,LibraryBig,Piano]
export function CalendarDaysRow({day,setDay}:{day:number;setDay:(v:number)=>void}){
 return <div className="st-week">{weekdays.map((text,i)=><button key={text} aria-pressed={day===i} onClick={()=>setDay(i)}><small>{text}</small><b>{21+i}</b></button>)}</div>
}
export function Restore({changed,undo}:Pick<Shared,'changed'|'undo'>){
 return changed?<button className="st-rest" onClick={undo}><Check size={15}/>{changed} 일정 확정<b><Undo2 size={15}/>되돌리기</b></button>:null
}
export function Timeline(m:Shared){
 const {day,setDay,entries,pick,calendar,list,log}=m
 const paused=entries.filter(e=>!e.confirmed)
 const pending=paused.find(e=>collision(e,entries))||paused.at(0)
 const hit=pending && collision(pending,entries)
 const first=Math.floor(Math.min(780,...entries.map(b=>b.at))/60)*60
 const last=Math.ceil(Math.max(1080,...entries.map(b=>b.at+b.duration))/60)*60
 const openHours=Array.from({length:Math.ceil((last-first)/60)+1},(_,i)=>first+i*60)
 return <div className="st-home st-time-home">
   <div className="st-top"><button className="st-monthA" onClick={calendar} aria-label="날짜 선택">12월 <ChevronDown size={20}/></button>
     <div className="st-spacer"/><button className="st-icon" aria-label="신청 목록" onClick={list}><ListMusic size={23}/></button><button className="st-icon" data-my-record="" aria-label="변경 기록" onClick={log}><History size={21}/></button><MyEntry/></div>
   <CalendarDaysRow day={day} setDay={setDay}/>
   <button className="st-info" data-qa="start" onClick={()=>pending?pick(pending):list()}>
     <span className="st-info-icon">{hit?<TriangleAlert size={20}/>:<CheckCheck size={20}/>}</span>
     <span><strong>{hit?'시간이 겹치는 신청 '+paused.filter(b=>collision(b,entries)).length+'건':pending?'확인할 신청 '+paused.length+'건':'모든 일정이 정리됐어요'}</strong>
       <small>{hit&&pending?rooms[pending.place]+' · '+pending.name+' / '+hit.name+' · '+clash(hit,pending):'리허설 신청 확인하기'}</small>
     </span><ChevronRight size={20}/></button>
   <div className="st-time-cols"><div><Clock3 size={15}/></div>{rooms.map(v=><span key={v}>{v}</span>)}</div>
   <div className="st-time-grid" style={{minHeight:(openHours.length-1)*65}}>
    {openHours.map((h,i)=><div key={h} className="st-tick" style={{top:100*i/(openHours.length-1)+'%'}}><time>{clock(h).slice(0,2)}<span>시</span></time></div>)}
    {rooms.map((title,i)=><div className="st-room-col" key={title}>
     {entries.filter(b=>b.place===i).map(b=>{
       const conflict=collision(b,entries)
       const Icon=music[Number(b.id.slice(-1))]!
       const collisionMinutes=conflict?Math.max(0,Math.min(conflict.at+conflict.duration,b.at+b.duration)-Math.max(b.at,conflict.at)):0
       return <button className={`st-show st-r-${i} ${conflict?'st-anomaly':!b.confirmed?'st-unset':''}`}
          key={b.id} onClick={()=>pick(b)} style={{top:100*(b.at-first)/(last-first)+'%',height:100*b.duration/(last-first)+'%'}}>
          {conflict?<span className="st-striped" style={{height:Math.max(18,Math.round(100*collisionMinutes/b.duration))+'%'}}><TriangleAlert size={12}/> 겹침</span>:<Icon size={15}/>}
          <b>{b.name}</b><time>{clock(b.at)}–{clock(b.at+b.duration)}</time>
       </button>
     })}
    </div>)}
   </div>
   <Restore {...m}/>
   <div className="st-legend"><span/>확정<span/>대기<span/>겹침</div>
   <nav className="st-dock">
    <button aria-current="page" onClick={calendar}><CalendarRange size={21}/>시간표</button>
    <button onClick={list}><Inbox size={22}/>신청함 {paused.length||''}</button>
    <button onClick={log}><History size={21}/>변경 기록</button>
    <button aria-label="검색" onClick={m.find}><Search size={21}/>검색</button>
   </nav>
 </div>
}
function TicketArt({index}:{index:number}){
 const shapes=Array.from({length:24},(_,i)=><ellipse key={i} cx={85} cy={94} rx={76} ry={25+Math.sin(i*.25)*6} transform={`rotate(${i*5+110+index*20} 85 94)`}/>)
 return <svg className="st-art" width="190" height="188" viewBox="0 0 178 188" aria-hidden fill="none" stroke="#222125" strokeWidth="1.35">
 <g>{shapes}</g><circle cx="85" cy="94" r="5" fill="#222125"/></svg>
}
function QueueTicket({entry,entries,pick}:{entry:Block;entries:Block[];pick:(q:Block)=>void}){
 const overlap=collision(entry,entries)
 const index=Number(entry.id.slice(-1))
 return <button className="st-ticket" data-qa="start" onClick={()=>pick(entry)} aria-label={entry.name+' 신청 상세'}>
   <div className="st-ticket-top">
    <div className="st-ticket-band"><span><i/>{overlap?'조정 필요':entry.confirmed?'확정':'신청 접수'}</span>
    <span>NO. {entry.day+21}0{index+1}</span></div>
    <div className="st-editorial"><span>{entry.genre} · {entry.count}명</span>
    <b>{entry.name}</b><strong>{when(entry)}</strong><p>{rooms[entry.place]}</p></div>
    <TicketArt index={index}/>
   </div>
   <div className="st-ticket-strip"><div className="st-barcode"/><strong>신청 보기</strong><span><ArrowUpRight size={22}/></span></div>
 </button>
}
export function Queue(m:Shared){
 const [view,setView]=useState(false)
 const {entries,pick,day,calendar,log}=m
 const pending=countWaiting(entries)
 const show=entries.filter(e=>e.confirmed===view).sort((a,b)=>Number(!!collision(b,entries))-Number(!!collision(a,entries))||a.at-b.at)
 const featured=show[0]
 return <div className="st-home st-queue">
   <div className="st-top">
    <div className="st-wordmark" aria-label="사운드 체크"><svg width={23} height={25} aria-hidden viewBox="0 0 23 25"><g stroke="currentColor" strokeWidth="3.5" strokeLinecap="round"><path d="M2 9v7m6-13v17m6-13v15m6-17v8"/></g></svg>
    soundcheck</div>
    <button onClick={calendar} className="st-date-dark" aria-label="날짜 선택">{dayName(day).slice(0,-2)}<ChevronDown size={14}/></button>
    <button onClick={log} data-my-record="" aria-label="변경 기록" className="st-icon"><History size={20}/></button><MyEntry/>
   </div>
   <div className="st-tabs">
    <button onClick={()=>setView(false)} aria-pressed={!view}>대기 <sup>{pending}</sup></button>
    <button onClick={()=>setView(true)} aria-pressed={view}>확정 <sup>{entries.length-pending}</sup></button>
    <div className="st-spacer"/>
    <button className="st-all" onClick={m.list}>전체 목록<ChevronRight size={15}/></button>
   </div>
   <Restore {...m}/>
   {featured?<><QueueTicket entries={entries} entry={featured} pick={pick}/>
    <div className="st-next"><b>{view?'확정된 리허설':'다음 신청'}</b><span>{show.length-1}건</span></div>
    {show.slice(1).map(b=><button className="st-track" key={b.id} onClick={()=>pick(b)}>
      <span className="st-track-art"><Track n={Number(b.id.slice(-1))}/></span>
      <span><b>{b.name}</b><small>{rooms[b.place]} · {b.genre}</small></span>
      <span className="st-spacer"/><time>{clock(b.at)}</time><ChevronRight size={17}/>
    </button>)}
   </>:<button className="st-empty" onClick={()=>setView(true)}><CheckCheck/>모든 신청을 처리했어요. 확정 보기</button>}
   <div className="st-audio-footer"><i/> STAGE SERVICE <i/></div>
 </div>
}
function Track({n}:{n:number}){
 const night=n%2===0
 return <svg width={50} height={50} viewBox="0 0 50 50" aria-hidden>
   <rect width={50} height={50} fill={night?'#B8A5FF':'#E1F894'}/>
   <g fill="#252527">{Array.from({length:night?10:16},(_,i)=>night?
    <path key={i} d="M25 25L22 3L29 3Z" transform={`rotate(${i*36} 25 25)`}/>:<rect key={i} x={5+i*2.55} y={22+Math.sin(i*.47)*11} width={1.55} height={9+Math.cos(i*.47)*5}/>)}</g>
 </svg>
}
export function Space(m:Shared){
 const {entries,day,calendar,list,log,pick}=m
 const [room,setRoom]=useState(2)
 const [at,setAt]=useState(900)
 const occupying=rooms.map((_,i)=>entries.find(b=>b.confirmed && b.place===i && b.at<=at && b.at+b.duration>at))
 const current=occupying[room]
 const waiting=entries.filter(x=>!x.confirmed)
 const target=waiting.find(b=>b.at===at && collision(b,entries))||waiting.find(b=>collision(b,entries))||waiting[0]
 const available=rooms.filter((_,i)=>!occupying[i]).length
 const next=entries.filter(b=>b.place===room&&b.at>at&&b.confirmed).sort((a,b)=>a.at-b.at)[0]
 return <div className="st-home st-spaces">
   <div className="st-top"><span className="st-logo"><Layers size={21} strokeWidth={2.5}/> 소리극장</span>
    <div className="st-spacer"/><button aria-label="날짜 선택" className="st-date-green" onClick={calendar}>{dayName(day).slice(0,-2)} <ChevronDown size={16}/></button><button className="st-icon" data-my-record="" aria-label="변경 기록" onClick={log}><History size={20}/></button><MyEntry/></div>
   <div className="st-floor-title"><h1>빈 연습실 <em>{available}곳</em></h1><span>2층</span></div>
   <Floor room={room} select={setRoom} occupied={occupying.map(Boolean)}/>
   <div className="st-rail" aria-label="조회 시간">
    <button aria-label="30분 전" onClick={()=>setAt(at-30)} disabled={at<=720}><ChevronLeft size={17}/></button>
    {[-60,-30,0,30,60].map(n=><button key={n} disabled={at+n<720||at+n>=1200} onClick={()=>setAt(at+n)} aria-pressed={n===0}>{clock(at+n)}</button>)}
    <button aria-label="30분 후" onClick={()=>setAt(at+30)} disabled={at>=1170}><ChevronRight size={17}/></button>
   </div>
   <div className="st-place-detail">
    <div className="st-space-name"><div><span>{['공연 무대 · 20인','합주실 · 10인','다목적실 · 8인'][room]}</span><h2>{rooms[room]}</h2></div><span className={current?'st-inuse':'st-open'}>{current?'사용 중':'이용 가능'}</span></div>
    <p>{current?current.name+' · '+when(current)+' 확정':clock(at)+' – '+(next?clock(next.at):'20:00')+' 비어 있어요'}</p>
    <Restore {...m}/>
    {current?<button className="st-go" data-qa="start" onClick={()=>pick(current)}>확정 일정 보기 <ArrowRight size={20}/></button>:target?<button className="st-go" data-qa="start" onClick={()=>pick(target,room,at)}>{target.name} 배정 검토 <ArrowRight size={20}/></button>:<button className="st-go" onClick={list}>전체 일정 보기 <ArrowRight size={20}/></button>}
    <button className="st-pending" onClick={list}><Inbox size={18}/> 리허설 신청 <b>{waiting.length}건 대기</b><ChevronRight size={17}/></button>
   </div>
 </div>
}
