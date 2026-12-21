import {useId,useLayoutEffect,useRef,type CSSProperties} from 'react'
import type {El} from '../types'
import {drawingOrigin,paintOrder,type Plane} from './CanvasModel'
import {CraftGlyph,iconNames} from './CraftGlyph'
import {contrast} from './generate'
import {litPaint,materialResponse,fibers} from './CanvasPaint'
import './Canvas.css'
import {Photo} from './PhotoPlate'
import {artId} from './ProjectArt'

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

function Drawing({layer,flat,focus}:{layer:Plane;flat?:boolean;focus?:boolean}){
 const id=useId().replace(/[^a-z0-9]/gi,'')
 const gradients:Map<string,string>=new Map()
 function paint(color:string){
  if(!color.includes(':'))return color
  if(!gradients.has(color))gradients.set(color,id+'g'+gradients.size)
  return 'url(#'+gradients.get(color)+')'
 }
 let material=0,shadow=false
 const paths=paintOrder(layer.paths,layer.w,layer.h,drawingOrigin(layer)).map((s,i)=>{
  const [fill,stroke,width,d]=s.split('|')
  const response=flat||material>=8?undefined:materialResponse(layer,d,fill,i)
  const base=paint(litPaint(layer,fill,response))
  if(!response)return <path key={i} d={d} fill={base} stroke={paint(stroke)} strokeWidth={width}/>
  const {rank,rim,curved,area}=response
  const contour=id+'c'+i
  // One shadow per illustration. Highlights and the reflected edge follow
  // the exact silhouette, leaving the original outline on top of all paint.
  const cast=!shadow&&area>.19&&area<.82&&curved
  if(cast)shadow=true
  material++
  return <g key={i} data-material="">
   <defs><path id={contour} d={d}/><clipPath id={contour+'clip'}><use href={'#'+contour}/></clipPath></defs>
   {cast&&<use href={'#'+contour} fill="#061320" opacity=".2" filter={'url(#'+id+'soft)'}/>}
   <use href={'#'+contour} fill={base}/>
   <use href={'#'+contour} fill={'url(#'+id+'light)'} opacity={rank*(curved?1:.74)}/>
   <use href={'#'+contour} fill={'url(#'+id+'grain)'} opacity={rank*.145}/>
   <use href={'#'+contour} clipPath={'url(#'+contour+'clip)'} fill="none"
    stroke={'url(#'+id+'rim)'} strokeWidth={rim} opacity={rank}/>
   {stroke!=='none'&&<use href={'#'+contour} fill="none" stroke={paint(stroke)} strokeWidth={width}/>}
  </g>
 })
 const origin=drawingOrigin(layer)
 return <svg className="canvas-ink" aria-hidden viewBox={[origin.x,origin.y,layer.w,layer.h].join(' ')} preserveAspectRatio="none" strokeLinecap="round" strokeLinejoin="round">
  {material>0&&<defs>
   <radialGradient id={id+'light'} cx=".27" cy=".17" r=".94">
    <stop stopColor="white" stopOpacity=".5"/>
    <stop offset=".47" stopColor="white" stopOpacity="0"/>
    <stop offset=".81" stopColor="#031121" stopOpacity=".32"/>
    <stop offset="1" stopColor="white" stopOpacity=".11"/>
   </radialGradient>
   <linearGradient id={id+'rim'} x2=".38" y2="1">
    <stop stopColor="white" stopOpacity=".9"/>
    <stop offset=".48" stopColor="white" stopOpacity=".04"/>
    <stop offset=".86" stopColor="#071529" stopOpacity=".46"/>
    <stop offset="1" stopColor="white" stopOpacity=".55"/>
   </linearGradient>
   <pattern id={id+'grain'} patternUnits="userSpaceOnUse" width="31" height="31">
    <path d={fibers[0]} stroke="white" strokeWidth=".85"/>
    <path d={fibers[1]} stroke="#051426" strokeWidth=".75"/>
   </pattern>
   {shadow&&<filter id={id+'soft'} x="-30%" y="-30%" width="160%" height="170%">
    <feOffset dx="1.5" dy="4"/><feGaussianBlur stdDeviation="3.2"/>
   </filter>}
  </defs>}
  {!!gradients.size&&<defs>{Array.from(gradients,([pair,key])=>{
   const [a,b]=pair.split(':')
   return <linearGradient key={key} id={key} x1="0" y1="0" x2=".48" y2="1"><stop stopColor={a}/><stop offset="1" stopColor={b}/></linearGradient>
  })}</defs>}
  {focus&&layer.paths.map((line,i)=>{
   const [,,width,d]=line.split('|')
   return <path key={'under'+i} data-keyline="" d={d} fill="none" stroke="#071420b3" strokeWidth={+width+2}/>
  })}
  {paths}
 </svg>
}

