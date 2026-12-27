import {needsPicture,withArt,type Painting} from './Commission'
import {skipInvalid,visualRequest} from './VisualRequest'
import {generationHints} from './taste'
import {apiFetch,hasServer} from '../ai/connection'
import {useEffect,useRef,useState} from 'react'
import {ArrowDown,Layers,LoaderCircle,Plus,Minus} from 'lucide-react'
import type {Project} from '../types'
import {validDesign,type Composition,type Variant} from './schema'
import {recovery,recoveryLabel,type Attempt} from './recovery'
import {avoid,overlap,outlineStyle} from './distinct'
import './explore.css'

type Status={vision?:boolean;printArt?:boolean;taste?:boolean;adaptive?:boolean;available:boolean;token:string;detail_max_krw:number;remaining_krw:number;explore:boolean;model:string}
type Pending={until:number;partial?:Variant;batch:number;first:number;skip:string[]}
export type HomeSession={append:(v:Variant)=>void;paused:number;remember:(n:number)=>void;balance:(n:number)=>void}
type Props={homeSession?:HomeSession;omitted?:Set<number>;onSkip?:()=>void;art?:Painting[];initialExtra?:number;draft:Composition;project:Project;append:(v:Variant)=>void;hide:boolean;homeOnly?:boolean;stopSignal?:AbortSignal}
const errors:Record<string,string>={
 budget:'남은 사용량이 부족해요. 완성된 시안은 계속 둘러볼 수 있어요.',
 session:'연결이 바뀌었어요. 다시 시도해 주세요.',
 timeout:'응답 시간이 길어졌어요. 마지막 화면부터 이어서 만들 수 있어요.',
 stopped:'제작을 멈췄어요. 완성된 시안은 그대로 남아 있어요.',
 network:'AI 서버에 연결하지 못했어요. 추가 요청을 멈췄어요.',
 output_limit:'한 번에 그리기에는 화면이 복잡해요. 이어서 제작하면 한 화면씩 만들어요.',
 size:'요청이 서버가 처리할 수 있는 크기를 넘었어요.',
 schema:'새 시안의 구성을 확인할 수 없어요. 기존 시안은 그대로예요.',
 repeat:'앞선 시안과 구성이 겹쳐 추가하지 않았어요. 이어서 제작하면 다른 구성을 요청해요.'
}
export function Explore({homeSession,omitted,onSkip,art,initialExtra=0,draft,project,append,hide,homeOnly=false,stopSignal}:Props){
 const plan=draft.outline
 const variants=draft.design.variants
 const [status,connect]=useState<Status>()
 const [count,setCount]=useState(String(initialExtra||Math.max(1,3-variants.length)))
 // Returning to a paused gallery restores the outstanding quantity, never
 // the permission to send it. Only a fresh initial batch can start itself.
 const paused=homeSession?.paused??0
 const started=useRef(paused>0)
 const [expanded,expand]=useState(initialExtra>0||paused>0)
 const [busy,working]=useState(false)
 const [issue,report]=useState('')
 const [info,progress]=useState('')
 const [jump,mark]=useState<number>()
 const [job,stage]=useState<Pending|undefined>(()=>paused>0?
  {until:variants.length+paused,first:variants.length,batch:1,skip:[]}:undefined)
 const ctrl=useRef<AbortController|undefined>(undefined)
 const available=hasServer&&draft.origin==='ai'&&!!draft.prompt&&!!plan
 useEffect(()=>{
  if(!available||stopSignal?.aborted)return
  const ctl=new AbortController()
  const cancel=()=>{ctl.abort();ctrl.current?.abort()}
  stopSignal?.addEventListener('abort',cancel)
  apiFetch('/api/status',{signal:ctl.signal}).then(r=>r.ok?r.json():undefined).then(s=>{
   if(s?.explore&&s.token&&s.detail_max_krw>0)connect(s)
  }).catch(()=>{})
  return ()=>{stopSignal?.removeEventListener('abort',cancel);cancel()}
 },[available,stopSignal])
 useEffect(()=>{
  if(!available||!status||!initialExtra||started.current)return
  started.current=true
  void request()
 },[status,available])
 if(!available||!plan||!status)return null
 const total=homeOnly?1:plan.screens.length
 const pending=job?job.until-variants.length:Number(count)
 const batch=homeOnly?1:job?.batch||3
 const calls=(pending-1)*Math.ceil(total/batch)+Math.ceil((total-(job?.partial?.pages.length||0))/batch)
 const room=3-variants.length,valid=Number.isSafeInteger(pending)&&pending>0&&pending<=room
 const possible=valid&&status.available&&status.remaining_krw>=calls*status.detail_max_krw
 async function request(){
  if(!possible||ctrl.current||!plan||!status||stopSignal?.aborted)return
  const ctl=ctrl.current=new AbortController()
  const all=variants.slice()
  let task=job||{until:all.length+pending,batch,first:all.length,skip:[]} as Pending
  let timeout:ReturnType<typeof setTimeout>|undefined
  const names=plan.screens.map(s=>s.name)
  // Keep the outline intact so buttons linking to future screens can be validated.
  const start=homeOnly?Math.max(0,names.indexOf('홈')):0
  working(true);report('');stage(task);homeSession?.remember(pending)
  try{
   // The same-origin server checks its own ceiling for every batch.
   const connection=await apiFetch('/api/status',{signal:ctl.signal})
   if(!connection.ok)throw Error('session')
   const state:Status=await connection.json()
   if(ctl.signal.aborted||stopSignal?.aborted)return
   if(!state.explore||!state.token||state.model!==draft.model||!state.detail_max_krw)throw Error('session')
   connect(state)
   let remaining=state.remaining_krw
   homeSession?.balance(remaining)
   const singlePass=homeOnly&&state.vision&&plan.sketches?.some(s=>s.beat)
   if(!state.available||remaining<calls*state.detail_max_krw)throw Error('budget')
   let attempt:Attempt|undefined
   while(all.length<task.until){
    if(ctl.signal.aborted||stopSignal?.aborted)return
    const slot=all.length+(omitted?.size||0)
    const offset=task.partial?.pages.length||0,end=Math.min(offset+task.batch,total)
    progress(recoveryLabel(attempt)+(slot+1)+(homeOnly?'번째 홈 시안 제작 중':'번째 시안 · '+(offset+1)+(end>offset+1?'–'+end:'')+' / '+total+' 화면'))
    if(remaining<state.detail_max_krw)throw Error('budget')
    timeout=setTimeout(()=>ctl.abort(),198000)
    const response=await apiFetch('/api/compose',{method:'POST',signal:ctl.signal,
     headers:{'X-UI-Pick':state.token,'Content-Type':'application/json'},
     body:await visualRequest({...generationHints(project.surface==='web',state.taste),project_id:project.id,text:draft.prompt,consent:true,surface:project.surface||'app',
      phase:'render',detailed:true,outline:plan,direction:slot%3,offset:start+offset,batch:task.batch,
      ...(homeOnly&&state.printArt&&plan.sketches?.[slot]?.art&&!art?{printArt:true}:{}),
      ...(homeOnly?{homeFirst:true,galleryIndex:slot,projectPalette:needsPicture(plan.sketches?.[slot]?.art)?art?.[slot]?.palette:undefined}:{}),
      ...(attempt?{repair:attempt.pass,problem:attempt.reason}:{}),
      ...(homeOnly||state.adaptive?{adaptive:true}:{}),explore:true,avoid:[...avoid(all),...task.skip].slice(-12),continuity:outlineStyle(task.partial)},homeOnly&&names[start]==='홈'&&state.vision,plan,slot,art)})
    const data=response.status===413?{error:'size'}:await response.json()
    clearTimeout(timeout)
    if(ctl.signal.aborted)throw Error('timeout')
    remaining=Number.isFinite(data.remaining_krw)?data.remaining_krw:Math.max(0,remaining-state.detail_max_krw)
    homeSession?.balance(remaining)
    connect({...state,remaining_krw:remaining})
    const ok=response.ok&&data.source==='ai'&&data.mode==='ai'
    const next:Variant|undefined=ok&&validDesign(data.design,names,1)?withArt(data.design.variants[0],homeOnly?art?.[slot]:undefined):undefined
    const failure=!ok?data.error||'network':!next?'schema':
     next.pages.length!==end-offset||next.pages.some((p,i)=>p.name!==names[start+i+offset])?'missing_flow':
     !offset&&all.some(v=>overlap(v,next))?'repeat':''
    if(failure||!next){
     if(next&&failure==='repeat')task={...task,skip:[...task.skip,outlineStyle(next).slice(0,275)].slice(-2)}
     if(singlePass&&omitted&&response.ok&&skipInvalid(failure)){
      omitted.add(slot)
      onSkip?.()
      task={...task,until:task.until-1,skip:[]}
      homeSession?.remember(task.until-all.length)
      stage(task)
      attempt=undefined
      continue
     }
     const retry=recovery(singlePass?false:homeOnly||state.adaptive,failure,attempt)
     if(retry||failure==='output_limit')task={...task,batch:1}
     stage(task)
     if(!retry)throw Error(failure)
     if(remaining<state.detail_max_krw*(total-offset+(task.until-all.length-1)*total))throw Error('budget')
     attempt=retry;continue
    }
    attempt=undefined
    const partial:Variant=task.partial?{...task.partial,pages:[...task.partial.pages,...next.pages]}:next
    if(end===total){
     if(!validDesign({name:plan.name,variants:[partial]},homeOnly?names:undefined,1))throw Error('schema')
     all.push(partial)
     homeSession?.remember(task.until-all.length)
     append(partial)
     mark(task.first)
     task={...task,partial:undefined,skip:[]}
    }else task={...task,partial}
    stage(task)
   }
   stage(undefined);expand(false)
  }catch(error){
   if(stopSignal?.aborted)return
   const code=ctl.signal.aborted?ctl.signal.reason==='stopped'?'stopped':'timeout':error instanceof Error?error.message:''
   report(errors[code]||'제작이 중단됐어요. 완성된 시안은 그대로 두고 다시 시도할 수 있어요.')
  }finally{
   clearTimeout(timeout);ctrl.current=undefined;working(false)
  }
 }
 function stop(){
  ctrl.current?.abort('stopped')
 }
 return <div className="co-explore" hidden={hide}>
  {!expanded?<div className="co-add-row">
   {jump!=null&&<button className="btn" onClick={e=>e.currentTarget.closest('.cg')?.querySelectorAll('article.cg-option')[jump]?.scrollIntoView({block:'start'})}>
    <ArrowDown size={15}/>새 시안 보기</button>}
   <button className="btn co-add" onClick={()=>expand(true)}><Layers size={16}/>{homeOnly?'빠진 홈 시안 채우기':'빠진 시안 채우기'}</button>
  </div>:<section className="co-more">
   {busy?<><span role="status"><LoaderCircle size={16}/>{info}</span><button className="btn" onClick={stop}>멈추기</button></>:
    <>
     <div><b>{job?'남은 시안 '+pending+'개':'빠진 시안을 몇 개 채울까요?'}</b>
      <p>기존 요청과 화면 기획, 앞선 시안의 구성 요약을 AI에 보내요. {homeOnly?'홈 화면만 추가로 만들어요.':'시안마다 따로 설계해요.'}</p></div>
     {!job&&<div className="co-number">
      <button aria-label="시안 수 줄이기" disabled={pending<=1} onClick={()=>setCount(String(Math.max(1,pending-1)))}><Minus size={14}/></button>
      <input type="number" aria-label="추가 시안 수" min="1" max={room} step="1" value={count} onChange={e=>setCount(e.target.value)}/>
      <button aria-label="시안 수 늘리기" disabled={pending>=room} onClick={()=>setCount(String(pending+1))}><Plus size={14}/></button></div>}
     <div className="co-add-row"><button className="btn" onClick={()=>{expand(false);stage(undefined);report('');homeSession?.remember(0)}}>닫기</button>
      <button className="btn primary" disabled={!possible} onClick={request}>{job?'이어서 제작':'추가 제작'}</button></div>
     {(issue||!possible)&&<p role="alert">{issue||(!valid?'시안은 모두 3개까지예요. '+room+' 이하로 입력해 주세요.':'지금은 이만큼 만들 수 없어요. 개수를 줄이거나 잠시 후 다시 시도해 주세요.')}</p>}
    </>}
  </section>}
 </div>
}
