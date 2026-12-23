import {useLayoutEffect,useMemo,useRef,useState} from 'react'
import {createPortal} from 'react-dom'
import {ArrowLeft,ArrowRight,Check,ChevronLeft,ChevronRight,Columns2,LayoutGrid,Monitor,Play,RotateCcw,Smartphone} from 'lucide-react'
import type {Project,Commit} from '../types'
import type {Concept} from '../learned/concepts'
import {concepts,conceptHome,directions,withConcept} from './model'
import {Phone} from '../Phone'
import {Dialog} from '../Home'
import Website from '../web/Website'
import {initial} from '../sim/engine'
import {previewPages} from '../planning/access'
import {getScene,suggestScene} from '../screens/spec'
import {screenFor} from '../screens/blocks'
import {specs,isAction} from '../open/design'
import './gallery.css'
import {Choices,NewDraft} from '../composed/Choices'

type Props={p:Project;close:()=>void;apply:(next:Project)=>void;fresh?:boolean}
const noop=()=>{}
export function Preview({project,web,live=false}:{project:Project;web:boolean;live?:boolean}){
 const home=conceptHome(project)
 const actor=home?.roles[0]??project.roles[0]?.id??'a'
 const design=project.web
 const pages=design?project.planning?previewPages(project,design.pages,project.surface==='web'?(project.planning.role==='admin'?'admin':'a'):actor,true):design.pages:[]
 const [extra,addScreens]=useState<Project['screens']>([])
 const screens=project.planning?previewPages(project,project.screens,actor,true):[...project.screens,...extra]
 const first=web?(pages.find(x=>x.id.endsWith('-home'))||(project.composed&&pages.find(x=>x.name==='홈'))||pages[0])?.id:home.id
 const [id,go]=useState(first)
 const [state,setState]=useState(()=>initial(project))
 const [booking,book]=useState(project.booking)
 const [message,note]=useState('')
 const [mobile,setMobile]=useState(()=>live&&window.matchMedia('(max-width:700px)').matches)
 const [width,setWidth]=useState(0)
 const node=useRef<HTMLDivElement>(null)
 useLayoutEffect(()=>{
  const div=node.current!
  const resize=()=>setWidth(div.clientWidth)
  const observer=new ResizeObserver(resize)
  resize();observer.observe(div)
  return ()=>observer.disconnect()
 },[])
 useLayoutEffect(()=>{node.current?.scrollTo(0,0)},[id])
 const page=pages.find(x=>x.id===id)??pages[0]
 const screen=screens.find(x=>x.id===id)??home
 const viewport=mobile?'mobile':'desktop'
 const target=web&&design?project.composed&&!live?Math.min(1120,design.layouts[viewport].width):design.layouts[viewport].width:318
 const zoom=width?Math.min(live?1.1:1,width/target):.5
 const p={...project,booking,screens:extra.length?screens:project.screens}
 const onPage=(next:string,trigger?:string)=>{
  if(!live)return
  if(trigger&&project.routeSettings?.external.includes(trigger))return note('외부 링크는 편집기에서 확인해 주세요.')
  if(!(web?pages:screens).some(s=>s.id===next)){
   const scene=!web&&!project.planning&&getScene(next)
   if(!scene)return note('연결할 화면이 아직 없어요.')
   addScreens(current=>[...current,screenFor(p,scene.key,suggestScene(p,scene.key))])
  }
  note('');go(next)
 }
 const sequence=project.composed?.design.variants[project.composed.index]?.pages
 const pos=(web?pages:screens).findIndex(x=>x.id===id)
 const step=sequence?.[pos]?.journey
 const routes=!project.composed||(web?pages:screens).length>1
 return <div className="cg-preview"  data-web={web} data-live={live}>
  {live&&(routes||web)&&<div className="cg-route">{routes&&<><button onClick={()=>{go(first);note('')}}><RotateCcw size={14}/>홈</button>
   <select aria-label="체험할 화면" value={id} onChange={event=>onPage(event.target.value)}>
    {(web?pages:screens).map(item=><option key={item.id} value={item.id}>{item.name}</option>)}
   </select></>}
   {web&&<button onClick={()=>setMobile(!mobile)}>{mobile?<Monitor size={14}/>:<Smartphone size={14}/>}{mobile?'PC':'모바일'}</button>}</div>}
  {live&&step&&<details className="co-journey">
   <summary>{routes&&<b>{pos+1} / {sequence?.length}</b>} {step.action}</summary>
   <div>{step.why}</div>
   {step.recovery&&<div><strong>막혔을 때</strong> {step.recovery}</div>}
   {step.external&&<div><strong>출시 전 연동 필요</strong> {step.external}</div>}
   {routes&&<nav>{(web?pages:screens).map((x,n)=><button key={x.id} aria-pressed={x.id===id} onClick={()=>onPage(x.id)}>{n+1}. {x.name}</button>)}</nav>}
  </details>}
  <div ref={node} inert={!live} className="cg-window" style={p.composed&&web?{background:p.design.canvas}:undefined}>
   {web&&design&&page?<div className="wb-frame" style={{zoom,width:target,'--preview-height':target*.89+'px'} as React.CSSProperties}>
    <Website p={p} web={{...design,pages,viewport}} page={page} running navigate={onPage} insert={noop} inspect={noop}/>
   </div>:!web?<div className="cg-phone" style={{zoom,width:318}}>
    <Phone p={p} screen={screen} mode={live?'run':'sample'} runAs={actor} onPage={onPage} session={state} setSession={setState} onBook={book}/>
   </div>:<span>열 수 있는 페이지가 없어요.</span>}
  </div>
  {message&&<div role="status">{message}</div>}
 </div>
}

