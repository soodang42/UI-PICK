import {useEffect,useId,useRef,useState} from 'react'
import type {CSSProperties,PointerEvent} from 'react'
import {
  AlertTriangle, Archive, ArrowDown, ArrowRight, ArrowUp, Bell, Bookmark, Calendar, Check,
  ChevronDown, ChevronLeft, ChevronRight, CircleCheck, Clock3, CloudOff, Copy,
  Ellipsis, FileText, GripVertical, Heart, Home, Inbox, Layers, LoaderCircle,
  Menu, Paintbrush, Plus, RefreshCw, RotateCcw, Search, Send, Star, Trash2, Undo2, Upload, User, X
} from 'lucide-react'
import {art,styles} from '../visual'
import {entranceEffects} from '../studio/entrance'
import {items} from './catalog'
import {Extended,extended} from './Extended'
import './demos.css'
import './variants.css'

export const variants=styles.map(s=>s.name)
export const positions=['기본','위','가운데','아래']
export const motions=['기본',...entranceEffects]
type Props={id:string;label?:string;showcase?:boolean;variant?:string;motion?:string;position?:string;accent?:string;onResult?:(ok:boolean,text?:string)=>void;speed?:number;guide?:boolean}
const examples=[
  {name:'반려견 미용',info:'금요일 오후 2시',art:art('pet'),color:'#d8e8ff'},
  {name:'전공책 거래',info:'도서관 앞 직거래',art:art('book'),color:'#ffead6'},
  {name:'영어 스터디',info:'토요일 오전 9시',art:art('study'),color:'#ccefe7'}
]

function useDelay(callback:()=>void,ms:number,active:boolean,epoch=0){
  const fn=useRef(callback)
  fn.current=callback
  useEffect(()=>{
    if(active){
      const timeout=window.setTimeout(()=>fn.current(),ms)
      return ()=>window.clearTimeout(timeout)
    }
  },[ms,active,epoch])
}

