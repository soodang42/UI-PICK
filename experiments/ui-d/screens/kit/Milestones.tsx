import {useEffect,useId,useState} from 'react'
import {ArrowRight,Bell,CalendarCheck,CheckCircle2,Hourglass,RefreshCcw,SquarePen,Bookmark,CalendarDays,Check,ChevronDown,ChevronLeft,ChevronRight,Clock3,FileCheck2,FolderOpen,Info,LoaderCircle,Pause,Play,RefreshCw,RotateCcw,Square,Sparkles,Ticket,Trash2,Undo2,X} from 'lucide-react'
import {Picture} from './Picture'
import './milestones.css'

type Context={app:any,id:string,title:string,action:string,features:string[],steps:string[]}
const dates=['date-picker','pro-month','pro-dates','pro-week','pro-wizard','pro-direct']
const seq=(n:number)=>Array.from({length:n},(_,i)=>i)
const two=(n:number)=>String(n).padStart(2,'0')
const dow='일월화수목금토'
// Calendar arithmetic uses civil dates. Reading the device's local date once avoids DST jumps.
const civil=(y:number,m:number,d:number)=>new Date(Date.UTC(y,m,d,12))
const year=(d:Date)=>d.getUTCFullYear(),month=(d:Date)=>d.getUTCMonth(),day=(d:Date)=>d.getUTCDate()
const offset=(d:Date,n:number)=>civil(year(d),month(d),day(d)+n)
const today=()=>{const now=new Date();return civil(now.getFullYear(),now.getMonth(),now.getDate())}
const short=(d:Date)=>(month(d)+1)+'월 '+day(d)+'일 ('+dow[d.getUTCDay()]+')'
const dateLabel=(d:Date)=>year(d)+'년 '+short(d)
const dateKey=(d:Date)=>year(d)+'-'+two(month(d)+1)+'-'+two(day(d))
const times=['09:00','10:30','13:00','14:30','16:00','17:30']
const inputs=['연도','월','일','시','분']
const initialFields=(d:Date)=>[String(year(d)),two(month(d)+1),two(day(d)),'10','30']
function readDate(fields:string[]){
 const [y,m,d,h,min]=fields.map(Number)
 const date=civil(y,m-1,d)
 let error=''
 if(fields.some((s,i)=>!s||s.length>(i===0?4:2)||!/^[0-9]+$/.test(s)))error='모든 칸에 숫자를 입력해 주세요.'
 else if(y<1000||y>9999)error='연도는 네 자리로 입력해 주세요.'
 else if(m<1||m>12)error='월은 1부터 12까지 입력할 수 있어요.'
 else if(d<1||month(date)!==m-1)error=m+'월은 '+day(civil(y,m,0))+'일까지 있어요.'
 else if(h>23||min>59)error='시간은 00시 00분부터 23시 59분까지 입력해 주세요.'
 return {date,time:two(h)+':'+two(min),error}
}

