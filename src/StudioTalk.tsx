import {measureLayer} from './studio-metrics'
import {useEffect,useRef,useState} from 'react'
import {ArrowRight,ArrowUp,Check,Paperclip,PenLine,Plus,Sparkles,WandSparkles} from 'lucide-react'
import type {El,Project,Screen,Commit} from './types'
import type {Pattern} from './library/catalog'
import {Screenshot} from './recommendation/Screenshot'
import {searchCatalog} from './library/search'
import {catalog,makeEl,Tile} from './Picker'
import {hasServer} from './ai/connection'
import {stamp} from './edits/model'
import {planEdits,applyPlan,type StudioPlan} from './studio-commands'
import './studio-talk.css'

type Props={
 p:Project;screen:Screen;sel:string;selection:string[];commit:Commit;active:boolean
 open:()=>void;onPlan:()=>void;onAI:()=>void;notify:(message:string)=>void
 add:(item:El)=>void;preview:(pattern:Pattern)=>void
}
type Line={user?:boolean;text:string;matches?:Pattern[]}
const greeting='바꾸고 싶은 부분을 적어 주세요. 변경 전후를 보고 적용할 항목을 고를 수 있어요.'
export function StudioTalk(props:Props){
 return <Conversation key={props.p.id} {...props}/>
}
function Conversation({p,screen,sel,selection,commit,active,open,onPlan,onAI,notify,add,preview}:Props){
 const [lines,log]=useState<Line[]>([{text:greeting}])
 const [draft,write]=useState(''),[image,attach]=useState(false)
 const [plan,show]=useState<(StudioPlan&{snapshot:string})>()
 const [leftOut,omit]=useState<number[]>([])
 const end=useRef<HTMLDivElement>(null)
 const ids=selection.length?selection:sel?[sel]:[]
 const selected=screen.elements.filter(e=>ids.includes(e.id))
 const scope=selected.length>1?selected.length+'개 선택':selected[0]?.label||screen.name
 const choices=selected.length?['모서리 16px','선택한 요소를 보라색으로','글자 18px']:['모든 버튼을 보라색으로','이 화면 버튼을 조금 작게']
 const chosen=plan?.rows.filter((_,i)=>!leftOut.includes(i))??[]
 const cancel=(text:string)=>{show(undefined);omit([]);log(prev=>[...prev,{text}])}
 useEffect(()=>{
  if(active)end.current?.scrollIntoView({block:plan?'start':'end'})
 },[active,lines,plan])
 useEffect(()=>{
  if(plan&&stamp(p)!==plan.snapshot)cancel('편집 내용이 바뀌어 이전 제안을 닫았어요. 다시 요청해 주세요.')
 },[p,plan])
 function send(query=draft){
  const text=query.trim()
  if(!text)return
  open()
  const suggestions=planEdits(p,screen,ids,text,measureLayer)
  const answer:Line[]=[{text,user:true}]
  if(!suggestions.rows.length)answer.push({text:suggestions.message})
  log(prev=>[...prev,...answer])
  write('');omit([]);show(suggestions.rows.length?{...suggestions,snapshot:stamp(p)}:undefined)
 }
 function apply(){
  if(!plan||!chosen.length)return
  if(stamp(p)!==plan.snapshot){cancel('편집 내용이 달라졌어요. 다시 요청해 주세요.');return}
  commit(applyPlan(p,chosen),'대화로 수정 · '+chosen.length+'개')
  const message=chosen.length+'개를 변경했어요. 실행 취소로 한 번에 되돌릴 수 있어요.'
  notify(message);cancel(message)
 }
 return <div className="studio-talk" data-active={active}>
  {active&&<div className="st-history">
   <div className="st-banner">처음 요청<button onClick={onPlan}><PenLine size={14}/>기획 수정</button></div>
   <div className="st-bubble">{p.typedIdea?.trim()||p.idea||p.name}</div>
   {lines.map((line,i)=>line.user?<div key={i} className="st-bubble">{line.text}</div>:<div key={i}>
    <div className="st-answer"><span><Sparkles size={16}/></span><div>{line.text}</div></div>
    {line.matches?.map(item=><div key={item.id} className="st-result">
     <button className="st-open" onClick={()=>preview(item)}><Tile p={p} it={item}/><b>{item.name}</b></button>
     <button className="btn small" aria-label={item.name+' 추가'} onClick={()=>add(makeEl(p,item))}><Plus size={14}/>추가</button>
    </div>)}
   </div>)}
   <div ref={end} aria-live="polite">{plan&&<div className="st-preview">
    <div className="st-banner"><b>변경 미리보기 · {chosen.length}/{plan.rows.length}</b>
     <button onClick={()=>omit(chosen.length===plan.rows.length?plan.rows.map((_,i)=>i):[])}>{chosen.length===plan.rows.length?'전체 해제':'전체 선택'}</button>
    </div>
    {(plan.skipped>0||plan.unchanged>0)&&<small>잠금 {plan.skipped}개 · 같은 값 {plan.unchanged}개 제외</small>}
    <div className="st-changes">{plan.rows.map((item,i)=><label key={i}>
     <input type="checkbox" aria-label={item.title} checked={!leftOut.includes(i)} onChange={()=>omit(prev=>prev.includes(i)?prev.filter(x=>x!==i):[...prev,i])}/>
     <span><b>{item.title}</b><span className="st-diff">{item.colors&&<i style={{background:item.colors[0]}}/>}{item.before}<ArrowRight size={13}/>{item.colors&&<i style={{background:item.colors[1]}}/>}{item.after}</span></span>
    </label>)}</div>
    <footer><button className="btn small" onClick={()=>cancel('원래 디자인을 유지했어요.')}>취소</button>
     <button className="btn small primary" disabled={!chosen.length} onClick={apply}><Check size={15}/>선택 적용 {chosen.length}개</button></footer>
   </div>}</div>
  </div>}
  <div className="st-entry-controls">
   {active&&!plan&&<div className="st-chips">{choices.map(text=><button key={text} onClick={()=>send(text)}>{text}</button>)}</div>}
   <div className="st-compose">
    <textarea rows={2} aria-label="대화로 디자인 변경 요청" value={draft}
     onChange={e=>write(e.target.value)} onKeyDown={e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.nativeEvent.isComposing){e.preventDefault();send()}}}
     placeholder="요청을 적거나 이미지를 첨부해 보세요."/>
    <footer>
     <button className="st-attach" title="이미지로 요소 찾기" aria-label="이미지로 요소 찾기" onClick={()=>attach(true)}><Paperclip size={17}/></button>
     <span title={scope}>{scope}</span><small>· 기기 모드</small>
     {hasServer&&<button className="st-ai" onClick={onAI} title="서버 AI로 범위를 정해 수정" aria-label="서버 AI로 범위를 정해 수정"><WandSparkles size={16}/></button>}
     <button className="st-send" aria-label="요청 보내기" disabled={!draft.trim()} onClick={()=>send()}><ArrowUp size={21}/></button>
    </footer>
   </div>
  </div>
  {image&&<Screenshot close={()=>attach(false)} search={(query,features)=>{
   const result=searchCatalog(catalog,{query,screen,project:p,surface:'app',visualDensity:features?.density,dedupe:true,limit:3})
   open();show(undefined);omit([])
   const text=result.results.length?'현재 앱에 맞는 후보예요. 눌러서 먼저 체험해 보세요.':result.emptyReason
   log(prev=>[...prev,{text:'이미지로 찾기 · '+query,user:true},{text,matches:result.results.map(r=>r.item)}])
  }}/>}
 </div>
}
