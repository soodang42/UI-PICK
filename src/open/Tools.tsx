import {useEffect,useRef,useState,useSyncExternalStore,type CSSProperties,type ReactNode} from 'react'
import {
  AlarmClock,BarChart3,Bell,BellRing,Bookmark,Calculator,CalendarCheck,CalendarDays,Check,ChevronLeft,ChevronRight,
  Clock3,Compass,Disc3,Edit3,Equal,GitCompareArrows,ListChecks,MapPin,MessageCircle,Minus,NotebookPen,Pause,Play,
  Plus,RotateCcw,Search,Send,ShoppingBag,SkipForward,Star,Timer,Trash2,Vote, type LucideIcon
} from 'lucide-react'
import './Tools.css'
import './booking.css'
import {clockValue,dateValue,dayAfter,isOpen,sayDate,sayTime,slotsFor,weekOf} from './times'

type Props={month?:boolean;locations?:string[];kind:string;subject:string;accent:string;sessionId:string;live:boolean}
type Details={month?:boolean;locations?:string[];kind:string;subject:string;id:string;live:boolean}

// Shared between the home preview and the corresponding task, scoped to this
// browser tab. No user-entered text is written into the exported design.
const sessions=new Map<string,unknown>()
const observers=new Map<string,Set<()=>void>>()
// With mirror, a still preview shows what was chosen while trying the app.
function useSession<T>({id,live}:Details,initial:T,mirror=false){
  const [sample]=useState(initial),reads=live||mirror
  const value=useSyncExternalStore(onChange=>{
    if(!reads)return ()=>{}
    const list=observers.get(id)??new Set()
    list.add(onChange)
    observers.set(id,list)
    return ()=>{list.delete(onChange);if(!list.size)observers.delete(id)}
  },()=>reads&&sessions.has(id)?sessions.get(id) as T:sample)
  return [value,(next:T)=>{
    if(!live)return
    sessions.set(id,next)
    observers.get(id)?.forEach(fn=>fn())
  }] as const
}
const sessionKey=(sessionId:string,kind:string)=>JSON.stringify([sessionId,kind])
// Copy one tool's state between a comparison and the project it came from.
export function carrySession(from:string,to:string,kind:string){
  const source=sessionKey(from,kind),target=sessionKey(to,kind)
  if(!sessions.has(source))return
  sessions.set(target,sessions.get(source))
  observers.get(target)?.forEach(fn=>fn())
}
const number=(n:number)=>n.toLocaleString('ko-KR',{maximumFractionDigits:3})
const pad=(n:number)=>String(n).padStart(2,'0')
const clock=(n:number)=>pad(Math.floor(n/60))+':'+pad(Math.floor(n%60))
const weekdays=Array.from('일월화수목금토')
const nowTime=()=>clockValue(new Date())
function dayAt(day:Date,n:number){
  const copy=new Date(day)
  copy.setDate(copy.getDate()+n)
  return copy
}
type HeadingProps={icon:LucideIcon;children:ReactNode;aside?:ReactNode}
function Heading({icon:Icon,children,aside}:HeadingProps){
  return <div className="op-line op-head"><span className="op-emblem"><Icon size={16}/></span>
    <strong className="op-cut">{children}</strong>{aside}</div>
}
function Entry({label,value,set,add,icon=Plus,disabled=false,name='추가'}:{
  label:string;value:string;set:(v:string)=>void;add:()=>void;icon?:LucideIcon;disabled?:boolean;name?:string
}){
  const Icon=icon
  const active=!disabled&&!!value.trim()
  return <div className="op-line">
    <input value={value} placeholder={label} aria-label={label} maxLength={60} onChange={e=>set(e.currentTarget.value)}
      onKeyDown={e=>{if(e.key==='Enter'&&!e.nativeEvent.isComposing&&active){e.preventDefault();add()}}}/>
    <button type="button" className="op-em op-icon" aria-label={name} title={name} disabled={!active} onClick={add}><Icon size={17}/></button>
  </div>
}
function Pager({page,count,select}:{page:number;count:number;select:(p:number)=>void}){
  return <div className="op-line op-pages">
    <button type="button" aria-label="이전 항목" disabled={!page} onClick={()=>select(page-1)}><ChevronLeft size={15}/></button>
    <small>{page+1} / {count}</small>
    <button type="button" aria-label="다음 항목" disabled={page>=count-1} onClick={()=>select(page+1)}><ChevronRight size={15}/></button>
  </div>
}