function Calendar({id,title,action}:Context){
 const [base]=useState(today)
 const [picked,choose]=useState(base),[anchor,view]=useState(base)
 const [clock,setClock]=useState(times[1]),[stage,next]=useState(0)
 const [entries,select]=useState<string[]>([])
 const [fields,write]=useState(()=>initialFields(base))
 const [saved,save]=useState(false)
 const helper=useId()
 const wizard=id==='pro-wizard',week=id==='pro-week',direct=id==='pro-direct'
 const strip=id==='pro-dates',weekly=strip||week,full=id==='pro-month'
 const cursor=civil(year(anchor),month(anchor),1),start=weekly?offset(anchor,-anchor.getUTCDay()):offset(cursor,-cursor.getUTCDay())
 const cells=weekly?7:Math.ceil((cursor.getUTCDay()+day(civil(year(anchor),month(anchor)+1,0)))/7)*7
 const days=seq(cells).map(i=>offset(start,i)),end=days.at(-1)!
 const titleMonth=year(cursor)+'년 '+(month(cursor)+1)+'월'
 const span=year(start)+'년 '+(month(start)+1)+'.'+day(start)+' – '+(year(start)!==year(end)?year(end)+'년 ':'')+(month(end)+1)+'.'+day(end)
 const jump=(n:number)=>view(weekly?offset(anchor,7*n):civil(year(anchor),month(anchor)+n,1))
 const pick=(d:Date)=>{choose(d);view(d)}
 const directValue=readDate(fields)
 const date=direct?directValue.date:picked
 const selected=entries.map(s=>{
  const [stamp,t]=s.split(' '),[y,m,d]=stamp.split('-').map(Number)
  return {date:dateLabel(civil(y,m-1,d)),stamp,time:t}
 })
 const labels=week?selected.map(s=>s.date+'　'+s.time):[dateLabel(date)+(wizard||direct?'　'+(direct?directValue.time:clock):'')]
 const toggle=(key:string)=>select(items=>items.includes(key)?items.filter(t=>t!==key):[...items,key].sort())
 const heading=<div className="ms-line ms-calendar-nav">
  <button aria-label={weekly?'이전 주':'이전 달'} onClick={()=>jump(-1)}><ChevronLeft size={20}/></button>
  <strong aria-live="polite">{weekly?span:titleMonth}</strong>
  <button aria-label={weekly?'다음 주':'다음 달'} onClick={()=>jump(1)}><ChevronRight size={20}/></button>
 </div>
 const calendar=<div className="ms-calendar">
  {heading}
  <div className={'ms-days'+(strip?' ms-strip':'')+(full?' ms-month':'')}>
   {!strip&&[...dow].map((d,i)=><span key={d} data-sunday={i===0}>{d}</span>)}
   {days.map((d,i)=>!weekly&&month(d)!==month(cursor)?<i key={i}/>:<button key={i}
    aria-label={dateLabel(d)} aria-pressed={+d===+picked} aria-current={+d===+base?'date':undefined}
    data-sunday={!d.getUTCDay()} onClick={()=>pick(d)}>
    {strip&&<small>{dow[d.getUTCDay()]}</small>}{day(d)}
   </button>)}
  </div>
  {!wizard&&<div className="ms-jumps">
   {[0,1,7].map((n,i)=><button key={n} aria-pressed={+picked===+offset(base,n)} onClick={()=>pick(offset(base,n))}>{['오늘','내일','일주일 뒤'][i]}</button>)}
  </div>}
 </div>
 const selectedDays=new Set(selected.map(s=>s.stamp))
 const grid=<div className="ms-calendar">
  {heading}
  <div className="ms-week">
   <Clock3 size={15}/>
   {days.map(d=><b key={+d} data-sunday={!d.getUTCDay()} data-selected={selectedDays.has(dateKey(d))}
    aria-current={+d===+base?'date':undefined}>{dow[d.getUTCDay()]}<small>{day(d)}</small></b>)}
   {times.map(time=><div key={time}><time dateTime={time}>{time}</time>{days.map(d=>{
    const key=dateKey(d)+' '+time,on=entries.includes(key)
    return <button key={key} aria-label={dateLabel(d)+' '+time} aria-pressed={on} onClick={()=>toggle(key)}>
     {on?<Check size={16} strokeWidth={2.8}/>:<i/>}
    </button>
   })}</div>)}
  </div>
  <div className="ms-line"><p>여러 시간을 함께 고를 수 있어요.</p>
   <button className="ms-link" onClick={()=>select([])} disabled={!entries.length}>선택 해제</button>
  </div>
 </div>
 const summary=<div className="ms-summary" aria-live="polite">
  {saved?<CalendarCheck size={21}/>:<CalendarDays size={21}/>}<div>
   <small>{saved?'저장한 일정':week?'선택한 시간 '+entries.length+'개':'선택한 일정'}</small>
   {labels.map((label,i)=><div key={label} className="ms-line">{week?
    <><b>{selected[i].date}</b><time>{selected[i].time}</time></>:<b>{label}</b>}
    {!saved&&week&&<button aria-label={label+' 선택 취소'} onClick={()=>toggle(entries[i])}><X size={16}/></button>}
   </div>)}
  </div>
 </div>
 const inputsForm=<>
  <div className="ms-fields" role="group" aria-label="날짜 및 시각" aria-describedby={helper}>
   {inputs.map((label,i)=><label key={label}>{label}
    <input type="text" inputMode="numeric" autoComplete="off" maxLength={i?2:4} value={fields[i]} onFocus={e=>e.currentTarget.select()}
     onChange={e=>write(fields.map((old,k)=>k===i?e.target.value:old))}/>
   </label>)}
  </div>
  <p id={helper} role="status" className={directValue.error?'ms-alert':''}>{directValue.error||'시각은 24시간제로 입력해 주세요.'}</p>
 </>
 return <>
  <div className="ms-caption"><CalendarDays size={17}/>{title}</div>
  {(saved||wizard||strip||direct)&&<h3>{saved?'일정을 저장했어요':wizard?['날짜를 골라 주세요','몇 시가 좋으세요?','일정을 확인해 주세요'][stage]:action}</h3>}
  {wizard&&!saved&&<div className="ms-wizard">{['날짜','시간','확인'].map((name,i)=>
   <button key={name} aria-current={i===stage?'step':undefined} disabled={i>stage} onClick={()=>next(i)}>
    <i>{i<stage?<Check size={14} strokeWidth={2.6}/>:i+1}</i>{name}
   </button>)}</div>}
  {!saved&&(direct?inputsForm:week?grid:!wizard||stage===0?calendar:stage===1?
   <div className="ms-times">{times.map(t=><button key={t} aria-pressed={clock===t} onClick={()=>setClock(t)}>{t}</button>)}</div>:null)}
  {(!direct||!directValue.error)&&summary}
  {(saved||(wizard&&stage===2))&&<b>{action}</b>}
  <div className="ms-ops">
   {saved?<button className="ms-main" onClick={()=>{next(0);save(false)}}><SquarePen size={17}/>일정 변경</button>:<>
    {wizard&&stage>0&&<button className="ms-alt" onClick={()=>next(stage-1)}>이전</button>}
    <button className="ms-main" disabled={(direct&&!!directValue.error)||(week&&!entries.length)}
     onClick={()=>wizard&&stage<2?next(stage+1):save(true)}>{wizard&&stage<2?(stage?'선택 확인':'시간 선택'):'일정 저장'}<ArrowRight size={17}/></button>
   </>}
  </div>
  {saved&&<p>이 화면에만 저장돼요. 실제 예약이나 알림은 등록되지 않아요.</p>}
 </>
}


