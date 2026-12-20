import {useId,useLayoutEffect,useRef,type CSSProperties} from 'react'
import type {El} from '../types'
import {drawingOrigin,type Plane} from './CanvasModel'
import {CraftGlyph,iconNames} from './CraftGlyph'
import {contrast} from './generate'
import {litPaint} from './CanvasPaint'
import './Canvas.css'
import {Photo} from './PhotoPlate'

// Each design unit refers to the scroll surface, not the window or phone frame.
export const units=(n:number)=>n/3.6+'cqw'
export function layerStyle(layer:Plane,style:El['style']={},drag?:{x:number;y:number}):CSSProperties{
 const scale=(style.scale??100)/100
 const width=layer.w*(style.width??100)/100*scale
 return {
  position:'absolute',margin:0,translate:'var(--layer-move-x,0px) var(--layer-move-y,0px)',
  top:'calc('+units(layer.y)+' + '+(drag?.y??style.y??0)+'px)',
  left:'calc('+units(layer.x+(layer.w-width)/2)+' + '+(drag?.x??style.x??0)+'px)',
  width:units(width),height:style.boxH||units(layer.h*scale)
 }
}

function Drawing({layer,flat}:{layer:Plane;flat?:boolean}){
 const id=useId().replace(/[^a-z0-9]/gi,'')
 const gradients:Map<string,string>=new Map()
 function paint(color:string){
  if(!color.includes(':'))return color
  if(!gradients.has(color))gradients.set(color,id+'g'+gradients.size)
  return 'url(#'+gradients.get(color)+')'
 }
 const paths=layer.paths.map((s,i)=>{
  const [fill,stroke,width,d]=s.split('|')
  return <path key={i} d={d} fill={paint(flat?fill:litPaint(layer,d,fill,i))} stroke={paint(stroke)} strokeWidth={width}/>
 })
 const origin=drawingOrigin(layer)
 return <svg className="canvas-ink" aria-hidden viewBox={[origin.x,origin.y,layer.w,layer.h].join(' ')} preserveAspectRatio="none" strokeLinecap="round" strokeLinejoin="round">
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
   // Keep labels such as dates on one line when reducing by a few percent
   // is sufficient. Longer copy can use the full height, including line breaks.
   const fits=()=>el.scrollWidth<=el.clientWidth+.5&&el.scrollHeight<=el.clientHeight+.5
   const compact=label.length<=28&&!label.includes('\n')
   el.style.whiteSpace=compact?'nowrap':''
   if(fits())return
   if(compact){
    el.style.fontSize='.87em'
    if(!fits()){el.style.whiteSpace='';el.style.fontSize='';if(fits())return}
   }
   let min=.08,max=1
   for(let i=0;i<6;i++){
    const mid=(min+max)/2
    el.style.fontSize=mid+'em'
    if(!fits())max=mid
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

type Props={el:El;flat?:boolean;layer:Plane;live:boolean;move?:()=>void}
export function CanvasLayer({el,layer,live,move,flat}:Props){
 const {style={},label}=el
 const scale=(style.scale??100)/100
 const align=style.align||({l:'left',c:'center',r:'right'} as const)[layer.align]
 const show=layer.size>0
 const fill=style.bg||(layer.fill==='none'?undefined:layer.fill)
 const gradient=layer.end!=='none'&&layer.end!==fill
 const painted=!!(fill||gradient||layer.stroke!=='none'&&layer.edge)
 const color=style.color||(style.bg?contrast(style.bg,layer.color):'var(--layer-ink,'+layer.color+')')
 const icon=style.icon===''?'':style.icon&&Object.hasOwn(iconNames,style.icon)?style.icon:layer.icon
 const inset=painted&&show?Math.min(15,layer.w*.08,layer.h*.32):0
 const mark=show?Math.min(layer.h*.7,layer.size*1.25,layer.w*.28):Math.min(layer.w,layer.h)*(painted?.56:.94)
 const box:CSSProperties={
  background:gradient?'linear-gradient(150deg,'+(fill||'transparent')+','+layer.end+')':fill||(style.color?'transparent':'var(--layer-plate,transparent)'),
  borderRadius:style.radius==null&&!layer.radius?'var(--layer-round,0px)':units((style.radius??layer.radius)*scale),color,
  boxShadow:style.shadow?'0 5px 14px #09153522':undefined,
  paddingInlineStart:style.pad??'var(--layer-before,'+units(inset)+')',
  paddingInlineEnd:style.pad??'var(--layer-after,'+units(inset)+')',paddingBlockStart:style.pad??'var(--layer-above,0px)',
  paddingBlockEnd:style.pad??'var(--layer-below,0px)',
  textShadow:style.color||style.bg?'none':'var(--layer-halo,none)',
  textAlign:align,justifyContent:!show&&icon?'center':align==='left'?'flex-start':align==='right'?'flex-end':'center',
  fontFamily:style.font,fontWeight:style.weight??layer.weight,fontSize:units((style.size??layer.size)*scale),
  letterSpacing:style.tracking??(layer.size>=32?'-.045em':'-.023em'),
  gap:units(Math.min(9,layer.w*.06,mark*.34))
 }
 const content=<>
   {layer.photo?<Photo id={layer.photo} shade={layer.shade}/>:!!layer.paths.length&&<Drawing layer={layer} flat={flat}/>}
   {icon&&<span style={{width:units(mark*scale),height:units(mark*scale),flex:'none',display:'flex'}}><CraftGlyph fixed name={icon} size="100%"/></span>}
   {show&&<Copy label={label} style={el.style}/>}
   {!!layer.edge&&layer.stroke!=='none'&&<span aria-hidden className="canvas-edge" style={{boxShadow:'inset 0 0 0 '+units(layer.edge)+' '+layer.stroke}}/>}
 </>
 return move?<button type="button" className="canvas-layer" aria-label={label} inert={!live} style={box}
  onClick={e=>{e.stopPropagation();if(live)move()}}>{content}</button>:
  <div className="canvas-layer" style={box} role={show?undefined:'img'} aria-label={show?undefined:label}>{content}</div>
}
