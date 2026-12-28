import {Fragment,useEffect,useMemo,useRef,useState} from 'react'
import {ArrowRight,Sparkles,X} from 'lucide-react'
import {apiFetch,hasServer} from '../ai/connection'
import {Dialog} from '../Home'
import {designRequest,importedBrief,originalText} from '../intake/model'
import type {Project} from '../types'
import {Choices} from './Choices'
import {localComposition} from './local'
import {briefReview} from './briefReview'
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
type Status={available:boolean;token:string;remaining_krw:number;guide_max_krw:number}
type Props={refine?:boolean;p:Project;close:()=>void;full:()=>void;apply:(next:Project)=>void}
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
 const typed=originalText(p)
 const fileOnly=!typed.trim()&&!!p.attachments?.length
 const imported=p.attachments?.some(importedBrief)
 const sources=useMemo(()=>briefReview(hasServer?designRequest(p):originalText(p),hasServer?[]:p.attachments||[]),[p])
 const [selected,select]=useState(sources.length===1?0:-1)
 const source=sources[selected]
 const [resolved,resolve]=useState<Partial<Record<Tool,'include'|'exclude'>>>({})
 const [text,write]=useState(source?.input||'')
 const uncertain=source?.conflicts.some(tool=>!resolved[tool])??false
 const [status,connect]=useState<Status|null|undefined>(hasServer?undefined:null)
 const [plan,update]=useState<StudioPlan|undefined>(()=>hasServer||!source?undefined:devicePlan(source.missingPurpose?'':source.input))
 const [options,offer]=useState<Options|undefined>(()=>plan&&refine?deviceOptions(p.idea,plan):undefined)
 const [step,go]=useState<Step>('audience'),[manual,edit]=useState(!refine||!!source?.conflicts.length||!!source?.missingPurpose)
 const [ai,analyzed]=useState(false),[review,check]=useState(false)
 const [message,report]=useState(''),[busy,wait]=useState('')
 const [result,show]=useState<{draft:Composition;guidance:Guidance}>()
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
 const ready:boolean=!!plan&&isPlan(plan)&&!uncertain
 function useSource(index:number){
  const next=sources[index]
  select(index);write(next.input);resolve({});show(undefined);report('');analyzed(false);check(false)
  update(hasServer?undefined:devicePlan(next.missingPurpose?'':next.input))
  offer(undefined);edit(true)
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
    body:JSON.stringify({project_id:p.id,surface:'app',consent:true,text:text.trim(),...body})})
   if(!r.ok)throw Error()
   const data=await r.json()
   if(Number.isFinite(data.remaining_krw))connect({...status,remaining_krw:data.remaining_krw})
   if(data.source!=='ai')throw Error()
   return data.guide
  }finally{clearTimeout(timeout)}
 }
 // AI reads every request. The rules on the device only stand in for it.
 async function interpret(){
  if(pending.current)return
  check(false);analyzed(false);report('')
  const onDevice=()=>{
   const base=devicePlan(text.trim()||p.idea)
   update(base);offer(deviceOptions(text.trim()||p.idea,base));go('audience')
  }
  if(!canPay){report('지금은 AI를 쓸 수 없어 기본 방식으로 정리했어요. 입력한 글은 전송하지 않았어요.');return onDevice()}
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
 async function make(){
  if(!plan||!ready||pending.current)return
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
   const summary=[ai&&'AI 기획',plan.details.length?'요청한 기능과 정보를 모두 넣었어요':'요청한 기능을 모두 넣었어요',
    notes?'AI 검수 완료':review?'AI 검수를 받지 못했어요':''].filter(Boolean).join(' · ')
   show({draft:{design,index:0,origin:'local',prompt},guidance:{summary,best,ai:!!notes}})
  }catch{report('기획과 맞지 않는 시안이 있어요. 기능과 예시 문구를 확인하고 다시 만들어 주세요.');check(false)}
  finally{wait('');pending.current=undefined}
 }
 if(result&&plan)return <Choices p={p} {...result} close={close} editPlan={()=>{show(undefined);check(false)}}
  apply={next=>apply({...next,plan:{...next.plan,purpose:plan.purpose,roles:[plan.audience],cautions:plan.unsupported}})}/>
 const sending=!!canPay&&!!text.trim()&&<div className="gs-notice"><label className="gs-check"><input type="checkbox" disabled={!!busy} checked={review} onChange={e=>check(e.target.checked)}/>AI 검수와 추천 1회 추가</label>
     {review&&<div>입력한 요청, 위 기획과 예시, 3개 시안의 제목·첫 화면 문구와 목록·기능 목록을 외부 AI에 전송해요. 수정은 시안당 한 번만 진행해요.
      <details><summary>전송할 요청 확인</summary>{text}</details></div>}</div>
 return <Dialog title={refine?'기획 다듬기':plan?'기획 확인':'요청 분석'} close={close} width={640}>
  <div className="gs">
   {hasServer&&<div className="gs-track">{(refine?['요청 확인','질문에 답하기','시안 비교']:['요청 분석','기획 확인','시안 비교']).map((s,i)=><span key={s} aria-current={i===(plan?1:0)?'step':undefined}>{i+1}　{s}</span>)}</div>}
   {message&&<div className="gs-notice" role="status">{message}</div>}
   {sources.length>1&&<label>설계할 서비스
    <select disabled={!!busy} value={selected} onChange={e=>useSource(Number(e.target.value))}>
     <option value={-1} disabled>기획서에 여러 서비스가 있어요. 하나를 골라 주세요.</option>
     {sources.map((item,i)=><option value={i} key={i}>{item.label||'서비스 '+(i+1)}</option>)}
    </select>
   </label>}
   {selected<0?null:!plan?<><label>어떤 앱을 만들까요?
    <textarea rows={4} disabled={!!busy} value={text} onChange={e=>write(e.target.value)} placeholder="스터디 카페 빈자리와 좌석 목록을 보여 줘. 타이머는 빼 줘."/>
   </label>
   {!!p.attachments?.length&&<small>{imported?'읽어 온 기획 자료가 포함되어 있어요. 분석할 부분만 남길 수 있어요.':fileOnly?'첨부한 기획서에서 읽은 본문이에요. 분석할 부분만 남길 수 있어요.':'첨부 파일 본문을 분석에 포함하려면 필요한 부분을 위에 붙여 넣어 주세요.'}</small>}
   <div className="gs-notice">{status===undefined?'AI 연결 확인 중…':canPay?'버튼을 누르면 위에 표시한 글만 서버를 거쳐 외부 AI에 전송해요. 개인정보와 비밀 키는 빼 주세요.':<><b>지금은 AI를 쓸 수 없어요.</b><br/>위 글은 전송하지 않고 기본 방식으로 이어서 만들어요.</>}</div>
   <footer><span/><button className="btn primary" disabled={!!busy||status===undefined||!text.trim()} onClick={interpret}>{status===undefined||canPay?<><Sparkles size={16}/>{refine?'AI에게 질문 받기':'AI로 요청 분석'}</>:<>이어서 진행<ArrowRight size={15}/></>}</button></footer>
   {canPay&&!refine&&sources.length===1&&!source?.conflicts.length&&!source?.missingPurpose&&<button className="gs-link" disabled={!!busy} onClick={full}>기획부터 화면 제작까지 AI에 맡기기 ↗</button>}</>:
   !manual&&options&&!source?.conflicts.length&&!source?.missingPurpose?<Refine plan={plan} options={options} step={step} go={go} update={update} make={make} manual={()=>edit(true)} busy={!!busy}>{sending}</Refine>:
   <><div className="gs-head"><b>{ai?'AI가 이렇게 이해했어요':'이렇게 이해했어요'}</b>
    {refine?<button disabled={!!busy} onClick={()=>edit(false)}>질문으로 돌아가기</button>:hasServer&&<button disabled={!!busy} onClick={()=>{update(undefined);report('')}}>요청 수정</button>}</div>
    <label>앱 목적<input disabled={!!busy} maxLength={100} value={plan.purpose} onChange={e=>update({...plan,purpose:e.target.value})}/></label>
    {source?.missingPurpose&&<small>서비스 목적을 읽기 어려웠어요. 앱 목적과 홈의 핵심 기능을 직접 입력해 주세요.</small>}
    {!!source?.conflicts.length&&<div className="gs-notice">
     <b>포함과 제외가 함께 적힌 기능이 있어요.</b>
     {source.conflicts.map(tool=><label key={tool}>{tools[tool]} 적용 여부
      <select disabled={!!busy} value={resolved[tool]||''} onChange={e=>resolveTool(tool,e.target.value as 'include'|'exclude',plan)}>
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
    <footer><span/><button className="btn primary" disabled={!!busy||!ready} onClick={make}>3개 시안 만들기<ArrowRight size={15}/></button></footer>
    {!ready&&<small role="status">{uncertain?'충돌하는 기능마다 포함 또는 제외를 골라 주세요.':!plan.required.length?'필요한 기능을 하나 이상 골라 주세요.':plan.details.length&&!plan.required.some(k=>carriers.includes(k))?'정보를 보여 주려면 목록, 카드 비교, 검색 중 하나가 필요해요.':'빈칸이나 똑같은 이름이 있는지 확인해 주세요.'}</small>}</>}
   {busy&&<div className="gs-notice" role="status">{busy}</div>}
  </div>
 </Dialog>
}