function WorkList({items}:{items:string[]}){
 return <ol className="ms-list">
  {items.map((s,i)=><li key={i}><span>{two(i+1)}</span><b>{s}</b><Check size={18}/></li>)}
 </ol>
}

function Loading({app,id,title,action,features}:Context){
 const button=id==='loading-button',ghost=id==='skeleton'
 const [phase,setPhase]=useState(button?'ready':'busy')
 const busy=phase==='busy',done=phase==='done'
 const [name,type]=useState(action)
 useEffect(()=>{
  if(!busy)return
  const t=window.setTimeout(()=>setPhase('done'),button?2100:3600)
  return ()=>clearTimeout(t)
 },[busy,button])
 return <>
  <div className="ms-caption"><FolderOpen size={17}/>{title}</div>
  <h3>{button?'작업 기록':action}</h3>
  {button?<div className="ms-paper">
   <label>기록 이름<input value={name} disabled={busy||done} maxLength={60} onChange={e=>type(e.target.value)}/></label>
   <WorkList items={features}/>
   <button className="ms-main" aria-busy={busy} disabled={busy||!name.trim()} onClick={()=>setPhase(done?'ready':'busy')}>
    {busy?<><LoaderCircle className="ms-spin" size={19}/>저장 중…</>:done?'기록 수정':'기록 저장'}
   </button>
   <p role="status">{done?'이 화면에 기록을 저장했어요.':!name.trim()?'기록 이름을 적어 주세요.':'저장할 항목을 확인해 주세요.'}</p>
  </div>:<>
   <div className="ms-load" aria-busy={busy}>
    {busy?ghost?<div className="ms-ghost" aria-hidden>
      <i/>{features.map((_,i)=><div key={i}><i/><i/></div>)}
     </div>:<div className="ms-busy"><LoaderCircle className="ms-spin" size={54} strokeWidth={1.7}/></div>
     :<><div className="ms-cover"><Picture app={app} i={0}/><b><FileCheck2 size={19}/>{features.length}개 항목</b></div><WorkList items={features}/></>}
   </div>
   <div className="ms-line"><span role="status">{busy?'목록을 불러오는 중…':'목록을 불러왔어요.'}</span>
    <button className="ms-link" onClick={()=>setPhase(busy?'done':'busy')}>{!busy&&<RefreshCw size={15}/>}{busy?'바로 보기':'다시 불러오기'}</button>
   </div>
  </>}
 </>
}

