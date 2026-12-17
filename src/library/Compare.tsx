import { useEffect, useRef, useState } from 'react'
import {
  ArrowLeft, BookOpen, CalendarDays, Check, ChevronLeft, CircleCheck,
  Clock3, Coffee, Files, Layers, ListChecks, MessageSquare, PanelBottom,
  PawPrint, RectangleHorizontal, RotateCcw, Undo2, Users
} from 'lucide-react'
import type { Project } from '../types'
import {content} from '../data'
import './compare.css'

type UX = Project['ux']
const objectName=(noun:string)=>noun+(noun==='거래'?'를':'을')
const methods = [
  {id:'modal',name:'중앙 확인 모달',icon:RectangleHorizontal,
    why:'배경을 가리고 한 번 더 묻기 때문에 실수를 줄이기 좋아요. 진행 중인 다른 작업은 잠시 멈춰요.'},
  {id:'sheet',name:'바텀시트',icon:PanelBottom,
    why:'버튼이 손 가까이에 있어 한 손으로 조작하기 편해요. 화면 하단이 가려져 원래 정보를 확인하기 어려울 수 있어요.'},
  {id:'toast',name:'실행 취소 토스트',icon:MessageSquare,
    why:'확인을 생략해 흐름이 끊기지 않아요. 안내가 사라지기 전에 실수를 알아차리고 복구할 수 있어야 해요.'},
  {id:'page',name:'별도 확인 화면',icon:Files,
    why:'다음 화면에서 조건을 자세히 검토할 수 있어요. 환불 정책처럼 중요한 정보가 많을 때 적합하지만 이전 맥락에서 벗어나요.'}
] as const
function details(p:Project) {
  const data=content[p.kind]
  const name=p.screens.flatMap(s=>s.elements).find(e=>e.type==='hero')?.label||data.item
  const info=p.screens.flatMap(s=>s.elements).find(e=>e.id==='status')?.label||data.info
  switch(p.kind) {
    case 'pet':return {noun:'예약',name,info,icon:PawPrint,impact:'예약한 시간이 다시 열려요.'}
    case 'book':return {noun:'거래',name,info,icon:BookOpen,impact:'책이 다시 판매 목록에 올라가요.'}
    case 'study':return {noun:'신청',name,info,icon:Users,impact:'다른 사람이 참여할 수 있어요.'}
    default:return {noun:'저장',name,info,icon:p.kind==='cafe'?Coffee:CalendarDays,impact:'관심 목록에서 사라져요.'}
  }
}

type FlowProps={project:Project;onConfirm:()=>void;onUndo:()=>void;onClose:()=>void;preview?:boolean}
export function CancelFlow({project,onConfirm,onUndo,onClose,preview}:FlowProps) {
  const {noun,name,impact}=details(project)
  const ux=project.ux==='toast' && !project.rules.reversible?'modal':project.ux
  const confirmed=useRef(false)
  const flow=useRef<HTMLDivElement>(null)
  const [paused,setPaused]=useState(false)
  const actions=useRef({onConfirm,onClose})
  actions.current={onConfirm,onClose}
  useEffect(()=>{
    if(ux==='toast'&&!confirmed.current){
      confirmed.current=true
      actions.current.onConfirm()
    }
    if(ux!=='toast'){
      const focus=document.activeElement
      flow.current?.querySelector('button')?.focus({preventScroll:true})
      return ()=>{ if(focus instanceof HTMLElement && focus.isConnected) focus.focus({preventScroll:true}) }
    }
  },[ux])
  useEffect(()=>{
    if(ux!=='toast'||paused)return
    const timeout=window.setTimeout(()=>actions.current.onClose(),6000)
    return ()=>window.clearTimeout(timeout)
  },[ux,paused])
  if(ux==='toast')return <div className="ux-toast" role="status" onMouseEnter={()=>setPaused(true)} onMouseLeave={()=>setPaused(false)}
    onFocus={()=>setPaused(true)} onBlur={()=>setPaused(false)}>
    <span>{noun} 취소됨</span>
    <button onClick={()=>{onUndo();onClose()}}><Undo2 size={14}/>실행 취소</button>
    {!paused && <i/>}
  </div>
  const page=ux==='page'
  return <div ref={flow} className={'ux-layer ux-'+ux}
    onMouseDown={e=>{if(e.target===e.currentTarget&&!page)onClose()}}
    onKeyDown={e=>{
      if(e.key==='Escape'){e.stopPropagation();onClose()}
      if(!preview&&e.key==='Tab'){
        const buttons=flow.current?.querySelectorAll('button')
        if(buttons?.length){
          const first=buttons[0],last=buttons[buttons.length-1]
          if(e.target===first&&e.shiftKey){e.preventDefault();last.focus()}
          else if(e.target===last&&!e.shiftKey){e.preventDefault();first.focus()}
        }
      }
    }}>
    <section role="dialog" aria-label={noun+' 취소 확인'}>
      {page && <button className="ux-back" onClick={onClose}><ChevronLeft size={15}/> 돌아가기</button>}
      {ux==='sheet' && <i/>}
      <strong>{objectName(noun)} 취소할까요?</strong>
      {page && <b>{name}</b>}
      <p>{impact}{!project.rules.reversible && ' 되돌릴 수 없어요.'}</p>
      <div className="ux-pair">
        <button onClick={onClose}>유지하기</button>
        <button onClick={()=>{onConfirm();onClose()}}>취소 확정</button>
      </div>
    </section>
  </div>
}

