import {mixDesign,parseMix,type Mix,type Guidance} from './guide'
import {localComposition} from './local'
import {createContext,useContext,useMemo,useRef,useState,type CSSProperties} from 'react'
import {createPortal} from 'react-dom'
import {ArrowLeft,ArrowRight,Check,Monitor,Smartphone,Play,PenLine} from 'lucide-react'
import type {Project} from '../types'
import {Preview} from '../concepts/Gallery'
import {Dialog} from '../Home'
import {buildComposition} from './generate'
import type {Composition,Variant} from './schema'
import {useAppeal} from './Appeal'
import {MobileReview} from '../preference/mobileReviewPanel'
import {hasServer,localLink,teamServer} from '../ai/connection'
import {originalSlot,skippedNote} from './VisualRequest'
import {Explore,type HomeSession} from './Explore'
import './composer.css'
import {CompareStudio} from '../recommendation/CompareStudio'
import {carrySession} from '../open/Tools'
import {PartCompare} from './PartCompare'
import {draftWithForm,formOf,formsFor} from './forms'

export const Regenerate=createContext<(()=>void)|undefined>(undefined)
export function NewDraft({close}:{close:()=>void}){
 const generate=useContext(Regenerate)
 if(!generate)return null
 return <button onClick={()=>{close();generate()}} title="원본을 보관하고 별도 프로젝트로 시작해요"><PenLine size={15}/>AI로 새 시안 만들기</button>
}

import type {Painting} from './Commission'
type Props={guidance?:Guidance;editPlan?:()=>void;omitted?:Set<number>;art?:Painting[];p:Project;initialExtra?:number;draft:Composition;apply:(next:Project)=>void;close:()=>void;revise?:()=>void;note?:string;partial?:boolean;
 homeSession?:HomeSession;homePick?:(v:Variant,index:number,web:boolean)=>void}