function Progress({app,id,title,action,features,steps}:Context){
 const manual=id==='pro-steps',compact=id==='progress-toast'
 const items=compact?features:steps
 const [running,run]=useState(compact)
 const [value,set]=useState(manual?Math.min(1,items.length-1):compact?0:.36*items.length)
 const index=Math.floor(value),done=index===items.length
 const percent=Math.floor(value/items.length*100)
 const [marked,mark]=useState<number[]>([0])
 useEffect(()=>{
  if(!running)return
  if(done){run(false);return}
  const tick=setInterval(()=>set(n=>Math.min(items.length,n+items.length/70)),110)
  return ()=>clearInterval(tick)
 },[running,done,items.length])
 const stop=()=>{run(false);set(0)}
 const toggle=()=>{if(done)set(0);run(done||!running)}
 const meter=<div className="ms-meter" role="progressbar" aria-label="전체 진행률" aria-valuenow={percent}>
  <i style={{width:percent+'%'}}/>
 </div>
 const resume=done?<RefreshCw size={17}/>:running?<Pause size={17}/>:<Play size={17}/>
 const toggleText=done?'다시 시작':running?'일시정지':value?'이어서 진행':'시작'
 const controls=<div className="ms-ops">
  {!done&&value>0&&<button className="ms-alt" onClick={stop}><Square size={13}/>중단</button>}
  <button className="ms-main" onClick={toggle}>{resume}{toggleText}</button>
 </div>
 const heading=<div className="ms-caption"><FolderOpen size={17}/>{title}</div>
 if(compact)return <>
  {heading}<h3>{action}</h3>
  <div className="ms-bookmarks">
   {items.map((t,i)=><button key={i} aria-pressed={marked.includes(i)}
     onClick={()=>mark(prev=>prev.includes(i)?prev.filter(x=>x!==i):[...prev,i])}>
     <Picture app={app} i={i%3}/><b>{t}</b><Bookmark size={19} fill={marked.includes(i)?'currentColor':'none'}/>
   </button>)}
  </div>
  <p>목록을 정리하는 동안에도 관심 항목을 바꿀 수 있어요.</p>
  {running?<div className="ms-floating"><LoaderCircle className="ms-spin" size={19}/><div>
   <b role="status">정리 중 · {index} / {items.length}개 완료</b>{meter}
   </div><button onClick={stop}>중단</button>
  </div>:<><div className="ms-summary" role="status">{done?<Check size={20}/>:<Square size={15}/>}{done?items.length+'개 항목 정리 완료':'목록 정리를 중단했어요.'}</div>{controls}</>}
 </>
 const status=done?'완료':manual?(index+1)+'단계 진행 중':running?'진행 중':value?'일시정지':'시작 전'
 return <>
  {heading}{!manual&&<h3>{done?'모든 단계를 마쳤어요':action}</h3>}
  <div className="ms-progress">
   {manual?<div className="ms-line">
    <div role="status" aria-atomic="true">
     <b>{status} · 총 {items.length}단계</b>
     <h3>{done?'모든 단계를 마쳤어요':items[index]}</h3>
    </div>
    <div className="ms-meter ms-dial" role="progressbar" aria-label="전체 진행률" aria-valuenow={percent}>
     <svg viewBox="0 0 80 80" fill="none" strokeWidth="7" aria-hidden="true">
      <circle cx="40" cy="40" r="35" stroke="var(--ms-line)"/>
      <circle cx="40" cy="40" r="35" stroke="var(--ui-accent)" strokeLinecap="round" pathLength="100"
       strokeDasharray={percent+' 100'} transform="rotate(-90 40 40)"/>
     </svg>
     <strong className="ms-count">{percent}<small>%</small></strong>
    </div>
   </div>:<>
    <div className="ms-line">
     <b role="status">{status} · 총 {items.length}단계</b>
     <strong className="ms-count">{percent}<small>%</small></strong>
    </div>
    {meter}
   </>}
  </div>
  <div className="ms-stages">
   {items.map((t,i)=>{
    const state=index>i?'완료':index===i?manual||running?'진행 중':value?'일시정지':'준비':'예정'
    const body=<><i>{index>i?<Check size={16} strokeWidth={3}/>:i+1}</i><b>{t}</b><small>{state}</small>
     {manual&&index!==i&&<ChevronRight size={16} aria-hidden="true"/>}</>
    return manual?<button key={i} data-done={index>i} aria-current={index===i?'step':undefined} onClick={()=>set(i)}>{body}</button>:
     <div key={i} data-done={index>i} aria-current={index===i?'step':undefined}>{body}</div>
   })}
  </div>
  {manual?<button className="ms-main" onClick={()=>set(done?0:index+1)}>{done?'처음부터 보기':index===items.length-1?'마치기':'다음 단계'}<ArrowRight size={17}/></button>:controls}
 </>
}

