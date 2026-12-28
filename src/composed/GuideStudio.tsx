import {Fragment,useEffect,useMemo,useRef,useState} from 'react'
import {ArrowRight,Sparkles,X} from 'lucide-react'
import {apiFetch,hasServer} from '../ai/connection'
import {Dialog} from '../Home'
import {originalText} from '../intake/model'
import type {Project} from '../types'
import {Choices} from './Choices'
import {localComposition} from './local'
import {briefReview,reviewBrief} from './briefReview'
import {carriers,carry,complete,devicePlan,finish,isPlan,isReview,snapshot,tools,toolKeys,type StudioPlan,type Tool,type Guidance} from './guide'
import type {Composition} from './schema'
import {presets,type Detail} from './records'
import {applyLook} from './looks'
import './guide.css'

const changed=(plan:StudioPlan,i:number,d:Partial<Detail>)=>
 ({...plan,details:plan.details.map((x,n)=>n===i?{...x,...d}:d.badge?{...x,badge:false}:x)})
const dropped=(plan:StudioPlan,i:number)=>({...plan,details:plan.details.filter((_,n)=>n!==i)})
type Part={plan:StudioPlan;update:(p:StudioPlan)=>void;disabled:boolean}
// What every row of the list shows. Names are enough here; the sample values
// sit under "자세히 고치기".
function Details({plan,update,disabled}:Part){
 const {details}=plan
 function add(name:string){
  const found=presets.find(d=>d.name===name)!
  update(carry({...plan,details:[...details,{...found,values:found.values.slice(),badge:found.badge&&!details.some(d=>d.badge)}]}))
 }
 return <section className="gs-group">
  <div><b>목록에 보여 줄 정보</b>
   <select aria-label="보여 줄 정보 추가" disabled={disabled||details.length>=3} value="" onChange={e=>add(e.target.value)}>
    <option value="" disabled>＋ 추가</option>
    {presets.filter(d=>!details.some(x=>x.name===d.name)).map(d=><option key={d.name}>{d.name}</option>)}
   </select>
  </div>
  {!!details.length&&<div className="gs-pills">{details.map((d,i)=><span key={i}>{d.name||'이름 없음'}
   <button disabled={disabled} aria-label={(d.name||'정보')+' 빼기'} onClick={()=>update(dropped(plan,i))}><X size={13}/></button></span>)}</div>}
 </section>
}
function Samples({plan,update,disabled}:Part){
 const {details,examples}=plan
 return <><div className="gs-table" role="group" aria-label="목록 예시">
   <span>목록 예시</span>
   {examples.map((s,i)=><input key={i} aria-label={'예시 '+(i+1)} disabled={disabled} maxLength={32} value={s}
    onChange={e=>update({...plan,examples:examples.map((v,n)=>n===i?e.target.value:v)})}/>)}
   {details.map((d,i)=><Fragment key={i}>
    <div><input aria-label={'정보 '+(i+1)+' 이름'} placeholder="정보 이름" disabled={disabled} maxLength={10} value={d.name} onChange={e=>update(changed(plan,i,{name:e.target.value}))}/>
     <label><input type="checkbox" disabled={disabled} checked={d.badge} onChange={e=>update(changed(plan,i,{badge:e.target.checked}))}/>강조</label></div>
    {d.values.map((v,n)=><input key={n} aria-label={(d.name||'정보 '+(i+1))+' 예시 '+(n+1)} disabled={disabled} maxLength={16} value={v}
     onChange={e=>update(changed(plan,i,{values:d.values.map((x,k)=>k===n?e.target.value:x)}))}/>)}
   </Fragment>)}
  </div>
  {details.length<3&&<button className="gs-link" disabled={disabled} onClick={()=>update(carry({...plan,details:[...details,{name:'',values:['','',''],badge:false}]}))}>＋ 정보 직접 입력</button>}</>
}
// A long document is sent up to the length links are read to.
const longest=15_000
type Status={available:boolean;token:string;remaining_krw:number;guide_max_krw:number}
type Props={p:Project;close:()=>void;full:(text:string)=>void;apply:(next:Project)=>void}
function Features({plan,update,disabled}:{plan:StudioPlan;update:(p:StudioPlan)=>void;disabled:boolean}){
 function move(k:Tool,to:'required'|'excluded'|'none'){
  const next={...plan,required:plan.required.filter(x=>x!==k),excluded:plan.excluded.filter(x=>x!==k)}
  if(to!=='none')next[to].push(k)
  update(next)
 }
 return <>{(['required','excluded'] as const).map(group=><section key={group} className={'gs-group '+group}>
  <div><b>{group==='required'?'필요한 기능':'빼는 기능'}</b>
   <select aria-label={(group==='required'?'필수':'제외')+' 기능 추가'} disabled={disabled||group==='required'&&plan.required.length>=12}
    value="" onChange={e=>move(e.target.value as Tool,group)}>
    <option value="" disabled>＋ 기능 추가</option>
    {toolKeys.filter(k=>!plan[group].includes(k)).map(k=><option value={k} key={k}>{tools[k]}</option>)}
   </select>
  </div>
  {!!plan[group].length&&<div className="gs-pills">{plan[group].map(k=><span key={k}>{tools[k]}
   <button disabled={disabled} aria-label={tools[k]+' 빼기'} onClick={()=>move(k,'none')}><X size={13}/></button></span>)}</div>}
 </section>)}</>
}
export function GuideStudio({p,close,apply,full}:Props){
 // The colours were picked before this screen, whoever writes the plan.
 function dressed(plan:StudioPlan):StudioPlan{return {...plan,style:applyLook(plan.style,p.look)}}
 const attached=!!p.attachments?.length
 const sources=useMemo(()=>briefReview(originalText(p),p.attachments||[]),[p])
 const [selected,select]=useState(sources.length===1?0:-1)
 const source=sources[selected]
 const [resolved,resolve]=useState<Partial<Record<Tool,'include'|'exclude'>>>({})
 const [text,write]=useState(source?.input||'')
 const assessment=useMemo(()=>text===source?.input?source:reviewBrief(text,attached),[text,source,attached])
 // With a server the drafts come straight after the request. The plan only opens
 // when it has a question to settle or somebody wants to change it.
 const [direct,through]=useState(hasServer&&sources.length===1)
 const started=useRef(false),gone=useRef(false)
 const [status,connect]=useState<Status|null|undefined>(hasServer?undefined:null)
 const [plan,update]=useState<StudioPlan|undefined>(()=>hasServer||!source?undefined:dressed(devicePlan(source.missingPurpose?'':source.input)))
 const [ai,analyzed]=useState(false),[review,check]=useState(false)
 const [message,report]=useState(''),[busy,wait]=useState('')
 const [result,show]=useState<{draft:Composition;guidance:Guidance}>()
 const [more,expand]=useState(false)
 const pending=useRef<AbortController|undefined>(undefined)
 const decision=(tool:Tool)=>{
  const value=resolved[tool]
  return plan&&value&&plan[value==='include'?'required':'excluded'].includes(tool)?value:''
 }
 const uncertain=assessment.conflicts.some(tool=>!decision(tool))
 useEffect(()=>{gone.current=false;return ()=>{gone.current=true}},[])
 useEffect(()=>{
  if(!hasServer)return
  const c=new AbortController()
  const t=setTimeout(()=>c.abort(),5000)
  apiFetch('/api/status',{signal:c.signal}).then(r=>r.ok?r.json():null).then(data=>connect(data?.token&&Number.isFinite(data.guide_max_krw)?data:null))
   .catch(()=>connect(null)).finally(()=>clearTimeout(t))
  return ()=>{clearTimeout(t);c.abort();pending.current?.abort()}
 },[])
 const ready:boolean=!!plan&&isPlan(plan)&&!uncertain
 function useSource(index:number){
  const next=sources[index]
  select(index);write(next.input);resolve({});show(undefined);report('');analyzed(false);check(false)
  update(hasServer?undefined:dressed(devicePlan(next.missingPurpose?'':next.input)))
 }
 function resolveTool(tool:Tool,value:'include'|'exclude',plan:StudioPlan){
  resolve({...resolved,[tool]:value})
  const required=plan.required.filter(k=>k!==tool),excluded=plan.excluded.filter(k=>k!==tool)
  update(carry({...plan,required:value==='include'?[...required,tool]:required,excluded:value==='exclude'?[...excluded,tool]:excluded}))
 }
 const canPay=status?.available&&status.remaining_krw>=status.guide_max_krw
 async function request(c:AbortController,body:object){
  if(!canPay||!status)throw Error()
  const timeout=setTimeout(()=>c.abort(),42000)
  try{
   const r=await apiFetch('/api/guide',{method:'POST',signal:c.signal,headers:{'X-UI-Pick':status.token,'Content-Type':'application/json'},
    body:JSON.stringify({project_id:p.id,surface:'app',consent:true,text:text.trim().slice(0,longest),...body})})
   if(!r.ok)throw Error()
   const data=await r.json()
   if(Number.isFinite(data.remaining_krw))connect({...status,remaining_krw:data.remaining_krw})
   if(data.source!=='ai')throw Error()
   return data.guide
  }finally{clearTimeout(timeout)}
 }
 // AI reads every request. The rules on the device only stand in for it.
 async function interpret():Promise<{plan:StudioPlan;ai:boolean}|undefined>{
  if(pending.current)return
  check(false);analyzed(false);resolve({});report('')
  const onDevice=()=>{const own=dressed(devicePlan(assessment.missingPurpose?'':text.trim()));update(own);return {plan:own,ai:false}}
  if(!canPay){report('지금은 AI를 쓸 수 없어 기본 방식으로 정리했어요. 입력한 글은 전송하지 않았어요.');return onDevice()}
  const c=pending.current=new AbortController()
  wait('AI가 목적과 필요한 기능을 정리하고 있어요.')
  try{
   const value=await request(c,{phase:'interpret'})
   if(!isPlan(value))throw Error()
   const whole=dressed(complete(value,text.trim()))
   update(whole);analyzed(true)
   return {plan:whole,ai:true}
  }catch{
   if(gone.current)return
   report('AI 분석을 완료하지 못해 기본 방식으로 정리했어요. 전송한 요청에는 비용이 발생할 수 있어요.')
   return onDevice()
  }finally{wait('');pending.current=undefined}
 }
 async function make(plan:StudioPlan|undefined,ai:boolean,note=''){
  if(!plan||!isPlan(plan)||pending.current)return false
  const c=pending.current=new AbortController()
  const prompt=text.trim()||p.idea
  wait('시안 3개의 필수·제외 기능을 확인하고 있어요.')
  try{
   const draft=localComposition(prompt,'app',3,plan)
   let notes
   if(review&&canPay){
    wait('AI가 시안 3개의 첫 화면과 기능을 비교하고 있어요.')
    try{
     const value=await request(c,{phase:'review',plan,cards:draft.variants.map(snapshot)})
     if(isReview(value,plan))notes=value
    }catch{/* Device validation still runs. */}
   }
   const {design,best}=finish(prompt,plan,draft,notes)
   const summary=[note,ai&&'AI 기획',plan.details.length?'요청한 기능과 정보를 모두 넣었어요':'요청한 기능을 모두 넣었어요',
    notes?'AI 검수 완료':review?'AI 검수를 받지 못했어요':''].filter(Boolean).join(' · ')
   show({draft:{design,index:0,origin:'local',prompt},guidance:{summary,best,ai:!!notes}})
   return true
  }catch{report('기획과 맞지 않는 시안이 있어요. 기능과 예시 문구를 확인하고 다시 만들어 주세요.');check(false);return false}
  finally{wait('');pending.current=undefined}
 }
 async function straight(){
  const read=await interpret()
  if(!read||gone.current)return
  // A brief that contradicts itself or names no purpose is settled first.
  if(assessment.conflicts.length||assessment.missingPurpose)return through(false)
  let done=await make(read.plan,read.ai,read.ai||!hasServer?'':'AI 없이 기본 방식으로 만들었어요')
  // A plan the drafts cannot follow gives way to the one read on the device.
  if(!done&&read.ai){
   const own=dressed(devicePlan(text.trim()||p.idea))
   update(own);analyzed(false);done=await make(own,false,'기본 방식으로 만들었어요')
  }
  if(!done)through(false)
 }
 useEffect(()=>{
  if(!direct||status===undefined||started.current)return
  started.current=true
  void straight()
 },[status,direct,selected])
 if(result&&plan)return <Choices p={p} {...result} close={close} editPlan={()=>{show(undefined);check(false);report('');through(false)}}
  apply={next=>apply({...next,plan:{...next.plan,purpose:plan.purpose,roles:[plan.audience],cautions:plan.unsupported}})}/>
 const sending=!!canPay&&!!text.trim()&&<div className="gs-notice"><label className="gs-check"><input type="checkbox" disabled={!!busy} checked={review} onChange={e=>check(e.target.checked)}/>AI 검수와 추천 1회 추가</label>
     {review&&<div>입력한 요청, 위 기획과 예시, 3개 시안의 제목·첫 화면 문구와 목록·기능 목록을 외부 AI에 전송해요. 수정은 시안당 한 번만 진행해요.
      <details><summary>전송할 요청 확인</summary>{text}</details></div>}</div>
 if(selected<0)return <Dialog title="어떤 서비스를 만들까요?" close={close} width={480}>
  <div className="gs"><p className="gs-which">기획서에 여러 서비스가 있어요. 하나를 고르면 바로 시안을 만들어요.</p>
   <div className="gs-services">{sources.map((item,i)=><button key={i} className="btn" onClick={()=>{useSource(i);started.current=false;through(true)}}>{item.label||'서비스 '+(i+1)}<ArrowRight size={15}/></button>)}</div>
  </div>
 </Dialog>
 if(direct)return <Dialog title="시안을 만들고 있어요" close={close} width={480}>
  <div className="gs gs-making" role="status"><i aria-hidden="true"/><p>요청을 읽고 어울리는 시안 3개를 준비하고 있어요. 잠시만 기다려 주세요.</p></div>
 </Dialog>
 return <Dialog title={plan?'기획 확인':'요청 분석'} close={close} width={640}>
  <div className="gs">
   {hasServer&&<div className="gs-track">{['요청 분석','기획 확인','시안 비교'].map((s,i)=><span key={s} aria-current={i===(plan?1:0)?'step':undefined}>{i+1}　{s}</span>)}</div>}
   {message&&<div className="gs-notice" role="status">{message}</div>}
   {sources.length>1&&<label>설계할 서비스
    <select disabled={!!busy} value={selected} onChange={e=>useSource(Number(e.target.value))}>
     {sources.map((item,i)=><option value={i} key={i}>{item.label||'서비스 '+(i+1)}</option>)}
    </select>
   </label>}
   {!plan?<><label>어떤 앱을 만들까요?
    <textarea rows={4} disabled={!!busy} value={text} onChange={e=>write(e.target.value)} placeholder="스터디 카페 빈자리와 좌석 목록을 보여 줘. 타이머는 빼 줘."/>
   </label>
   {attached&&<small>첨부한 기획 자료의 본문이 위에 포함되어 있어요. 분석할 부분만 남길 수 있어요.</small>}
   <div className="gs-notice">{status===undefined?'AI 연결 확인 중…':canPay?'버튼을 누르면 위에 표시한 글만 서버를 거쳐 외부 AI에 전송해요. 개인정보와 비밀 키는 빼 주세요.':<><b>지금은 AI를 쓸 수 없어요.</b><br/>위 글은 전송하지 않고 기본 방식으로 이어서 만들어요.</>}</div>
   <footer><span/><button className="btn primary" disabled={!!busy||status===undefined||!text.trim()} onClick={()=>void interpret()}>{status===undefined||canPay?<><Sparkles size={16}/>AI로 요청 분석</>:<>이어서 진행<ArrowRight size={15}/></>}</button></footer>
   {!!canPay&&!!text.trim()&&sources.length===1&&!assessment.conflicts.length&&!assessment.missingPurpose&&<button className="gs-link" disabled={!!busy} onClick={()=>full(text.trim())}>기획부터 화면 제작까지 AI에 맡기기 ↗</button>}</>:
   <><div className="gs-head"><b>{ai?'AI가 이렇게 이해했어요':'이렇게 이해했어요'}</b>
    {hasServer&&<button disabled={!!busy} onClick={()=>{update(undefined);report('')}}>요청 수정</button>}</div>
    <label>앱 목적<input disabled={!!busy} maxLength={100} value={plan.purpose} onChange={e=>update({...plan,purpose:e.target.value})}/></label>
    {assessment.missingPurpose&&<small>서비스 목적을 읽기 어려웠어요. 앱 목적과 홈의 핵심 기능을 직접 입력해 주세요.</small>}
    {!!assessment.conflicts.length&&<div className="gs-notice">
     <b>포함과 제외가 함께 적힌 기능이 있어요.</b>
     {assessment.conflicts.map(tool=><label key={tool}>{tools[tool]} 적용 여부
      <select disabled={!!busy} value={decision(tool)} onChange={e=>resolveTool(tool,e.target.value as 'include'|'exclude',plan)}>
       <option value="" disabled>선택해 주세요</option><option value="include">포함</option><option value="exclude">제외</option>
      </select></label>)}
    </div>}
    <Features disabled={!!busy} plan={plan} update={update}/>
    <label>홈에서 먼저 보일 기능<select disabled={!!busy||!plan.required.length} value={plan.required[0]} onChange={e=>{const tool=e.target.value as Tool;update({...plan,required:[tool,...plan.required.filter(k=>k!==tool)]})}}>
     {plan.required.map(tool=><option key={tool} value={tool}>{tools[tool]}</option>)}
    </select></label>
    <Details disabled={!!busy} plan={plan} update={update}/>
    <details className="gs-more" open={more||!ready} onToggle={e=>expand(e.currentTarget.open)}><summary>자세히 고치기</summary>
     <div className="gs-fields">
      {(['subject','audience','style'] as const).map((k,i)=><label key={k}>{['주제','사용자','색상과 글꼴'][i]}
       <input disabled={!!busy} maxLength={[12,32,60][i]} placeholder={k==='style'?'예: 파란색, 고딕':''} value={plan[k]} onChange={e=>update({...plan,[k]:e.target.value})}/>
      </label>)}</div>
     <Samples disabled={!!busy} plan={plan} update={update}/>
    </details>
    {!!plan.unsupported.length&&<div className="gs-notice">시안에서 지원하지 않는 요청 · {plan.unsupported.join(', ')}</div>}
    {sending}
    <footer><span/><button className="btn primary" disabled={!!busy||!ready} onClick={()=>void make(plan,ai)}>3개 시안 만들기<ArrowRight size={15}/></button></footer>
    {!ready&&<small role="status">{uncertain?'충돌하는 기능마다 포함 또는 제외를 골라 주세요.':!plan.required.length?'필요한 기능을 하나 이상 골라 주세요.':plan.details.length&&!plan.required.some(k=>carriers.includes(k))?'정보를 보여 주려면 목록, 카드 비교, 검색 중 하나가 필요해요.':'빈칸이나 똑같은 이름이 있는지 확인해 주세요.'}</small>}</>}
   {busy&&<div className="gs-notice" role="status">{busy}</div>}
  </div>
 </Dialog>
}