export function Choices({guidance,editPlan,omitted,art,p,draft:base,apply,close,revise,note,initialExtra,partial,homePick,homeSession}:Props){
 const [,refresh]=useState(0)
 const [added,add]=useState<Variant[]>([])
 // Date control picked for a draft, by its position. Everything else in it stays.
 const [forms,setForms]=useState<Record<number,string>>({})
 const [trying,tryForms]=useState<number>()
 const draft=useMemo(()=>!added.length&&!Object.keys(forms).length?base:{...base,design:{...base.design,
  variants:[...base.design.variants,...added].map((v,i)=>draftWithForm(v,forms[i]))}},[base,added,forms])
 const [active,choose]=useState<number>()
 const [comparing,compare]=useState(false)
 const [mixing,mix]=useState(false)
 const [web,setWeb]=useState(p.activeSurface==='web'||p.surface==='web')
 const sample=useRef('preview-'+p.id+'-'+Date.now())
 const {design,origin,model}=draft
 const appeal=useAppeal(design.variants,web,active==null,homePick?{show:i=>preview(i),open:choose}:undefined)
 const [homeRequests]=useState(()=>new AbortController())
 function exitGallery(back:()=>void){
  if(homePick)homeRequests.abort()
  back()
 }
 const planned=homePick&&draft.outline?.screens
 const current=homePick?undefined:p.composed?.index
 const candidates=useMemo(()=>design.variants.map((v,i)=>current===i?(added.length?{...p,composed:draft}:p):buildComposition(p,{...draft,index:i})),[p,draft,current,design])
 const protectedElement=(e:Project['screens'][number]['elements'][number])=>e.locked||Object.values(e.locks??{}).some(Boolean)
 const locked=!homePick&&!!p.composed&&(p.screens.some(s=>s.elements.some(protectedElement))||p.web?.pages.some(x=>x.sections.some(s=>s.locked||s.pattern&&protectedElement(s.pattern))))
 const sampleId=(i:number)=>sample.current+'-'+i
 function select(i:number){
  if(homePick){
   if(homeRequests.signal.aborted)return
   homeRequests.abort()
   return homePick(design.variants[i],i,web)
  }
  if(i===current)return added.length?apply(candidates[i]):close()
  if(locked)return
  if(current!=null&&p.history.length&&!confirm('현재 편집한 화면을 이 시안으로 교체할까요? 실행 취소로 돌아올 수 있어요.'))return
  const next=candidates[i]
  // Keep the day and time that were tried on this draft.
  carrySession(sampleId(i),next.id,'schedule')
  const name=current!=null?p.name:next.name
  apply({...next,name,plan:{...next.plan,name},activeSurface:web?'web':'app'})
 }
 const cta=(i:number)=><button className={'btn '+(current===i?'':'primary')} disabled={!!locked&&current!==i} onClick={()=>select(i)}>
  {current===i?<><Check size={15}/>{added.length?'현재 디자인과 시안 저장':'현재 디자인'}</>:<>{homePick?'이 홈으로 만들기':current!=null?'이 디자인 적용':'이걸로 시작'}<ArrowRight size={15}/></>}
 </button>
 const preview=(i:number,live=false)=><Preview key={i+'-'+web+'-'+live} project={{...candidates[i],id:sampleId(i)}} web={web} live={live}/>
 const calendarOf=(i:number)=>{
  if(web||locked||i===current)return
  for(const [n,screen] of candidates[i].screens.entries()){
   const el=screen.elements.find(e=>formsFor(e).length)
   if(el)return {screen,el,home:n===0}
  }
 }
 const dates=(i:number)=>{
  const found=calendarOf(i)
  if(!found)return null
  const title=found.home?'날짜 고르는 방식':found.screen.name+' 화면의 날짜 방식'
  return <div className="pc-forms"><span>{title}</span>
   <div role="group" aria-label={design.variants[i].title+' '+title}>{formsFor(found.el).map(f=><button type="button" key={f.id} aria-pressed={f.id===formOf(found.el)}
    onClick={()=>setForms(prev=>({...prev,[i]:f.id}))}>{f.name}</button>)}</div>
   <button type="button" className="btn small" onClick={()=>tryForms(i)}>두 방식 나란히 써 보기</button>
  </div>
 }
 const tried=trying==null?undefined:calendarOf(trying)
 const variant=active!=null?design.variants[active]:null
 const theme=(i:number)=>({'--mat':'color-mix(in srgb, '+design.variants[i].accent+' 14%, #edf0f6)'} as CSSProperties)
 const comparative=useMemo(()=>candidates.map((project,i)=>({id:'composition-'+i,name:design.variants[i].title,reason:design.variants[i].reason,project})),[candidates,design])
 const width=variant||design.variants.length>=3?1200:design.variants.length===1?580:960
 return createPortal(<Dialog title={variant?'직접 체험':homePick?'홈 디자인 선택':origin==='ai'?'AI가 설계한 시안':'시안 비교'} width={width} close={variant?()=>choose(undefined):()=>exitGallery(close)}>
  <div className="cg co-gallery" data-web={web} data-large={!!variant}>
   <div className="cg-intro">
    {variant?<button className="cg-back" onClick={()=>choose(undefined)}><ArrowLeft size={16}/>전체 시안</button>:
     <div className="cg-summary"><b>{candidates[0].name}</b><span>{planned?'홈을 고르면 이 디자인으로 전체 '+planned.length+'개 화면을 만들어요.':guidance?guidance.summary:origin==='ai'?'AI 생성 · '+model:''}{note?' · '+note:''}</span></div>}
    {!variant&&!!omitted?.size&&<span className="cg-tip" role="status" style={{display:"block"}}>{skippedNote(omitted)}</span>}
    {p.surface==='both'&&<div className="cg-switch">
     <button aria-pressed={!web} onClick={()=>setWeb(false)}><Smartphone size={15}/>앱</button>
     <button aria-pressed={web} onClick={()=>setWeb(true)}><Monitor size={15}/>웹</button>
    </div>}
   </div>
   {!variant&&guidance&&<div className="gs-recommend">
    <b>{guidance.ai?'AI 추천':'추천'} · {guidance.best+1}번</b><span>{design.variants[guidance.best].reason}</span>
    <button className="btn" onClick={()=>choose(guidance.best)}>추천안 체험</button>
   </div>}
   <div className="co-compare-tools" hidden={!!variant}>
    {!variant&&editPlan&&<button className="btn" onClick={editPlan}>기획 수정</button>}
    {!variant&&origin==='local'&&!web&&!homePick&&current==null&&design.variants.length>=3&&
     <button className="btn" onClick={()=>mix(true)}>시안 조합하기</button>}
    {homePick?<span className="cg-tip" style={{display:'block',margin:0}}>홈 화면을 먼저 눌러 보세요. 화면 이동은 제작 후에 가능해요.</span>:
     design.variants.length>1&&<button className="btn" onClick={()=>compare(true)}>{design.variants.length}안 동시에 실행·비교·재추천</button>}
    {origin==='local'&&!web&&!variant&&!homePick&&!partial&&!!p.idea&&design.variants.length<9&&
      design.variants.every(v=>v.proportions)&&<button className="btn" onClick={()=>{
       const count=design.variants.length
       const variants=localComposition(draft.prompt||p.idea,'app',count<=3?6:9).variants
       add(prev=>[...prev,...variants.slice(count,count+3)])
      }}>시안 3개 더 보기</button>}
    {partial?<button className="btn" onClick={close}><ArrowLeft size={15}/>제작 화면으로 돌아가기</button>:
     <Explore art={art} omitted={omitted} onSkip={()=>refresh(n=>n+1)} initialExtra={initialExtra} draft={draft} project={p} homeSession={homeSession} append={homeSession?.append??(v=>add(previous=>[...previous,v]))} hide={!!variant}
      homeOnly={!!homePick} stopSignal={homePick?homeRequests.signal:undefined}/>}
   </div>
   {appeal.controls}
   {active!=null&&variant?<div className="cg-try" style={theme(active)}>
    {preview(active,true)}
    <div className="cg-aside">
     <div className="cg-name"><strong>{variant.title}</strong></div>
     <p>{variant.reason}</p>
     <div className="cg-options">{design.variants.map((v,i)=><button key={i} aria-pressed={i===active} onClick={()=>choose(i)}>
      <i style={{background:v.accent}}/>{design.variants.length>3?(originalSlot(i,omitted)+1)+' · ':''}{v.title}{i===active&&<Check size={15}/>}</button>)}</div>
     <span className="cg-tip" style={homePick?{display:'block'}:undefined}>{homePick?'지금은 홈 화면만 체험할 수 있어요. 다른 화면으로 이동하는 버튼은 전체 제작 후에 작동해요.':'화면을 직접 눌러 보세요. 체험 기록은 저장되지 않아요.'}</span>
     {dates(active)}
     {cta(active)}
     {!web&&<MobileReview key={active}/>}
    </div>
   </div>:<div ref={appeal.grid} className="cg-grid" style={design.variants.length<3?{gridTemplateColumns:'repeat(auto-fit,minmax(min(100%,320px),1fr))'}:undefined}>{design.variants.map((v,i)=><article className="cg-option" key={i} style={theme(i)} data-current={i===current} data-appeal={!!appeal.badge(i)}>
    <div className="cg-scene">
     {preview(i)}{appeal.heart(i)}
     <button className="cg-hit" aria-label={v.title+' 크게 보기'} onClick={()=>choose(i)}><span><Play size={15}/>직접 체험</span></button>
    </div>
    <div className="cg-description">
     <div className="cg-name"><strong data-order={design.variants.length>3||omitted?.size?String(originalSlot(i,omitted)+1).padStart(2,'0'):undefined}>{v.title}</strong><em>{guidance?.best===i?'추천':appeal.badge(i)??(homePick?'홈 시안':v.pages.length+'개 화면')}</em></div>
     {v.pages.length>1&&<div className="co-steps" aria-label="화면 순서">{v.pages.map((x,n)=><span key={x.name}>{n>0&&<i>›</i>}{x.name}</span>)}</div>}
     <span>{v.reason}</span>
     {dates(i)}
     <div className="cg-buttons"><button className="btn" onClick={()=>choose(i)}><Play size={14}/>직접 체험</button>{cta(i)}</div>
    </div>
   </article>)}</div>}
   <div className="cg-notes">{planned?<div className="co-steps" aria-label="제작할 화면 순서"><b>전체 {planned.length}개 화면</b>{planned.map((s,i)=><span key={s.name}>{i>0&&<i>›</i>}{s.name}</span>)}</div>:
    <span>{partial?'지금 시작하면 완성된 시안만 저장돼요. 나머지도 만들려면 제작 화면으로 돌아가세요.':locked?'잠근 요소를 풀면 전체 시안을 교체할 수 있어요.':current!=null?'저장된 시안이에요. 변경하면 전체 화면 구성이 교체돼요.':'각 시안을 눌러 기능과 화면 이동을 확인하세요.'}</span>}
    {current!=null&&!variant&&<NewDraft close={close}/>}
    {revise&&!variant&&(note==='저장된 결과'?(hasServer||localLink)&&<a href={localLink||'/'} target="_blank" rel="noreferrer">{teamServer?'새 AI 디자인 시작 ↗':'내 PC에서 새 AI 디자인 시작 ↗'}</a>:<button onClick={()=>exitGallery(revise)}><PenLine size={15}/>{homePick?'기획으로 돌아가기':'요청 수정'}</button>)}</div>
   {trying!=null&&tried&&<PartCompare p={{...candidates[trying],id:sampleId(trying)}} screen={tried.screen} el={tried.el} close={()=>tryForms(undefined)}
    apply={next=>{setForms(prev=>({...prev,[trying]:formOf(next)}));tryForms(undefined)}}/>}
   {mixing&&<Mixer p={p} draft={draft} apply={apply} close={()=>mix(false)}/>}
   {!homePick&&comparing&&<CompareStudio p={p} screen={candidates[0].screens[0]} drafts={comparative} web={web} source={origin} scope="project" close={()=>compare(false)} apply={next=>{
    if(locked){compare(false);return}
    if(current!=null&&p.history.length&&!confirm('현재 편집한 화면을 이 시안으로 교체할까요? 실행 취소로 돌아올 수 있어요.'))return
    const name=current!=null?p.name:next.name
    apply({...next,name,plan:{...next.plan,name},activeSurface:web?'web':'app'})
   }}/>}
  </div>
 </Dialog>,document.body)
}

