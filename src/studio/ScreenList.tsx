import {memo,useEffect,useLayoutEffect,useRef,useState} from 'react'
import {DeleteScreen} from './DeleteScreen'
import {Check,ChevronRight,LayoutGrid,List,Plus,Trash2} from 'lucide-react'
import {Phone} from '../Phone'
import type {Project,Screen} from '../types'

type Props={p:Project;screens:Screen[];current:string;select:(id:string)=>void;add:()=>void;remove:(next:Project,screen:Screen)=>void}
type View='grid'|'list'
const storageKey='uipick.studio.screenView'
const views=[['grid','격자형 보기',LayoutGrid],['list','목록형 보기',List]] as const
function readView():View{
 try{return localStorage.getItem(storageKey)==='list'?'list':'grid'}catch{return 'grid'}
}

// A preview uses the same device and content as the canvas. Mount it near the viewport.
const ScreenPreview=memo(function ScreenPreview({p,screen}:{p:Project;screen:Screen}){
 const ref=useRef<HTMLDivElement>(null)
 const [ready,show]=useState(false)
 useEffect(()=>{
  const node=ref.current!
  if(!window.IntersectionObserver){show(true);return}
  const observer=new IntersectionObserver(([entry])=>{
   if(entry.isIntersecting){show(true);observer.disconnect()}
  },{root:node.closest('.dr-pages'),rootMargin:'240px 0px'})
  observer.observe(node)
  return ()=>observer.disconnect()
 },[])
 return <div className="dr-mini" ref={ref} inert aria-hidden="true">
  {ready&&<div><Phone p={p} screen={screen}/></div>}
 </div>
})

export function ScreenList({p,screens,current,select,add,remove}:Props){
 const [deleting,requestDelete]=useState<string>()
 const pending=screens.find(s=>s.id===deleting)
 const canDelete=screens.length>1
 const [view,setView]=useState(readView)
 const list=useRef<HTMLDivElement>(null)
 const selected=useRef<HTMLDivElement>(null)
 const choose=(mode:View)=>{
  setView(mode)
  try{localStorage.setItem(storageKey,mode)}catch{/* Private browsing can block storage. */}
 }
 // Only scroll the screen collection, keeping the editor and its other tools still.
 useLayoutEffect(()=>{
  const box=list.current,card=selected.current
  if(!box||!card)return
  const reveal=()=>{
   if(!box.clientHeight)return
   // Scale the phone to the square tile, independent of list height or screen count.
   if(view==='grid'){
    const scale=card.clientWidth*.86/612
    box.style.setProperty('--mini-scale',String(scale))
   }
   const top=card.offsetTop,bottom=top+card.offsetHeight
   if(top<box.scrollTop)box.scrollTop=top
   else if(bottom>box.scrollTop+box.clientHeight)box.scrollTop=bottom-box.clientHeight
  }
  reveal()
  const observer=new ResizeObserver(reveal)
  observer.observe(box)
  if(view==='grid')observer.observe(card)
  return ()=>observer.disconnect()
 },[current,view,screens.length])
 return <>
  <div className="dr-row">
   <h3>화면 목록 <small>{screens.length}</small></h3>
   <div className="dr-view" role="group" aria-label="화면 목록 보기 방식">
    {views.map(([id,label,Icon])=><button key={id} type="button" aria-label={label} title={label}
     aria-pressed={view===id} onClick={()=>choose(id)}><Icon size={16} aria-hidden="true"/></button>)}
   </div>
   <button type="button" className="dr-add-page" onClick={add}><Plus size={14}/>화면 추가</button>
  </div>
  <div className="dr-pages" data-view={view} ref={list} role="group" aria-label="화면 목록">
   {screens.map((s,i)=>{
    const active=s.id===current
    return <div key={s.id} className="dr-page" ref={active?selected:undefined} data-active={active}>
     {view==='grid'&&<ScreenPreview p={p} screen={s}/>}
     <button type="button" className="dr-page-link" title={s.name} aria-pressed={active} onClick={()=>select(s.id)}>
      <span aria-hidden="true">{String(i+1).padStart(2,'0')}</span>
      <b>{s.name}</b>
      {active?<Check aria-hidden="true"/>:view==='list'?<ChevronRight aria-hidden="true"/>:null}
     </button>
     {canDelete&&<button type="button" className="dr-delete-screen" aria-label={s.name+' 화면 삭제'}
      title={s.name+' 화면 삭제'} aria-haspopup="dialog" onClick={()=>requestDelete(s.id)}>
      <Trash2 size={14} aria-hidden="true"/>
     </button>}
    </div>
   })}
  </div>
  {pending&&canDelete&&<DeleteScreen p={p} screens={screens} current={current} screen={pending}
   cancel={()=>requestDelete(undefined)} confirm={next=>{requestDelete(undefined);remove(next,pending)}}/>}
 </>
}