function Queue({title}:Context){
 const [ahead,set]=useState(3)
 const [status,update]=useState('waiting')
 const waiting=status==='waiting',ready=waiting&&ahead===0
 const badge=ready?'내 차례':waiting?'대기 중':status==='cancelled'?'취소':'입장 완료'
 return <>
  <div className="ms-ticket" data-active={waiting}>
   <div className="ms-line">
    <b><Ticket size={20}/>{title}</b>
    <span>{ready?<Bell size={14}/>:waiting?<Hourglass size={14}/>:status==='cancelled'?<X size={14}/>:<Check size={14}/>}{badge}</span>
   </div>
   <div className="ms-serial">
    <span>내 대기번호</span>
    <strong>004</strong>
    <div aria-hidden="true" className="ms-barcode"/>
   </div>
   <div role="status" aria-atomic="true">
    {waiting&&!ready?<div className="ms-line">
     <b>내 앞에 <strong key={ahead}>{ahead}</strong>팀</b>
     <span>다음 입장 <b>{String(4-ahead).padStart(3,'0')}</b></span>
    </div>:<b>{ready?'지금 입장할 수 있어요':status==='cancelled'?'대기를 취소했어요.':'입장을 마쳤어요.'}</b>}
    {waiting&&<div className="ms-line ms-queue" aria-hidden="true">
     {seq(4).map(i=><i key={i} data-called={i<3-ahead}>{i<3-ahead?<Check size={18}/>:i===3?'나':String(i+1).padStart(3,'0')}</i>)}
    </div>}
   </div>
  </div>
  <div className="ms-ops">
   {waiting&&<button className="ms-alt" onClick={()=>update('cancelled')}>대기 취소</button>}
   <button className="ms-main" onClick={()=>{
    if(!waiting){set(3);update('waiting')}
    else if(ahead)set(ahead-1)
    else update('entered')
   }}>{!waiting?'다시 대기':ahead?'순번 갱신':'입장하기'}{waiting&&!ahead?<ArrowRight size={17}/>:<RefreshCcw size={17}/>}</button>
  </div>
  {waiting&&ahead>0&&<p>갱신할 때마다 한 팀씩 입장하는 체험이에요.</p>}
 </>
}


function Feedback({app,id,title,action,features}:Context){
 const undo=id==='snackbar',banner=id==='top-banner',toast=id==='toast'
 const [hidden,hide]=useState<number[]>([])
 const [last,setLast]=useState<{i:number,text:string}>()
 const [read,mark]=useState(false),[open,show]=useState(false)
 const [paused,pause]=useState(false)
 const detailId=useId()
 useEffect(()=>{
  if(!last||paused)return
  const timer=window.setTimeout(()=>setLast(undefined),undo?6400:2900)
  return ()=>clearTimeout(timer)
 },[last,paused,undo])
 const change=(i:number)=>{
  const clear=hidden.includes(i)
  hide(clear?hidden.filter(k=>k!==i):[...hidden,i])
  setLast({i,text:undo?'목록에서 삭제했어요.':clear?'관심 목록에서 뺐어요.':'관심 목록에 추가했어요.'})
 }
 const restore=()=>{hide([]);setLast(undefined);pause(false)}
 return <>
  {banner&&!read&&<div className="ms-banner">
   <button aria-expanded={open} aria-controls={detailId} onClick={()=>show(!open)}>
    <Bell size={19}/><b>새 소식 · {title}</b><ChevronDown size={18}/>
   </button>
   <div id={detailId} hidden={!open}><b>{features[0]}</b>
    <p>새로 정리한 항목을 아래 목록에서 확인하세요. 다시 보고 싶은 항목은 관심 목록에 추가할 수 있어요.</p>
    <button onClick={()=>mark(true)}>읽음으로 표시<Check size={15}/></button>
   </div>
  </div>}
  <div className="ms-caption"><Bookmark size={17}/>{title}{toast&&<small>관심 항목 {hidden.length}개</small>}</div>
  {!toast&&<h3>{undo?'저장한 항목 '+(features.length-hidden.length)+'개':action}</h3>}
  <div className="ms-bookmarks">
   {features.map((s,i)=>undo&&hidden.includes(i)?null:
    <button key={i} onClick={()=>change(i)} aria-label={s+(undo?' 삭제':' 관심 항목')} aria-pressed={undo?undefined:hidden.includes(i)}>
     <Picture app={app} i={i%3}/><b>{toast&&<small aria-hidden="true">{two(i+1)}</small>}{s}</b>{undo?<Trash2 size={19}/>:<Bookmark size={19} fill={hidden.includes(i)?'currentColor':'none'}/>}
    </button>)}
  </div>
  {undo&&hidden.length===features.length&&<p>저장한 항목이 없어요.</p>}
  {!toast&&<div className="ms-line">
   {undo?<button className="ms-link" onClick={restore} disabled={!hidden.length}><RotateCcw size={16}/>모두 복원</button>:
    <p>관심 항목 {hidden.length}개</p>}
   {banner&&read&&<button className="ms-link" onClick={()=>{show(false);mark(false)}}>새 소식 다시 보기</button>}
  </div>}
  <div role="status" className="ms-feedback" aria-live="polite" aria-atomic="true">
   {last&&<div className={'ms-floating'+(undo?'':' ms-brief')} onMouseEnter={()=>pause(true)} onMouseLeave={()=>pause(false)}
    onFocus={()=>pause(true)} onBlur={()=>pause(false)}>
    {undo?<Trash2 size={17}/>:<CheckCircle2 size={19}/>}<b>{toast&&<small>{features[last.i]}</small>}{last.text}</b>
    {undo&&<button onClick={()=>{hide(hidden.filter(i=>i!==last.i));pause(false);setLast(undefined)}}><Undo2 size={16}/>취소</button>}
   </div>}
  </div>
 </>
}

