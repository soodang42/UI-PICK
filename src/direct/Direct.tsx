import {useEffect,useRef,useState} from 'react'
import {ArrowUpRight,Check,Columns2,Grid2x2,Layers,PenTool,Trash2} from 'lucide-react'
import {appOnlyMessage,requestsWebsite} from '../intake/mobile'
import {apiFetch,hasServer,teamServer} from '../ai/connection'
import {names,readWorks,writeWork,forgetWork,heading,uuid,type Work,type Effort,type Model} from './store'
import {directions} from '../composed/directions'
import {Studio} from './Studio'
import './direct.css'

type Gateway={direct?:boolean;direct_models?:Model[];available?:boolean;token?:string;error?:string}
type Session={work:Work;busy:boolean;error:string}
const errors:Record<string,string>={
 app_only:appOnlyMessage,
 size:'요청이나 결과가 한 번에 처리할 수 있는 크기를 넘었어요.',
 missing_key:'팀 서버의 AI 연결을 확인해 주세요.',
 provider:'요청한 모델과 응답이 일치하지 않아요. 시안을 보관하지 않았어요.',
 invalid_input:'요청 내용을 확인해 주세요. 개인정보나 비밀 키는 빼 주세요.',
 login:'팀 로그인이 만료됐어요. 다시 로그인한 뒤 시작해 주세요.',
 session:'연결이 변경됐어요. 다시 로그인한 뒤 시작해 주세요.',
 timeout:'응답을 기다리다 멈췄어요. 이미 보낸 요청에는 사용료가 발생할 수 있어요.',
 budget:'팀의 남은 사용량을 확인해 주세요.',quota:'API 사용 한도나 남은 크레딧을 확인해 주세요.',
 rate_limit:'요청이 잠시 제한됐어요. 잠시 후 다시 시도해 주세요.',auth:'API 키의 모델 권한을 확인해 주세요.',
 output_limit:'화면의 끝까지 받지 못했어요. 더 고민하기를 끄거나 요청한 범위를 확인해 주세요.',
 invalid_html:'완성된 HTML 화면을 받지 못했어요.',unavailable:'현재 이 모델을 사용할 수 없어요.',
 network:'팀 서버와 연결되지 않았어요. 로그인과 네트워크를 확인해 주세요.'
}
async function status(signal:AbortSignal){
 const res=await apiFetch('/api/status',{signal})
 if(!res.ok)throw Error(res.status===401?'login':'network')
 return await res.json() as Gateway
}
const model:Model='gpt-6.1-terra'