function Notice({id,showcase,label,variant,onResult}:Props) {
  const [open,setOpen]=useState(!!showcase)
  const [initial,setInitial]=useState(!!showcase)
  const [value,setValue]=useState('')
  const [paused,setPaused]=useState(false)
  const [epoch,setEpoch]=useState(0)
  const button=useRef<HTMLButtonElement>(null)
  const focusArea=useRef<HTMLDivElement>(null)
  const tooltipId=useId()
  const toast=id==='toast',snack=id==='snackbar',tooltip=id==='tooltip',pop=id==='popover'
  const sheet=id==='bottom-sheet',action=id==='action-sheet',alert=id==='alert-dialog'
  const illustration=variant==='Illustration'
  const retro=variant==='Retro Pixel'
  useDelay(()=>setOpen(false),toast?2300:4600,(toast||snack)&&open&&!paused&&!initial,epoch)
  function show(){
    setEpoch(n=>n+1)
    setOpen(true);setInitial(false);setPaused(false)
    setValue(snack?'삭제됨':toast?'저장 완료':'')
  }
  function close(text=''){
    if(onResult)return onResult(!!text&&text!=='취소했어요',text)
    const returnFocus=focusArea.current?.contains(document.activeElement)
    setOpen(false);setValue(text);setInitial(false)
    if(returnFocus)requestAnimationFrame(()=>button.current?.focus({preventScroll:true}))
  }
  useEffect(()=>{
    if(open&&!initial&&!toast&&!snack&&!tooltip)
      focusArea.current?.querySelector('button')?.focus({preventScroll:true})
  },[open,initial,toast,snack,tooltip])
  const trigger=label||(toast?'저장하기':snack?'목록에서 삭제':sheet?'시간 선택':action?'더 보기':alert?'삭제하기':'창 열기')
  if(toast||snack)return <div className="ld-stack">
    <button ref={button} className="ld-btn ld-raised" onClick={show}>{toast?<Bookmark/>:<Trash2/>}{trigger}</button>
    {open?<div key={epoch} role="status" className={'ld-message'+(snack?' ld-sbar':'')}
      onMouseEnter={()=>setPaused(true)} onMouseLeave={()=>setPaused(false)}
      onFocus={()=>setPaused(true)} onBlur={()=>setPaused(false)}>
      {toast?<>{illustration?<img className="ld-mascot" src={art('pet')} alt=""/>:<CircleCheck/>} 저장했어요<button aria-label="안내 닫기" onClick={()=>close('저장 완료')}><X/></button></>:
        <>삭제했어요<button onClick={()=>close('항목을 복구했어요')}><Undo2/>실행 취소</button></>}
      {!paused&&!initial&&<i/>}
    </div>:<small role="status">{value||'버튼을 눌러 보세요'}</small>}
  </div>
  if(tooltip)return <div className="ld-stack" onKeyDown={e=>{if(e.key==='Escape'){e.stopPropagation();close()}}}>
    <div className="ld-hint-slot">{open&&<span id={tooltipId} className="ld-hint" role="tooltip">{label||'나중에 볼 항목에 저장'}</span>}</div>
    <button className="ld-btn ld-round ld-raised" onMouseEnter={show} onMouseLeave={()=>close()} onFocus={show} onBlur={()=>close()} onClick={show}
      aria-label="설명 보기" aria-describedby={open?tooltipId:undefined}><Bookmark/></button>
    <small>마우스를 올리거나 눌러 보세요</small>
  </div>
  if(pop)return <div className="ld-stack" onKeyDown={e=>{if(e.key==='Escape'){e.stopPropagation();close()}}}>
    {open&&<div className="ld-palette" role="group" aria-label="색상 선택" ref={focusArea}>
      {['#365dff','#ff813c','#18a782','#171e2e'].map((color,i)=>
        <button key={color} aria-label={['파랑','주황','초록','검정'][i]} style={{backgroundColor:color}} onClick={()=>close(color)}/>)}
    </div>}
    <button ref={button} className="ld-btn ld-raised" onClick={()=>open?close(value):show()} aria-expanded={open}>
      <Paintbrush color={value||'#386aff'}/>{label||'색상'}<ChevronDown/></button>
  </div>
  return <>
    <div className="ld-stack" inert={open}>
      <button ref={button} className={'ld-btn '+(alert?'ld-alert':'ld-primary')} onClick={show} aria-expanded={open}>
        {alert?<Trash2/>:sheet?<Clock3/>:action?<Ellipsis/>:<Layers/>}{trigger}
      </button>
      {value&&<small role="status">{value}</small>}
    </div>
    {open&&<div className={'ld-cover'+(sheet||action?' ld-dock':'')} ref={focusArea}
      onKeyDown={e=>{if(e.key==='Escape'){e.stopPropagation();close()}}} onClick={e=>{if(e.target===e.currentTarget)close()}}>
      <div className={'ld-box '+(action?'ld-actions':'')} role={alert?'alertdialog':'dialog'} aria-label={trigger}>
        {action?<>{([['사본 만들기',Copy],['보관하기',Archive],['닫기',X]] as const).map(([name,Icon])=>
          <button key={name} onClick={()=>close(name==='닫기'?'':name==='사본 만들기'?'사본을 만들었어요':'보관했어요')}><Icon/>{name}</button>)}</>:
        sheet?<><i/><div className="ld-row"><strong>{illustration?<img className="ld-mascot" src={art('study')} alt=""/>:<Clock3/>} 방문 시간</strong><button onClick={()=>close()} aria-label="시간 선택 닫기"><X/></button></div>
          <div className="ld-row">{['11:00','13:30','14:00'].map(t=><button className="ld-btn" key={t} onClick={()=>close(t+' 선택됨')}>{t}</button>)}</div></>:
        <>{retro&&<div className="ld-titlebar"><i/><i/><i/></div>}
          {illustration?<img src={art(alert?'pet':'study')} className="ld-mascot" alt=""/>:
            alert?<div className="ld-gem ld-warning"><AlertTriangle/></div>:<div className="ld-gem"><Bookmark/></div>}
          <strong>{alert?'항목을 삭제할까요?':'목록에 저장할까요?'}</strong>
          <div className="ld-row"><button className="ld-btn" onClick={()=>close('취소했어요')}>취소</button>
            <button className={'ld-btn '+(alert?'ld-alert':'ld-primary')} onClick={()=>close(alert?'삭제했어요':'저장했어요')}>{alert?'삭제':'저장'}</button>
          </div></>}
      </div>
    </div>}
  </>
}
function Buttons({id,label}:Props){
  const [on,setOn]=useState(false)
  const [busy,setBusy]=useState(false)
  const [count,setCount]=useState(0)
  const [value,setValue]=useState(0)
  useDelay(()=>{setBusy(false);setOn(true)},1550,busy)
  const loading=id==='loading-button'
  if(id==='toggle-button')return <button className={'ld-btn ld-fave ld-raised'+(on?' ld-loved':'')} aria-pressed={on} onClick={()=>setOn(!on)}>
    <Heart key={String(on)} fill={on?'currentColor':'none'}/>{label||'좋아요'} {12+Number(on)}</button>
  if(id==='floating-action-button')return <div className="ld-fab">
    <div role="status" key={count}><FileText/>메모 {count+1}개</div>
    <button aria-label={label||'메모 추가'} className="ld-btn ld-round ld-primary" onClick={()=>setCount(count+1)}><Plus/></button>
  </div>
  if(id==='slide-to-confirm')return <div className="ld-stack">
    <div className="ld-rail">
      <span>{on?'확정 완료':label||'밀어서 확정'}</span>
      <input type="range" min={0} max={100} value={value} aria-label="밀어서 확정" onChange={e=>{
        const next=Number(e.currentTarget.value)
        setValue(next);setOn(next===100)
      }} onPointerUp={()=>{if(value<100)setValue(0)}} onPointerCancel={()=>setValue(on?100:0)}/>
      <i style={{left:'calc('+(value/100)+' * (100% - 38px))'}}>{on?<Check/>:<ChevronRight/>}</i>
    </div>
    <button className="ld-link" onClick={()=>{setValue(on?0:100);setOn(!on)}}>{on?'다시 체험':'버튼으로 확정'}</button>
  </div>
  const secondary=id==='secondary-button'
  // A custom label can be tied to another screen or a pending confirmation.
  // Only the library example owns its completion text.
  const completed=on&&!label
  const accessibleLabel=label||(busy?'전송 중':completed?(secondary?'임시 저장됨':'완료'):secondary?'임시 저장':loading?'전송하기':'다음 단계')
  return <button aria-label={accessibleLabel} className={'ld-btn ld-large '+(secondary?'ld-raised':completed?'ld-ok':'ld-primary')} disabled={busy} aria-busy={busy} onClick={()=>{
    if(loading&&!on)setBusy(true)
    else setOn(!on)
  }}><span role="status" key={String(on)}>{busy?<><LoaderCircle className="ld-spin"/>{label||'전송 중'}</>:completed?<><Check/>{secondary?'임시 저장됨':'완료'}</>:
    <>{secondary&&!label?<Bookmark/>:loading?<Send/>:null}{label||(secondary?'임시 저장':loading?'전송하기':'다음 단계')}{!secondary&&!loading&&<ArrowRight/>}</>}</span></button>
}
function Navigation({id,showcase}:Props) {
  const [index,setIndex]=useState(0)
  const [open,setOpen]=useState(!!showcase)
  const group=useId()
  const sheet=id==='drawer',bar=id==='bottom-navigation',tab=id==='tab-bar'
  const names=['홈','알림','내 정보'],icons=[Home,Bell,User]
  const choices=names.map((s,i)=>{
    const I=icons[i]
    return <button key={s} onClick={()=>{setIndex(i);setOpen(false)}} aria-current={i===index?'page':undefined}><I/>{s}</button>
  })
  const current=<strong className="ld-swap" key={index}>{['오늘의 일정','새 알림 2개','내 프로필'][index]}</strong>
  if(sheet)return <>
    <button className="ld-btn ld-raised" inert={open} onClick={()=>setOpen(true)} aria-expanded={open}><Menu/>{names[index]}</button>
    {open&&<div className="ld-cover ld-drawer" onClick={e=>{if(e.target===e.currentTarget)setOpen(false)}}
      onKeyDown={e=>{if(e.key==='Escape'){e.stopPropagation();setOpen(false)}}}>
      <nav>{choices}<button onClick={()=>setOpen(false)}><X/>닫기</button></nav>
    </div>}
  </>
  if(id==='sidebar'||bar)return <div className={bar?'ld-navbar':'ld-sidebar'}><nav aria-label={bar?'하단 메뉴':'옆 메뉴'}>{choices}</nav>{current}</div>
  if(id==='dropdown')return <label className="ld-stack">정렬 기준<select value={index} onChange={e=>setIndex(Number(e.target.value))}>
    {['최신순','인기순','가까운 순'].map((t,i)=><option key={t} value={i}>{t}</option>)}</select></label>
  const options=tab?['전체','진행 중','완료']:['일간','주간','월간']
  return <div className="ld-stack">
    <div role={tab?'tablist':'radiogroup'} aria-label={tab?'진행 상태':'기간'} className={tab?'ld-tabs':'ld-segment'}>
      {options.map((name,i)=>tab?<button key={name} role="tab" aria-selected={i===index} tabIndex={i===index?0:-1}
        onClick={()=>setIndex(i)} onKeyDown={e=>{
          if(!['ArrowRight','ArrowLeft','Home','End'].includes(e.key))return
          e.preventDefault()
          const next=e.key==='Home'?0:e.key==='End'?2:(i+(e.key==='ArrowRight'?1:2))%3
          setIndex(next)
          e.currentTarget.parentElement?.querySelectorAll('button')[next].focus()
        }}>{name}</button>:
        <label key={name}><input type="radio" name={group} checked={i===index} onChange={()=>setIndex(i)}/>{name}</label>)}
    </div>
    <strong className="ld-swap" key={index} role={tab?'tabpanel':'status'}>{tab?['전체 5건','진행 중 2건','완료 3건'][index]:['오늘 일정 1개','이번 주 일정 4개','이번 달 일정 8개'][index]}</strong>
  </div>
}