function Calculate(p:Details){
  const [s,write]=useSession(p,{left:'12',right:'8',mode:0})
  const a=Number(s.left),b=Number(s.right),valid=!!s.left.trim()&&!!s.right.trim()&&Number.isFinite(a)&&Number.isFinite(b)
  const values=[a+b,(a+b)/2,Math.abs(a-b),a*b]
  const symbols=['+','+','−','×']
  const modes=['합계','평균','차이','곱하기']
  const total=values[s.mode]
  return <>
    <Heading icon={Calculator}>{p.subject} 계산</Heading>
    <div className="op-answer"><Equal size={22}/><strong aria-live="polite" className="op-cut">
      {valid&&Number.isFinite(total)?number(total):'입력 대기'}</strong></div>
    <div className="op-line op-numbers">
      {s.mode===1&&<b>(</b>}
      <input type="number" step="any" aria-label="첫 번째 값" value={s.left} onChange={e=>write({...s,left:e.target.value})}/>
      <b>{symbols[s.mode]}</b>
      <input type="number" step="any" aria-label="두 번째 값" value={s.right} onChange={e=>write({...s,right:e.target.value})}/>
      {s.mode===1&&<b>) ÷ 2</b>}
    </div>
    <div className="op-segments">{modes.map((mode,i)=><button type="button" key={mode}
      aria-pressed={s.mode===i} onClick={()=>write({...s,mode:i})}>{mode}</button>)}</div>
  </>
}
function Compare(p:Details){
  const [s,write]=useSession(p,{names:['후보 A','후보 B'],values:[76,91],picked:-1})
  const [edit,setEdit]=useState(false)
  return <>
    <Heading icon={GitCompareArrows} aside={<button type="button" className="op-ghost" onClick={()=>setEdit(!edit)}>
      {edit?<Check size={14}/>:<Edit3 size={14}/>}{edit?'완료':'편집'}</button>}>{p.subject} 비교</Heading>
    <div className="op-against">{s.names.map((name,i)=>edit?
      <div className="op-option" key={i}>
        <input aria-label={'후보 '+(i+1)+' 이름'} maxLength={18} value={name} onChange={e=>write({...s,names:s.names.map((n,j)=>j===i?e.target.value:n)})}/>
        <input aria-label={'후보 '+(i+1)+' 점수'} type="number" min={0} max={100} onFocus={e=>e.target.select()} value={s.values[i]} onChange={e=>write({...s,
          values:s.values.map((n,j)=>j===i?Math.max(0,Math.min(100,Number(e.target.value))):n)})}/>
      </div>:
      <button type="button" className="op-option" key={i} aria-pressed={s.picked===i} onClick={()=>write({...s,picked:s.picked===i?-1:i})}>
        <span className="op-cut">{name||'후보 '+(i+1)}</span>
        <strong>{s.values[i]}<small>점</small></strong>
        <span className="op-rail"><i style={{width:s.values[i]+'%'}}/></span>
        {s.picked===i?<span><Check size={14}/> 선택함</span>:'선택'}
      </button>)}</div>
    <small aria-live="polite">{edit?'이름과 점수를 바꿀 수 있어요.':Math.abs(s.values[0]-s.values[1])+'점 차이 · 100점 기준'}</small>
  </>
}
function Poll(p:Details){
  const [s,write]=useSession(p,{options:['오전','오후','저녁'],picked:-1})
  const [edit,setEdit]=useState(false)
  const counts=[13,21,8].map((v,i)=>v+(s.picked===i?1:0)),total=counts.reduce((a,b)=>a+b)
  return <>
    <Heading icon={Vote} aside={<button type="button" className="op-ghost" onClick={()=>setEdit(!edit)}>
      {edit?<Check size={14}/>:<Edit3 size={14}/>}{edit?'완료':'항목 수정'}</button>}>{p.subject} 투표</Heading>
    {s.options.map((label,i)=>{
      const pc=Math.round(counts[i]/total*100),mine=s.picked===i
      return edit?<input key={i} aria-label={'선택지 '+(i+1)} maxLength={24} value={label} onChange={e=>write({...s,
        options:s.options.map((v,n)=>i===n?e.target.value:v)})}/>:
        <button type="button" className="op-poll" key={i} aria-pressed={mine} onClick={()=>write({...s,picked:mine?-1:i})}>
          <i style={{width:pc+'%'}}/><span className="op-check">{mine&&<Check size={12}/>}</span>
          <span className="op-cut">{label||'선택지 '+(i+1)}</span><b>{pc}%</b>
        </button>
    })}
    <small aria-live="polite">{total}명 참여 · {s.picked===-1?'한 가지를 골라 보세요':'다시 누르면 투표 취소'}</small>
  </>
}
function Watch(p:Details){
  const [s,write]=useSession(p,{start:0,elapsed:0,lap:0})
  const [,tick]=useState(0)
  useEffect(()=>{
    if(!p.live||!s.start)return
    const handle=window.setInterval(()=>tick(v=>v+1),100)
    return ()=>window.clearInterval(handle)
  },[p.live,s.start])
  const elapsed=s.elapsed+(s.start?performance.now()-s.start:0),seconds=elapsed/1000
  const show=(n:number)=>clock(n)+'.'+Math.floor(n*10)%10
  return <>
    <Heading icon={Timer} aside={<small>{s.start?'진행 중':s.elapsed?'일시 정지':'준비'}</small>}>{p.subject} 타이머</Heading>
    <div className="op-watch">
      <svg viewBox="0 0 84 84" aria-hidden="true"><circle cx="42" cy="42" r="36" stroke="var(--op-edge)"/>
        <circle cx="42" cy="42" r="36" pathLength="60" stroke="var(--op-brand)" strokeDasharray={seconds%60+' 60'}/>
        <circle cx="42" cy="42" r="26" pathLength="60" stroke="var(--op-faint)" strokeWidth="3" strokeLinecap="butt" strokeDasharray=".45 .55"/></svg>
      <Clock3 className="op-clock" size={23}/>
      <div><strong role="timer">{show(seconds)}</strong>
        <small>{s.lap?'구간 기록 '+show(s.lap/1000):'경과 시간'}</small></div>
    </div>
    <div className="op-line">
      <button type="button" className="op-icon" aria-label="초기화" disabled={!elapsed} onClick={()=>write({start:0,elapsed:0,lap:0})}><RotateCcw size={16}/></button>
      <button type="button" className="op-em op-grow" onClick={()=>write({...s,start:s.start?0:performance.now(),elapsed})}>
        {s.start?<><Pause size={15} fill="currentColor"/>일시 정지</>:<><Play size={15} fill="currentColor"/>{s.elapsed?'계속':'시작'}</>}
      </button>
      <button type="button" disabled={!s.start} onClick={()=>write({...s,lap:elapsed})}>구간</button>
    </div>
  </>
}
function Track(p:Details){
  const [s,write]=useSession(p,{values:[3,5,4,7,3,8,6],selected:6})
  const date=new Date(),n=s.selected,value=s.values[n],peak=Math.max(1,...s.values),total=s.values.reduce((a,b)=>a+b)
  const unit=/퍼센트|률|비율|농도|확률/.test(p.subject)?'%':/길이|두께|높이|깊이|지름/.test(p.subject)?'cm':/온도|기온/.test(p.subject)?'℃':/시간/.test(p.subject)?'분':/무게/.test(p.subject)?'kg':/거리/.test(p.subject)?'km':'회'
  const max=unit==='%'?100:99999
  const set=(d:number)=>write({...s,values:s.values.map((v,i)=>i===n?Math.max(0,Math.min(max,v+d)):v)})
  return <>
    <Heading icon={BarChart3} aside={<small>최근 7일</small>}>{p.subject} 추이</Heading>
    <div className="op-line"><strong className="op-total">{number(unit==='회'?total:value)}<small>{unit}</small></strong>
      <small>하루 평균 {number(Math.round(total/7*10)/10)}{unit}</small></div>
    <div className="op-bars">{s.values.map((v,i)=>{
      const day=dayAt(date,i-6),name=i===6?'오늘':weekdays[day.getDay()]
      return <button type="button" key={i} aria-label={name+' '+v+unit} aria-pressed={i===n} onClick={()=>write({...s,selected:i})}>
        <i style={{height:2+v/peak*44+'px'}}/><span>{name}</span>
      </button>
    })}</div>
    <div className="op-line op-step">
      <button type="button" aria-label="한 번 줄이기" disabled={value===0} onClick={()=>set(-1)}><Minus size={16}/></button>
      <b aria-live="polite">{n===6?'오늘':dayAt(date,n-6).getDate()+'일'} {number(value)}{unit}</b>
      <button type="button" className="op-em" aria-label="한 번 추가" disabled={value>=max} onClick={()=>set(1)}><Plus size={16}/></button>
    </div>
  </>
}
function ListTool(p:Details){
  const isCheck=p.kind==='checklist',isSave=p.kind==='save'
  const [items,write]=useSession(p,(isCheck?['준비물 챙기기',p.subject+' 확인하기','결과 정리하기']:
    [p.subject+' 안내서',p.subject+' 추천 목록',p.subject+' 참고 자료']).map((name,i)=>({name,on:i===0})))
  const [q,set]=useState(''),[saved,filter]=useState(false),[page,select]=useState(0)
  const clean=q.trim().toLowerCase(),count=items.filter(item=>item.on).length
  const rows=items.filter(row=>isCheck||((!saved||row.on)&&row.name.toLowerCase().includes(clean)))
  const pages=Math.ceil(rows.length/3),cursor=Math.max(0,Math.min(page,pages-1))
  const add=()=>{
    write([{name:q.trim(),on:isSave},...items])
    filter(false);select(0);set('')
  }
  const update=(value:string)=>{set(value);select(0)}
  const entry=<Entry value={q} set={update} label={isCheck?'할 일 추가':isSave?'검색하거나 보관':'검색하거나 추가'}
    name={isSave?'항목 보관':isCheck?'할 일 추가':'항목 추가'} add={add} disabled={items.some(r=>r.name.toLowerCase()===clean)}/>
  return <>
    <Heading icon={isCheck?ListChecks:isSave?Bookmark:Search} aside={isCheck?<small>{count} / {items.length}</small>:
      <button type="button" className="op-ghost" aria-pressed={saved} onClick={()=>{filter(!saved);select(0)}}>
        <Bookmark size={13} fill={saved?'currentColor':'none'}/>보관 {count}</button>}>
      {p.subject} {isCheck?'체크리스트':isSave?'보관함':'찾기'}</Heading>
    {isCheck?<div className="op-rail"><i style={{width:100*count/items.length+'%'}}/></div>:entry}
    <div className="op-rows">{rows.slice(cursor*3,cursor*3+3).map(row=>
      <button type="button" className="op-row" key={row.name} aria-pressed={row.on} onClick={()=>write(items.map(v=>v===row?{...v,on:!v.on}:v))}>
        {isCheck?<span className="op-check">{row.on&&<Check size={12}/>}</span>:<span className="op-book"><NotebookPen size={14}/></span>}
        <span className="op-cut">{row.name}</span>
        {!isCheck&&<Bookmark size={16} fill={row.on?'currentColor':'none'}/>}
      </button>)}
      {!rows.length&&<small role="status">{clean?'검색 결과가 없어요. +로 추가해 보세요.':'보관한 항목이 없어요.'}</small>}
    </div>
    {pages>1&&<Pager page={cursor} count={pages} select={select}/>}
    {isCheck&&entry}
  </>
}
function MapTool(p:Details){
  const [s,write]=useSession(p,{pin:1,saved:[false,false,false]})
  const defaults=['솔빛 공원','강변 광장','숲길 입구']
  const locations=p.locations?.length?p.locations.slice(0,6).map(s=>s.split('|')[0]||s):defaults
  const pin=Math.min(s.pin,locations.length-1)
  const spots=[[23,36],[65,65],[81,42],[43,56],[33,80],[61,19]]
  const saved=locations.map((_,i)=>!!s.saved[i])
  const single=locations.length===1
  const indoor=p.subject.includes('실내 지도')
  const selected=saved[pin]
  return <>
    <Heading icon={Compass} aside={<small>예시 지도</small>}>{/(?:위치|지도|약도|길찾기)$/.test(p.subject)?p.subject:p.subject+' 위치'}</Heading>
    <div className="op-map">
      <svg viewBox="0 0 320 150" preserveAspectRatio="none" aria-hidden="true">
        {indoor?<g>
          <rect width="320" height="150" fill="#eeeee9"/>
          <g stroke="#fff" strokeWidth="5" fill="#d9d9cf">
            <path d="M7 8H114V90H7ZM123 8H193V73H123ZM202 8H312V100H240V65H202Z"/>
            <path d="M7 102H98V142H7ZM248 110H312V142H248Z"/>
            <path d="M113 82H230V142H113Z" fill="var(--op-color)" fillOpacity=".15"/>
          </g>
          <g fill="none" stroke="#b2b2a5" strokeWidth="1.5">
            <path d="M17 32H48V19M19 43H50V75H18M150 15V39H177V62M208 16H245V49H230M299 17V85H281M27 111V133H76"/>
            <path d="M255 115V138M261 115V138M267 115V138M273 115V138M279 115V138M285 115V138M291 115V138M297 115V138"/>
          </g>
          <path d="M74 54V96H206V64H260" fill="none" stroke="var(--op-color)" strokeWidth="2" strokeDasharray="3 5"/>
        </g>:<>
        <rect width="320" height="150" fill="#ecebe5"/>
        <path d="M-5 34L63 7l22 54L12 87ZM245 40l83-25v72l-58 13ZM7 117l96-19 11 56H3Z" fill="#b5dfbd"/>
        <path d="M-5 95L322 12M55 -5l28 85 36 85M91 -8l39 75 18 94M138 -8l39 79M181 -8l-12 185M216 -7l-14 162M242 -8l23 80 37 93M13 22l41 127M0 54l146-42M10 122l185-43 125 41M115 137l205 9" fill="none" stroke="#fff" strokeWidth="4"/>
        <path d="M122 -10C136 96 243 19 274 162" fill="none" stroke="#99d7f6" strokeWidth="20"/>
        <path d="M-3 113L92 87 212 98 334 57M-15 139L45 100 109 -9" fill="none" stroke="white" strokeWidth="9"/>
        <path d="M77 53L91 87 210 98 255 67" fill="none" stroke="var(--op-color)" strokeWidth="2.4" strokeLinecap="round" strokeDasharray="3 7"/>
        <g fill="#7bb98f">{[[18,54],[35,65],[22,45],[312,40],[294,52],[46,132],[262,29],[66,125]].map(([x,y])=><circle key={x} cx={x} cy={y} r={4}/>)}</g>
        </>}
      </svg>
      {(single?[[50,50]]:spots.slice(0,locations.length)).map(([x,y],i)=><button type="button" key={i}
        className="op-pin" style={{left:x+'%',top:y+'%'}} aria-label={locations[i]} aria-pressed={pin===i} onClick={()=>write({...s,pin:i})}>
        <MapPin size={18} fill={s.saved[i]?'currentColor':'none'}/></button>)}
    </div>
    <div className="op-line"><b className="op-cut" aria-live="polite">{locations[pin]}</b>
      <button type="button" aria-pressed={selected} className={selected?'':'op-em'} onClick={()=>write({...s,saved:saved.map((v,i)=>pin===i?!v:v)})}>
        <Bookmark size={14} fill={selected?'currentColor':'none'}/>{selected?'저장됨':'위치 저장'}</button></div>
  </>
}
function Log(p:Details){
  const [rows,write]=useSession(p,[{name:p.subject+' 시작',time:nowTime()}])
  const [q,set]=useState(''),[page,select]=useState(0)
  const pages=Math.ceil(rows.length/2),cursor=Math.max(0,Math.min(page,pages-1))
  return <>
    <Heading icon={NotebookPen} aside={<small>총 {rows.length}건</small>}>{p.subject} 기록</Heading>
    <Entry label="내용을 남겨 보세요" name="기록 추가" value={q} set={set} add={()=>{
      write([{name:q.trim(),time:nowTime()},...rows]);set('');select(0)
    }}/>
    <div className="op-log">
      {rows.slice(cursor*2,cursor*2+2).map((row,index)=><div className="op-line" key={index}>
        <small>{row.time}</small><span className="op-grow">{row.name}</span>
        <button type="button" className="op-ghost" aria-label={row.name+' 삭제'} onClick={()=>write(rows.filter(v=>v!==row))}><Trash2 size={15}/></button>
      </div>)}
      {!rows.length&&<small>첫 기록을 남겨 보세요.</small>}
    </div>
    {pages>1&&<Pager page={cursor} count={pages} select={select}/>}
  </>
}
function MonthGrid({value,min,select}:{value:string;min:string;select:(date:string)=>void}){
  const [shown,set]=useState(value)
  useEffect(()=>set(value),[value])
  const start=new Date(shown.slice(0,7)+'-01T12:00:00')
  const year=start.getFullYear(),month=start.getMonth()
  const days=new Date(year,month+1,0).getDate()
  const turn=(offset:number)=>set(dateValue(new Date(year,month+offset,1,12)))
  return <div className="op-month">
   <div className="op-line">
    <button type="button" aria-label="이전 달" disabled={shown.slice(0,7)<=min.slice(0,7)} onClick={()=>turn(-1)}><ChevronLeft size={18}/></button>
    <b aria-live="polite">{year}년 {month+1}월</b>
    <button type="button" aria-label="다음 달" onClick={()=>turn(1)}><ChevronRight size={18}/></button>
   </div>
   <div className="op-days">
    {weekdays.map(w=><small key={w}>{w}</small>)}
    {Array.from({length:days},(_,i)=>{
      const key=dateValue(dayAt(start,i))
      return <button type="button" key={key} style={i?undefined:{gridColumnStart:start.getDay()+1}}
       aria-pressed={key===value} disabled={key<min} aria-label={key} onClick={()=>select(key)}>{i+1}</button>
    })}
   </div>
  </div>
}
// One row of days that turns a week at a time.
function DayStrip({value,min,select}:{value:string;min:string;select:(date:string)=>void}){
  const own=weekOf(value,min),[start,turn]=useState(own)
  useEffect(()=>turn(own),[own])
  const days=Array.from({length:7},(_,i)=>dayAfter(start,i))
  const months=[...new Set([days[0],days[6]].map(d=>Number(d.slice(5,7))+'월'))].join(' – ')
  return <div className="op-strip">
    <div className="op-line">
      <button type="button" aria-label="이전 주" disabled={start<=min} onClick={()=>turn(dayAfter(start,-7))}><ChevronLeft size={18}/></button>
      <b aria-live="polite">{months}</b>
      <button type="button" aria-label="다음 주" onClick={()=>turn(dayAfter(start,7))}><ChevronRight size={18}/></button>
    </div>
    <div className="op-week">{days.map(date=><button type="button" key={date} aria-label={date} aria-pressed={date===value} onClick={()=>select(date)}>
      <small>{date===min?'오늘':weekdays[new Date(date+'T12:00:00').getDay()]}</small>{Number(date.slice(8))}</button>)}</div>
  </div>
}
type Plan={date:string;time:string;end:string;saved:string}
const bookable=/예약$/
// Only stays and rentals need a last day as well.
const ranged=/숙소|숙박|호텔|펜션|민박|캠핑|글램핑|여행|대여|렌트|렌터카|대관|휴가/
function Schedule(p:Details){
  const now=new Date(),min=dateValue(now),booking=bookable.test(p.subject)
  // A booking starts tomorrow, when every sample hour is still ahead.
  const [s,write]=useSession<Plan>(p,{date:booking?dayAfter(min,1):min,time:'14:00',end:'',saved:''},true)
  const when=s.date+' '+(s.end||s.time),locked=s.saved===when
  const select=(date:string)=>write({...s,date,end:s.end&&s.end<date?date:s.end,
    time:booking&&!s.end&&!isOpen(date,s.time)?'':s.time})
  const toggle=()=>write({...s,end:s.end?'':dayAfter(s.date,1)})
  const valid=(input:HTMLInputElement)=>input.validity.valid&&/^\d{4}-\d\d-\d\d$/.test(input.value)
  if(booking&&locked&&p.live)return <Booked p={p} plan={s} change={()=>write({...s,saved:''})}/>
  const ready=!!s.end||(booking?isOpen(s.date,s.time):!!s.time)
  return <>
    <Heading icon={CalendarDays} aside={(!booking||!!s.end||ranged.test(p.subject))&&<button type="button" className="op-ghost" aria-pressed={!!s.end} onClick={toggle}>
      {s.end?'하루로 변경':'기간 선택'}</button>}>{/(?:일정|달력|예약|캘린더)$/.test(p.subject)?p.subject:p.subject+' 일정'}</Heading>
    {p.month?<MonthGrid value={s.date} select={select} min={min}/>:<DayStrip value={s.date} select={select} min={min}/>}
    {booking&&!s.end?<div className="op-hours" role="group" aria-label="예약 시간">{slotsFor(s.date,now).map(({time,state})=>
      <button type="button" key={time} disabled={state!=='open'} aria-pressed={state==='open'&&time===s.time}
        aria-label={sayTime(time)+(state==='full'?' 마감':state==='past'?' 지난 시간':'')} onClick={()=>write({...s,time})}>{sayTime(time)}</button>)}</div>:
    <div className="op-line op-date">
      <input type="date" aria-label="일정 날짜" min={min} value={s.date} onChange={e=>{if(valid(e.target))select(e.target.value)}}/>
      {s.end?<><span>~</span><input type="date" aria-label="종료 날짜" min={s.date} value={s.end}
        onChange={e=>{if(valid(e.target))write({...s,end:e.target.value})}}/></>:
      <input type="time" aria-label="일정 시간" value={s.time} onChange={e=>write({...s,time:e.target.value})}/>}
    </div>}
    <button type="button" className={locked&&!booking?'':'op-em'} disabled={!ready} aria-pressed={booking?undefined:locked}
      onClick={()=>write({...s,saved:locked&&!booking?'':when})}>
      {booking?!ready?'시간을 골라 주세요':s.end?sayDate(s.date)+' – '+sayDate(s.end)+' 예약하기':sayDate(s.date)+' '+sayTime(s.time)+' 예약하기':
       locked?<><Check size={14}/>저장됨 · 취소하기</>:s.saved?'일정 변경':'일정 저장'}
    </button>
  </>
}
// The sample result of a booking, with the choice that was made.
function Booked({p,plan,change}:{p:Details;plan:Plan;change:()=>void}){
  const heading=useRef<HTMLDivElement>(null)
  useEffect(()=>heading.current?.focus({preventScroll:true}),[])
  return <div className="op-booked" role="status" tabIndex={-1} ref={heading}>
    <span className="op-emblem"><CalendarCheck size={22}/></span>
    <strong>예약했어요</strong>
    <dl>
      <div><dt>예약</dt><dd>{p.subject.replace(bookable,'').trim()||p.subject}</dd></div>
      <div><dt>{plan.end?'시작':'날짜'}</dt><dd>{sayDate(plan.date)}</dd></div>
      <div><dt>{plan.end?'종료':'시간'}</dt><dd>{plan.end?sayDate(plan.end):sayTime(plan.time)}</dd></div>
    </dl>
    <small>시연용 예약이에요. 실제로 접수되지 않아요.</small>
    <button type="button" onClick={change}>날짜·시간 바꾸기</button>
  </div>
}
function Alert(p:Details){
  const [s,write]=useSession(p,{time:'09:00',days:[1,2,3,4,5],enabled:false})
  const active=s.enabled,valid=!!s.time&&s.days.length>0
  return <>
    <Heading icon={AlarmClock} aside={<small>미리보기</small>}>{p.subject} 알림</Heading>
    <div className="op-line op-alarm">
      <input type="time" aria-label="알림 시각" value={s.time} onChange={e=>write({...s,time:e.target.value,enabled:false})}/>
      {active?<BellRing size={27}/>:<Bell size={27}/>}
    </div>
    <div className="op-week op-days">{weekdays.map((label,i)=>
      <button type="button" key={i} aria-label={label+'요일'} aria-pressed={s.days.includes(i)} onClick={()=>write({...s,enabled:false,
        days:s.days.includes(i)?s.days.filter(v=>v!==i):[...s.days,i]})}>{label}</button>)}</div>
    <button type="button" className={active?'':'op-em'} aria-pressed={active} disabled={!valid} onClick={()=>write({...s,enabled:!active})}>
      {!s.time?'시간을 선택하세요':!valid?'요일을 선택하세요':active?<><Check size={15}/>설정됨 · 끄기</>:'알림 켜기'}</button>
  </>
}
function Review(p:Details){
  const [s,write]=useSession(p,{rating:4,note:'',saved:false})
  const words=['','아쉬워요','조금 아쉬워요','괜찮아요','만족해요','정말 좋아요']
  return <>
    <Heading icon={Star} aside={<small aria-live="polite">{s.saved?'저장했어요':words[s.rating]}</small>}>{p.subject} 평가</Heading>
    <div className="op-stars">{[1,2,3,4,5].map(n=><button type="button" key={n} aria-label={n+'점'} aria-pressed={n===s.rating}
      onClick={()=>write({...s,rating:n,saved:false})}><Star size={26} fill="currentColor" data-on={n<=s.rating}/></button>)}</div>
    <input aria-label="한 줄 후기" placeholder="한 줄 후기 (선택)" maxLength={120} value={s.note} onChange={e=>write({...s,note:e.target.value,saved:false})}/>
    <button type="button" className={s.saved?'':'op-em'} disabled={s.saved} onClick={()=>write({...s,saved:true})}>
      {s.saved&&<Check size={14}/>}{s.rating}점 {s.saved?'평가 완료':'저장'}</button>
  </>
}
function Discuss(p:Details){
  const [messages,write]=useSession<string[]>(p,[])
  const [q,set]=useState(''),[page,select]=useState(0)
  const pages=Math.ceil(messages.length/2)
  return <>
    <Heading icon={MessageCircle} aside={<small>미리보기</small>}>{p.subject} 대화</Heading>
    <div className="op-messages" aria-live="polite">
      <div>{p.subject} 이야기를 나눠 볼까요?</div>
      {!messages.length&&<small>메시지를 남겨 보세요.</small>}
      {messages.slice(page*2,page*2+2).reverse().map((msg,i)=><div key={i} className="op-mine">{msg}</div>)}
    </div>
    {pages>1&&<Pager page={page} count={pages} select={select}/>}
    <Entry label="메시지 입력" value={q} set={set} icon={Send} name="메시지 보내기" add={()=>{
      write([q.trim(),...messages]);set('');select(0)
    }}/>
  </>
}
// Two original, locally synthesized chime patterns. Audio starts only on a
// user gesture. The AudioContext and its sources are closed on navigation.
const melodies=[
  {title:'아침 이슬',notes:[60,67,71,76,79,76,71,67,57,64,71,72,76,74,72,64]},
  {title:'달빛 산책',notes:[62,69,72,76,74,72,69,65,60,67,71,74,79,74,71,67]}
]
const duration=32
function chimes(context:AudioContext,index:number){
  const rate=22050,buffer=context.createBuffer(1,rate*duration,rate)
  const out=buffer.getChannelData(0),pattern=melodies[index].notes
  for(let beat=0;beat<duration*2;beat++){
    const offset=beat*rate/2,frequency=440*2**((pattern[beat%pattern.length]-69)/12)
    for(let i=0;i<rate*1.5&&i+offset<out.length;i++){
      const t=i/rate,angle=t*frequency*Math.PI*2
      out[i+offset]+=.12*Math.min(t*80,1)*Math.exp(-4*t)*(Math.sin(angle)+.2*Math.sin(angle*2))
    }
  }
  return buffer
}
function PlayTool(p:Details){
  const [s,write]=useSession(p,{track:0,at:0})
  const [playing,setPlaying]=useState(false),[time,setTime]=useState(s.at),[error,setError]=useState(false)
  const audio=useRef<AudioContext|null>(null)
  useEffect(()=>()=>{
    void audio.current?.close()
    audio.current=null
  },[p.live])
  useEffect(()=>{
    const context=audio.current
    if(!playing||!p.live||!context)return
    const source=context.createBufferSource()
    source.buffer=chimes(context,s.track)
    source.connect(context.destination)
    const start=context.currentTime
    source.start(0,s.at)
    const handle=window.setInterval(()=>setTime(Math.min(duration,s.at+context.currentTime-start)),150)
    source.onended=()=>{setPlaying(false);write({...s,at:0});setTime(0)}
    return ()=>{window.clearInterval(handle);source.onended=null;source.stop();source.disconnect()}
  },[playing,s.at,s.track,p.live])
  const seek=(at:number)=>{
    const done=at>=duration
    if(done)setPlaying(false)
    write({...s,at:done?0:at});setTime(done?0:at)
  }
  const toggle=async()=>{
    if(!p.live)return
    if(playing){setPlaying(false);write({...s,at:time>=duration?0:time});return}
    try{
      const context=audio.current??=new AudioContext()
      await context.resume()
      if(audio.current===context){setError(false);setPlaying(true)}
    }catch{setError(true)}
  }
  return <>
    <Heading icon={Disc3} aside={<small>샘플 음원</small>}>{/(?:듣기|재생|음악|소리)$/.test(p.subject)?p.subject:p.subject+' 재생'}</Heading>
    <div className="op-player">
      <div className="op-art" data-playing={playing}><Disc3 size={39}/></div>
      <div><b>{melodies[s.track].title}</b><small>{error?'오디오를 확인하세요':clock(playing?time:s.at)+' / '+clock(duration)}</small></div>
    </div>
    <input type="range" aria-label="재생 위치" min={0} max={duration} value={playing?time:s.at} step={.1}
      onChange={e=>seek(Number(e.target.value))}/>
    <div className="op-line">
      <button type="button" aria-label="처음부터" onClick={()=>{setPlaying(false);seek(0)}}><RotateCcw size={16}/></button>
      <button type="button" className="op-em op-grow" onClick={toggle}>{playing?<><Pause size={16}/>일시 정지</>:<><Play size={16}/>재생</>}</button>
      <button type="button" aria-label="다음 곡" onClick={()=>{write({at:0,track:(s.track+1)%melodies.length});setTime(0)}}><SkipForward size={16}/></button>
    </div>
  </>
}

