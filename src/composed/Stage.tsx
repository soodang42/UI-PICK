import {useId, type PointerEvent} from 'react'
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
 const range=!top?ranges?.get(name):undefined
 const min=range?.min??0,max=Number(top??range?.max??100)
 const v=read(name)
 if(!v.trim()||!Number.isFinite(+v))return fallback
 if(lo==null)return limit(+v,-2000,2000)
 if(!hi||![lo,hi,max].every(x=>Number.isFinite(+x))||max<=min)return fallback
 return limit(+lo+(+hi- +lo)*limit((+v-min)/(max-min),0,1),-2000,2000)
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
type Props={ranges:Ranges;stage:Layer;layers:Layer[];read:Read;live:boolean;update:(changes:[string,string][])=>void}
export function Stage({stage,layers,read,live,update,ranges}:Props){
 const uid=useId().replace(/[^A-Za-z0-9]/g,'')
 const opt=(key:string)=>stage.attrs.get(key)
 const name=stage.title||'직접 조작'
 const height=limit(channel(opt('h'),read,240),100,420)
 const field=surface(layers,opt('bg')||'#ffffff',opt('finish'))
 const fields=(opt('fields')||'').split(',').map(x=>x.trim()).filter(Boolean).slice(0,2)
 if(!fields.length&&field&&field.axes.every(k=>ranges.has(k)))fields.push(...field.axes)
 const bounds=(k:string)=>ranges.get(k)??{min:0,max:100,step:1,unit:''}
 const progress=(k:string)=>{
  const {min,max}=bounds(k)
  return limit(((+read(k)||0)-min)/(max-min||1),0,1)
 }
 const enabled=live&&!!fields.length
 const gradient=paint(opt('end'))
 const bg=paint(opt('bg'))||'var(--co-card)'
 const change=(values:number[])=>update(fields.map((k,i)=>{
  const {min,max,step}=bounds(k)
  const v=min+Math.round((max-min)*values[i]/100/step)*step
  return [k,String(+limit(v,min,max).toFixed(4))]
 }))
 function point(e:PointerEvent<SVGSVGElement>){
  if(!enabled||!e.currentTarget.hasPointerCapture(e.pointerId))return
  const rect=e.currentTarget.getBoundingClientRect()
  change([(e.clientX-rect.left)*100/rect.width,(e.clientY-rect.top)*100/rect.height])
 }
 return <svg className="artboard" viewBox={'0 0 320 '+height} style={{aspectRatio:'320 / '+height,background:bg,borderRadius:limit(channel(opt('radius'),read,20),0,72),touchAction:enabled?'none':'auto',cursor:enabled?'crosshair':undefined}}
    aria-label={name} role="group" tabIndex={enabled?0:undefined}
    onPointerDown={e=>{if(enabled){e.currentTarget.setPointerCapture(e.pointerId);point(e)}}}
    onPointerMove={point}
    onKeyDown={e=>{
     if(!enabled||!e.key.startsWith('Arrow'))return
     e.preventDefault()
     const x=progress(fields[0])*100,y=progress(fields[1])*100
     change([x+(e.key==='ArrowRight'?1:e.key==='ArrowLeft'?-1:0),y+(e.key==='ArrowDown'?1:e.key==='ArrowUp'?-1:0)])
    }}>
   <title>{name}</title>
   {gradient&&<>
    <defs><linearGradient id={uid+'sky'} x2=".25" y2="1"><stop stopColor={bg}/><stop offset="1" stopColor={gradient}/></linearGradient></defs>
    <rect width="320" height={height} fill={'url(#'+uid+'sky)'}/>
   </>}
   {field?<Relief s={field} height={height} uid={uid} x={progress(field.axes[0])} y={progress(field.axes[1])}/>:layers.filter(layer=>layer.type==='mark'&&visible(layer,read)).map(layer=>{
    const g=(k:string)=>layer.attrs.get(k)
    const n=(k:string,d=0)=>channel(g(k),read,d,ranges)
    const x=n('x'),y=n('y'),w=Math.abs(n('w',20)),h=Math.abs(n('h',w)),r=Math.abs(n('r',w/2))
    const type=g('shape')||(g('d')?'path':'circle')
    const key=g('key'),target=g('value')??'1'
    const on=key&&read(key)===target
    const fire=()=>{if(live&&key)update([[key,target]])}
    const fill=paint(g('fill'))||paint(g('fg'))||paint(g('bg'))||(type==='path'?'none':'var(--co-accent)')
    const to=paint(g('end'))
    const gradientId=uid+'m'+layer.id
    const count=limit(Math.round(n('repeat',1)),1,36)
    const distance=n('dx'),rise=n('dy'),spin=n('turn'),angle=n('rotate')
    const cx=n('cx',x),cy=n('cy',y)
    const d=g('d')||''
    const shape=type==='path'?(/^M[MLCQZHVS0-9 ,.\-]+$/.test(d)?<path d={d}/>:null):
     type==='rect'?<rect x={x} y={y} width={w} height={h} rx={Math.max(0,n('radius'))}/>:
     type==='ellipse'?<ellipse cx={x} cy={y} rx={w/2} ry={h/2}/>:
     type==='line'?<line x1={x} y1={y} x2={n('xend',x+w)} y2={n('yend',y)}/>:
     type==='text'?<text x={x} y={y} fontSize={limit(n('size',14),9,82)} fontWeight={limit(n('weight',600),300,900)}
        textAnchor={g('align')==='left'?'start':g('align')==='right'?'end':'middle'}>{layer.title}{g('read')?read(g('read')!):''}{g('unit')}</text>:
     <circle cx={x} cy={y} r={r}/>
    const scale=limit(n('scale',1),0,20)
    return <g key={layer.id} role={key?'button':undefined} aria-label={layer.title||key} aria-pressed={key?!!on:undefined}
      tabIndex={key&&live?0:undefined} onPointerDown={key?e=>e.stopPropagation():undefined}
      onClick={key?fire:undefined}
      onKeyDown={key?e=>{if(['Enter',' '].includes(e.key)){e.preventDefault();fire()}}:undefined}
      strokeLinecap="round" strokeLinejoin="round" strokeWidth={limit(n('width',1.5),0,40)}
      stroke={paint(g('stroke'))||(['path','line'].includes(type)&&fill==='none'?'var(--co-accent)':type==='line'?fill:'none')}
      fill={on&&paint(g('active'))|| (to?'url(#'+gradientId+')':fill)}
      opacity={limit(n('opacity',1),0,1)}
      transform={'translate('+n('tx')+' '+n('ty')+') rotate('+angle+' '+cx+' '+cy+') translate('+cx+' '+cy+') scale('+scale+') translate('+(-cx)+' '+(-cy)+')'}>
     {to&&<defs><linearGradient id={gradientId} x2=".45" y2="1"><stop stopColor={fill}/><stop offset="1" stopColor={to}/></linearGradient></defs>}
     {Array.from({length:count},(_,i)=><g key={i} transform={'rotate('+spin*i+' '+cx+' '+cy+') translate('+distance*i+' '+rise*i+')'}>{shape}</g>)}
    </g>
   })}
 </svg>
}