// Fit after the actual typeface loads and after a manual resize. The natural
// font size is restored when width increases. Never crop a linked label.
function Copy({label,style,shield}:{label:string;style:El['style'];shield?:string}){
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
 return <span ref={copy} className="canvas-copy" style={shield?{
  color:shield,background:'#05101c99',borderRadius:'9px',boxShadow:'0 0 0 5px #05101c99'
 }:undefined}>{label}</span>
}

// Clamp luminance, not individual channels. Under near-white ink (>=248),
// 0.16 leaves a small margin above 4.5:1; 0.26 above 3:1 for large type.
// Black mask opacity is max(0,1-limit/Y) in 0.02 linear-light increments.
const [smallTone,largeTone]=[8,13].map(k=>Array.from({length:51},(_,i)=>
 i<=k?0:(1-k/i).toFixed(5)).join(' '))

// Limit only highlights directly behind a small photo annotation.
// Preserve the native fitted text box and the darker part of the image.
// This operates on the final backdrop, including the existing photo mask.
function Annotation({label}:{label:string}){
 const id='annotation'+useId().replace(/[^a-z0-9]/gi,'')
 const tone=useRef<HTMLSpanElement>(null)
 const table=useRef<SVGFEFuncAElement>(null)
 useLayoutEffect(()=>{
  const node=tone.current,curve=table.current,copy=node?.nextElementSibling
  if(!node||!curve||!copy)return
  const update=()=>{
   // Recheck fitted type. Existing contrast rules can select dark ink.
   const css=getComputedStyle(copy),px=parseFloat(css.fontSize)
   const color=css.color.match(/^rgb\((\d+),\s*(\d+),\s*(\d+)\)$/)
   node.hidden=!color||color.slice(1).some(c=>+c<248)
   const large=px>=24||px>=18.67&&Number(css.fontWeight)>=700
   const values=large?largeTone:smallTone
   if(curve.getAttribute('tableValues')!==values)curve.setAttribute('tableValues',values)
  }
  const observer=new ResizeObserver(update)
  observer.observe(copy)
  document.fonts?.addEventListener('loadingdone',update)
  update()
  return ()=>{observer.disconnect();document.fonts?.removeEventListener('loadingdone',update)}
 })
 return <span style={{position:'relative',isolation:'isolate',minWidth:0,height:'100%'}}>
  <svg aria-hidden width="0" height="0" style={{position:'absolute',pointerEvents:'none'}}>
   <defs><filter id={id} colorInterpolationFilters="linearRGB">
    <feColorMatrix type="luminanceToAlpha"/>
    <feComponentTransfer><feFuncA type="table" ref={table} tableValues={smallTone}/></feComponentTransfer>
    <feComposite operator="over" in2="SourceGraphic"/>
   </filter></defs>
  </svg>
  <span aria-hidden ref={tone} style={{position:'absolute',pointerEvents:'none',inset:'0 -7px',
   zIndex:-1,backdropFilter:'url(#'+id+')',maskComposite:'intersect',
   maskImage:'linear-gradient(to right, transparent, black 7px, black calc(100% - 7px), transparent), linear-gradient(transparent, black 3px, black calc(100% - 3px), transparent)'}}/>
  <Copy label={label} style={undefined}/>
 </span>
}

type Props={el:El;flat?:boolean;layer:Plane;live:boolean;move?:()=>void;guard?:'focus'|'caption'|'annotation'}
export function CanvasLayer({el,layer,live,move,flat,guard}:Props){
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
   {layer.photo&&(!artId(layer.photo)||layer.artwork)?
    <Photo id={layer.photo} shade={layer.shade} artwork={layer.artwork}/>:!!layer.paths.length&&<Drawing layer={layer} flat={flat} focus={guard==='focus'}/>}
   {icon&&<span style={{width:units(mark*scale),height:units(mark*scale),flex:'none',display:'flex'}}><CraftGlyph fixed name={icon} size="100%"/></span>}
   {show&&(guard==='annotation'?<Annotation label={label}/>:
    <Copy label={label} style={el.style} shield={guard==='caption'?layer.color:undefined}/>)}
   {!!layer.edge&&layer.stroke!=='none'&&<span aria-hidden className="canvas-edge" style={{boxShadow:'inset 0 0 0 '+units(layer.edge)+' '+layer.stroke}}/>}
 </>
 return move?<button type="button" className="canvas-layer" aria-label={label} inert={!live} style={box}
  onClick={e=>{e.stopPropagation();if(live)move()}}>{content}</button>:
  <div className="canvas-layer" style={box} role={show?undefined:'img'} aria-label={show?undefined:label}>{content}</div>
}
