import {useEffect,useMemo,useState} from 'react'
import {Check} from 'lucide-react'
import {Dialog} from '../Home'
import {Phone} from '../Phone'
import {carrySession} from '../open/Tools'
import {initial} from '../sim/engine'
import type {El,Project,Screen} from '../types'
import {formOf,formsFor,suggestForm,withForm} from './forms'
import './part-compare.css'

type Props={p:Project;screen:Screen;el:El;close:()=>void;apply:(next:El,name:string)=>void}
// Both phones share one trial, so a date picked in one appears in the other.
export function PartCompare({p,screen,el,close,apply}:Props){
 const [id]=useState(()=>{
  const trial='part-'+p.id+'-'+crypto.randomUUID()
  carrySession(p.id,trial,'schedule')
  return trial
 })
 const forms=formsFor(el),current=formOf(el),hint=suggestForm(p.composed?.prompt||p.idea)
 const [shown,show]=useState(hint?.id??current)
 useEffect(()=>{if(!forms.length)close()},[forms.length])
 return <Dialog title="어떤 방식이 편한지 써 보세요" width={920} close={close}>
  <div className="pc">
   <p className="pc-lead">한쪽에서 고른 날짜와 시간은 다른 쪽에도 똑같이 보여요. 바꿔도 이 부분만 달라지고 나머지 화면은 그대로예요.</p>
   <div className="pc-tabs" role="group" aria-label="비교할 방식">{forms.map(f=>
    <button type="button" key={f.id} aria-pressed={shown===f.id} onClick={()=>show(f.id)}>{f.name}</button>)}</div>
   <div className="pc-row">{forms.map(f=><section key={f.id} className="pc-card" data-form={f.id} data-shown={shown===f.id} aria-label={f.name}>
    <header><h3>{f.name}</h3><div>{hint?.id===f.id&&<span data-tip>추천</span>}{f.id===current&&<span>지금 쓰는 방식</span>}</div></header>
    <Trial id={id} p={p} screen={screen} el={withForm(el,f.id)}/>
    <ul><li>{f.good}</li><li>{f.care}</li>{hint?.id===f.id&&<li>{hint.why}</li>}</ul>
    <button type="button" className={'btn'+(f.id===current?'':' primary')} onClick={()=>{
     carrySession(id,p.id,'schedule')
     if(f.id===current)close()
     else apply(withForm(el,f.id),f.name)
    }}><Check size={16}/>{f.id===current?'지금 방식 그대로 쓰기':'이 방식으로 바꾸기'}</button>
   </section>)}</div>
  </div>
 </Dialog>
}
function Trial({id,p,screen,el}:{id:string;p:Project;screen:Screen;el:El}){
 const [state,set]=useState(()=>initial(p))
 // Only this screen is mounted. Links stay visible but do not leave the comparison.
 const project=useMemo(()=>({...p,id}),[p,id])
 const view=useMemo(()=>({...screen,elements:screen.elements.map(e=>e.id===el.id?el:e)}),[screen,el])
 return <div className="pc-phone"><Phone p={project} screen={view} mode="run" session={state} setSession={set} onPage={()=>{}}/></div>
}