export function ConceptGallery({p,close,apply,fresh}:Props){
 const [active,choose]=useState<Concept>()
 const [web,setWeb]=useState(p.activeSurface==='web'||p.surface==='web')
 const {order,actions}=useMemo(()=>directions(p),[p])
 const sampleId=useRef('concept-preview-'+p.id+'-'+Date.now())
 const sample=(k:Concept)=>({...withConcept(p,k),id:sampleId.current+'-'+k})
 const subject=actions.filter(isAction).slice(0,2).map(a=>specs[a][0]).join(' · ')
 const change=(delta:number)=>choose(order[(order.indexOf(active!)+delta+order.length)%order.length])
 function select(key:Concept){
  if(!fresh&&key===p.concept)return close()
  const next=withConcept(p,key)
  apply(fresh&&next.surface!=='web'?{...next,selectedScreen:conceptHome(next).id}:next)
 }
 const theme=active&&concepts[active]
 const tabs=p.surface==='both'&&<div className="cg-switch">
  <button aria-pressed={!web} onClick={()=>setWeb(false)}><Smartphone size={15}/>앱</button>
  <button aria-pressed={web} onClick={()=>setWeb(true)}><Monitor size={15}/>웹</button>
 </div>
 const cardButton=(k:Concept)=><button className={'btn '+(p.concept===k?'':'primary')} onClick={()=>select(k)}>
  {p.concept===k?<><Check size={15}/>현재 디자인</>:<>{fresh?'이걸로 시작':'이 디자인 적용'}<ArrowRight size={15}/></>}
 </button>
 return createPortal(<Dialog title={active?'디자인 체험':'디자인 시안 비교'} width={web?1200:1140} close={active?()=>choose(undefined):close}>
  <div className="cg" data-web={web} data-large={!!active}>
   <div className="cg-intro">
    {active?<button className="cg-back" onClick={()=>choose(undefined)}><ArrowLeft size={16}/>전체 시안</button>:
     <div className="cg-summary"><b>{p.name}</b><span>{subject?subject+' 기능에 어울리는 구성부터 보여드려요.':'마음에 드는 시안을 눌러 직접 써보세요.'}</span></div>}
    {tabs}
    {active&&<div className="cg-arrows"><button aria-label="이전 시안" onClick={()=>change(-1)}><ChevronLeft size={17}/></button>
     {order.indexOf(active)+1} / 4<button aria-label="다음 시안" onClick={()=>change(1)}><ChevronRight size={17}/></button></div>}
   </div>
   {active&&theme?<div className="cg-try" data-key={active}>
    <Preview key={active+web} project={sample(active)} web={web} live/>
    <div className="cg-aside">
     <div className="cg-name"><strong>{theme.name}</strong>{!!subject&&order[0]===active&&<em>구성 추천</em>}</div>
     <p>{theme.why}</p>
     <div className="cg-options">{order.map(k=><button key={k} aria-pressed={active===k} onClick={()=>choose(k)}>
      <i style={{background:concepts[k].color}}/>{concepts[k].name}{active===k&&<Check size={15}/>}</button>)}</div>
     <span className="cg-tip">화면을 직접 눌러보세요. 체험 기록은 저장하지 않아요.</span>
     {cardButton(active)}
    </div>
   </div>:<div className="cg-grid">{order.map((k,i)=><article key={k} data-key={k} data-current={p.concept===k}>
    <div className="cg-scene">
     <Preview project={sample(k)} web={web} key={k+web}/>
     <button className="cg-hit" aria-label={concepts[k].name+' 크게 보기'} onClick={()=>choose(k)}><span><Play size={15}/>직접 체험</span></button>
    </div>
    <div className="cg-description">
     <div className="cg-name"><strong>{concepts[k].name}</strong>{!!subject&&i===0&&<em>구성 추천</em>}</div>
     <span>{concepts[k].tag}</span>
     <div className="cg-buttons"><button className="btn" onClick={()=>choose(k)}><Play size={14}/>체험</button>{cardButton(k)}</div>
    </div>
   </article>)}</div>}
   {!active&&<div className="cg-notes"><span>{p.surface==='both'?'한 번 고르면 앱과 웹에 함께 적용돼요. ':''}{fresh?'선택한 뒤에도 다시 바꿀 수 있어요.':'현재 화면과 편집한 내용은 그대로 유지돼요.'}</span>
    {!fresh&&<NewDraft close={close}/>}
    {p.concept&&<button onClick={()=>apply(withConcept(p))}><RotateCcw size={14}/>기본 디자인 복원</button>}
   </div>}
  </div>
 </Dialog>,document.body)
}
export function ConceptPicker({p,commit,compact=false,label}:{p:Project;commit:Commit;compact?:boolean;label?:string}){
 const [show,open]=useState(false)
 return <>
  <button type="button" className="btn cg-pick" data-compact={compact} title={label??'디자인 시안 비교'} aria-label={label??'디자인 시안 비교'} onClick={()=>open(true)}>
   {compact?<Columns2 size={16}/>:<LayoutGrid size={16}/>}<span>{label??'시안 비교'}</span>
  </button>
  {show&&p.composed&&<Choices p={p} draft={p.composed} close={()=>open(false)} apply={next=>{
   if(next!==p)commit(next,'시안 전체 교체')
   open(false)
  }}/>}
  {show&&!p.composed&&<ConceptGallery p={p} close={()=>open(false)} apply={next=>{
   commit(next,next.concept?concepts[next.concept].name+' 시안 적용':'기본 디자인 복원')
   open(false)
  }}/>}
 </>
}
