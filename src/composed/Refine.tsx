import {useEffect,useRef,useState} from 'react'
import {ArrowLeft,ArrowRight,Check,Plus,X} from 'lucide-react'
import {isPlan,type StudioPlan} from './guide'
import {palettes,moods,readLook,writeLook} from './looks'
import {anyone,canShowRows,featureLabel,readFeatures,toggleDetail,toggleFeature,type Options} from './questions'

export type Step='audience'|'features'|'first'|'details'|'look'|'done'
const titles:Record<Step,[string,string]>={
 audience:['누가 주로 쓰나요?','하나만 골라 주세요.'],
 features:['무엇을 할 수 있으면 좋을까요?','여러 개 골라도 돼요. 입력한 내용에서 찾은 기능은 미리 골라 뒀어요.'],
 first:['앱을 열면 무엇이 먼저 보일까요?','하나만 골라 주세요.'],
 details:['목록에서 무엇을 함께 볼까요?','3개까지 고를 수 있어요. 필요 없으면 비워 두세요.'],
 look:['어떤 색과 느낌이 좋을까요?','여러 개 고르면 시안마다 나눠서 보여 드려요. 비워 두면 알아서 어울리게 만들어요.'],
 done:['이렇게 만들게요','바꾸고 싶은 답은 눌러서 고칠 수 있어요.']
}
type Props={plan:StudioPlan;options:Options;step:Step;go:(s:Step)=>void;update:(p:StudioPlan)=>void;make:()=>void;manual:()=>void;busy:boolean;children?:React.ReactNode}

