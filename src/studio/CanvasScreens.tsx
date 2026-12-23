import {useLayoutEffect,useRef,useState,type CSSProperties,type ReactNode} from 'react'
import {Check,ChevronLeft,ChevronRight,Columns2,Columns3,Smartphone} from 'lucide-react'
import type {Screen} from '../types'
import './canvasScreens.css'

const number=(n:number)=>String(n).padStart(2,'0')
const clamp=(value:number,max:number)=>Math.max(0,Math.min(max,value))
const storageKey='uipick.studio.canvasCount'
function readCount(){
 try{
  const n=Number(localStorage.getItem(storageKey))
  if(n===2||n===3)return n
 }catch{/* Keep the preference in this session only. */}
 return 1
}

export function useCanvasScreens(screens:Screen[],current:string,run:boolean,go:(id:string)=>void){
 const [preferred,setPreferred]=useState<number>(readCount)
 const [editZoom,setEditZoom]=useState(0)
 const [runZoom,setRunZoom]=useState(0)
 const lastZoom=useRef(0)
 const [base,setBase]=useState(1)
 const stage=useRef<HTMLDivElement>(null)
 const index=Math.max(0,screens.findIndex(s=>s.id===current))
 const editCount=Math.min(preferred,screens.length)
 const count=run?1:editCount
 const soloRun=run&&editCount>1
 const factor=soloRun?runZoom:editZoom
 const scale=soloRun?setRunZoom:setEditZoom
 const last=screens.length-count
 const centered=clamp(index-Math.floor((editCount-1)/2),screens.length-editCount)
 const [offset,move]=useState(centered)
 // Never recenter under a pointer. Only shift if the target left the strip.
 const start=run?index:index<offset||index>=offset+count?centered:clamp(offset,last)
 const many=count>1
 const zoom=factor||base
 useLayoutEffect(()=>{if(!run)move(start)},[start,run])
 // Running a prototype temporarily shows one phone. Keep the editing strip
 // and its zoom intact if the user returns to a screen that's still visible.
 useLayoutEffect(()=>{
  setEditZoom(0)
  move(centered)
 },[editCount])
 useLayoutEffect(()=>{
  const node=stage.current!
  const fit=()=>{
   const {clientWidth:w,clientHeight:h}=node
   if(!w||!h)return
   const gap=many?Math.max(9,Math.min(32,Math.floor(w*.028))):0
   node.style.setProperty('--canvas-gap',gap+'px')
   const width=many?(w-gap*(count+1)-4)/(318*count):(w-32)/318
   const height=(h-(many?57:22))/612
   setBase(Math.max(many?.2:.48,Math.min(many?1:1.18,Math.floor(100*Math.min(width,height))/100)))
  }
  const observer=new ResizeObserver(fit)
  fit();observer.observe(node)
  return ()=>observer.disconnect()
 },[count])
 useLayoutEffect(()=>{
  const node=stage.current
  if(!node)return
  const zoomChanged=lastZoom.current!==factor
  lastZoom.current=factor
  if(!many||!factor){node.scrollLeft=0;return}
  const active=node.querySelector<HTMLElement>('.cs-phone[data-current=true]')
  if(!active)return
  const rect=active.getBoundingClientRect(),bounds=node.getBoundingClientRect()
  // Don't scroll a partially visible phone while starting a drag on it.
  const hidden=rect.right<=bounds.left||rect.left>=bounds.right
  if(hidden||zoomChanged&&(rect.left<bounds.left||rect.right>bounds.right)){
   node.scrollLeft+=(rect.left+rect.right-bounds.left-bounds.right)/2
  }
 },[current,start,count,factor])
 const chooseCount=(n:number)=>{
  setPreferred(n)
  try{localStorage.setItem(storageKey,String(n))}catch{/* Optional setting. */}
 }
 const shift=(step:number)=>{
  const next=clamp(start+step,last)
  move(next)
  if(index<next||index>=next+count)go(screens[index+step].id)
 }
 const controls=!run&&<div className="cs-count" role="group" aria-label="편집 화면 수">
  {[Smartphone,Columns2,Columns3].map((Icon,i)=>{
   const n=i+1,label='화면 '+n+'개 보기'
   return <button key={n} type="button" disabled={n>screens.length} aria-pressed={count===n}
    title={n>screens.length?'화면을 더 추가하면 사용할 수 있어요':label} aria-label={label}
    onClick={()=>chooseCount(n)}><Icon size={14} aria-hidden/>{n}<span>개</span></button>
  })}
 </div>
 const pager=many&&last>0&&<div className="cs-pager">
  <button type="button" disabled={!start} aria-label="편집 이전 화면" onClick={()=>shift(-1)}><ChevronLeft size={16}/></button>
  <span aria-live="polite" aria-atomic="true">{number(start+1)} – {number(start+count)} <span>/ {screens.length}</span></span>
  <button type="button" disabled={start===last} aria-label="편집 다음 화면" onClick={()=>shift(1)}><ChevronRight size={16}/></button>
 </div>
 function render(phone:(s:Screen,active:boolean)=>ReactNode){
  const wrap=(s:Screen,active:boolean)=><div className="ed-phone-wrap" data-edit-current={active} style={{zoom}}>{phone(s,active)}</div>
  if(!many)return wrap(screens[index],true)
  return <div className="cs-row" style={{'--canvas-phone':(318*zoom)+'px'} as CSSProperties}>
   {screens.slice(start,start+count).map((s,i)=>{
    const active=s.id===current
    return <div key={s.id} className="cs-phone" data-current={active}
     onClick={e=>{
      if(!active&&e.target instanceof Element&&!e.target.closest('.ph-el,button,a,select,input,textarea'))go(s.id)
     }}>
     <button className="cs-name" type="button" title={s.name} aria-pressed={active} onClick={()=>{if(!active)go(s.id)}}>
      <span>{number(start+i+1)}</span><b>{s.name}</b>{active&&<Check size={14} aria-hidden/>}
     </button>
     {wrap(s,active)}
    </div>
   })}
  </div>
 }
 return {stage,count,many,zoom,scale,factor,controls,pager,render}
}
