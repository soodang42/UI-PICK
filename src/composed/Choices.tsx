import {createContext,useContext,useMemo,useRef,useState,type CSSProperties} from 'react'
import {createPortal} from 'react-dom'
import {ArrowLeft,ArrowRight,Check,Monitor,Smartphone,Play,PenLine} from 'lucide-react'
import type {Project} from '../types'
import {Preview} from '../concepts/Gallery'
import {Dialog} from '../Home'
import {buildComposition} from './generate'
import type {Composition,Variant} from './schema'
import {Explore} from './Explore'
import './composer.css'
import {CompareStudio} from '../recommendation/CompareStudio'

export const Regenerate=createContext<(()=>void)|undefined>(undefined)
export function NewDraft({close}:{close:()=>void}){
 const generate=useContext(Regenerate)
 if(!generate)return null
 return <button onClick={()=>{close();generate()}} title="원본을 보관하고 별도 프로젝트로 시작해요"><PenLine size={15}/>AI로 새 시안 만들기</button>
}

type Props={p:Project;initialExtra?:number;draft:Composition;apply:(next:Project)=>void;close:()=>void;revise?:()=>void;note?:string}
export function Choices({p,draft:base,apply,close,revise,note,initialExtra}:Props){
 const [added,add]=useState<Variant[]>([])
 const draft=useMemo(()=>!added.length?base:{...base,design:{...base.design,variants:[...base.design.variants,...added]}},[base,added])
 const [active,choose]=useState<number>()
 const [comparing,compare]=useState(false)
 const [web,setWeb]=useState(p.activeSurface==='web'||p.surface==='web')
 const sample=useRef('preview-'+p.id+'-'+Date.now())
 const {design,origin,model}=draft
 const current=p.composed?.index
 const candidates=useMemo(()=>design.variants.map((v,i)=>current===i?(added.length?{...p,composed:draft}:p):buildComposition(p,{...draft,index:i})),[p,draft,current,design])
 const protectedElement=(e:Project['screens'][number]['elements'][number])=>e.locked||Object.values(e.locks??{}).some(Boolean)
 const locked=!!p.composed&&(p.screens.some(s=>s.elements.some(protectedElement))||p.web?.pages.some(x=>x.sections.some(s=>s.locked||s.pattern&&protectedElement(s.pattern))))
 function select(i:number){
  if(i===current)return added.length?apply(candidates[i]):close()
  if(locked)return
  if(current!=null&&p.history.length&&!confirm('현재 편집한 화면을 이 시안으로 교체할까요? 실행 취소로 돌아올 수 있어요.'))return
  const next=candidates[i]
  const name=current!=null?p.name:next.name
  apply({...next,name,plan:{...next.plan,name},activeSurface:web?'web':'app'})
 }
 const cta=(i:number)=><button className={'btn '+(current===i?'':'primary')} disabled={!!locked&&current!==i} onClick={()=>select(i)}>
  {current===i?<><Check size={15}/>{added.length?'현재 디자인과 시안 저장':'현재 디자인'}</>:<>{current!=null?'이 디자인 적용':'이걸로 시작'}<ArrowRight size={15}/></>}
 </button>
 const preview=(i:number,live=false)=><Preview key={i+'-'+web+'-'+live} project={{...candidates[i],id:sample.current+'-'+i+'-'+live}} web={web} live={live}/>
 const variant=active!=null?design.variants[active]:null
 const theme=(i:number)=>({'--mat':'color-mix(in srgb, '+design.variants[i].accent+' 14%, #edf0f6)'} as CSSProperties)
 const comparative=useMemo(()=>candidates.map((project,i)=>({id:'composition-'+i,name:design.variants[i].title,reason:design.variants[i].reason,project})),[candidates,design])
 return createPortal(<Dialog title={variant?'직접 체험':origin==='ai'?'AI가 설계한 시안':'기기에서 조합한 시안'} width={1200} close={variant?()=>choose(undefined):close}>
  <div className="cg co-gallery" data-web={web} data-large={!!variant}>
   <div className="cg-intro">
    {variant?<button className="cg-back" onClick={()=>choose(undefined)}><ArrowLeft size={16}/>전체 시안</button>:
     <div className="cg-summary"><b>{candidates[0].name}</b><span>{origin==='ai'?'AI 생성 · '+model:'로컬 조합 · AI를 사용하지 않았어요'}{note?' · '+note:''}</span></div>}
    {p.surface==='both'&&<div className="cg-switch">
     <button aria-pressed={!web} onClick={()=>setWeb(false)}><Smartphone size={15}/>앱</button>
     <button aria-pressed={web} onClick={()=>setWeb(true)}><Monitor size={15}/>웹</button>
    </div>}
   </div>
   <div className="co-compare-tools" hidden={!!variant}>
    <button className="btn" onClick={()=>compare(true)}>{design.variants.length}안 동시에 실행·비교·재추천</button>
    <Explore initialExtra={initialExtra} draft={draft} project={p} append={v=>add(previous=>[...previous,v])} hide={!!variant}/>
   </div>
   {active!=null&&variant?<div className="cg-try" style={theme(active)}>
    {preview(active,true)}
    <div className="cg-aside">
     <div className="cg-name"><strong>{variant.title}</strong></div>
     <p>{variant.reason}</p>
     <div className="cg-options">{design.variants.map((v,i)=><button key={i} aria-pressed={i===active} onClick={()=>choose(i)}>
      <i style={{background:v.accent}}/>{design.variants.length>3?(i+1)+' · ':''}{v.title}{i===active&&<Check size={15}/>}</button>)}</div>
     <span className="cg-tip">화면을 직접 눌러 보세요. 체험 기록은 저장되지 않아요.</span>
     {cta(active)}
    </div>
   </div>:<div className="cg-grid">{design.variants.map((v,i)=><article className="cg-option" key={i} style={theme(i)} data-current={i===current}>
    <div className="cg-scene">
     {preview(i)}
     <button className="cg-hit" aria-label={v.title+' 크게 보기'} onClick={()=>choose(i)}><span><Play size={15}/>직접 체험</span></button>
    </div>
    <div className="cg-description">
     <div className="cg-name"><strong data-order={design.variants.length>3?String(i+1).padStart(2,'0'):undefined}>{v.title}</strong><em>{v.pages.length}개 화면</em></div>
     {v.pages.length>1&&<div className="co-steps" aria-label="화면 순서">{v.pages.map((x,n)=><span key={x.name}>{n>0&&<i>›</i>}{x.name}</span>)}</div>}
     <span>{v.reason}</span>
     <div className="cg-buttons"><button className="btn" onClick={()=>choose(i)}><Play size={14}/>직접 체험</button>{cta(i)}</div>
    </div>
   </article>)}</div>}
   <div className="cg-notes"><span>{locked?'잠근 요소를 풀면 전체 시안을 교체할 수 있어요.':current!=null?'저장된 시안이에요. 변경하면 전체 화면 구성이 교체돼요.':'각 시안을 눌러 기능과 화면 이동을 확인하세요.'}</span>
    {current!=null&&!variant&&<NewDraft close={close}/>}
    {revise&&!variant&&(note==='저장된 결과'?<a href="http://127.0.0.1:8765/" target="_blank" rel="noreferrer">내 PC에서 새 AI 디자인 시작 ↗</a>:<button onClick={revise}><PenLine size={15}/>요청 수정</button>)}</div>
   {comparing&&<CompareStudio p={p} screen={candidates[0].screens[0]} drafts={comparative} web={web} source={origin} scope="project" close={()=>compare(false)} apply={next=>{
    if(locked){compare(false);return}
    if(current!=null&&p.history.length&&!confirm('현재 편집한 화면을 이 시안으로 교체할까요? 실행 취소로 돌아올 수 있어요.'))return
    const name=current!=null?p.name:next.name
    apply({...next,name,plan:{...next.plan,name},activeSurface:web?'web':'app'})
   }}/>}
  </div>
 </Dialog>,document.body)
}
