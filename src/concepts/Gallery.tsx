import {useLayoutEffect,useRef,useState} from 'react'
import {Columns2,LayoutGrid,Monitor,RotateCcw,Smartphone} from 'lucide-react'
import type {Project,Commit} from '../types'
import {conceptHome} from './model'
import {Phone} from '../Phone'
import Website from '../web/Website'
import {initial} from '../sim/engine'
import {previewPages} from '../planning/access'
import {getScene,suggestScene} from '../screens/spec'
import {screenFor} from '../screens/blocks'
import './gallery.css'
import {Choices} from '../composed/Choices'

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

export function ConceptPicker({p,commit,compact=false,label}:{p:Project;commit:Commit;compact?:boolean;label?:string}){
 const [show,open]=useState(false)
 // Only composed designs have alternatives to compare. The fixed four-style
 // gallery for older and quick-draft projects was retired.
 if(!p.composed)return null
 return <>
  <button type="button" className="btn cg-pick" data-compact={compact} title={label??'디자인 시안 비교'} aria-label={label??'디자인 시안 비교'} onClick={()=>open(true)}>
   {compact?<Columns2 size={16}/>:<LayoutGrid size={16}/>}<span>{label??'시안 비교'}</span>
  </button>
  {show&&<Choices p={p} draft={p.composed} close={()=>open(false)} apply={next=>{
   if(next!==p)commit(next,'시안 전체 교체')
   open(false)
  }}/>}
 </>
}
