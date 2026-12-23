import {useLayoutEffect,useRef,type CSSProperties} from 'react'
import type {El} from '../types'
import {filterLabels,renameFilter} from '../screens/social/inbox'

export type TextTarget={id:string;tab?:number;value:string;style:CSSProperties}

// The preview contents are inert in edit mode. Hit-test the marked labels only,
// keeping the real buttons inactive and accounting for canvas and element zoom.
export function textAt(layer:HTMLElement,el:El,x:number,y:number):TextTarget|undefined{
 const node=Array.from(layer.querySelectorAll<HTMLElement>('.pn-content [data-edit-label]')).find(n=>{
  const r=n.getBoundingClientRect()
  return x>=r.left&&x<=r.right&&y>=r.top&&y<=r.bottom
 })
 if(!node)return
 const tab=node.dataset.editLabel==='label'?undefined:Number(node.dataset.editLabel)
 const value=tab===undefined?el.label:filterLabels(el)[tab]
 const base=layer.getBoundingClientRect(),box=node.getBoundingClientRect()
 const zoom=base.width/layer.offsetWidth
 const font=getComputedStyle(node)
 const size=(el.style?.scale??100)/100
 const width=Math.min(layer.offsetWidth,Math.max(64,box.width/zoom))
 const anchor=node.querySelector<HTMLElement>('[data-edit-anchor]')?.getBoundingClientRect()??box
 const height=Math.max(26,anchor.height/zoom)
 return {id:el.id,tab,value,style:{
  width,height,left:Math.max(0,Math.min((box.left-base.left)/zoom,layer.offsetWidth-width)),
  top:(anchor.top-base.top+anchor.height/2)/zoom-height/2,
  fontFamily:font.fontFamily,fontWeight:font.fontWeight,fontSize:Math.max(12,parseFloat(font.fontSize)*size),
  letterSpacing:font.letterSpacing,textAlign:font.textAlign as CSSProperties['textAlign']
 }}
}

export function renameText(el:El,tab:number|undefined,label:string):El{
 if(tab!==undefined)return renameFilter(el,tab,label)
 if(el.block)return {...el,label,block:{...el.block,label}}
 return {...el,label}
}

export function InlineText({target,limit,finish}:{target:TextTarget;limit:number;finish:(value?:string)=>void}){
 const field=useRef<HTMLInputElement>(null)
 const cancelled=useRef(false)
 useLayoutEffect(()=>{
  const input=field.current!
  input.focus({preventScroll:true})
  input.select()
  // Free placement prevents the default focus change on pointer down.
  const outside=(e:PointerEvent)=>{if(e.target!==input)input.blur()}
  document.addEventListener('pointerdown',outside,true)
  return ()=>document.removeEventListener('pointerdown',outside,true)
 },[])
 return <input ref={field} className="pn-inline-text" style={target.style} defaultValue={target.value}
  aria-label={target.tab===undefined?'문구 수정':(target.tab+1)+'번 탭 이름 수정'} autoComplete="off" maxLength={limit}
  onPointerDown={e=>e.stopPropagation()} onClick={e=>e.stopPropagation()} onDoubleClick={e=>e.stopPropagation()}
  onKeyDown={e=>{
   e.stopPropagation()
   if(e.nativeEvent.isComposing||e.nativeEvent.keyCode===229)return
   if(e.key!=='Enter'&&e.key!=='Escape')return
   e.preventDefault()
   cancelled.current=e.key==='Escape'
   e.currentTarget.blur()
  }}
  onBlur={e=>{
   const text=e.currentTarget.value.trim()
   finish(cancelled.current||!text||text===target.value?undefined:text)
  }}/>
}
