import {useRef,useLayoutEffect} from 'react'
import type {PointerEvent as ReactPointerEvent} from 'react'
import type {El,CardPartStyle} from '../../types'
import {partNames,readPart,designKey} from './partNames'
import type {PartEditor} from './partNames'
import './parts.css'

const clamp=(x:number,a:number,b:number)=>Math.max(a,Math.min(b,x))
export function geometry(root:HTMLElement,node:HTMLElement){
 // Measure at the original position, in the card's own coordinate system.
 const parent=node.parentElement!.closest<HTMLElement>('.pcs-cover,.pcs-pass,.pcs-main')||root
 const boundary=parent.getBoundingClientRect()
 const rect=root.getBoundingClientRect(),zoom=rect.width/parseFloat(getComputedStyle(root).width)||1
 const prev=node.style.transform
 node.style.transform='none'
 const box=node.getBoundingClientRect()
 node.style.transform=prev
 const w=box.width/zoom,h=box.height/zoom
 const left=(box.left-rect.left)/zoom+root.scrollLeft,top=(box.top-rect.top)/zoom+root.scrollTop
 const xmin=(boundary.left-box.left)/zoom,ymin=(boundary.top-box.top)/zoom
 const xmax=(boundary.right-box.right)/zoom,ymax=(boundary.bottom-box.bottom)/zoom
 const maxScale=Math.max(30,Math.min(300,Math.floor(100*Math.min(boundary.width/(box.width||1),boundary.height/(box.height||1))+.05)))
 function fit(input:CardPartStyle){
  const scale=clamp(Math.round(input.scale??100),30,maxScale)
  const dw=w*(scale-100)/200,dh=h*(scale-100)/200
  const minX=Math.ceil(xmin+dw-.03),maxX=Math.floor(xmax-dw+.03)
  const minY=Math.ceil(ymin+dh-.03),maxY=Math.floor(ymax-dh+.03)
  const x=clamp(Math.round(input.x||0),minX,maxX),y=clamp(Math.round(input.y||0),minY,maxY)
  return {scale,x,y,w:w+dw*2,h:h+dh*2,left:left+x-dw,top:top+y-dh,minX,maxX,minY,maxY,maxScale}
 }
 return {fit,zoom,w,h}
}
export function partBounds(scope:HTMLElement|null,name:string,value:CardPartStyle){
 const root=scope?.querySelector<HTMLElement>('.ph-edit .ph-el[data-selected=true] .pcs')
 const node=root?.querySelector<HTMLElement>('[data-card-part="'+name+'"]')
 if(!root||!node||!node.offsetWidth)return
 return geometry(root,node).fit(value)
}

