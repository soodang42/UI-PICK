import {Fragment,useEffect,useRef,useState} from 'react'
import {ArrowRight,Sparkles,Monitor,Check,X} from 'lucide-react'
import {apiFetch,hasServer} from '../ai/connection'
import {Dialog} from '../Home'
import {originalText} from '../intake/model'
import type {Project} from '../types'
import {Choices} from './Choices'
import {localComposition} from './local'
import {carriers,carry,devicePlan,finish,isPlan,isReview,snapshot,tools,toolKeys,type StudioPlan,type Tool,type Guidance} from './guide'
import type {Composition} from './schema'
import {presets,type Detail} from './records'
import './guide.css'

// What each sample row shows: names across the top, one line per detail.
function Details({plan,update,disabled}:{plan:StudioPlan;update:(p:StudioPlan)=>void;disabled:boolean}){
 const {details,examples}=plan
 const change=(i:number,d:Partial<Detail>)=>update({...plan,details:details.map((x,n)=>n===i?{...x,...d}:d.badge?{...x,badge:false}:x)})
 function add(name:string){
  const found=presets.find(d=>d.name===name)
  const next=found?{...found,values:found.values.slice(),badge:found.badge&&!details.some(d=>d.badge)}:{name:'',values:['','',''],badge:false}
  update(carry({...plan,details:[...details,next]}))
 }
 return <section className="gs-group">
  <div><b>목록에 보여 줄 정보</b>
   <select aria-label="보여 줄 정보 추가" disabled={disabled||details.length>=3} value="" onChange={e=>add(e.target.value)}>
    <option value="" disabled>＋ 정보 추가</option>
    {presets.filter(d=>!details.some(x=>x.name===d.name)).map(d=><option key={d.name}>{d.name}</option>)}
    <option value="custom">직접 입력</option>
   </select>
  </div>
  <div className="gs-table" role="group" aria-label="예시 항목과 보여 줄 정보">
   <span>예시 항목</span>
   {examples.map((s,i)=><input key={i} aria-label={'예시 '+(i+1)} disabled={disabled} maxLength={32} value={s}
    onChange={e=>update({...plan,examples:examples.map((v,n)=>n===i?e.target.value:v)})}/>)}<i/>
   {details.map((d,i)=><Fragment key={i}>
    <div><input aria-label={'정보 '+(i+1)+' 이름'} placeholder="정보 이름" disabled={disabled} maxLength={10} value={d.name} onChange={e=>change(i,{name:e.target.value})}/>
     <label><input type="checkbox" disabled={disabled} checked={d.badge} onChange={e=>change(i,{badge:e.target.checked})}/>상태 표시</label></div>
    {d.values.map((v,n)=><input key={n} aria-label={(d.name||'정보 '+(i+1))+' 예시 '+(n+1)} disabled={disabled} maxLength={16} value={v}
     onChange={e=>change(i,{values:d.values.map((x,k)=>k===n?e.target.value:x)})}/>)}
    <button aria-label={(d.name||'정보')+' 빼기'} disabled={disabled} onClick={()=>update({...plan,details:details.filter((_,n)=>n!==i)})}><X size={14}/></button>
   </Fragment>)}
  </div>
  <small>{!details.length?'가격, 납부 여부, 담당자처럼 항목마다 보고 싶은 정보를 더해 보세요.':
   plan.required.some(k=>carriers.includes(k))?'시안의 목록에 이 정보가 보이는지 검사해요. 값은 예시예요.':
   '정보를 보여 주려면 필수 기능에 목록, 카드 비교, 검색 중 하나가 필요해요.'}</small>
 </section>
}
type Status={available:boolean;token:string;model:string;remaining_krw:number;guide_max_krw:number}
type Props={p:Project;close:()=>void;full:()=>void;apply:(next:Project)=>void}
const won=(n:number)=>Math.ceil(n).toLocaleString('ko-KR')+'원'
function Features({plan,update,disabled}:{plan:StudioPlan;update:(p:StudioPlan)=>void;disabled:boolean}){
 function move(k:Tool,to:'required'|'excluded'|'none'){
  const next={...plan,required:plan.required.filter(x=>x!==k),excluded:plan.excluded.filter(x=>x!==k)}
  if(to!=='none')next[to].push(k)
  update(next)
 }
 return <>{(['required','excluded'] as const).map(group=><section key={group} className={'gs-group '+group}>
  <div><b>{group==='required'?'필수 기능':'제외 기능'}</b>
   <select aria-label={(group==='required'?'필수':'제외')+' 기능 추가'} disabled={disabled||group==='required'&&plan.required.length>=12}
    value="" onChange={e=>move(e.target.value as Tool,group)}>
    <option value="" disabled>＋ 기능 추가</option>
    {toolKeys.filter(k=>!plan[group].includes(k)).map(k=><option value={k} key={k}>{tools[k]}</option>)}
   </select>
  </div>
  <div className="gs-pills">{plan[group].map((k,i)=><span key={k}>
   {group==='required'&&i===0&&<Check size={13}/>}{tools[k]}
   {group==='required'&&i!==0&&<button disabled={disabled} onClick={()=>update({...plan,required:[k,...plan.required.filter(x=>x!==k)]})}>우선</button>}
   <button disabled={disabled} aria-label={tools[k]+' 삭제'} onClick={()=>move(k,'none')}><X size={13}/></button>
  </span>)}{!plan[group].length&&<small>{group==='required'?'한 개 이상 선택해 주세요.':'지정한 기능이 없어요.'}</small>}</div>
 </section>)}</>
}
export function GuideStudio({p,close,apply,full}:Props){
 const [text,write]=useState(hasServer?originalText(p):p.idea)
 const [status,connect]=useState<Status|null|undefined>(hasServer?undefined:null)
 const [plan,update]=useState<StudioPlan|undefined>(()=>hasServer?undefined:devicePlan(p.idea))
 const [ai,analyzed]=useState(false),[review,check]=useState(false)
 const [message,report]=useState(''),[busy,wait]=useState('')
 const [result,show]=useState<{draft:Composition;guidance:Guidance}>()
 const [cost,spent]=useState(0)
 const pending=useRef<AbortController|undefined>(undefined)
 useEffect(()=>{
  if(!hasServer)return
  const c=new AbortController()
  const t=setTimeout(()=>c.abort(),5000)
  apiFetch('/api/status',{signal:c.signal}).then(r=>r.ok?r.json():null).then(data=>connect(data?.token&&Number.isFinite(data.guide_max_krw)?data:null))
   .catch(()=>connect(null)).finally(()=>clearTimeout(t))
  return ()=>{clearTimeout(t);c.abort();pending.current?.abort()}
 },[])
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
  if(!useAI){
   update(devicePlan(text.trim()||p.idea));return
  }
  const c=pending.current=new AbortController()
  wait('AI가 목적과 필요한 기능을 정리하고 있어요.')
  try{
   const value=await request(c,{phase:'interpret'})
   if(!isPlan(value))throw Error()
   analyzed(true);update(value)
  }catch{
   report('AI 분석을 완료하지 못해 기기에서 기획을 정리했어요. 전송한 요청에는 비용이 발생할 수 있어요.')
   update(devicePlan(text))
  }finally{wait('');pending.current=undefined}
 }
 async function make(){
  if(!plan||!isPlan(plan)||pending.current)return
  const c=pending.current=new AbortController()
  const prompt=text.trim()||p.idea
  wait('시안 9개의 필수·제외 기능을 확인하고 있어요.')
  try{
   const draft=localComposition(prompt,'app',9,plan)
   let notes
   if(review&&canPay){
    wait('AI가 시안 9개의 첫 화면과 기능을 비교하고 있어요.')
    try{
     const value=await request(c,{phase:'review',plan,cards:draft.variants.map(snapshot)})
     if(isReview(value,plan))notes=value
    }catch{/* Device validation still runs. */}
   }
   const {design,best,count}=finish(prompt,plan,draft,notes)
   const summary=[ai?'AI 기획':'기기 기획',plan.details.length?'기능·정보 검사 9/9':'기능 검사 9/9',count?count+'개 시안 수정':'',
    notes?'AI 검수 완료':review?'AI 검수 실패 · 기기 추천':'기기 추천'].filter(Boolean).join(' · ')
   show({draft:{design,index:0,origin:'local',prompt},guidance:{summary,best,ai:!!notes}})
  }catch{report('기획과 맞지 않는 시안이 있어요. 기능과 예시 문구를 확인하고 다시 만들어 주세요.');check(false)}
  finally{wait('');pending.current=undefined}
 }
 if(result&&plan)return <Choices p={p} {...result} close={close} editPlan={()=>{show(undefined);check(false)}}
  apply={next=>apply({...next,plan:{...next.plan,purpose:plan.purpose,roles:[plan.audience],cautions:plan.unsupported}})}/>
 const price=status&&canPay?status.model+' · 1회 최대 '+won(status.guide_max_krw)+' · 남은 예산 '+won(status.remaining_krw):status===undefined?'AI 연결 확인 중…':'지금은 기기에서만 만들 수 있어요.'
 return <Dialog title={plan?'기획 확인':'요청 분석'} close={close} width={640}>
  <div className="gs">
   <div className="gs-track">{['요청 분석','기획 확인','시안 비교'].map((s,i)=><span key={s} aria-current={i===(plan?1:0)?'step':undefined}>{i+1}　{s}</span>)}</div>
   {message&&<div className="gs-notice" role="status">{message}</div>}
   {!plan?<><label>어떤 앱을 만들까요?
    <textarea rows={4} disabled={!!busy} value={text} onChange={e=>write(e.target.value)} placeholder="스터디 카페 빈자리와 좌석 목록을 보여 줘. 타이머는 빼 줘."/>
   </label>
   {!!p.attachments?.length&&<small>첨부 파일은 자동 전송하지 않아요. 분석할 내용만 위에 붙여 넣어 주세요.</small>}
   <div className="gs-notice"><b>{price}</b><br/>AI 분석을 누르면 위 문장만 서버를 거쳐 외부 AI에 전송해요. 개인정보와 비밀 키는 빼 주세요.</div>
   <footer><button className="btn" disabled={!!busy} onClick={()=>interpret(false)}><Monitor size={16}/>기기에서 기획</button>
    <button className="btn primary" disabled={!!busy||!canPay||!text.trim()} onClick={()=>interpret(true)}><Sparkles size={16}/>AI로 요청 분석</button></footer>
   {canPay&&<button className="gs-link" disabled={!!busy} onClick={full}>기획부터 화면 제작까지 AI에 맡기기 ↗</button>}</>:
   <><div className="gs-head"><b>{ai?'AI가 정리한 기획':'기기에서 정리한 기획'}</b>
    {hasServer&&<button disabled={!!busy} onClick={()=>{update(undefined);report('')}}>요청 수정</button>}</div>
    <div className="gs-fields">{(['purpose','audience','subject','style'] as const).map((k,i)=><label key={k}>{['앱 목적','주요 사용자','주제 명사','색상과 서체'][i]}
     <input disabled={!!busy} maxLength={[100,32,12,60][i]} placeholder={k==='style'?'예: 미니멀, 파란색, 고딕':''} value={plan[k]} onChange={e=>update({...plan,[k]:e.target.value})}/>
    </label>)}</div>
    <Features disabled={!!busy} plan={plan} update={update}/>
    <small>첫 번째 필수 기능을 우선해요. 다른 목록에 추가하면 기존 목록에서 이동해요.</small>
    <Details disabled={!!busy} plan={plan} update={update}/>
    {!!plan.unsupported.length&&<div className="gs-notice">시안에서 지원하지 않는 요청 · {plan.unsupported.join(', ')}</div>}
    {hasServer&&!!text.trim()&&<div className="gs-notice">{canPay&&<label className="gs-check"><input type="checkbox" disabled={!!busy} checked={review} onChange={e=>check(e.target.checked)}/>AI 검수와 추천 1회 추가</label>}
     {price}{cost>0?' · 사용액 약 '+won(cost):''}
     {review&&<div>입력한 요청, 위 기획과 예시, 9개 시안의 제목·첫 화면 문구와 목록·기능 목록을 외부 AI에 전송해요. 수정은 시안당 한 번만 진행해요.
      <details><summary>전송할 요청 확인</summary>{text}</details></div>}</div>}
    <footer><small>기기에서 9개 시안을 만들고 기능을 검사해요.</small><button className="btn primary" disabled={!!busy||!isPlan(plan)} onClick={make}>9개 시안 만들기<ArrowRight size={15}/></button></footer>
    {!isPlan(plan)&&<small>필수 기능과 빈칸을 확인해 주세요. 예시는 세 가지가 서로 달라야 하고, 보여 줄 정보는 이름이 겹치지 않게 모두 채워야 해요.</small>}</>}
   {busy&&<div className="gs-notice" role="status">{busy}</div>}
  </div>
 </Dialog>
}
