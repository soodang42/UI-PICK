import {useEffect,useRef,useState} from 'react'
import {createPortal} from 'react-dom'
import {ArrowRight,Check,Columns2,Play,RotateCcw,X} from 'lucide-react'
import {Phone} from '../Phone'
import type {Project} from '../types'
import type {RunDrafts} from '../composed/Block'
import './showcase.css'

export type EditSnapshot={before:Project;after:Project;owner:string;request:string;summary:string;ai:boolean}
export function Showcase({snapshot,close}:{snapshot:EditSnapshot;close:()=>void}){
 const {before,after,owner,request,summary,ai}=snapshot
 const dialog=useRef<HTMLDialogElement>(null)
 const start=before.screens.find(s=>s.id===owner)!
 const added=after.screens.find(s=>!before.screens.some(old=>old.id===s.id))
 const [run,play]=useState(false),[id,go]=useState(added?.id||owner)
 const [drafts,reset]=useState<RunDrafts>(()=>new Map())
 const [version,bump]=useState(0)
 const current=after.screens.find(s=>s.id===id)??start
 const [focus,choose]=useState<'pair'|'before'|'after'>('pair')
 const updated=added??after.screens.find(s=>s.id===owner)!
 useEffect(()=>{const el=dialog.current!;el.showModal();return ()=>el.close()},[])
 const restart=()=>{reset(new Map());go(added?.id||owner);bump(n=>n+1)}
 return createPortal(<dialog className="pick-show" aria-label="수정 전후 비교" ref={dialog} onCancel={close} onClick={e=>{if(e.target===dialog.current)close()}}>
  <div className="pick-show-body">
   <header><strong>UI PICK <span>/</span> {start.name}</strong>
    <div className="pick-switch">
     <button aria-pressed={!run} onClick={()=>play(false)}><Columns2 size={15}/>비교</button>
     <button aria-pressed={run} onClick={()=>play(true)}><Play size={15}/>직접 실행</button>
    </div>
    <button aria-label="비교 닫기" onClick={close}><X size={19}/></button>
   </header>
   <div className="pick-layout">
    <div className="pick-stage" data-focus={run?'run':focus}>
     {!run&&<div className="pick-focus" role="group" aria-label="비교 확대">
      {(['before','pair','after'] as const).map((mode,i)=><button key={mode} aria-pressed={focus===mode} onClick={()=>choose(mode)}>{[added?'기존 화면':'수정 전','나란히',added?'새 화면':'수정 후'][i]}</button>)}
     </div>}
     {run?<div className="pick-device"><b>{current.name}</b>
      <Phone key={version} p={after} screen={current} mode="run" drafts={drafts} onPage={go} runAs={start.roles[0]}/>
     </div>:<>
      <div className="pick-device pick-before"><b>{added?'기존 화면 · '+start.name:'수정 전'}</b><div inert><Phone p={before} screen={start}/></div></div>
      <ArrowRight className="pick-arrow" size={20}/>
      <div className="pick-device pick-after"><b>{added?'새 화면 · '+added.name:'수정 후'}</b><div inert><Phone p={after} screen={updated}/></div></div>
     </>}
    </div>
    <aside>
     <small>{ai?'AI 대화':'기기에서 바로 적용'}</small>
     <h2>{request}</h2>
     <ul>{summary.split(' / ').map((line,i)=><li key={i}><Check size={16}/>{line.replaceAll('|',' · ')}</li>)}</ul>
     {run?<><p>휴대폰 안에서 직접 눌러 보세요. 입력한 내용은 이 창을 닫으면 사라져요.</p>
      <button className="pick-primary" onClick={restart}><RotateCcw size={16}/>다시 시작</button></>:
      <button className="pick-primary" onClick={()=>play(true)}><Play size={16}/>{added?added.name+' 실행하기':'직접 실행하기'}</button>}
    </aside>
   </div>
  </div>
 </dialog>,document.body)
}

export function WaitNotice({cancel}:{cancel:()=>void}){
 const [seconds,set]=useState(0)
 useEffect(()=>{const id=setInterval(()=>set(n=>n+1),1000);return ()=>clearInterval(id)},[])
 return <div className="pick-wait"><span>{seconds<15?'요청을 해석하고 있어요':'응답을 기다리고 있어요. 중단해도 입력한 내용은 남아요.'}</span>
 <div><time aria-hidden>{seconds}초</time><button onClick={cancel}>중단</button></div></div>
}