export function useCardParts(el:El,editor?:PartEditor){
 const root=useRef<HTMLDivElement>(null),outline=useRef<HTMLDivElement>(null)
 const stop=useRef<()=>void>(()=>{})
 const active=editor?.active||''
 const gesture=useRef<{name:string,style:CardPartStyle}|null>(null)
 const paint=(node:HTMLElement,geo:ReturnType<typeof geometry>,style:CardPartStyle)=>{
  const box=geo.fit(style)
  const {x,y,scale}=box
  node.style.transform=(x||y||scale!==100)?'translate('+x+'px,'+y+'px) scale('+scale/100+')':''
  const mark=outline.current
  if(mark?.dataset.part===node.dataset.cardPart&&mark){
   const s=mark.style
   s.display=node.offsetWidth?'block':'none'
   s.left=box.left+'px';s.top=box.top+'px';s.width=box.w+'px';s.height=box.h+'px'
   mark.dataset.value=x+', '+y+'  ·  '+scale+'%'
   mark.dataset.edge=box.top<30?'top':''
   mark.dataset.side=box.left<48?'left':box.left+box.w>root.current!.clientWidth-48?'right':''
   mark.dataset.inset=box.left+box.w>root.current!.clientWidth-9||box.top+box.h>root.current!.clientHeight-9?'yes':''
  }
  return box
 }
 useLayoutEffect(()=>{
  const base=root.current
  if(!base||!editor&&!el.parts&&!base.dataset.adjusted)return
  base.dataset.adjusted='1'
  const nodes=Array.from(base.querySelectorAll<HTMLElement>('[data-card-part]'))
  const render=()=>{
   for(const node of nodes){
    const name=node.dataset.cardPart!
    const value=gesture.current?.name===name?gesture.current.style:readPart(el,name)
    if(!node.offsetWidth||!(value.x||value.y||value.scale||node.style.transform||active===name))continue
    paint(node,geometry(base,node),value)
   }
  }
  render()
  const ro=new ResizeObserver(render)
  ro.observe(base);nodes.forEach(n=>ro.observe(n))
  document.fonts.ready.then(()=>{if(base.isConnected&&root.current===base&&!disposed)render()})
  let disposed=false
  return()=>{disposed=true;ro.disconnect()}
 },[el,editor,active])
 useLayoutEffect(()=>()=>stop.current(),[el.id,el.type,!!editor])
 function start(e:ReactPointerEvent<HTMLDivElement>){
  if(!editor||!e.isPrimary||e.button!==0||!root.current)return
  const target=e.target as HTMLElement
  const resize=!!target.closest('.part-grip')
  const base=root.current
  const node=resize?base.querySelector<HTMLElement>('[data-card-part="'+active+'"]'):target.closest<HTMLElement>('[data-card-part]')
  if(!node)return
  e.stopPropagation();e.preventDefault()
  stop.current()
  const name=node.dataset.cardPart!,initial=readPart(el,name)
  const geo=geometry(base,node),original=geo.fit(initial)
  const xid=e.pointerId,x0=e.clientX,y0=e.clientY
  const held=target.closest<HTMLElement>('.part-grip')||node
  held.setPointerCapture(xid)
  editor.select(name)
  let moved=false
  const move=(event:PointerEvent)=>{
   if(event.pointerId!==xid)return
   const dx=(event.clientX-x0)/geo.zoom,dy=(event.clientY-y0)/geo.zoom
   if(!moved&&Math.hypot(dx,dy)<(event.pointerType==='touch'?4:2))return
   moved=true
   const delta=200*(geo.w*dx+geo.h*dy)/(geo.w**2+geo.h**2)
   const input=resize?{...initial,scale:original.scale+delta}:{...initial,x:original.x+dx,y:original.y+dy}
   const {x,y,scale}=paint(node,geo,input)
   gesture.current={name,style:{...initial,x,y,scale}}
   if(outline.current)outline.current.dataset.busy='true'
  }
  const clear=()=>{
   window.removeEventListener('pointermove',move);window.removeEventListener('pointerup',done)
   window.removeEventListener('pointercancel',cancel);window.removeEventListener('blur',cancel)
   if(outline.current)outline.current.dataset.busy=''
   if(held.hasPointerCapture(xid))held.releasePointerCapture(xid)
   gesture.current=null;stop.current=()=>{}
  }
  const cancel=()=>{clear();if(node.isConnected)paint(node,geo,initial)}
  const done=(event:PointerEvent)=>{
   if(event.pointerId!==xid)return
   move(event)
   const data=gesture.current
   clear()
   if(data)editor.change(name,data.style,resize?'배율 변경':'이동')
  }
  stop.current=cancel
  window.addEventListener('pointermove',move);window.addEventListener('pointerup',done)
  window.addEventListener('pointercancel',cancel);window.addEventListener('blur',cancel)
 }
 function bind(name:string){
  const style=readPart(el,name)
  return {'data-card-part':name,'data-edit-part':editor?(active===name?'active':'ready'):undefined,
   title:editor?partNames[name]+' 선택 · 끌어서 이동':undefined,style:style.color?{color:style.color}:undefined}
 }
 const frame=editor&&active?<div ref={outline} className="part-box" data-part={active} data-design={designKey(el)}>
  <button type="button" tabIndex={-1} aria-label={partNames[active]+' 크기 조절'} title="끌어서 크기 조절" className="part-grip"/>
 </div>:null
 return {root,bind,frame,start}
}
