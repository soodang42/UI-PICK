import {useLayoutEffect,useRef,useState} from 'react'

type Mode='app'|'chat'|'web'
type Side='left'|'right'
type Sizes=Record<Side,number>
const clamp=(n:number,min:number,max:number)=>Math.min(max,Math.max(min,n))
const storage=(mode:Mode)=>'uipick.studio.widths.'+(mode==='web'?'web':'app')

// Measure the responsive defaults again when the window changes. A smaller
// window may temporarily constrain a width without overwriting the preference.
export function PanelResizers({mode}:{mode:Mode}){
 const leftHandle=useRef<HTMLDivElement>(null)
 const drag=useRef<{start:number;width:number;side:Side}|undefined>(undefined)
 const [base,setBase]=useState({width:0,left:0,right:0})
 const [preferred,setPreferred]=useState<Partial<Sizes>>(()=>{
  try{
   const value=JSON.parse(localStorage.getItem(storage(mode))||'{}')
   return {left:Number.isFinite(value.left)?value.left:undefined,right:Number.isFinite(value.right)?value.right:undefined}
  }catch{return {}}
 })
 const chat=mode==='chat',web=mode==='web'
 useLayoutEffect(()=>{
  const root=leftHandle.current!.parentElement!
  const clear=()=>{root.style.removeProperty('--panel-left');root.style.removeProperty('--panel-right')}
  let last=-1
  const measure=()=>{
   const width=root.clientWidth
   if(width===last)return
   last=width
   clear()
   const left=root.querySelector<HTMLElement>(web?'.wb-left':'.ed-left')!
   const right=root.querySelector<HTMLElement>(web?'.wb-right':'.ed-right')!
   setBase({width,left:left.offsetWidth,right:chat?0:right.offsetWidth})
  }
  const observer=new ResizeObserver(measure)
  measure()
  observer.observe(root)
  return ()=>{observer.disconnect();clear()}
 },[mode])

 const min={left:web?196:260,right:chat?0:web?238:264}
 const space=base.width-(web?410:392)
 const cap=Math.min(580,Math.floor(base.width*0.46))
 const sizes={
  left:clamp(preferred.left??base.left,min.left,cap),
  right:chat?0:clamp(preferred.right??base.right,min.right,cap)
 }
 if(sizes.left+sizes.right>space&&space>=min.left+min.right){
  const share=(space-min.left-min.right)/(sizes.left+sizes.right-min.left-min.right)
  sizes.left=min.left+Math.round((sizes.left-min.left)*share)
  sizes.right=space-sizes.left
 }
 const max={left:Math.min(cap,space-sizes.right),right:Math.min(cap,space-sizes.left)}
 useLayoutEffect(()=>{
  const root=leftHandle.current!.parentElement!
  if(base.width<=(chat?760:web?940:980))return
  root.style.setProperty('--panel-left',sizes.left+'px')
  if(!chat)root.style.setProperty('--panel-right',sizes.right+'px')
 },[base,sizes.left,sizes.right,mode])

 const resize=(side:Side,width?:number)=>{
  const other=side==='left'?'right':'left'
  const next={...preferred,[side]:width==null?undefined:clamp(Math.round(width),min[side],max[side])}
  // Keep the opposite edge stationary even after a narrow viewport forced both panels to shrink.
  if(!chat&&width!=null&&sizes[other]!== (preferred[other]??base[other]))next[other]=sizes[other]
  setPreferred(next)
  try{localStorage.setItem(storage(mode),JSON.stringify(next))}catch{/* Session only. */}
 }
 const separator=(side:Side)=>{
  const left=side==='left',dir=left?1:-1
  const label=left?'왼쪽 패널 너비':'오른쪽 패널 너비'
  return <div className="panel-resizer" data-side={side} ref={left?leftHandle:undefined}
   role="separator" tabIndex={0} aria-orientation="vertical" aria-label={label}
   aria-valuemin={min[side]} aria-valuemax={max[side]} aria-valuenow={sizes[side]} aria-valuetext={sizes[side]+'px'}
   title={label+' 조절 · 두 번 누르면 기본 너비'}
   onDoubleClick={()=>resize(side)}
   onPointerDown={e=>{
    if(e.button!==0||!e.isPrimary)return
    drag.current={side,start:e.clientX,width:sizes[side]}
    e.currentTarget.setPointerCapture(e.pointerId)
   }}
   onPointerMove={e=>{
    const d=drag.current
    if(!d||d.side!==side||!e.currentTarget.hasPointerCapture(e.pointerId))return
    resize(side,d.width+(e.clientX-d.start)*dir)
   }}
   onLostPointerCapture={()=>{drag.current=undefined}}
   onKeyDown={e=>{
    if(e.key==='Home')resize(side,min[side])
    else if(e.key==='End')resize(side,max[side])
    else if(e.key==='Enter')resize(side)
    else if(e.key==='ArrowLeft'||e.key==='ArrowRight')resize(side,sizes[side]+dir*(e.key==='ArrowLeft'?-1:1)*(e.shiftKey?32:8))
    else return
    e.preventDefault();e.stopPropagation()
   }}><span/></div>
 }
 return <>{separator('left')}{!chat&&separator('right')}</>
}