function Content({id}:Props) {
  const [index,setIndex]=useState(0)
  const [open,setOpen]=useState(false)
  const [count,setCount]=useState(5)
  const start=useRef(0)
  const entry=examples[index]
  const nav=(step:number)=>setIndex((index+step+3)%3)
  const add=()=>setCount(n=>Math.min(100,n+5))
  if(id==='grid')return <div className="ld-stack">
    <div className="ld-row">{examples.map((x,i)=><button key={x.name} aria-label={x.name} aria-pressed={index===i} className="ld-tile"
      style={{backgroundColor:x.color}} onClick={()=>setIndex(i)}><img src={x.art} alt=""/></button>)}</div>
    <strong role="status">{entry.name}</strong></div>
  if(id==='list')return <ul className="ld-list">
    {examples.map((x,i)=><li key={x.name}><button aria-pressed={index===i} onClick={()=>setIndex(i)}>
      <img src={x.art} alt=""/>{x.name}{index===i?<Check/>:<ChevronRight/>}</button></li>)}</ul>
  if(id==='card')return <button className="ld-item" aria-expanded={open} onClick={()=>setOpen(!open)}>
    <img src={entry.art} alt=""/><strong>{entry.name}</strong>
    <span key={String(open)}>{open?entry.info:'자세히 보기'}{open?<ChevronDown/>:<ChevronRight/>}</span>
  </button>
  if(id==='carousel')return <div className="ld-row ld-carousel">
    <button onClick={()=>nav(-1)} aria-label="이전 이미지"><ChevronLeft/></button>
    <div role="status" onPointerDown={e=>{start.current=e.clientX;e.currentTarget.setPointerCapture(e.pointerId)}}
      onPointerUp={e=>{const delta=e.clientX-start.current;if(Math.abs(delta)>30)nav(delta<0?1:-1)}}>
      <img draggable="false" key={index} src={entry.art} alt={entry.name}/>
      <small>{index+1} / {examples.length}</small>
    </div>
    <button onClick={()=>nav(1)} aria-label="다음 이미지"><ChevronRight/></button>
  </div>
  if(id==='accordion')return <div className="ld-accord">
    {['일정을 바꿀 수 있나요?','언제 알림이 오나요?'].map((text,i)=><div key={text}>
      <button aria-expanded={index===i} onClick={()=>setIndex(index===i?-1:i)}>{text}<ChevronDown/></button>
      <div className="ld-answer"><p>{i?'예약 하루 전에 알려드려요.':'하루 전까지 바꿀 수 있어요.'}</p></div>
    </div>)}</div>
  if(id==='infinite-scroll')return <div className="ld-stack">
    <ol className="ld-scroll" tabIndex={0} aria-label="아래로 스크롤해 항목 더 보기"
      onScroll={e=>{const el=e.currentTarget;if(el.scrollTop+el.clientHeight>=el.scrollHeight-8)add()}}>
      {Array.from({length:count},(_,i)=><li key={i}><FileText/> 디자인 노트 {i+1}</li>)}
    </ol>
    {count<100?<button className="ld-link" onClick={add}>더 보기 · {count}개 표시</button>:<small>목록 끝</small>}
  </div>
  return <div className="ld-stack">
    <strong key={index} role="status" className="ld-swap">{entry.name}</strong>
    <nav className="ld-row ld-pages" aria-label="목록 페이지">{examples.map((x,i)=>
      <button className="ld-btn" key={x.name} onClick={()=>setIndex(i)} aria-current={index===i?'page':undefined}>{i+1}</button>)}</nav>
  </div>
}
function Fields({id,label}:Props) {
  const [text,setText]=useState('')
  const [on,setOn]=useState(false)
  const [picks,setPicks]=useState([0])
  const group=useId()
  const date=id==='date-picker'
  const check=id==='checkbox'
  if(id==='text-field')return <label className="ld-field">{label||'닉네임'}
    <input placeholder="이름을 입력하세요" value={text} onChange={e=>setText(e.target.value)} maxLength={12}/><small>{text.length} / 12</small></label>
  if(id==='search-bar'){
    const matches=examples.filter(x=>x.name.includes(text.trim()))
    return <div className="ld-stack">
      <div className="ld-find"><Search/><input type="search" value={text} placeholder={label||'예) 미용'} aria-label="예시 검색" onChange={e=>setText(e.target.value)}/></div>
      <small role="status">{matches.length?matches.map(x=>x.name).join(' · '):'결과 없음'}</small>
    </div>
  }
  if(check||id==='radio-button')return <fieldset className="ld-group">
    <legend>{label||(check?'알림 수단':'수령 방법')}</legend>
    {(check?['앱 알림','문자']:['직거래','택배']).map((name,i)=><label key={name}>
      <input type={check?'checkbox':'radio'} name={group} checked={picks.includes(i)}
        onChange={()=>setPicks(!check?[i]:picks.includes(i)?picks.filter(x=>x!==i):[...picks,i])}/>{name}</label>)}
  </fieldset>
  if(id==='toggle-switch')return <button role="switch" aria-checked={on} className="ld-switch" onClick={()=>setOn(!on)}>
    <Bell/>{label||'알림'} {on?'켜짐':'꺼짐'} <span/></button>
  if(date||id==='time-picker')return <label className="ld-field">
    <span>{date?<Calendar/>:<Clock3/>}{label||(date?'방문 날짜':'방문 시간')}</span>
    <input type={date?'date':'time'} value={text} onChange={e=>setText(e.target.value)}/>
    <small>{text||'직접 입력하거나 아이콘을 누르세요'}</small></label>
  return <label className="ld-upload"><Upload/><span>{text||label||'파일 선택'}</span>
    <input type="file" aria-label="파일 선택" onChange={e=>setText(e.target.files?.[0]?.name||'')}/>
    <small>기기에서 선택만 해요.</small>
  </label>
}
function State({id}:Props) {
  const [busy,setBusy]=useState(false)
  const [done,setDone]=useState(false)
  const [step,setStep]=useState(0)
  const [draft,setDraft]=useState('')
  useDelay(()=>{setBusy(false);setDone(true)},id==='error-state'||id==='offline-state'?900:1800,busy)
  const run=()=>{setBusy(true);setDone(false)}
  if(id==='progress-bar')return <div className="ld-stack">
    <progress value={step} max={4} aria-label="단계 진행률"/>
    <button className="ld-btn ld-raised" onClick={()=>setStep((step+1)%5)}>{step===4?<RotateCcw/>:<Check/>}{step===4?'다시 체험':'단계 완료'} · {step}/4</button>
  </div>
  if(id==='skeleton'||id==='spinner')return <div className="ld-stack">
    {done?<strong role="status" className="ld-row ld-swap"><CircleCheck/>불러왔어요</strong>:
      id==='skeleton'?<div className={'ld-skeleton'+(busy?' ld-busy':'')} role="status">
        <span className="lib-hidden">{busy?'불러오는 중':'불러오기 전'}</span><i/><i/><i/></div>:
      <LoaderCircle className={'ld-loader'+(busy?' ld-spin':'')}/>}
    <button className="ld-link" disabled={busy} onClick={run}>{busy?'불러오는 중':done?'다시 체험':'불러오기'}</button>
  </div>
  if(id==='empty-state')return <div className="ld-stack">
    {done?<><strong>첫 번째 메모</strong><label className="ld-field"><input aria-label="새 메모" placeholder="메모를 입력하세요" value={draft} onChange={e=>setDraft(e.currentTarget.value)}/></label>
      <button className="ld-link" onClick={()=>{setDraft('');setDone(false)}}>메모 비우기</button></>:
      <><Inbox className="ld-symbol"/><strong>아직 메모가 없어요</strong>
        <button className="ld-btn ld-raised" onClick={()=>setDone(true)}><Plus/>메모 만들기</button></>}
  </div>
  if(id==='offline-state')return <div className="ld-stack">
    <strong role="status" className="ld-row">{done?<><CircleCheck/>연결됐어요</>:busy?<><LoaderCircle className="ld-spin"/>복구 중</>:<><CloudOff/>연결이 끊겼어요</>}</strong>
    {done?<small>복구한 메모 · {draft||'내용 없음'}</small>:<label className="ld-field"><input aria-label="오프라인 메모" placeholder="연결 없이 메모 작성" value={draft} onChange={e=>setDraft(e.currentTarget.value)}/></label>}
    <button className="ld-btn ld-raised" disabled={busy} onClick={()=>done?setDone(false):run()}>{done?'다시 체험':'연결 복구 체험'}</button>
  </div>
  const states:Record<string,[typeof Inbox,string,string,string]>={
    'error-state':[AlertTriangle,'저장 실패','다시 시도','저장했어요'],
    'success-state':[CircleCheck,'신청이 완료됐어요','내역 확인','신청 내역 1건']
  }
  const [Icon,message,action,success]=states[id]
  return <div className="ld-stack">
    {busy?<LoaderCircle className="ld-spin ld-symbol"/>:done?<CircleCheck className="ld-symbol ld-good"/>:<Icon className="ld-symbol"/>}
    <strong role="status">{busy?'처리 중':done?success:message}</strong>
    <button className="ld-btn ld-raised" disabled={busy} onClick={()=>done?setDone(false):id==='success-state'?setDone(true):run()}>{done?'다시 체험':action}</button>
  </div>
}