function Mixer({p,draft,apply,close}:{p:Project;draft:Composition;apply:Props['apply'];close:()=>void}){
 const [options,set]=useState<Mix>({base:0,menu:1,palette:2})
 const [text,write]=useState('')
 const [notice,report]=useState('')
 const design=mixDesign(draft.design,options)
 const index=design.variants.length-1
 const project=useMemo(()=>buildComposition(p,{...draft,design,index}),[p,draft,options])
 const hasMenu=design.variants[index].pages.length>1
 return createPortal(<Dialog title="시안 조합하기" width={620} close={close}>
  <div className="gs gs-mix">
   <label>조합할 부분을 적거나 직접 골라 주세요
    <input value={text} placeholder="2번 배치, 5번 하단 메뉴, 7번 색상" onChange={e=>{
     const value=e.target.value
     write(value)
     const parsed=parseMix(value,index)
     set(prev=>({...prev,...parsed}))
     report(value&&!Object.keys(parsed).length?'시안 번호 뒤에 배치, 메뉴, 색상을 붙여 주세요.':'')
    }}/>
   </label>
   {notice&&<small>{notice}</small>}
   <div className="gs-fields">{(['base','menu','palette'] as const).map((k,n)=><label key={k}>{['화면 구성','메뉴 모양','색상'][n]}
    <select value={options[k]} disabled={k==='menu'&&!hasMenu} onChange={e=>{set({...options,[k]:Number(e.target.value)});write('');report('')}}>
     {draft.design.variants.map((_,i)=><option value={i} key={i}>{i+1}번</option>)}
    </select></label>)}</div>
   <small>{hasMenu?'메뉴 이름과 이동 경로는 기준 화면을 따라가요.':'한 화면으로 구성된 시안이라 메뉴가 표시되지 않아요.'} 기존 시안은 보관해요.</small>
   <div className="cg co-gallery" data-web="false" data-large="true"><div className="cg-try" style={{display:'flex',justifyContent:'center'}}>
    <Preview key={JSON.stringify(options)} project={{...project,id:'mix-'+p.id}} live={false} web={false}/>
   </div></div>
   <footer><button className="btn" onClick={close}>돌아가기</button>
    <button className="btn primary" onClick={()=>apply(project)}>이 조합으로 시작<ArrowRight size={15}/></button></footer>
  </div>
 </Dialog>,document.body)
}
