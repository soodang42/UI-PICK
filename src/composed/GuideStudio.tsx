import {Fragment,useEffect,useRef,useState} from 'react'
import {ArrowRight,Sparkles,X} from 'lucide-react'
import {apiFetch,hasServer,teamServer} from '../ai/connection'
import {Dialog} from '../Home'
import {originalText} from '../intake/model'
import type {Project} from '../types'
import {Choices} from './Choices'
import {localComposition} from './local'
import {carriers,carry,complete,devicePlan,finish,isPlan,isReview,snapshot,tools,toolKeys,type StudioPlan,type Tool,type Guidance} from './guide'
import type {Composition} from './schema'
import {presets,type Detail} from './records'
import {Refine,type Step} from './Refine'
import {completeOptions,deviceOptions,isRefinement,type Options} from './questions'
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
type Status={available:boolean;token:string;model:string;remaining_krw:number;guide_max_krw:number}
type Props={refine?:boolean;p:Project;close:()=>void;full:()=>void;apply:(next:Project)=>void}
const won=(n:number)=>Math.ceil(n).toLocaleString('ko-KR')+'원'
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
export function GuideStudio({refine,p,close,apply,full}:Props){
 const [text,write]=useState(hasServer?originalText(p):p.idea)
 const [status,connect]=useState<Status|null|undefined>(hasServer?undefined:null)
 const [plan,update]=useState<StudioPlan|undefined>(()=>hasServer?undefined:devicePlan(p.idea))
 const [options,offer]=useState<Options|undefined>(()=>plan&&refine?deviceOptions(p.idea,plan):undefined)
 const [step,go]=useState<Step>('audience'),[manual,edit]=useState(!refine)
 const [ai,analyzed]=useState(false),[review,check]=useState(false)
 const [message,report]=useState(''),[busy,wait]=useState('')
 const [result,show]=useState<{draft:Composition;guidance:Guidance}>()
 const [cost,spent]=useState(0)
 const [more,expand]=useState(false)
 const pending=useRef<AbortController|undefined>(undefined)
 useEffect(()=>{
  if(!hasServer)return
  const c=new AbortController()
  const t=setTimeout(()=>c.abort(),5000)
  apiFetch('/api/status',{signal:c.signal}).then(r=>r.ok?r.json():null).then(data=>connect(data?.token&&Number.isFinite(data.guide_max_krw)?data:null))
   .catch(()=>connect(null)).finally(()=>clearTimeout(t))
  return ()=>{clearTimeout(t);c.abort();pending.current?.abort()}
 },[])
 const ready:boolean=!!plan&&isPlan(plan)
 const canPay=status?.available&&status.remaining_krw>=status.guide_max_krw
 async function request(c:AbortController,body:object){
  if(!canPay||!status)throw Error()
  const timeout=setTimeout(()=>c.abort(),42000)
  try{
   const r=await apiFetch('/api/guide',{method:'POST',signal:c.signal,headers:{'X-UI-Pick':status.token,'Content-Type':'application/json'},
    body:JSON.stringify({project_id:p.id,surface:'app',consent:true,text:text.trim(),...body})})
   if(!r.ok)throw Error()
   const data=await r.json()
   if(Number.isFinite(data.remaining_krw))connect({...status,remaining_krw:data.remaining_krw})
   if(Number.isFinite(data.cost_krw))spent(n=>n+data.cost_krw)
   if(data.source!=='ai')throw Error()
   return data.guide
  }finally{clearTimeout(timeout)}
 }
 async function interpret(useAI:boolean){
  if(pending.current)return
  check(false);analyzed(false);report('')
  const onDevice=()=>{
   const base=devicePlan(text.trim()||p.idea)
   update(base);offer(deviceOptions(text.trim()||p.idea,base));go('audience')
  }
  if(!useAI)return onDevice()
  const c=pending.current=new AbortController()
  wait(refine?'AI가 요청을 읽고 질문을 준비하고 있어요.':'AI가 목적과 필요한 기능을 정리하고 있어요.')
  try{
   const value=await request(c,{phase:refine?'refine':'interpret'})
   if(refine){
    if(!isRefinement(value))throw Error()
    const whole=complete(value.plan,text.trim())
    offer(completeOptions(value.options,whole));go('audience');update(whole)
   }else{
    if(!isPlan(value))throw Error()
    update(complete(value,text.trim()))
   }
   analyzed(true)
  }catch{
   report((refine?'AI 질문을 받지 못해 기본 질문으로 이어가요.':'AI 분석을 완료하지 못해 기본 방식으로 정리했어요.')+' 전송한 요청에는 비용이 발생할 수 있어요.')
   onDevice()
  }finally{wait('');pending.current=undefined}
 }
 const draftCount=teamServer?3:9
 async function make(){
  if(!plan||!isPlan(plan)||pending.current)return
  const c=pending.current=new AbortController()
  const prompt=text.trim()||p.idea
  wait(`시안 ${draftCount}개의 필수·제외 기능을 확인하고 있어요.`)
  try{
   const draft=localComposition(prompt,'app',draftCount,plan)
   let notes
   if(review&&canPay){
    wait(`AI가 시안 ${draftCount}개의 첫 화면과 기능을 비교하고 있어요.`)
    try{
     const value=await request(c,{phase:'review',plan,cards:draft.variants.map(snapshot)})
     if(isReview(value,plan,draft.variants.length))notes=value
    }catch{/* Device validation still runs. */}
   }
   const {design,best}=finish(prompt,plan,draft,notes)
   const summary=[ai&&'AI 기획',plan.details.length?'요청한 기능과 정보를 모두 넣었어요':'요청한 기능을 모두 넣었어요',
    notes?'AI 검수 완료':review?'AI 검수를 받지 못했어요':''].filter(Boolean).join(' · ')
   show({draft:{design,index:0,origin:'local',prompt},guidance:{summary,best,ai:!!notes}})
  }catch{report('기획과 맞지 않는 시안이 있어요. 기능과 예시 문구를 확인하고 다시 만들어 주세요.');check(false)}
  finally{wait('');pending.current=undefined}
 }
 if(result&&plan)return <Choices p={p} {...result} close={close} editPlan={()=>{show(undefined);check(false)}}
  apply={next=>apply({...next,plan:{...next.plan,purpose:plan.purpose,roles:[plan.audience],cautions:plan.unsupported}})}/>
 const price=status&&canPay?status.model+' · 1회 최대 '+won(status.guide_max_krw)+' · 남은 예산 '+won(status.remaining_krw):status===undefined?'AI 연결 확인 중…':'지금은 기기에서만 만들 수 있어요.'
 const sending=hasServer&&!!text.trim()&&<div className="gs-notice">{canPay&&<label className="gs-check"><input type="checkbox" disabled={!!busy} checked={review} onChange={e=>check(e.target.checked)}/>AI 검수와 추천 1회 추가</label>}
     {price}{cost>0?' · 사용액 약 '+won(cost):''}
     {review&&<div>입력한 요청, 위 기획과 예시, {draftCount}개 시안의 제목·첫 화면 문구와 목록·기능 목록을 외부 AI에 전송해요. 수정은 시안당 한 번만 진행해요.
      <details><summary>전송할 요청 확인</summary>{text}</details></div>}</div>
 return <Dialog title={refine?'기획 다듬기':plan?'기획 확인':'요청 분석'} close={close} width={640}>
  <div className="gs">
   {hasServer&&<div className="gs-track">{(refine?['요청 확인','질문에 답하기','시안 비교']:['요청 분석','기획 확인','시안 비교']).map((s,i)=><span key={s} aria-current={i===(plan?1:0)?'step':undefined}>{i+1}　{s}</span>)}</div>}
   {message&&<div className="gs-notice" role="status">{message}</div>}
   {!plan?<><label>어떤 앱을 만들까요?
    <textarea rows={4} disabled={!!busy} value={text} onChange={e=>write(e.target.value)} placeholder="스터디 카페 빈자리와 좌석 목록을 보여 줘. 타이머는 빼 줘."/>
   </label>
   {!!p.attachments?.length&&<small>첨부 파일은 자동 전송하지 않아요. 분석할 내용만 위에 붙여 넣어 주세요.</small>}
   <div className="gs-notice"><b>{price}</b><br/>{refine?'AI에게 질문 받기를 누르면 AI가 이 앱에 맞는 질문과 답 후보를 만들어요. ':'AI 분석을 누르면 '}위 문장만 서버를 거쳐 외부 AI에 전송해요. 개인정보와 비밀 키는 빼 주세요.</div>
   <footer><button className="btn" disabled={!!busy} onClick={()=>interpret(false)}>{refine?'AI 없이 질문 보기':'AI 없이 진행'}</button>
    <button className="btn primary" disabled={!!busy||!canPay||!text.trim()} onClick={()=>interpret(true)}><Sparkles size={16}/>{refine?'AI에게 질문 받기':'AI로 요청 분석'}</button></footer>
   {canPay&&!refine&&<button className="gs-link" disabled={!!busy} onClick={full}>기획부터 화면 제작까지 AI에 맡기기 ↗</button>}</>:
   !manual&&options?<Refine plan={plan} options={options} step={step} go={go} update={update} make={make} manual={()=>edit(true)} busy={!!busy}>{sending}</Refine>:
   <><div className="gs-head"><b>{ai?'AI가 이렇게 이해했어요':'이렇게 이해했어요'}</b>
    {refine?<button disabled={!!busy} onClick={()=>edit(false)}>질문으로 돌아가기</button>:hasServer&&<button disabled={!!busy} onClick={()=>{update(undefined);report('')}}>요청 수정</button>}</div>
    <label>앱 목적<input disabled={!!busy} maxLength={100} value={plan.purpose} onChange={e=>update({...plan,purpose:e.target.value})}/></label>
    <Features disabled={!!busy} plan={plan} update={update}/>
    <Details disabled={!!busy} plan={plan} update={update}/>
    <details className="gs-more" open={more||!ready} onToggle={e=>expand(e.currentTarget.open)}><summary>자세히 고치기</summary>
     <div className="gs-fields">
      <label>먼저 보일 기능<select disabled={!!busy||!plan.required.length} value={plan.required[0]} onChange={e=>{const k=e.target.value as Tool;update({...plan,required:[k,...plan.required.filter(x=>x!==k)]})}}>
       {plan.required.map(k=><option key={k} value={k}>{tools[k]}</option>)}</select></label>
      {(['subject','audience','style'] as const).map((k,i)=><label key={k}>{['주제','사용자','색상과 글꼴'][i]}
       <input disabled={!!busy} maxLength={[12,32,60][i]} placeholder={k==='style'?'예: 파란색, 고딕':''} value={plan[k]} onChange={e=>update({...plan,[k]:e.target.value})}/>
      </label>)}</div>
     <Samples disabled={!!busy} plan={plan} update={update}/>
    </details>
    {!!plan.unsupported.length&&<div className="gs-notice">시안에서 지원하지 않는 요청 · {plan.unsupported.join(', ')}</div>}
    {sending}
    <footer><span/><button className="btn primary" disabled={!!busy||!ready} onClick={make}>{draftCount}개 시안 만들기<ArrowRight size={15}/></button></footer>
    {!ready&&<small role="status">{!plan.required.length?'필요한 기능을 하나 이상 골라 주세요.':plan.details.length&&!plan.required.some(k=>carriers.includes(k))?'정보를 보여 주려면 목록, 카드 비교, 검색 중 하나가 필요해요.':'빈칸이나 똑같은 이름이 있는지 확인해 주세요.'}</small>}</>}
   {busy&&<div className="gs-notice" role="status">{busy}</div>}
  </div>
 </Dialog>
}