function Gestures({id,speed=1,guide}:Props){
  const [epoch,setEpoch]=useState(0)
  const [held,setHeld]=useState(false)
  const [active,setActive]=useState(false)
  const [order,setOrder]=useState(['첫 번째','두 번째','세 번째'])
  const [drag,setDrag]=useState(-1)
  const [over,setOver]=useState(-1)
  const [offset,setOffset]=useState(0)
  const start=useRef(0)
  const pull=id==='pull-to-refresh'
  useDelay(()=>{setHeld(false);setActive(true)},700/speed,held)
  useDelay(()=>{setActive(false);setEpoch(n=>n+1)},850/speed,pull&&active)
  useEffect(()=>{
    if(!guide)return
    const timers:number[]=[]
    const at=(ms:number,fn:()=>void)=>timers.push(window.setTimeout(fn,ms/speed))
    if(id==='swipe'||pull)at(480,()=>setActive(true))
    if(id==='long-press')at(240,()=>setHeld(true))
    if(id==='drag-and-drop'){
      at(240,()=>setDrag(0))
      at(580,()=>setOver(1))
      at(890,()=>{setOrder(([a,b,c])=>[b,a,c]);setDrag(-1);setOver(-1)})
    }
    return ()=>timers.forEach(timer=>window.clearTimeout(timer))
  },[guide,id,pull,speed])
  function reorder(from:number,to:number){
    setDrag(-1);setOver(-1)
    if(from<0||to<0||from===to||to>=order.length)return
    const next=order.slice()
    next.splice(to,0,...next.splice(from,1))
    setOrder(next)
  }
  function begin(e:PointerEvent<HTMLElement>){
    e.currentTarget.setPointerCapture(e.pointerId)
    start.current=pull?e.clientY:e.clientX
  }
  const clamp=(n:number)=>Math.min(pull?50:72,Math.max(0,n))
  function distance(e:PointerEvent<HTMLElement>){
    return clamp(pull?e.clientY-start.current:start.current-e.clientX)
  }
  if(id==='drag-and-drop')return <ol className="ld-order" aria-label="순서 바꾸기">
    {order.map((name,i)=><li key={name} className={(i===drag?'ld-held ':'')+(i===over?'ld-over':'')}>
      <span onPointerDown={e=>{begin(e);setDrag(i)}} onPointerMove={e=>{
        if(!e.currentTarget.hasPointerCapture(e.pointerId))return
        const row=document.elementFromPoint(e.clientX,e.clientY)?.closest('li')
        const parent=e.currentTarget.closest('ol')
        setOver(row&&parent&&parent.contains(row)?Array.from(parent.children).indexOf(row):-1)
      }} onPointerUp={()=>reorder(drag,over)} onPointerCancel={()=>reorder(-1,-1)}>
        <GripVertical/>{name}</span>
      <button aria-label={name+' 위로'} disabled={i===0} onClick={()=>reorder(i,i-1)}><ArrowUp/></button>
      <button aria-label={name+' 아래로'} disabled={i===2} onClick={()=>reorder(i,i+1)}><ArrowDown/></button>
    </li>)}</ol>
  if(id==='long-press')return <div className="ld-stack">
    <button className={'ld-hold ld-btn ld-raised'+(held?' ld-pressing':'')} aria-pressed={active}
      onContextMenu={e=>e.preventDefault()}
      onPointerDown={e=>{begin(e);if(!active)setHeld(true)}}
      onPointerUp={()=>setHeld(false)} onPointerCancel={()=>setHeld(false)}
      onKeyDown={e=>{if(['Enter',' '].includes(e.key)&&!active&&!e.repeat)setHeld(true)}}
      onKeyUp={()=>setHeld(false)} onBlur={()=>setHeld(false)}>
      {active?<><Check/>선택됨</>:<><Star/>길게 누르기</>}</button>
    <button className="ld-link" onClick={()=>setActive(!active)}>{active?'선택 해제':'한 번에 선택'}</button>
  </div>
  if(pull||id==='swipe')return <div className="ld-stack">
    <div className={pull?'ld-pull':'ld-swipe'}>
      {pull?<RefreshCw className={active?'ld-spin':''}/>:<button aria-hidden={!active} tabIndex={active?0:-1} onClick={()=>{setEpoch(n=>n+1);setActive(false)}}>보관</button>}
      <div className="ld-grab" onPointerDown={begin} onPointerMove={e=>{
        if(e.currentTarget.hasPointerCapture(e.pointerId))setOffset(distance(e))
      }} onPointerUp={e=>{setActive(distance(e)>30);setOffset(0)}} onPointerCancel={()=>setOffset(0)}
        style={{transform:pull?'translateY('+(offset||(active?38:0))+'px)':'translateX(-'+(offset||(active?72:0))+'px)'}}>
        {pull?<ArrowDown/>:<ChevronLeft/>}{pull?'아래로 당기기':'왼쪽으로 밀기'}</div>
    </div>
    <button className="ld-link" disabled={pull&&active} onClick={()=>setActive(!active)}>
      {pull?active?'갱신 중':'새로고침':active?'닫기':'보관 버튼 열기'}
    </button><small role="status">{epoch?(pull?'새 소식 ':'보관 완료 ')+epoch+'건':''}</small>
  </div>
  return <div className="ld-stack">
    <img key={epoch} className={'ld-effect ld-move-'+id} src={art('other')} alt="파란색 커서"/>
    <button className="ld-btn ld-raised" onClick={()=>setEpoch(n=>n+1)}><RotateCcw/>다시 재생</button>
  </div>
}

