import {useId,useLayoutEffect,useRef,type CSSProperties} from 'react'
import type {El} from '../types'
import type {Plane} from './CanvasModel'
import {CraftGlyph,iconNames} from './CraftGlyph'
import {contrast} from './generate'
import './Canvas.css'

// Each design unit refers to the scroll surface, not the window or phone frame.
export const units=(n:number)=>n/3.6+'cqw'
export function layerStyle(layer:Plane,style:El['style']={},drag?:{x:number;y:number}):CSSProperties{
 const scale=(style.scale??100)/100
 const width=layer.w*(style.width??100)/100*scale
 return {
  position:'absolute',margin:0,
  top:'calc('+units(layer.y)+' + '+(drag?.y??style.y??0)+'px)',
  left:'calc('+units(layer.x+(layer.w-width)/2)+' + '+(drag?.x??style.x??0)+'px)',
  width:units(width),height:style.boxH??units(layer.h*scale)
 }
}

function Drawing({layer}:{layer:Plane}){
 const id=useId().replace(/[^a-z0-9]/gi,'')
 const gradients:Map<string,string>=new Map()
 function paint(color:string){
  if(!color.includes(':'))return color
  if(!gradients.has(color))gradients.set(color,id+'g'+gradients.size)
  return 'url(#'+gradients.get(color)+')'
 }
 const paths=layer.paths.map((s,i)=>{
  const [fill,stroke,width,d]=s.split('|')
  return <path key={i} d={d} fill={paint(fill)} stroke={paint(stroke)} strokeWidth={width}/>
 })
 return <svg className="canvas-ink" aria-hidden viewBox={'0 0 '+layer.w+' '+layer.h} preserveAspectRatio="none" strokeLinecap="round" strokeLinejoin="round">
  {!!gradients.size&&<defs>{Array.from(gradients,([pair,key])=>{
   const [a,b]=pair.split(':')
   return <linearGradient key={key} id={key} x1="0" y1="0" x2=".48" y2="1"><stop stopColor={a}/><stop offset="1" stopColor={b}/></linearGradient>
  })}</defs>}
  {paths}
 </svg>
}

// Fit after the actual typeface loads and after a manual resize. The natural
// font size is restored when width increases. Never crop a linked label.
function Copy({label,style}:{label:string;style:El['style']}){
 const copy=useRef<HTMLSpanElement>(null)
 useLayoutEffect(()=>{
  const el=copy.current!,box=el.parentElement!
  const fit=()=>{
   if(!el.clientWidth||!el.clientHeight)return
   el.style.fontSize=''
   if(el.scrollWidth<=el.clientWidth+1&&el.scrollHeight<=el.clientHeight+1)return
   let min=.08,max=1
   for(let i=0;i<6;i++){
    const mid=(min+max)/2
    el.style.fontSize=mid+'em'
    if(el.scrollWidth>el.clientWidth+1||el.scrollHeight>el.clientHeight+1)max=mid
    else min=mid
   }
   el.style.fontSize=min+'em'
  }
  const observer=new ResizeObserver(fit)
  observer.observe(box)
  document.fonts?.addEventListener('loadingdone',fit)
  fit()
  return ()=>{observer.disconnect();document.fonts?.removeEventListener('loadingdone',fit)}
 },[label,style])
 return <span ref={copy} className="canvas-copy">{label}</span>
}

type Props={el:El;layer:Plane;live:boolean;move?:()=>void}
export function CanvasLayer({el,layer,live,move}:Props){
 const {style={},label}=el
 const scale=(style.scale??100)/100
 const align=style.align||({l:'left',c:'center',r:'right'} as const)[layer.align]
 const show=layer.size>0
 const fill=style.bg||(layer.fill==='none'?undefined:layer.fill)
 const gradient=!style.bg&&layer.end!=='none'&&layer.end!==fill
 const painted=!!(fill||gradient||layer.stroke!=='none'&&layer.edge)
 const color=style.color||(fill&&!gradient&&!layer.paths.length?contrast(fill,layer.color):layer.color)
 const icon=style.icon&&Object.hasOwn(iconNames,style.icon)?style.icon:layer.icon
 const inset=painted&&show?Math.min(15,layer.w*.08,layer.h*.32):0
 const mark=show?Math.min(layer.h*.7,layer.size*1.25,layer.w*.28):Math.min(layer.w,layer.h)*(painted?.56:.94)
 const box:CSSProperties={
  background:gradient?'linear-gradient(150deg,'+(fill||'transparent')+','+layer.end+')':fill||'transparent',
  borderRadius:style.radius??units(layer.radius*scale),color,
  boxShadow:style.shadow?'0 5px 14px #09153522':undefined,
  padding:style.pad??('0 '+units(inset)),
  textAlign:align,justifyContent:align==='left'?'flex-start':align==='right'?'flex-end':'center',
  fontFamily:style.font,fontWeight:style.weight??layer.weight,fontSize:style.size!=null?style.size*scale:units(layer.size*scale),
  letterSpacing:style.tracking??(layer.size>=32?'-.045em':'-.023em'),
  gap:units(Math.min(9,layer.w*.06,mark*.34))
 }
 const content=<>
   {!!layer.paths.length&&<Drawing layer={layer}/>}
   {icon&&<span style={{width:units(mark*scale),height:units(mark*scale),flex:'none',display:'flex'}}><CraftGlyph fixed name={icon} size="100%"/></span>}
   {show&&<Copy label={label} style={el.style}/>}
   {!!layer.edge&&layer.stroke!=='none'&&<span aria-hidden className="canvas-edge" style={{boxShadow:'inset 0 0 0 '+units(layer.edge)+' '+layer.stroke}}/>}
 </>
 return move?<button type="button" className="canvas-layer" aria-label={label} inert={!live} style={box}
  onClick={e=>{e.stopPropagation();if(live)move()}}>{content}</button>:
  <div className="canvas-layer" style={box} role={show?undefined:'img'} aria-label={show?undefined:label}>{content}</div>
}