function Order(p:Details){
  const [order,write]=useSession(p,{quantity:1,option:0,price:12000})
  const qty=order.quantity
  const update=(by:number)=>write({...order,quantity:Math.max(1,Math.min(99,qty+by))})
  return <>
    <Heading icon={ShoppingBag} aside={<small>주문 체험</small>}>{p.subject} 주문</Heading>
    <div className="op-segments">{['기본','선물 포장'].map((label,i)=>
      <button key={label} aria-pressed={order.option===i} onClick={()=>write({...order,option:i})}>{label}</button>)}</div>
    <div className="op-line op-step">
      <button aria-label="수량 줄이기" disabled={qty===1} onClick={()=>update(-1)}><Minus size={16}/></button>
      <b>{qty}개</b>
      <button aria-label="수량 늘리기" className="op-em" disabled={qty===99} onClick={()=>update(1)}><Plus size={16}/></button>
    </div>
    <div className="op-answer"><b>예상 금액</b><strong aria-live="polite">{number((order.price+order.option*1000)*qty)}원</strong></div>
    <small>예시 금액이에요. 실제 주문이나 결제는 진행되지 않아요.</small>
  </>
}
const views:Record<string,(p:Details)=>ReactNode>={
  order:Order,
  calculate:Calculate,compare:Compare,vote:Poll,timer:Watch,track:Track,checklist:ListTool,map:MapTool,
  record:Log,schedule:Schedule,search:ListTool,review:Review,alert:Alert,save:ListTool,play:PlayTool,discuss:Discuss
}
// Keep labels legible on user-selected bright and pastel accents.
function palette(accent:string){
  const tone=/^#[0-9a-f]{6}$/i.test(accent)?accent:'#2c5be3'
  const rgb=[1,3,5].map(i=>parseInt(tone.slice(i,i+2),16))
  const luminance=(channel:number)=>{
    const n=channel/255
    return n<=.04045?n/12.92:((n+.055)/1.055)**2.4
  }
  while(.2126*luminance(rgb[0])+.7152*luminance(rgb[1])+.0722*luminance(rgb[2])>.18){
    rgb.forEach((n,i)=>rgb[i]=Math.floor(n*.93))
  }
  return {'--op-tone':tone,'--op-brand':'rgb('+rgb.join(',')+')'} as CSSProperties
}
export function OpenTool({kind,subject,accent,sessionId,live,locations,month}:Props){
  if(!Object.hasOwn(views,kind))return null
  const View=views[kind],id=locations?.length?JSON.stringify([sessionId,kind,locations]):sessionKey(sessionId,kind)
  return <div className="op-tool" data-kind={kind} inert={!live} style={palette(accent)}>
    <View month={month} locations={locations} key={id+'-'+live} id={id} kind={kind} subject={subject.trim()||'나의'} live={live}/>
  </div>
}