const parts=[Notice,Buttons,Navigation,Content,Fields,State,Gestures]
export function Demo({id,label,showcase,variant='Minimal',motion='기본',position='기본',accent,onResult,speed=1,guide}:Props){
  const item=items.find(item=>item.id===id)
  if(!item)return <span>지원하지 않는 요소</span>
  const Part=extended(id)?Extended:parts[item.category]
  const validColor=accent&&/^#[a-f0-9]{6}$/i.test(accent)?accent:undefined
  const fg=validColor&&[1,3,5].reduce((n,k,i)=>n+[.2126,.7152,.0722][i]*Math.pow(parseInt(validColor.slice(k,k+2),16)/255,2.2),0)>.24?'#101826':'#fff'
  const style:CSSProperties&{'--ld-pop'?:string;'--ld-contrast'?:string;'--ld-speed':number}={'--ld-speed':speed,...validColor?{'--ld-pop':validColor,'--ld-contrast':fg}:{}}
  return <div className={'ld ld-kind-'+id} data-variant={variant} data-motion={motion} data-position={position} style={style}>
    <Part key={[id,variant,motion,position,showcase,speed].join('/')} id={id} showcase={showcase} label={label===item.name?undefined:label} variant={variant} onResult={onResult} speed={speed} guide={guide}/>
    {guide&&item.category===6&&!['fade','slide','scale'].includes(id)&&<i aria-hidden="true" key={speed} className="ld-guide"/>}
  </div>
}
