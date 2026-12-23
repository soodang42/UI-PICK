import {useState,useMemo,useRef,useEffect} from 'react'
import {ArrowLeft,ArrowUp,RotateCcw,MessageCircle,ChevronDown,Pencil,Sparkles} from 'lucide-react'
import type {Project} from '../types'
import {originalText,sourceFields} from '../intake/model'
import {Choices} from '../composed/Choices'
import {localComposition} from '../composed/local'
import {makeProject} from '../data'
import {startDesign} from '../project/model'
import {withTargets,platforms} from '../intake/model'

export function DraftRoom({p,apply,back,onBrief}:{onBrief:(s:string)=>void;p:Project; apply:(next:Project)=>void; back:(v:string)=>void}){
 const [messages,change]=useState<string[]>([])
 const [value,write]=useState('')
 const [editing,edit]=useState(false)
 const [base,setBase]=useState(originalText(p))
 const [mobile,show]=useState(false)
 const log=useRef<HTMLDivElement>(null)
 const brief=[base,...messages].filter(Boolean).join('\n')
 useEffect(()=>onBrief(brief),[brief,onBrief])
 const docs=p.attachments||[]
 const target=p.surface||'app'
 const current=useMemo(()=>{
  if(!messages.length&&base===originalText(p))return p
  const fields=sourceFields(brief,docs)
  const next=startDesign(withTargets({...makeProject(fields.idea),...fields,id:p.id},platforms(p)),target)
  return {...next,activeSurface:p.activeSurface}
 },[p,brief])
 const draft=useMemo(()=>({design:localComposition(current.idea,target),index:0,origin:'local' as const}),[current])
 const [rev,setRev]=useState(0)
 const send=(v:string)=>{
  if(!v.trim())return
  change([...messages,v.trim()]);write('');setRev(n=>n+1)
  show(false)
  requestAnimationFrame(()=>log.current?.scrollTo(0,log.current.scrollHeight))
 }
 const focus=useRef<HTMLTextAreaElement>(null)
 return <main className="dr-room" data-open={mobile}>
  <aside>
   <header><button onClick={()=>back(brief)}><ArrowLeft/>입력 화면으로</button><span>시안 비교</span></header>
   <div className="dr-log" ref={log}>
    <h2>디자인 대화</h2>
    <div className="dr-ask">{base||'첨부한 문서로 시작'}{docs.length>0&&<small>첨부 문서 {docs.length}개</small>}</div>
    <button className="dr-revise" onClick={()=>edit(!editing)}><Pencil size={13}/>첫 요청 수정</button>
    {editing&&<EditRequest value={base} allowEmpty={!!docs.length} cancel={()=>edit(false)} save={v=>{edit(false);setBase(v);setRev(n=>n+1);show(false)}}/>}
    <Reply>기기에서 시안 3개를 만들었어요. 직접 눌러 보고 편집할 시안을 골라 주세요.</Reply>
    {messages.map((m,i)=><div key={i}><div className="dr-ask">{m}</div><Reply>요청을 더해 시안을 다시 구성했어요. 기기 모드에서는 일부 표현이 반영되지 않을 수 있어요.</Reply></div>)}
    {messages.length>0&&<button className="dr-revise" onClick={()=>{change(messages.slice(0,-1));setRev(n=>n+1)}}><RotateCcw size={14}/>마지막 요청 취소</button>}
   </div>
   <div className="dr-compose">
    <div className="dr-chips">{['둥근 모서리','밝은 민트색','다크 모드'].map(q=><button key={q} onClick={()=>{write(q);focus.current?.focus()}}>{q}</button>)}</div>
    <div className="dr-field"><textarea ref={focus} aria-label="시안 추가 요청" rows={2} placeholder="색상이나 기능을 더 요청해 보세요" value={value} onChange={e=>write(e.target.value)} onKeyDown={e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.nativeEvent.isComposing&&e.keyCode!==229){e.preventDefault();send(value)}}}/>
     <div><span>기기 모드 · 시안 3개</span><button className="dr-submit" aria-label="시안 다시 만들기" disabled={!value.trim()} onClick={()=>send(value)}><ArrowUp/></button></div>
    </div>
   </div>
  </aside>
  <div className="dr-choices">
   <button className="dr-open" aria-expanded={mobile} onClick={()=>show(!mobile)}><MessageCircle size={15}/> {mobile?'시안으로 돌아가기':'요청 확인 · 이어서 대화'}<ChevronDown size={15}/></button>
   <div className="dr-gallery" key={rev}>
    {/* A changed brief starts a fresh deck, without homes added for the old one. */}
    <Choices key={brief} inline p={current} draft={draft} close={()=>back(brief)} apply={apply}/>
   </div>
  </div>
 </main>
}
function EditRequest({value,save,cancel,allowEmpty}:{value:string;save:(s:string)=>void;cancel:()=>void;allowEmpty:boolean}){
 const [v,set]=useState(value)
 return <div className="dr-field dr-rewrite"><textarea rows={5} autoFocus aria-label="첫 요청" value={v} onChange={e=>set(e.target.value)}/><div><button onClick={cancel}>취소</button><button className="btn primary small" disabled={!allowEmpty&&!v.trim()} onClick={()=>save(v.trim())}>다시 만들기</button></div></div>
}
export function Reply({children}:{children:React.ReactNode}){
 return <div className="dr-reply"><span><Sparkles size={15}/></span><div>{children}</div></div>
}
