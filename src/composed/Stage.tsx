import {useId, type CSSProperties, type PointerEvent} from 'react'
import './stage.css'
import {Relief,surface} from './Relief'
type Range={min:number;max:number;step:number;unit:string}
type Ranges=Map<string,Range>

type Layer={title:string;type:string;attrs:Map<string,string>;id:number}
type Read=(key:string)=>string
const limit=(x:number,a:number,b:number)=>Math.max(a,Math.min(b,x))
const paint=(s?:string)=>s&&/^(?:#[a-fA-F0-9]{6}|none)$/.test(s)?s:undefined

// A channel can be a constant or a named input mapped onto an output interval.
export function channel(raw:string|undefined,read:Read,fallback=0,ranges?:Ranges){
 if(!raw)return fallback
 if(Number.isFinite(+raw))return limit(+raw,-2000,2000)
 const [name,lo,hi,top]=raw.split(':')
 const range=ranges?.get(name)
 // A model may describe the final input bound as the span or the upper endpoint.
 // Both refer to the actual control interval, including any negative minimum.
 const declared=range&&(!top||+top===range.max||Math.abs(+top-(range.max-range.min))<1e-9)
 const min=declared?range.min:0,max=declared?range.max:Number(top??100)
 const v=read(name)
 if(!v.trim()||!Number.isFinite(+v))return fallback
 if(lo==null)return limit(+v,-2000,2000)
 if(!hi||![lo,hi,max].every(x=>Number.isFinite(+x))||max<=min)return fallback
 return limit(+lo+(+hi- +lo)*limit((+v-min)/(max-min),0,1),-2000,2000)
}
// Stage-only fields have no slider metadata. Infer a scale only when all the
// explicit intervals for that field agree. Other fields stay on the 0–100 pad.
function domains(fields:string[],nodes:Layer[],ranges:Ranges){
 const result=new Map(ranges)
 for(const key of fields){
  if(ranges.has(key))continue
  const maxima=new Set<number>()
  for(const node of nodes)for(const value of node.attrs.values()){
   const [name,lo,hi,top,...rest]=value.split(':')
   if(name!==key||!top||rest.length||![lo,hi,top].every(x=>x.trim()&&Number.isFinite(+x)))continue
   if(+top>=.001&&+top<=1e6)maxima.add(+top)
  }
  if(maxima.size!==1)continue
  const [max]=maxima
  result.set(key,{min:0,max,step:Math.min(1,Math.max(.0001,max/100)),unit:''})
 }
 return result
}
function visible(layer:Layer,read:Read){
 for(const op of ['when','above','below']){
  const rule=layer.attrs.get(op)
  if(!rule)continue
  const [key,value]=rule.split(':')
  const v=read(key)
  if(op==='when'?v!==value:!v.trim()||!(op==='above'?+v>+value:+v<+value))return false
 }
 return true
}
type Numeric=(key:string,fallback?:number)=>number

// The same validated absolute-coordinate data can draw a contour or carry a mark.
// Never interpolate untrusted strings into paint URLs, filters or transform styles.
function curve(data?:string){
 if(!data||data.length>600||!/^M[MLCQZHVS0-9 ,.\-]+$/.test(data))return
 const groups=data.match(/[MLCQZHVS][^MLCQZHVS]*/g)
 const arity:Record<string,number>={M:2,L:2,C:6,Q:4,Z:0,H:1,V:1,S:4}
 const normalized:string[]=[]
 for(const group of groups??[]){
  const body=group.slice(1).trim(),size=arity[group[0]]
  const values=body.match(/-?(?:\d+\.?\d*|\.\d+)/g)??[]
  if(body.replace(/-?(?:\d+\.?\d*|\.\d+)|[ ,]/g,'')||values.some(v=>Math.abs(+v)>2000))return
  if(size===0?values.length:!values.length||values.length%size)return
  normalized.push(group[0]+values.map(Number).join(' '))
 }
 return normalized.join(' ')
}
type Axis={x1:number;y1:number;x2:number;y2:number}
function light(id:string,from:string,to:string,read:Numeric,sky=false,axis?:Axis){
 const clear=to==='none'
 const colors=<>
  <stop stopColor={from==='none'?to:from} stopOpacity={from==='none'?0:1}/>
  <stop offset="1" stopColor={clear?from:to} stopOpacity={clear?0:1}/>
 </>
 if(read('radial')>0){
  const x=limit(read('fx',50),0,100)/100,y=limit(read('fy',50),0,100)/100
  const r=limit(read('reach',clear?50:72),5,160)/100
  if(axis){
   const dx=axis.x2-axis.x1,dy=axis.y2-axis.y1
   return <radialGradient id={id} gradientUnits="userSpaceOnUse" cx={axis.x1+dx*x} cy={axis.y1+dy*y} r={Math.max(1,Math.hypot(dx,dy)*r)}>{colors}</radialGradient>
  }
  return <radialGradient id={id} cx={x} cy={y} r={r}>{colors}</radialGradient>
 }
 // A horizontal or vertical stroke has a zero-area object bounding box.
 if(axis)return <linearGradient id={id} gradientUnits="userSpaceOnUse" {...axis}>{colors}</linearGradient>
 return <linearGradient id={id} x2={sky?'.25':'.45'} y2="1">{colors}</linearGradient>
}
function motion(seconds:number):CSSProperties{
 return {animationDuration:limit(Math.abs(seconds),1.5,240)+'s',animationDirection:seconds<0?'reverse':'normal'}
}

type Props={ranges:Ranges;stage:Layer;layers:Layer[];read:Read;live:boolean;update:(changes:[string,string][])=>void}
export function Stage({stage,layers,read:source,live,update,ranges:controls}:Props){
 const uid=useId().replace(/[^A-Za-z0-9]/g,'')
 const opt=(key:string)=>stage.attrs.get(key)
 const name=stage.title||'직접 조작'
 const field=surface(layers,opt('bg')||'#ffffff',opt('finish'))
 const fields=(opt('fields')||'').split(',').map(x=>x.trim()).filter(Boolean).slice(0,2)
 if(!fields.length&&field&&field.axes.every(k=>controls.has(k)))fields.push(...field.axes)
 const ranges=domains(fields,[stage,...layers],controls)
 const read:Read=key=>{
  const raw=source(key)
  const inferred=!controls.has(key)&&ranges.get(key)
  // FreeLayout seeds anonymous pads at 50. Normalize that midpoint on 0–1 pads.
  if(inferred&&(!raw.trim()||raw==='50'&&inferred.max<50))return String(inferred.max/2)
  return raw
 }
 const value:Numeric=(k,fallback=0)=>channel(opt(k),read,fallback,ranges)
 const height=limit(value('h',240),100,420)
 const bounds=(k:string)=>ranges.get(k)??{min:0,max:100,step:1,unit:''}
 const progress=(k:string)=>{
  const {min,max}=bounds(k)
  return limit(((+read(k)||0)-min)/(max-min||1),0,1)
 }
 const enabled=live&&!!fields.length
 const gradient=paint(opt('end'))
 const marks=field?[]:layers.filter(layer=>layer.type==='mark'&&visible(layer,read))
 const actionable=marks.some(l=>l.attrs.get('key'))
 // Filter at scene resolution, once for a repeated group, never per instance.
 let lights=0
 const bg=paint(opt('bg'))||'var(--co-card)'
 const change=(values:number[])=>update(fields.map((k,i)=>{
  const {min,max,step}=bounds(k)
  const v=min+Math.round((max-min)*values[i]/100/step)*step
  return [k,String(+limit(v,min,max).toFixed(4))]
 }))
 function point(e:PointerEvent<SVGSVGElement>){
  if(!enabled||!e.currentTarget.hasPointerCapture(e.pointerId))return
  const rect=e.currentTarget.getBoundingClientRect()
  if(!rect.width||!rect.height)return
  change([(e.clientX-rect.left)*100/rect.width,(e.clientY-rect.top)*100/rect.height])
 }
 return <svg className="artboard" viewBox={'0 0 320 '+height} style={{aspectRatio:'320 / '+height,background:bg,borderRadius:limit(value('radius',20),0,72),touchAction:enabled?'none':'auto',cursor:enabled?'crosshair':undefined}}
    aria-label={name} role={enabled||live&&actionable?'group':'img'} tabIndex={enabled?0:undefined}
    aria-describedby={enabled?uid+'help':undefined}
    onPointerDown={e=>{if(enabled&&e.isPrimary&&e.button===0){e.currentTarget.setPointerCapture(e.pointerId);point(e)}}}
    onPointerMove={point}
    onKeyDown={e=>{
     if(!enabled||e.target!==e.currentTarget||!e.key.startsWith('Arrow'))return
     e.preventDefault()
     const axis=fields.length>1&&['ArrowDown','ArrowUp'].includes(e.key)?1:0
     const key=fields[axis],{min,max,step}=bounds(key)
     const increment=Math.max(step,Math.round((max-min)/100/step)*step)
     const delta=['ArrowDown','ArrowRight'].includes(e.key)?increment:-increment
     update([[key,String(+limit((+read(key)||0)+delta,min,max).toFixed(4))]])
    }}>
   <title>{name}</title>
   {enabled&&<desc id={uid+'help'}>드래그하거나 방향키로 조절하세요. {fields.map((key,i)=>(i?'세로 ':'가로 ')+read(key)+bounds(key).unit).join(', ')}</desc>}
   {gradient&&<>
    <defs>{light(uid+'sky',bg,gradient,value,true)}</defs>
    <rect width="320" height={height} fill={'url(#'+uid+'sky)'}/>
   </>}
   {field?<Relief s={field} height={height} uid={uid} x={progress(field.axes[0])} y={progress(field.axes[1])}/>:marks.map(layer=>{
    const g=(k:string)=>layer.attrs.get(k)
    const n=(k:string,d=0)=>channel(g(k),read,d,ranges)
    const x=n('x'),y=n('y'),w=Math.abs(n('w',20)),h=Math.abs(n('h',w)),r=Math.abs(n('r',w/2))
    const type=g('shape')||(g('d')?'path':'circle')
    const key=g('key'),target=g('value')??'1'
    const on=key&&read(key)===target
    const fire=()=>{if(live&&key)update([[key,target]])}
    const pigmentFor=(prop:string)=>{
     const v=g(prop)
     if(v&&/^[a-zA-Z]\w*(?::[-.\d]+){0,3}$/.test(v)&&v!=='none')return paint(read(v.split(':')[0]))
     return paint(v)
    }
    const fill=pigmentFor('fill')||paint(g('fg'))||paint(g('bg'))||(type==='path'?'none':'var(--co-accent)')
    const to=pigmentFor('end')
    const gradientId=uid+'m'+layer.id
    const count=limit(Math.round(n('repeat',1)),1,36)
    const distance=n('dx'),rise=n('dy'),spin=n('turn'),angle=n('rotate')
    const cx=n('cx',x),cy=n('cy',y)
    const d=curve(g('d')),track=curve(g('track'))
    const trace=live?limit(n('trace'),0,30):0
    const reveal=limit(n('reveal',100),0,100)
    const line=reveal<100||trace?{
     pathLength:100,strokeDasharray:'100 100',strokeDashoffset:100-reveal,
     className:trace?'art-trace':undefined,
     style:trace?{animationDuration:Math.max(.25,trace)+'s'}:undefined,
     strokeOpacity:reveal===0?0:undefined
    }:undefined
    const axis=type==='line'?{x1:x,y1:y,x2:n('xend',x+w),y2:n('yend',y)}:undefined
    const shape=type==='path'?(d?<path d={d} {...line}/>:null):
     type==='rect'?<rect x={x} y={y} width={w} height={h} rx={Math.max(0,n('radius'))} {...line}/>:
     type==='ellipse'?<ellipse cx={x} cy={y} rx={w/2} ry={h/2} {...line}/>:
     axis?<line {...axis} {...line}/>:
     type==='text'?<text x={x} y={y} fontSize={limit(n('size',14),9,82)} fontWeight={limit(n('weight',600),300,900)}
        textAnchor={g('align')==='left'?'start':g('align')==='right'?'end':'middle'}>{layer.title||g('text')}{g('read')?read(g('read')!):''}{g('unit')}</text>:
     <circle cx={x} cy={y} r={r} {...line}/>
    if(!shape)return null
    const scale=limit(n('scale',1),0,20)
    const blend=g('blend')
    const mixBlendMode=blend==='multiply'||blend==='screen'||blend==='overlay'?blend:undefined
    const glow=lights<6?limit(n('glow'),0,14):0
    if(glow)lights++
    const orbit=live?n('spin'):0,travel=live?n('travel'):0
    const stroke=pigmentFor('stroke')||(['path','line'].includes(type)&&fill==='none'?'var(--co-accent)':type==='line'?fill:'none')
    const outline=fill==='none'||type==='line'
    const lightingAxis=type==='path'&&outline?{x1:0,y1:0,x2:320,y2:height}:axis
    const active=on&&paint(g('active'))
    const pigment=active||(to?'url(#'+gradientId+')':undefined)
    let copies=<g transform={'translate('+n('tx')+' '+n('ty')+') rotate('+angle+' '+cx+' '+cy+') translate('+cx+' '+cy+') scale('+scale+') translate('+(-cx)+' '+(-cy)+')'}>
     {Array.from({length:count},(_,i)=><g key={i} transform={'rotate('+spin*i+' '+cx+' '+cy+') translate('+distance*i+' '+rise*i+')'}>{shape}</g>)}
    </g>
    if(orbit)copies=<g className="art-orbit" style={{...motion(orbit),transformOrigin:cx+'px '+cy+'px'}}>{copies}</g>
    if(track)copies=<g className={travel?'art-travel':undefined} style={{
     offsetPath:'path("'+track+'")',offsetRotate:'0deg',offsetAnchor:'0px 0px',
     offsetDistance:limit(n('at'),0,100)+'%',...(travel?motion(travel):{})
    }}>{copies}</g>
    return <g key={layer.id} role={key&&live?'button':undefined} aria-label={layer.title||key} aria-pressed={key&&live?!!on:undefined}
      tabIndex={key&&live?0:undefined} pointerEvents={key&&live?'visiblePainted':'none'} onPointerDown={key?e=>e.stopPropagation():undefined}
      onClick={key?fire:undefined}
      onKeyDown={key?e=>{if(['Enter',' '].includes(e.key)){e.preventDefault();fire()}}:undefined}
      strokeLinecap="round" strokeLinejoin="round" strokeWidth={limit(n('width',1.5),0,40)}
      stroke={outline&&pigment||stroke} fill={outline?'none':pigment||fill}
      opacity={limit(n('opacity',1),0,1)} style={mixBlendMode?{mixBlendMode}:undefined}>
     {(to||!!glow)&&<defs>
      {to&&light(gradientId,outline?stroke:fill,to,n,false,lightingAxis)}
      {!!glow&&<filter id={gradientId+'halo'} filterUnits="userSpaceOnUse" colorInterpolationFilters="sRGB" x="-42" y="-42" width="404" height={height+84}>
       <feGaussianBlur in="SourceGraphic" stdDeviation={glow} result="haze"/>
       <feMerge><feMergeNode in="haze"/><feMergeNode in="haze"/><feMergeNode in="SourceGraphic"/></feMerge>
      </filter>}
     </defs>}
     {glow?<g filter={'url(#'+gradientId+'halo)'}>{copies}</g>:copies}
    </g>
   })}
 </svg>
}