export function Refine({plan,options,step,go,update,make,manual,busy,children}:Props){
 const [typed,type]=useState(''),[miss,tell]=useState('')
 const title=useRef<HTMLHeadingElement>(null)
 const steps:Step[]=['audience','features',...(plan.required.length>1?['first' as const]:[]),...(canShowRows(plan)?['details' as const]:[]),'look']
 const at=steps.indexOf(step),look=readLook(plan.style)
 useEffect(()=>{type('');tell('');title.current?.focus()},[step])
 const custom=look.colors.find(c=>c[0]==='#')
 const toggle=(list:string[],v:string,max:number)=>list.includes(v)?list.filter(x=>x!==v):list.length<max?[...list,v]:list
 const pickColor=(v:string)=>update({...plan,style:writeLook({...look,colors:toggle(look.colors,v,3)})})
 const pickMood=(v:string)=>update({...plan,style:writeLook({...look,moods:toggle(look.moods,v,2)})})
 function add(){
  const text=typed.trim().replaceAll('|','')
  if(!text)return
  if(step==='audience'){update({...plan,audience:text.slice(0,32)});type('');return}
  const found=readFeatures(text,plan)
  if(!found.length)return tell('이 기능은 아직 시안으로 보여 줄 수 없어요. 위에서 비슷한 기능을 골라 주세요.')
  update({...plan,required:[...new Set([...plan.required,...found])].slice(0,12)})
  tell(found.map(k=>'‘'+featureLabel(options,k)+'’').join(', ')+' 기능을 넣었어요.');type('')
 }
 const chip=(label:string,on:boolean,click:()=>void,off=false)=>
  <button type="button" key={label} aria-pressed={on} disabled={busy||off&&!on} onClick={click}>{on&&<Check size={15} strokeWidth={2.6}/>}{label}</button>
 const entry=(label:string,hint:string)=><form className="rf-entry" onSubmit={e=>{e.preventDefault();e.stopPropagation();add()}}>
  <input aria-label={label} placeholder={hint} maxLength={32} value={typed} onChange={e=>{type(e.target.value);tell('')}}/>
  <button className="btn" disabled={!typed.trim()}><Plus size={15}/>넣기</button></form>
 const audiences=[...new Set([...options.audiences,...(plan.audience===anyone?[]:[plan.audience])])]
 const features=[...options.features.map(f=>f.tool),...plan.required.filter(k=>!options.features.some(f=>f.tool===k))]
 const shown=[...options.details,...plan.details.filter(d=>!options.details.some(x=>x.name===d.name))]
 const answers:[Step,string,React.ReactNode][]=[
  ['audience','사용자',plan.audience===anyone?'누구나':plan.audience],
  ['features','할 수 있는 일',plan.required.map(k=>featureLabel(options,k)).join(', ')],
  ['first','첫 화면',plan.required[0]&&featureLabel(options,plan.required[0])],
  ['details','함께 볼 정보',plan.details.map(d=>d.name).join(', ')||'없음'],
  ['look','색과 느낌',plan.style?plan.style.replaceAll('/',', '):'알아서 어울리게']]
 return <div className="rf">
  {step!=='done'&&<div className="rf-progress"><span role="progressbar" aria-label="질문 진행" aria-valuemin={1} aria-valuemax={steps.length} aria-valuenow={at+1}>
   <i style={{width:(at+1)/steps.length*100+'%'}}/></span><b>{at+1} / {steps.length}</b></div>}
  <h3 ref={title} tabIndex={-1}>{titles[step][0]}</h3><p>{titles[step][1]}</p>
  {step==='audience'&&<><div className="rf-chips">{chip('누구나',plan.audience===anyone,()=>update({...plan,audience:anyone}))}
    {audiences.map(a=>chip(a,plan.audience===a,()=>update({...plan,audience:a})))}</div>{entry('사용자 직접 입력','직접 적기 (예: 혼자 사는 직장인)')}</>}
  {step==='features'&&<><div className="rf-chips">{features.map(k=>chip(featureLabel(options,k),plan.required.includes(k),()=>update(toggleFeature(plan,k))))}</div>
    {entry('기능 직접 입력','다른 기능 적기 (예: 친구 초대)')}</>}
  {step==='first'&&<div className="rf-chips">{plan.required.map(k=>k).sort((a,b)=>features.indexOf(a)-features.indexOf(b)).map(k=>
    chip(featureLabel(options,k),plan.required[0]===k,()=>update({...plan,required:[k,...plan.required.filter(x=>x!==k)]})))}</div>}
  {step==='details'&&<div className="rf-chips rf-details">{shown.map(d=>{const on=plan.details.some(x=>x.name===d.name);return <button type="button" key={d.name} aria-label={d.name} aria-pressed={on}
    disabled={busy||!on&&plan.details.length>=3} onClick={()=>update(toggleDetail(plan,d))}><b>{on&&<Check size={15} strokeWidth={2.6}/>}{d.name}</b><small>예: {d.values[0]}</small></button>})}</div>}
  {step==='look'&&<><h4>색 <small>3개까지</small></h4>
   <div className="rf-colors">{palettes.map(p=><button type="button" key={p.name} aria-label={p.name} aria-pressed={look.colors.includes(p.name)}
     disabled={busy||!look.colors.includes(p.name)&&look.colors.length>=3} onClick={()=>pickColor(p.name)}>
     <span style={{background:p.bg}}>{p.accents.map(a=><i key={a} style={{background:a}}/>)}</span>
     <b>{look.colors.includes(p.name)&&<Check size={14} strokeWidth={2.8}/>}{p.name}</b><small>{p.hint}</small></button>)}
    <label className={custom?'on':undefined}><span style={{background:custom||'var(--bg)'}}>{!custom&&<Plus size={18}/>}</span><b>직접 고르기</b><small>{custom||'원하는 색 하나'}</small>
     <input type="color" aria-label="색 직접 고르기" disabled={busy||!custom&&look.colors.length>=3} value={custom||'#3565e5'}
      onChange={e=>update({...plan,style:writeLook({...look,colors:[...look.colors.filter(c=>c!==custom),e.target.value]})})}/></label></div>
   {custom&&<button type="button" className="gs-link rf-clear" onClick={()=>pickColor(custom)}><X size={13}/>직접 고른 색 빼기</button>}
   {look.rest&&<p className="rf-kept">입력한 내용의 ‘{look.rest}’도 반영해요.</p>}
   <h4>느낌 <small>2개까지</small></h4><div className="rf-chips">{moods.map(m=>chip(m,look.moods.includes(m),()=>pickMood(m),look.moods.length>=2))}</div></>}
  {step==='done'&&<><dl>{answers.map(([k,name,value])=><button type="button" key={k} disabled={busy||!steps.includes(k)} onClick={()=>go(k)} aria-label={name+' 고치기'}>
    <dt>{name}</dt><dd>{value}</dd>{steps.includes(k)&&<span>고치기</span>}</button>)}</dl>
   <button type="button" className="gs-link rf-manual" disabled={busy} onClick={manual}>예시 문구까지 직접 고치기</button></>}
  {miss&&<p className="rf-kept" role="status">{miss}</p>}
  {step==='done'&&children}
  <footer>{at>0?<button type="button" className="btn" onClick={()=>go(steps[at-1])}><ArrowLeft size={15}/>이전</button>:<span/>}
   {step!=='done'&&<button type="button" className="gs-link" disabled={!plan.required.length} onClick={()=>go('done')}>남은 질문 건너뛰기</button>}
   <button type="button" className="btn primary" disabled={busy||!plan.required.length||step==='done'&&!isPlan(plan)}
    onClick={()=>step==='done'?make():go(steps[at+1]||'done')}>{step==='done'?'시안 만들기':'다음'}<ArrowRight size={15}/></button></footer>
 </div>
}