function RecordForm({id,title,action,features}:Context){
 const success=id==='success-state'
 const [saved,save]=useState(success)
 const [name,type]=useState(success?action:'')
 const [open,show]=useState(false)
 const helper=useId()
 const valid=!!name.trim()
 return saved?<div className="ms-success" role="status">
  <div className="ms-check"><Sparkles size={22}/><Check strokeWidth={2.8} size={36}/><Sparkles size={15}/></div>
  <h3>기록을 저장했어요</h3>
  <p>{title} · 이 화면에서만 볼 수 있어요.</p>
  <div className="ms-paper">
   <b>{name}</b>
   <button className="ms-link" aria-expanded={open} onClick={()=>show(!open)}>저장한 항목 {features.length}개<ChevronDown size={17}/></button>
   {open&&<WorkList items={features}/>}
  </div>
  <button className="ms-main" onClick={()=>{save(false);show(false)}}><SquarePen size={17}/>기록 수정</button>
 </div>:<>
  <div className="ms-caption"><FileCheck2 size={17}/>{title}</div>
  <h3>{action}</h3>
  <div className="ms-paper">
   <label>기록 이름<input value={name} maxLength={60} onChange={e=>type(e.target.value)} aria-invalid={!valid} aria-describedby={helper} placeholder="기록 이름을 적어 주세요"/></label>
   <div id={helper} className="ms-inline">
    {valid?<span><Check size={17}/>저장할 수 있는 이름이에요.</span>:<>
     <button aria-expanded={open} onClick={()=>show(!open)}><Info size={17}/>이름을 입력해 주세요<ChevronDown size={16}/></button>
     {open&&<div><p>이름이 있으면 여러 기록을 구분하기 쉬워요. 아래 제목을 눌러 바로 채워 보세요.</p>
      <button onClick={()=>type(action)}>{action}<ArrowRight size={16}/></button>
     </div>}
    </>}
   </div>
   <WorkList items={features}/>
  </div>
  <button className="ms-main" disabled={!valid} onClick={()=>{save(true);show(false)}}><FileCheck2 size={18}/>기록 저장</button>
 </>
}

export function Milestones({id,app,v}:{id:string,app:any,v:number}){
 const spec=app.specs[v]
 const features=app.features?.length?app.features:[spec.title]
 const props:Context={app,id,title:app.title,action:spec.action||spec.title,features,steps:spec.steps?.length?spec.steps:features}
 return <div key={id} data-ui-demo={id} className="ms-demo">
  {dates.includes(id)?<Calendar {...props}/>:id==='waiting-queue'?<Queue {...props}/>:
   ['loading-button','spinner','skeleton'].includes(id)?<Loading {...props}/>:
   ['progress-bar','progress-toast','pro-steps'].includes(id)?<Progress {...props}/>:
   ['success-state','inline-notice'].includes(id)?<RecordForm {...props}/>:<Feedback {...props}/>}
 </div>
}
