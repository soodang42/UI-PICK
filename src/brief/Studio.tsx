import {useAttachments} from '../intake/Attachments'
import {originalText,combine} from '../intake/model'
import {useState,useRef,useMemo,useLayoutEffect} from 'react'
import {WandSparkles,RefreshCcw,Check,Play,ArrowRight,CheckCircle2} from 'lucide-react'
import {Dialog} from '../Home'
import {Phone} from '../Phone'
import type {Project,Screen,Commit} from '../types'
import {ordered} from '../screens/flow'
import {initial} from '../sim/engine'
import {cardOption} from '../screens/blocks'
import {makeOptions,resolve} from './compose'
import type {Model} from './compose'
import './brief.css'
import {Avatar} from '../character/Avatar'
import {wantsAvatar,parseAvatar,placeAvatar} from '../character/model'
import {CompareStudio} from '../recommendation/CompareStudio'

type Props={p:Project;screen?:Screen;commit:Commit;finish:(s:string)=>void}
function Option({model,active,index,select,run,apply}:{model:Model;active:boolean;index:number;select:()=>void;run:(p:Project)=>void;apply:(p:Project)=>void}){
 const sample=useRef<HTMLDivElement>(null)
 const [project,set]=useState(model.project)
 useLayoutEffect(()=>{
  const update=()=>{if(sample.current)set(resolve(model,sample.current))}
  update()
  let live=true
  document.fonts.ready.then(()=>{if(live)update()})
  return ()=>{live=false}
 },[model])
 const screen=project.screens.find(s=>s.id===model.draft.id)||model.draft
 return <article className="bf-card" data-chosen={active}>
  <button className="bf-choice" aria-pressed={active} onClick={select} aria-label={'시안 '+(index+1)+' 선택'}>
   <div className="bf-preview" ref={sample}><div inert><Phone p={project} screen={screen}/></div>
    <i>{active?<Check size={14}/>:index+1}</i>
   </div>
   <div className="bf-caption"><b>{model.key}</b><span>{model.reason}</span></div>
  </button>
  <footer><button onClick={()=>{select();run(project)}}><Play size={13}/>체험</button><button onClick={()=>apply(project)}>이 시안 적용<ArrowRight size={13}/></button></footer>
 </article>
}
function TestDrive({p,close,save}:{p:Project;close:()=>void;save:()=>void}){
 const [device,setDevice]=useState({...p,id:'preview-'+p.id}),[session,setSession]=useState(()=>initial(p)),[id,visit]=useState(p.selectedScreen),[hint,set]=useState('')
 const screen=device.screens.find(s=>s.id===id)??device.screens[0]
 return <Dialog title={screen.name+' · 시안 체험'} close={close} width={438}>
  <div className="bf-run"><Phone p={device} screen={screen} mode="run" session={session} setSession={setSession} onPage={sid=>{if(device.screens.some(s=>s.id===sid)){visit(sid);set('')}else set('아직 앱에 추가하지 않은 화면이에요.')}} onBook={booking=>setDevice({...device,booking})}/>
  {hint&&<p role="status">{hint}</p>}
  <div className="u-flex"><button className="btn" onClick={close}>비교로 돌아가기</button><button className="btn primary" onClick={save}>이 시안 적용</button></div></div>
 </Dialog>
}
const normal=['여백이 넉넉하고 하늘색인 차분한 앱','검은 배경에 강렬한 네온 포인트로','파스텔톤에 둥글고 귀여운 느낌']
const photos=['차분한 하늘색에 사진은 크게, 하트는 왼쪽 아래로','검정 배경에 핑크 하트, 제목은 위쪽 가운데 작게','한눈에 비교하는 그리드로, 따뜻한 베이지색']
export function Studio({p,screen,commit,finish,close,initialText}:Props&{close:()=>void;initialText?:string}){
 const flow=ordered(p)
 const request=initialText?.replace(/\s+/g,'')
 const named=request&&!/현재화면|이화면/.test(request)?[...p.screens].sort((a,b)=>b.name.length-a.name.length)
  .find(s=>s.name.trim()&&request.includes(s.name.replace(/\s+/g,''))):undefined
 const preferred=named||screen||flow.find(s=>s.id===p.selectedScreen)||flow.find(s=>s.id==='app-feed')||flow[0]||p.screens[0]
 const [sid,choose]=useState(preferred.id)
 const source=p.screens.find(s=>s.id===sid)||preferred
 const photo=source.elements.some(e=>!!cardOption(e.type)&&!e.locked)
 const [files,setFiles]=useState<NonNullable<Project['attachments']>>(initialText?[]:p.attachments||[])
 const intake=useAttachments(files,setFiles)
 const [text,edit]=useState(initialText||originalText(p)),[query,submit]=useState(initialText||p.idea.trim()),[round,set]=useState(0),[selected,select]=useState(0),[preview,test]=useState<Project>()
 const [comparing,showCompare]=useState(false)
 const examples=photo?photos:normal
 const {options,brief}=useMemo(()=>makeOptions(p,source,query,round),[p,source,query,round])
 const ref=useRef<HTMLDivElement>(null)
 const merged=useMemo(()=>combine(text,files).trim(),[text,files])
 const send=(value:string)=>{
  if(!value||intake.busy)return
  submit(value);set(value===query?round+1:0);select(0);ref.current?.scrollTo(0,0)
 }
 const apply=(project:Project)=>{
  commit(project,'말로 만든 디자인 적용 · '+source.name+' · '+query.slice(0,120))
  close();finish(source.id)
 }
 const hints=brief.labels.length?brief.labels:['프로젝트 분위기','화면 목적']
 const pending=intake.busy||merged!==query
 const avatar=wantsAvatar(merged)?parseAvatar(merged,p.avatar):undefined
 return <Dialog title={source.name+' · 다른 시안 비교'} close={close} width={1000}>
  <div className="bf" {...intake.drop}>
   {avatar&&<div className="av-brief"><Avatar spec={avatar}/><b>요청한 캐릭터</b>
    <button className="btn primary small" onClick={()=>{commit(placeAvatar(p,avatar),'캐릭터 적용');close()}}>캐릭터만 적용</button></div>}
   <div className="bf-input"><textarea rows={2} value={text} onChange={e=>edit(e.target.value)}  aria-label="디자인 요청" placeholder={files.length?"첨부한 내용에 더할 요청이 있다면 적어 주세요.":examples[0]} onKeyDown={e=>{if(e.key==='Enter'&&(e.ctrlKey||e.metaKey)&&!e.nativeEvent.isComposing){e.preventDefault();send(merged)}}}/>
    {intake.button}<button className="btn primary" disabled={intake.busy||!merged} onClick={()=>send(merged)}><WandSparkles size={15}/>{pending?'시안 만들기':'다시 만들기'}</button>
   </div>
   {intake.list}<div className="bf-ideas">{examples.map(ex=><button key={ex} disabled={intake.busy} onClick={()=>{edit(ex);send(combine(ex,files).trim())}}>{ex}</button>)}</div>
   <div className="bf-line">
    <select aria-label="디자인 대상 화면" value={source.id} onChange={e=>{choose(e.target.value);select(0);set(0);ref.current?.scrollTo(0,0)}}>
     {[...flow,...p.screens.filter(s=>!flow.includes(s))].map(s=><option value={s.id} key={s.id}>{s.name}</option>)}
    </select>
    <div className="bf-summary" aria-live="polite">{pending?'요청을 확인한 뒤 시안 만들기를 눌러 주세요.':<><CheckCircle2 size={14}/>{hints.slice(0,5).join(' · ')}</>}</div>
    <button className="bf-more" onClick={()=>send(merged)} disabled={intake.busy||!merged}><RefreshCcw size={13}/>다른 조합</button>
   </div>
   {!photo&&Object.keys(brief.parts).length>0&&<p className="bf-warning">부분 배치는 포토카드 탐색 화면에서 적용할 수 있어요.</p>}
   <button className="btn" disabled={pending} onClick={()=>showCompare(true)}>동시에 비교·재추천·조합</button>
   <div className="bf-options" inert={pending} data-pending={pending} ref={ref}>{options.map((model,i)=><Option key={sid+'-'+round+'-'+i+'-'+query.length} index={i} model={model} select={()=>select(i)} active={i===selected} run={test} apply={apply}/>)}</div>
   <p className="bf-help"><b>로컬 데모</b> 문장에서 인식한 조건으로 시안을 조합해요. 적용하면 앱 공통 스타일과 선택한 화면의 구성이 바뀌며 실행 취소할 수 있어요.</p>
  </div>
  {preview&&<TestDrive p={preview} close={()=>test(undefined)} save={()=>apply(preview)}/>}
  {comparing&&<CompareStudio p={p} screen={source} drafts={options.map((model,i)=>({id:'brief-'+i,name:model.key,reason:model.reason,project:ref.current?.querySelectorAll<HTMLElement>('.bf-preview')[i]?resolve(model,ref.current.querySelectorAll<HTMLElement>('.bf-preview')[i]):model.project}))} close={()=>showCompare(false)} apply={apply}/>}
 </Dialog>
}
export function BriefButton(props:Props){
 const [open,show]=useState(false)
 return <><button className="bf-trigger btn" title="말로 디자인 만들기" aria-label="말로 디자인 만들기" onClick={()=>show(true)}><WandSparkles size={16}/><span>말로 디자인</span></button>
 {open&&<Studio {...props} close={()=>show(false)}/>}</>
}