export function useDirect(idea:string,attached:boolean){
 const [enabled,setEnabled]=useState(false)
 const [guide,setGuide]=useState(true)
 const [effort,think]=useState<Effort>('low')
 const [classic,setClassic]=useState(true)
 const [pending,wait]=useState(hasServer&&!teamServer)
 const [err,say]=useState('')
 const [works,list]=useState<Work[]>([])
 const [session,set]=useState<Session>()
 const [showAll,expand]=useState(false)
 const [unsaved,warn]=useState(false)
 const [reload,refresh]=useState(0)
 const current=useRef<AbortController|undefined>(undefined)
 const writes=useRef(0)
 const sent=useRef(false)
 useEffect(()=>{
  if(!hasServer||teamServer)return
  const probe=new AbortController()
  const timer=setTimeout(()=>probe.abort(),15000)
  let open=true
  wait(true)
  status(probe.signal).then(state=>{
   if(!open)return
   setEnabled(!!state.direct&&Array.isArray(state.direct_models)&&state.direct_models.includes(model));say('')
  }).catch(e=>{if(open)say(errors[e.message]||errors.network)})
   .finally(()=>{clearTimeout(timer);if(open)wait(false)})
  return ()=>{open=false;clearTimeout(timer);probe.abort()}
 },[reload])
 useEffect(()=>{
  if(!hasServer)return
  let active=true
  readWorks().then(ws=>{if(active&&!writes.current)list(ws.filter(w=>!w.desktop))}).catch(()=>{if(active)warn(true)})
  return ()=>{active=false;current.current?.abort();current.current=undefined}
 },[])
 const free=enabled&&!classic&&!attached
 function save(work:Work){
  writes.current++
  list(ws=>[work,...ws.filter(x=>x.id!==work.id)])
  writeWork(work).catch(()=>warn(true))
 }
 function update(work:Work){
  const timed={...work,date:Date.now()}
  set(old=>old&&old.work.id===work.id?{...old,work:timed}:old)
  save(timed)
 }
 async function run(work:Work){
  if(current.current||sent.current)return
  if(work.desktop||requestsWebsite(work.text)){set({work,busy:false,error:appOnlyMessage});return}
  const ctl=current.current=new AbortController()
  sent.current=false
  set({work,busy:true,error:''})
  const timer=setTimeout(()=>ctl.abort(),260000)
  try{
   // Every send is a fresh, single-model request. The text is never reassembled from
   // the editor, stored project, generated HTML, user preferences or platform tabs.
   const payload=JSON.stringify({project_id:work.id,consent:true,text:work.text,model,
    ...(guide?{design_ref:directions(work.text)[work.items.length%9].id}:{}),...(effort==='medium'?{effort}:{})})
   if(new TextEncoder().encode(payload).length>65536)throw Error('size')
   const info=await status(ctl.signal)
   if(current.current!==ctl)return
   if(ctl.signal.aborted)throw Error('timeout')
   if(!info.token||!info.direct||!info.direct_models?.includes(model))throw Error('unavailable')
   if(!info.available)throw Error('budget')
   sent.current=true
   const res=await apiFetch('/api/direct',{method:'POST',signal:ctl.signal,body:payload,
    headers:{'X-UI-Pick':info.token,'Content-Type':'application/json'}})
   const answer=await res.json()
   if(current.current!==ctl)return
   if(ctl.signal.aborted)throw Error('timeout')
   if(!res.ok||answer.error)throw Error(answer.error||'network')
   if(answer.source!=='ai'||answer.model!==model||typeof answer.html!=='string'||!answer.html.trim()
      ||answer.html.length>300000)throw Error('invalid_html')
   const item={id:uuid(),model,effort,html:answer.html,edits:[]}
   const next={...work,date:Date.now(),items:[...work.items,item],chosen:item.id}
   save(next)
   set({work:next,busy:false,error:''})
  }catch(e){
   if(current.current!==ctl)return
   const code=ctl.signal.aborted?'timeout':e instanceof Error?e.message:'network'
   const message=Object.hasOwn(errors,code)?errors[code]:'시안을 완성하지 못했어요. 자동으로 다시 요청하지 않아요.'
   set({work,busy:false,error:message})
  }finally{
   clearTimeout(timer)
   if(current.current===ctl){current.current=undefined;sent.current=false}
  }
 }
 function stop(){
  const billed=sent.current
  current.current?.abort();current.current=undefined;sent.current=false
  set(old=>old&&{...old,busy:false,error:billed?'멈췄어요. 이미 전송된 요청에는 사용료가 발생할 수 있어요.':'멈췄어요.'})
 }
 const close=()=>{
  if(current.current&&!confirm('제작을 멈추고 닫을까요? 이미 보낸 요청에는 사용료가 발생할 수 있어요.'))return
  stop();set(undefined)
 }
 const reopen=(work:Work)=>{
  const last=work.items.find(i=>i.id===work.chosen)||work.items[0]
  think(last.effort)
  set({work,busy:false,error:''})
 }
 function remove(work:Work){
  if(!confirm('이 기기에 저장한 시안 '+work.items.length+'장을 삭제할까요?'))return
  void forgetWork(work.id).then(()=>list(ws=>ws.filter(w=>w.id!==work.id))).catch(()=>warn(true))
 }
 const controls=()=><div className="fd-settings">
  <button className="fd-think" type="button" title="앱 요청을 바탕으로 색과 구성 방향을 추천해요. 끄면 입력한 문장만 사용해요."
    aria-pressed={guide} disabled={!!session?.busy} onClick={()=>setGuide(!guide)}>{guide?<Check size={14}/>:<Grid2x2 size={14}/>}디자인 가이드</button>
  <button className="fd-think" type="button" title="같은 문장으로 더 오래 생각해요. 시간과 사용량이 늘 수 있어요."
   aria-pressed={effort==='medium'} disabled={!!session?.busy} onClick={()=>think(effort==='low'?'medium':'low')}>
    {effort==='medium'?<Check size={14}/>:<Layers size={14}/>}더 고민하기</button>
 </div>
 return {
  free,enabled,pending,blocked:!!err&&!classic&&!attached,
  launch:()=>void run({id:uuid(),desktop:false,text:idea,date:Date.now(),items:[],chosen:''}),
  mode:(enabled||!!err)&&<div className="fd-method">
   <div className="fd-segment" role="group" aria-label="디자인 방식">
    <button aria-pressed={classic||attached} onClick={()=>setClassic(true)}><Grid2x2 size={15}/>화면 설계</button>
    <button aria-pressed={!classic&&!attached} disabled={attached} onClick={()=>setClassic(false)}><PenTool size={15}/>자유 디자인</button>
   </div>
   {free?controls():<small>{attached?'첨부 파일을 사용해 화면을 설계해요.':'시안을 고른 뒤 대화로 앱 화면을 편집해요.'}</small>}
  </div>,
  error:err&&!classic&&!attached&&<div role="alert" className="fd-error">{err} <button onClick={()=>refresh(i=>i+1)}>다시 연결</button></div>,
  shelf:!!works.length&&<section className="fd-shelf">
   <header><h2>내 시안</h2><small>{unsaved?'저장 공간을 확인하고 HTML로 보관해 주세요.':'이 브라우저에 저장됨'}</small>
   {works.length>3&&<button onClick={()=>expand(v=>!v)}>{showAll?'접기':'전체 보기'}</button>}</header>
   <div>{works.slice(0,showAll?undefined:3).map(w=><div key={w.id} className="fd-file">
    <button onClick={()=>reopen(w)}><span><Columns2 size={18}/></span>
     <strong>{heading(w.text)}</strong>
     <small>{w.items.length}장 · {[...new Set(w.items.map(v=>names[v.model]))].join(' · ')}</small>
     <ArrowUpRight size={16}/></button>
    <button aria-label="저장한 시안 삭제" className="icon-btn" onClick={()=>remove(w)}><Trash2 size={15}/></button>
   </div>)}</div>
  </section>,
  dialog:session&&<Studio {...session} unsaved={unsaved} model={model} close={close} stop={stop}
   update={update} settings={controls()} canSend={enabled} generate={()=>run(session.work)}/>
 }
}
