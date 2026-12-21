import {FlowLink} from '../../account'
import {useAppNav} from '../../AppNav'
import React,{useState, useRef, useEffect} from 'react'
import {ChevronLeft, ChevronRight, Check, Users, CalendarDays, TriangleAlert, ArrowRight, Minus, Plus, Undo2, MapPin} from 'lucide-react'
import {Timeline,Queue,Space,CalendarDaysRow,type Shared} from './homes'
import {initial,clash,when,dayName,specs,rooms,openTimes,collision,inside,type Block} from './fixtures'
import './stage.css'
import './detail.css'
export {specs} from './fixtures'

type Screen='find'|'list'|'calendar'|'log'|'detail'|'adjust'
const pageTitle={find:'리허설 검색',list:'전체 일정',calendar:'날짜 선택',log:'변경 기록',detail:'리허설 상세',adjust:'일정 조정'}
type Change={before:Block;after:Block}
const uid=(b:Block)=>b.place+'-'+b.at
const describe=(b:Block)=>rooms[b.place]+' · '+when(b)
export default function App({variant,os,slot:Part}:{variant:number;os:'ios'|'android';slot:any}){
 const [dates,save]=useState(initial)
 const [day,setDay]=useState(0)
 const [stack,setStack]=useState<Screen[]>([])
 const page=stack.at(-1)
 const [editing,edit]=useState('0-2')
 const [preferred,setPreferred]=useState<number>()
 const [draft,setDraft]=useState<Block>()
 const [filter,setFilter]=useState('all')
 const [modal,setModal]=useState(false)
 const [changes,setChanges]=useState<Change[]>([])
 const latest=changes.at(-1)
 const current=dates.find(b=>b.id===editing)!
 const entries=dates.filter(b=>b.day===day)
 const conflict=collision(current,dates)
 const alternatives=openTimes(current,dates,preferred)
 const candidate=draft||current
 const fail=collision(candidate,dates)
 const allowed=inside(candidate)&&!fail&&(!current.confirmed||uid(current)!==uid(candidate))
 const history=useRef<Array<HTMLElement|null>>([])
 const opener=useRef<HTMLElement|null>(null)
 const panels=useRef<HTMLDivElement>(null)
 const [extras,expand]=useState(false)
 const gesture=useRef<{x:number;y:number}>({x:0,y:0})

 function show(next:Screen){
   history.current.push(document.activeElement as HTMLElement)
   setStack(prev=>[...prev,next])
 }
 function back(){
   if(modal){ setModal(false);requestAnimationFrame(()=>opener.current?.focus({preventScroll:true}));return }
   const lastFocus=history.current.pop()
   setStack(s=>s.slice(0,-1))
   requestAnimationFrame(()=>lastFocus?.focus({preventScroll:true}))
 }
 function close(){
   history.current=[]
   setModal(false)
   setStack([])
 }
 function select(b:Block,room?:number,at?:number){
   edit(b.id);setPreferred(room);expand(false)
   setDraft(room!==undefined&&at!==undefined&&at+b.duration<=1200?{...b,place:room,at}:undefined)
   show('detail')
 }
 function change(){
   if(!draft)setDraft((!conflict&&!current.confirmed)?current:alternatives[0]||current)
   show('adjust')
 }
 function confirm(){
   if(!allowed)return
   const after={...candidate,confirmed:true}
   save(prev=>prev.map(b=>b.id===after.id?after:b))
   setChanges(prev=>[...prev,{before:current,after}])
   close()
 }
 function undo(){
   if(!latest)return
   save(prev=>prev.map(b=>b.id===latest.before.id?latest.before:b))
   setChanges(prev=>prev.slice(0,-1));setDay(latest.before.day)
   close()
 }
 useEffect(()=>{
   const active=panels.current?.querySelector<HTMLElement>('.st-layer:last-of-type .st-go-back')
   if(page&&!modal)active?.focus({preventScroll:true})
 },[page])
 const [query,search]=useState('')
 const lookup=dates.map(b=>({
   title:b.name,
   detail:dayName(b.day)+' · '+describe(b),
   keywords:b.genre+' '+b.needs+' '+(b.confirmed?'확정':'대기'),
   go:()=>{setDay(b.day);select(b)}
 }))
 const matched=lookup.filter(item=>query.trim().toLocaleLowerCase().split(/\s+/).every(term=>[item.title,item.detail,item.keywords].join(' ').toLocaleLowerCase().includes(term)))
 useAppNav({
   visible:variant!==0&&!page,
   home:variant===1?'대기열':'공간',onHome:close,
   tabs:[
     {label:'전체 일정',icon:'calendar',go:()=>{setFilter('all');show('list')}},
     {label:'변경 기록',icon:'history',go:()=>show('log')}
   ],
   search:{hint:'팀명, 공연장, 장르, 연습 시간',items:lookup}
 })
 const home:Shared={day,setDay,entries,find:()=>show('find'),pick:select,calendar:()=>show('calendar'),log:()=>show('log'),list:()=>{setFilter('all');show('list')},undo,changed:latest?.after.day===day?latest.after.name:''}
 const Home=[Timeline,Queue,Space][variant]
 const displayed=entries.filter(b=>filter==='all'||(filter==='ok')===b.confirmed).sort((a,b)=>a.at-b.at)
 const choices=(!current.confirmed&&!conflict)?[current,...alternatives]:alternatives
 const labels=[{id:'all',label:'전체'},{id:'wait',label:'대기'},{id:'ok',label:'확정'}]
 const theme=specs[variant].theme
 const variables=Object.fromEntries(Object.entries(theme).map(([k,v])=>['--ui-'+(k==='onAccent'?'on-accent':k),v])) as React.CSSProperties
 return <div className={'st-app st-v'+variant} data-os={os} style={variables} ref={panels}
   onKeyDown={e=>{if(e.key==='Escape'&&(modal||page)){e.preventDefault();e.stopPropagation();back()}}}>
   <div className="st-scroll" inert={!!page} onTouchStart={e=>{const p=e.touches[0];gesture.current={x:p.clientX,y:p.clientY}}}
     onTouchEnd={e=>{const p=e.changedTouches[0], dx=p.clientX-gesture.current.x
       if(Math.abs(dx)>70&&Math.abs(p.clientY-gesture.current.y)<30)setDay(Math.min(6,Math.max(0,day-Math.sign(dx))))}}><Home {...home}/></div>
   {stack.map((screen,i)=><section className="st-layer" key={screen} inert={i<stack.length-1||modal} aria-label={pageTitle[screen]}>
     <header className="st-page-top"><button aria-label="뒤로" className="st-go-back st-icon" data-qa={screen===page&&!modal?'back':undefined} onClick={back}><ChevronLeft/></button>{pageTitle[screen]}<span/></header>
     <div className="st-content">
       {screen==='find'&&<>
         <label className="st-query">이번 주 전체 일정
           <input type="search" value={query} placeholder="팀명, 공연장, 장르, 연습 시간" onChange={e=>search(e.target.value)}/>
         </label>
         <div className="st-section">{matched.length}건</div>
         {matched.map((r,n)=><button type="button" className="st-list-item" key={n} onClick={r.go}><div><b>{r.title}</b><small>{r.detail}</small></div><span className="st-spacer"/><ChevronRight size={16}/></button>)}
         {!matched.length&&<button className="st-link" onClick={()=>search('')}>검색어 지우고 전체 보기</button>}
       </>}
       {screen==='calendar'&&<>
         <h2>{dayName(day)}</h2>
         <CalendarDaysRow day={day} setDay={setDay}/>
         <div className="st-section">이번 주 리허설</div>
         {Array.from({length:7},(_,d)=>{
           const blocks=dates.filter(b=>b.day===d)
           return <button key={d} className="st-list-item" onClick={()=>{setDay(d);back()}}><b>{dayName(d)}</b><span className="st-spacer"/><span>대기 {blocks.filter(b=>!b.confirmed).length}팀</span>{day===d?<Check size={20}/>:<ChevronRight size={16}/>}</button>
         })}
       </>}
       {screen==='log'&&<>
         <h2>확정한 일정 {changes.length}건</h2><FlowLink to="teamSpace" label="공연장 운영진 관리" subject="공연장 운영팀"/>
         {!changes.length?<p className="st-note">일정을 확정하면 이곳에 기록돼요.</p>:changes.slice().reverse().map(({before,after},n)=>
          <article className="st-panel" key={n}><b>{dayName(after.day)} · {after.name}</b>
          <p>{before.confirmed?'이전':'요청'}　{describe(before)}</p><strong>확정　{describe(after)}</strong>
          {!n&&<button className="st-link" onClick={undo}><Undo2 size={17}/>최근 변경 되돌리기</button>}</article>)}
       </>}
       {screen==='list'&&<>
         <h2>{dayName(day)}</h2>
         <Part family="nav" label="신청 상태" items={labels} value={filter} onAction={(_:string,key?:string)=>{if(key)setFilter(key)}}/>
         {displayed.map(b=><button key={b.id} className="st-list-item" onClick={()=>select(b)}>
           <span><b>{b.name}</b><small>{describe(b)}</small></span>
           <span className="st-spacer"/><strong className={collision(b,dates)?'st-conflict':''}>{b.confirmed?'확정':collision(b,dates)?'겹침':'대기'}</strong><ChevronRight size={16}/>
         </button>)}
         {!displayed.length&&<p className="st-note">처리할 신청이 없어요.</p>}
       </>}
       {(screen==='detail'||screen==='adjust')&&<>
         <div className="st-eyebrow">{current.genre} · {current.confirmed?'확정':'신청 대기'}</div>
         <h2>{current.name}</h2>
         <article className="st-panel">
           <div><CalendarDays size={17}/>{dayName(current.day)}</div>
           <div><MapPin size={17}/>{describe(current)}</div>
           {screen==='detail'&&<div><Users size={17}/>{current.count}명　·　{current.duration}분 사용</div>}
           <button className="st-link" aria-expanded={extras} onClick={()=>expand(!extras)}>{extras?'장비 요청 접기':'요청한 장비 보기'} {extras?<Minus size={16}/>:<Plus size={16}/>}</button>
           {extras&&<p>{current.needs}</p>}
         </article>
         {conflict?<div className="st-warning"><b><TriangleAlert size={17}/>{conflict.name} 팀과 {clash(current,conflict)} 겹쳐요</b>
           <small>{describe(conflict)} 확정</small></div>:screen==='detail'&&<div className="st-notice"><Check size={17}/> 겹치는 일정이 없어요</div>}
       </>}
       {screen==='detail'&&<><FlowLink to="talk" label="팀과 일정 조율" subject={current.name+' · 리허설'}/><div className="st-section">같은 날의 {rooms[current.place]}</div>
        {entries.filter(b=>b.place===current.place&&b.id!==current.id).sort((x,y)=>x.at-y.at).map(b=>
         <div key={b.id} className="st-booked">{when(b)}<b>{b.name}</b><span>{b.confirmed?'확정':'대기'}</span></div>)}
        {entries.every(b=>b.place!==current.place||b.id===current.id)&&<p className="st-note">이 공간에 다른 신청이 없어요.</p>}
       </>}
       {screen==='adjust'&&<>
         <div className="st-section">가능한 일정 비교</div>
         <Part family="table" label="가능한 일정" columns={['연습실','시간']} rows={choices.map(b=>({id:uid(b),cells:[rooms[b.place],when(b)]}))} value={uid(candidate)}
           onAction={(_:string,key?:string)=>{const b=choices.find(b=>uid(b)===key);if(b)setDraft(b)}}/>
         <div className="st-section">직접 조정</div>
         <div className="st-pills">{rooms.map((room,i)=><button key={room} aria-pressed={candidate.place===i} onClick={()=>setDraft({...candidate,place:i})}>{room}</button>)}</div>
         <div className="st-step"><button aria-label="시작 30분 앞당기기" disabled={candidate.at<=720} onClick={()=>setDraft({...candidate,at:candidate.at-30})}><Minus size={19}/></button><strong>{when(candidate)}</strong><button aria-label="시작 30분 늦추기" disabled={candidate.at+candidate.duration>=1200} onClick={()=>setDraft({...candidate,at:candidate.at+30})}><Plus size={19}/></button></div>
       </>}
     </div>
     {screen==='detail'&&<footer className="st-bottom"><button className="st-go" data-qa="adjust" onClick={change}>{conflict?'대체 일정 찾기':current.confirmed?'일정 변경하기':'일정 검토하기'}<ArrowRight size={19}/></button></footer>}
     {screen==='adjust'&&<footer className="st-bottom">
       <div className={fail?'st-conflict':'st-summary'} aria-live="polite">{fail?fail.name+' 팀과 '+clash(candidate,fail)+' 겹쳐요':allowed?describe(candidate):'이미 확정한 일정이에요'}</div>
       <Part family="button" summary={current.name} detail={when(candidate)} label="일정 확정하기" disabled={!allowed} onAction={()=>{if(allowed){opener.current=document.activeElement as HTMLElement;setModal(true)}}}/>
     </footer>}
   </section>)}
   {modal&&<>
    <button aria-label="확인창 닫기" data-qa="back" hidden tabIndex={-1} onClick={back}/>
    <Part family="dialog" confirmText="일정 확정" label={current.name+' · '+dayName(day)+' '+describe(candidate)+' 일정으로 확정할까요?'} open onAction={(type:string)=>{if(type==='confirm')confirm();else back()}}/>
   </>}
 </div>
}
