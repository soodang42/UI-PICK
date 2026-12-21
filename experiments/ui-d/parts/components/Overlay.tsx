import {useEffect,useLayoutEffect,useRef,useState,type ReactNode} from 'react'
import {ChevronDown,Compass,House,Menu,Bookmark,MapPin,X,Check} from 'lucide-react'
import type {PartProps} from '../index'
type Props=PartProps & {variant:number}

export function Layer({kind,label,close,children}:{kind:string,label:string,close:()=>void,children:ReactNode}){
 const ref=useRef<HTMLDialogElement>(null)
 const y=useRef<number|null>(null)
 useLayoutEffect(()=>{
   const dialog=ref.current!
   const restore=document.activeElement
   const host=dialog.closest('[data-part-viewport]')
   function place(){
     if(!host)return
     const r=host.getBoundingClientRect()
     Object.assign(dialog.style,{top:r.top+'px',left:r.left+'px',width:r.width+'px',height:r.height+'px',
       borderRadius:getComputedStyle(host).borderRadius})
   }
   place()
   const observer=new ResizeObserver(place)
   if(host)observer.observe(host)
   window.addEventListener('scroll',place,true)
   window.addEventListener('resize',place)
   dialog.showModal()
   dialog.querySelector('button')?.focus({preventScroll:true})
   return ()=>{
     observer.disconnect()
     window.removeEventListener('scroll',place,true)
     window.removeEventListener('resize',place)
     dialog.close()
     if(restore instanceof HTMLElement&&restore.isConnected)restore.focus({preventScroll:true})
   }
 },[])
 return <dialog ref={ref} aria-label={label} className={'up-layer '+kind}
   onCancel={e=>{e.preventDefault();close()}}
   onClick={e=>{if(e.target===ref.current)close()}}>
   <div className="up-panel">
     {kind==='sheet'&&<div className="up-handle" aria-hidden
       onPointerDown={e=>{e.currentTarget.setPointerCapture(e.pointerId);y.current=e.clientY}}
       onPointerCancel={()=>y.current=null}
       onPointerUp={e=>{if(y.current!==null&&e.clientY-y.current>48)close();y.current=null}}><i/></div>}
     <div className="up-panel-title"><b>{label}</b><button type="button" aria-label="닫기" onClick={close}><X size={20}/></button></div>
     {children}
   </div>
 </dialog>
}
export function Navigation({variant,label,items=[],value,disabled,busy,onAction}:Props){
 const [reveal,set]=useState(false)
 const inline=variant===1
 const current=items.find(i=>i.id===value)
 const locked=disabled||busy
 const trigger=useRef<HTMLButtonElement>(null)
 const hide=()=>{set(false);requestAnimationFrame(()=>trigger.current?.focus({preventScroll:true}))}
 useEffect(()=>{if(locked)set(false)},[locked])
 if(!items.length)return <small role="status">이동할 항목이 없습니다.</small>
 const list=<nav aria-label={label}>{items.map(({id,label,detail},i)=>{
   const Icon=[House,Compass,Bookmark][i]??MapPin
   return <button type="button" key={id} aria-current={id===value?'page':undefined} disabled={locked}
     onClick={()=>{if(!inline)hide();onAction('navigate',id)}}>
      {inline&&<Icon size={20}/>}<span>{label}{!inline&&detail&&<small>{detail}</small>}</span>
      {!inline&&id===value&&<Check size={18}/>}
   </button>
 })}</nav>
 if(inline)return list
 return <><button type="button" ref={trigger} className="up-trigger" aria-haspopup="dialog" aria-expanded={reveal} disabled={locked} onClick={()=>set(true)}>
  {variant===2?<><Menu size={20}/>{label} · {current?.label}</>:<>{current?.label||label}<ChevronDown size={18}/></>}
 </button>
 {reveal&&<Layer label={label} kind={variant===2?'drawer':'top'} close={hide}>{list}</Layer>}</>
}
export function Confirmation({label,variant,items,value,disabled,busy,open,onAction}:Props){
 const ref=useRef<HTMLDivElement>(null)
 const confirmed=useRef(false)
 useLayoutEffect(()=>{if(!open)confirmed.current=false},[open])
 function confirm(){
   if(confirmed.current||busy||disabled)return
   confirmed.current=true
   onAction('confirm')
 }
 useLayoutEffect(()=>{
   if(!open||variant!==3)return
   const old=document.activeElement
   const el=ref.current!
   el.focus({preventScroll:true})
   el.scrollIntoView({block:'nearest'})
   return ()=>{if(old instanceof HTMLElement&&old.isConnected)old.focus({preventScroll:true})}
 },[open,variant])
 if(!open)return null
 const current=items?.find(x=>x.id===value)
 const cancel=()=>onAction('cancel')
 const body=<>
  <div className="up-text">{current?.label||value}{current?.detail&&<small>{current.detail}</small>}</div>
  <div className="up-decide">
    <button type="button" onClick={cancel}>취소</button>
    <button type="button" className="up-action" disabled={busy||disabled} onClick={confirm}>{busy?'처리 중':label}</button>
  </div></>
 if(variant===3)return <div className="up-inline" role="dialog" aria-label={label} ref={ref} tabIndex={-1}
   onKeyDown={e=>{if(e.key==='Escape'){e.stopPropagation();cancel()}}}><b>{label}</b>{body}</div>
 return <Layer kind={variant===1?'center':'sheet'} label={label} close={cancel}>{body}</Layer>
}