function Trial({project,method,onApply}:{project:Project;method:typeof methods[number];onApply:(ux:UX)=>void}) {
  const [log,setLog]=useState<string[]>([])
  const [open,setOpen]=useState(false)
  const [done,setDone]=useState(false)
  const {noun,name,info,icon:Icon}=details(project)
  const blocked=method.id==='toast'&&!project.rules.reversible
  const track=(action:string)=>setLog(log=>[...log,action])
  const [reset,setReset]=useState(0)
  const hasCancel=project.screens.some(s=>s.elements.some(el=>el.action==='cancel'))
  const selected=hasCancel&&project.ux===method.id&&!blocked
  return <article className={'ux-trial'+(selected?' ux-current':'')}>
    <header><method.icon size={18}/><h3>{method.name}</h3><button className="icon-btn" aria-label={method.name+' 초기화'} title="이 방식만 초기화"
      onClick={()=>{setLog([]);setOpen(false);setDone(false);setReset(n=>n+1)}}><RotateCcw size={15}/></button></header>
    <div className="ux-screen" key={reset}>
      <div className="ux-notification" aria-hidden="true"></div>
      <div className="ux-body" inert={open&&method.id!=='toast'}>
        <h4>나의 {noun}</h4>
        <div className="ux-subject"><Icon size={25}/><span>{name}</span></div>
        <small><Clock3 size={14}/>{info}</small>
        <strong className={done?'ux-cancelled':''} role="status"><CircleCheck size={14}/>{noun} {done?'취소됨':'확정'}</strong>
        {blocked?<p>이 프로젝트는 취소 후 복구할 수 없어 이 방식을 사용할 수 없어요.</p>:
          done?<div className="ux-finished">{objectName(noun)} 취소했어요.</div>:
          <button className="ux-start" onClick={()=>{track(noun+' 취소');setOpen(true)}}>{noun} 취소</button>}
      </div>
      {open&&<CancelFlow preview project={{...project,ux:method.id}}
        onConfirm={()=>{if(method.id!=='toast')track('취소 확정');setDone(true)}}
        onUndo={()=>{track('실행 취소');setDone(false)}}
        onClose={()=>{if(method.id!=='toast'&&!done){
          // Closing and confirming can run in one event. Use the final recorded action.
          setLog(prev=>prev.at(-1)==='취소 확정'?prev:[...prev,'유지'])
        }setOpen(false)}}/>}
    </div>
    <div className="ux-meta">
      <span><ListChecks size={16}/>조작 {log.length}회</span><span>{blocked?'사용 제한':done?'완료':open?'확인 중':'준비'}</span>
    </div>
    <p className="ux-log" aria-live="polite">{log.join(' → ')||'아직 조작 기록이 없어요.'}</p>
    <p className="ux-note"><b>설계 관점</b>{method.why}</p>
    {!blocked&&<button className={selected?'btn primary':'btn'} onClick={()=>onApply(method.id)}>{!hasCancel?'이 디자인으로 취소 버튼 추가':selected?<><Check size={16}/>선택한 방식으로 돌아가기</>:'이 방식 적용'}</button>}
  </article>
}

export default function Compare({project,onApply,onBack}:{project:Project;onApply:(ux:UX)=>void;onBack:()=>void}) {
  const [round,setRound]=useState(0)
  const {noun}=details(project)
  return <div className="ux-compare">
    <button className="btn ghost" onClick={onBack}><ArrowLeft size={16}/> 디자인 모음</button>
    <header><div><h2><Layers size={25}/>{noun} 취소 방식 비교</h2>
      <p>같은 {objectName(noun)} 네 가지 방식으로 취소해 보세요. 실제 조작만 기록하며, 프로젝트 데이터는 바뀌지 않아요.</p></div>
      <button className="btn" onClick={()=>setRound(n=>n+1)}><RotateCcw size={16}/>전체 초기화</button>
    </header>
    <div className="ux-list" key={round}>{methods.map(m=><Trial key={m.id} project={project} method={m} onApply={onApply}/>)}</div>
    <p>설계 관점은 각 동작 방식에서 예상되는 장단점이에요. 실제 사용자 조사 결과와 다를 수 있어요.</p>
  </div>
}
