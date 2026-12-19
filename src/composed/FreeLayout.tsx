import {useId,useMemo,useState,useSyncExternalStore,type PointerEvent,type CSSProperties,type ReactNode} from 'react'
import {Check,Plus,Minus,Bookmark,Heart,Star,Moon,Sun,Leaf,Book,Calendar,Clock,Home,Video,MessageCircle,MapPin,Box,Scan,Bell,ChartLine,Shield,Music,Zap,RotateCcw,ArrowRight} from 'lucide-react'
import {CraftGlyph} from './CraftGlyph'
import {contrast} from './generate'
import './free.css'
import './instruments.css'
import './actions.css'
import {LayoutLog,calculate,series,type Entry} from './LayoutLog'
import {FormField,isRating} from './FormField'
import {recordBindings,localDate} from './recordBindings'
import './records.css'
import {Photo} from './Photo'
import type {Frame} from './schema'
import {arrange} from './arrange'
import {Stage} from './Stage'
import {surface,Relief} from './Relief'
import './free-controls.css'

// Only explicit React controls and bounded style properties. No provider markup or JS.
type Node={type:string;title:string;attrs:Map<string,string>;children:Node[];id:number}
export function tree(items:string[]){
 const root:Node={type:'col',title:'',attrs:new Map(),children:[],id:-1}
 const stack=[root]
 items.forEach((line,id)=>{
  const [depth,type,title,props]=line.split('|')
  const attrs=new Map(Array.from(props.matchAll(/(?:^|\s)([a-z]+)=(.*?)(?=\s+[a-z]+=|$)/g),m=>[m[1],m[2].trim()] as [string,string]))
  const node:Node={type,title,attrs,children:[],id}
  stack.length=Math.min(stack.length,+depth+1)
  stack[stack.length-1].children.push(node)
  if(['col','row','grid','stage'].includes(type))stack.push(node)
 })
 return root.children
}
const icons=new Map(Object.entries({heart:Heart,star:Star,moon:Moon,sun:Sun,leaf:Leaf,book:Book,calendar:Calendar,clock:Clock,home:Home,video:Video,chat:MessageCircle,location:MapPin,box:Box,scan:Scan,bell:Bell,chart:ChartLine,shield:Shield,music:Music,bolt:Zap}))
function savedSurface(nodes:Node[]):{field:NonNullable<ReturnType<typeof surface>>;height:number}|undefined{
 for(const node of nodes){
  if(node.type==='stage'){
   const field=surface(node.children,node.attrs.get('bg')||'#ffffff',node.attrs.get('finish'))
   if(field)return {field,height:clamp(node.attrs.get('h'),100,420,240)}
  }else{
   const child=savedSurface(node.children)
   if(child)return child
  }
 }
}
type Data={values:Map<string,string>;logs:Map<string,Entry[]>;loaded?:Map<string,Entry>;comparison?:Map<string,Entry[]>}
function Plot({values}:{values:number[]}){
 const uid=useId()
 const low=Math.min(...values),span=Math.max(...values)-low
 const points=values.map((v,i)=>[6+268*i/Math.max(1,values.length-1),span?70-62*(v-low)/span:39])
 return <svg viewBox="0 0 280 80" role="img" aria-label={values.join(', ')} style={{width:'100%',color:'var(--co-accent)'}}>
  <defs><linearGradient id={uid} x2="0" y2="1"><stop stopColor="currentColor" stopOpacity=".32"/><stop offset="1" stopColor="currentColor" stopOpacity="0"/></linearGradient></defs>
  {[10,40,70].map(y=><path key={y} d={'M0 '+y+'h280'} stroke="currentColor" strokeDasharray="3 4" opacity=".2"/>)}
  <polygon points={'6,80 '+points.join(' ')+' 274,80'} fill={'url(#'+uid+')'}/>
  <polyline points={points.join(' ')} stroke="currentColor" strokeWidth="3" strokeLinejoin="round" fill="none"/>
  {points.map(([x,y],i)=><circle key={i} cx={x} cy={y} r="4" stroke="currentColor" strokeWidth="2" fill="var(--co-card)"><title>{values[i]}</title></circle>)}
 </svg>
}
const empty:Data={values:new Map(),logs:new Map()}
const sessions=new Map<string,Data>()
const listeners=new Set<()=>void>()
function subscribe(cb:()=>void){listeners.add(cb);return ()=>{listeners.delete(cb)}}
export function useLastSaved(session:string,live:boolean){
 const data=useSyncExternalStore(subscribe,()=>live?sessions.get(session):undefined)
 return data?.logs.values().next().value?.[0]?.text
}
export function useMotionValue(session:string,key:string,live:boolean){
 return useSyncExternalStore(subscribe,()=>live?sessions.get(session)?.values.get(key):undefined)
}
function write(id:string,data:Data){
 sessions.delete(id);sessions.set(id,data)
 if(sessions.size>64)sessions.delete(sessions.keys().next().value!)
 listeners.forEach(f=>f())
}
const clamp=(v:string|undefined,min:number,max:number,fallback:number)=>v&&Number.isFinite(+v)?Math.min(max,Math.max(min,+v)):fallback
const color=(v?:string)=>v&&/^#[0-9a-f]{6}$/i.test(v)?v:undefined
const number=(x:string)=>Number.isFinite(+x)?+x:0
type Props={frame?:Frame;navigate?:(name:string)=>void;library?:string[];items:string[];label:string;live:boolean;session:string}
export function FreeLayout({frame,library,items,label,live,session,navigate}:Props){
 const nodes=useMemo(()=>arrange(tree(items),frame),[items,frame])
 const shared=useMemo(()=>library?tree(library):[],[library])
 const bindings=useMemo(()=>recordBindings(shared,nodes),[shared,nodes])
 const thumbnail=useMemo(()=>savedSurface(nodes),[nodes])
 const thumbId=useId().replace(/[^a-z0-9]/gi,'')
 const art=nodes.some(function has(n):boolean{return n.type==='stage'||n.children.some(has)})
 const compact=(nodes:Node[])=>nodes.some(n=>n.type==='range'&&nodes.some(r=>r.type==='read'&&r.attrs.get('key')===n.attrs.get('key')))
 const data=useSyncExternalStore(subscribe,()=>live?sessions.get(session)||empty:empty)
 const [error,report]=useState('')
 const [saved,notice]=useState('')
 const ranges=new Map<string,{min:number;max:number;step:number;unit:string}>()
 const derived=new Map<string,Node>()
 const defaults=new Map<string,string>(),titles=new Map<string,string>()
 const units=new Map<string,string>(),collections=new Set<string>(),controls=new Set<string>()
 const gates=new Map<string,Node[][]>()
 const scenes:Node[]=[]
 const fieldsOf=(n:Node)=>(n.attrs.get('fields')||'').split(',').map(s=>s.trim()).filter(Boolean)
 function index(n:Node,parents:Node[]=[]){
  const path=['when','above','below'].some(a=>n.attrs.has(a))?[...parents,n]:parents
  const k=n.attrs.get('key')
  if(k&&(n.type==='save'||n.type==='log'))collections.add(k)
  if(k&&n.attrs.get('unit')&&!units.has(k))units.set(k,n.attrs.get('unit')!)
  if(k&&['derive','input','step','range','pick','check','switch','date','time'].includes(n.type)){
   if(!gates.has(k))gates.set(k,[])
   gates.get(k)!.push(path)
  }
  if(k&&(n.type==='range'||n.type==='step'||n.type==='input'&&n.attrs.has('min')&&n.attrs.has('max'))){
   const min=clamp(n.attrs.get('min'),-1e6,1e6,0)
   ranges.set(k,{min,max:Math.max(min,clamp(n.attrs.get('max'),-1e6,1e6,100)),step:clamp(n.attrs.get('step'),.001,1e5,1),unit:n.attrs.get('unit')||''})
  }
  if(k&&n.type==='derive')derived.set(k,n)
  if(n.type==='stage')scenes.push(n)
  if(n.type==='stage'||n.type==='pad'){
   for(const key of fieldsOf(n)){
    if(!defaults.has(key))defaults.set(key,'50')
   }
  }
  if(k&&['input','step','range','pick','check','switch','date','time'].includes(n.type)&&!controls.has(k)){
   controls.add(k)
   defaults.set(k,n.attrs.get('value')??(['check','switch'].includes(n.type)?'0':n.type==='range'||n.type==='step'?String(ranges.get(k)!.min):n.type==='pick'?n.title:''))
   if(n.type==='date'&&/^(?:today|오늘)$/i.test(defaults.get(k)||''))defaults.set(k,localDate())
   titles.set(k,n.type==='pick'?'':n.title||(n.attrs.get('role')==='title'?'제목':n.attrs.get('role')==='memo'?'메모':''))
  }
  if(k&&n.title&&['read','derive'].includes(n.type)&&!titles.has(k)&&!n.attrs.has('log'))titles.set(k,n.title)
  n.children.forEach(c=>index(c,path))
 }
 shared.forEach(n=>index(n))
 nodes.forEach(n=>index(n))
 for(const [k,v] of bindings.dates)if(!titles.has(k))titles.set(k,v)
 // Repair a singleton numeric preset only if its value is a percentage
 // used as a variable by a drawing. Preserve genuine choice groups.
 const percentControls=new Set([...bindings.choices].flatMap(([key,choices])=>{
  const [v]=choices.keys()
  if(choices.size!==1||units.get(key)!=='%'||!/^\d+(?:\.\d+)?$/.test(v)||+v>100)return []
  return scenes.some(s=>s.children.some(layer=>[...layer.attrs.values()].some(v=>v.startsWith(key+':'))))?[key]:[]
 }))
 // A drawing may use either a named colour channel or its literal starting
 // pigment. Resolve literals only when a single field owns that colour.
 const pigments=new Map<string,string>()
 for(const [key,v] of defaults){
  if(!color(v)||!(/color|colour|tint|pigment|hue/i.test(key)||/색/.test(titles.get(key)||'')))continue
  const hex=v.toLowerCase()
  pigments.set(hex,pigments.has(hex)?'':key)
 }
 function drawing(scene:Node){
  const explicit=fieldsOf(scene)
  const keys=explicit.length||nodes.some(n=>n.type==='stage'&&n!==scene)?explicit:[...ranges.keys()]
  const angle=keys.find(k=>ranges.get(k)?.unit==='°'&&(/angle|tilt|rotate|direction/i.test(k)||/방향|기울기|각도/.test(titles.get(k)||'')))
  const spacing=keys.find(k=>ranges.has(k)&&(/gap|spacing|interval/i.test(k)||/간격/.test(titles.get(k)||'')))
  const inferSpacing=spacing&&!scene.children.some(c=>['dx','dy','repeat'].some(prop=>c.attrs.get(prop)?.split(':')[0]===spacing))
  return scene.children.map(layer=>{
   const attrs=new Map(layer.attrs)
   for(const prop of ['fill','stroke','end']){
    const v=attrs.get(prop),key=v&&pigments.get(v.toLowerCase())
    if(key)attrs.set(prop,key)
   }
   // Infer geometry only for repeated contours (multiple move-to runs
   // or regularly spaced copies), never for a single logo or illustration.
   const path=attrs.get('d')||''
   const striped=(path.match(/M/g)?.length||0)>=4
   const repeat=Number(attrs.get('repeat'))>1
   if(striped||repeat){
    if(angle&&!attrs.has('rotate')&&(striped||pigments.size>0&&attrs.get('stroke')===[...pigments.values()].at(-1))){
     attrs.set('rotate',angle)
     attrs.set('cx','160')
     attrs.set('cy',String(clamp(scene.attrs.get('h'),100,420,240)/2))
    }
    if(spacing&&striped&&!attrs.has('scale')){
     attrs.set('scale',spacing+':0.7:1.3')
     attrs.set('cx','160')
     attrs.set('cy',String(clamp(scene.attrs.get('h'),100,420,240)/2))
    }
   }
   if(inferSpacing&&spacing&&repeat){
    for(const prop of ['dx','dy']){
     const distance=Number(attrs.get(prop))
     if(Number.isFinite(distance)&&distance!==0)attrs.set(prop,spacing+':'+(distance*.48)+':'+(distance*1.52))
    }
   }
   return {...layer,attrs}
  })
 }
 const memo=new Map<string,string>()
 function visible(n:Node){
  for(const op of ['when','above','below']){
   const rule=n.attrs.get(op)
   if(!rule)continue
   const at=rule.indexOf(':'),v=read(rule.slice(0,at)),test=rule.slice(at+1)
   if(op==='when'?v!==test:!v.trim()||!(op==='above'?+v>+test:+v<+test))return false
  }
  return true
 }
 const active=(key:string)=>!gates.has(key)||gates.get(key)!.some(path=>path.every(visible))
 function argumentsFor(n:Node){
  const args=fieldsOf(n),log=n.attrs.get('log')
  if(log)return series(data.logs.get(log)||[],args[0])
  return args.map(x=>/^-?(?:\d+(?:\.\d+)?|\.\d+)$/.test(x)?x:read(x))
 }
 function read(key:string):string{
  if(memo.has(key))return memo.get(key)!
  memo.set(key,'')
  if(!active(key))return ''
  const node=derived.get(key)
  const v=node?calculate(argumentsFor(node),node.attrs.get('op')):
   collections.has(key)?String(data.logs.get(key)?.length??0):data.values.get(key)??defaults.get(key)??''
  memo.set(key,v)
  return v
 }
 // Save the original operands and pane switches, never a stale computed value.
 function snapshot(keys:string[]){
  const visited=new Set<string>(),restore=new Map<string,string>()
  function keep(key:string){
   if(visited.has(key)||collections.has(key)||!key||Number.isFinite(+key))return
   visited.add(key)
   for(const path of gates.get(key)||[])for(const gate of path){
    for(const op of ['when','above','below'])keep(gate.attrs.get(op)?.split(':')[0]||'')
   }
   const node=derived.get(key)
   if(node){if(!node.attrs.has('log'))fieldsOf(node).forEach(keep)}
   else restore.set(key,read(key))
  }
  keys.forEach(keep)
  return [...restore]
 }
 function set(k:string,v:string){
  if(!live)return
  report('');notice('')
  write(session,{...data,values:new Map(data.values).set(k,v)})
 }
 const sum=(k:string)=>+k.split(',').reduce((s,key)=>s+number(read(key.trim())),0).toFixed(4)
 function draw(n:Node,index=0,siblings:Node[]=[]):ReactNode{
  const {title:t,type:kind,attrs:o,id}=n
  const g=(s:string)=>o.get(s)
  const k=g('key')||label+'-'+id
  const percent=kind==='pick'&&percentControls.has(k)
  const a=percent?'range':kind,unit=g('unit')||(percent?'%':'')
  const log=g('log')
  const pair=bindings.pairs.get(n)
  const compared=pair?(data.comparison?.get(pair.log)||[]):[]
  const paired=pair?[...compared,...(data.logs.get(pair.log)||[]).filter(e=>!compared.includes(e))][pair.slot]:undefined
  const field=pair?.log===k?[...bindings.logs.get(k)||[]][0]:k
  const metric=a==='read'&&!log&&!pair&&collections.has(k)
  const value=pair&&a==='read'?paired?.values.find(([name])=>name===field)?.[1]||'':metric?String(bindings.count(n,siblings,k,data.logs.get(k)||[])):a==='read'&&log?data.logs.get(log)?.[0]?.values.find(([name])=>name===k)?.[1]||'':
   read(k)||(!data.values.has(k)&&!derived.has(k)&&g('value')||'')
  if(!visible(n))return null
  // A generated caption sometimes repeats an unbound provider readout.
  // Omit only an entirely unbound caption pair, never an editable field.
  if(a==='row'&&n.children.length===2&&n.children.some(c=>c.type==='badge'&&c.title&&n.children.some(x=>x.type==='read'&&x.title===c.title))&&n.children.some(c=>{
   const key=c.attrs.get('key')
   return c.type==='read'&&key&&!read(key)&&!controls.has(key)&&!derived.has(key)&&!c.attrs.has('value')&&!c.attrs.has('log')
  }))return null
  if(a==='read'&&!value&&!controls.has(k)&&!derived.has(k)&&!g('log')&&siblings.some(c=>c.type==='read'&&read(c.attrs.get('key')||'')))return null
  if(a==='log'&&g('mode')==='compare'&&siblings.some(c=>c!==n&&c.type==='log'&&c.attrs.get('key')===k&&c.attrs.get('mode')!=='compare'))return null
  const fields=(attr='fields')=>(g(attr)||'').split(',').map(v=>v.trim()).filter(Boolean)
  const bg=color(g('bg')),end=color(g('end')),border=color(g('border'))
  const min=clamp(g('min'),-1e6,1e6,0),max=Math.max(min,clamp(g('max'),-1e6,1e6,100)),step=clamp(g('step'),.001,1e5,1)
  const css:CSSProperties={
   background:bg&&end?'linear-gradient(130deg,'+bg+','+end+')':bg,color:bg?contrast(bg,color(g('fg'))):color(g('fg')),
   border:border?'1px solid '+border:undefined,fontSize:g('size')?clamp(g('size'),10,52,14):undefined,
   fontWeight:g('weight')?clamp(g('weight'),400,900,600):undefined,padding:g('pad')?clamp(g('pad'),0,40,0):undefined,
   borderRadius:g('radius')?clamp(g('radius'),0,60,0):undefined,gap:g('gap')?clamp(g('gap'),0,32,8):undefined,
   flexGrow:clamp(g('grow'),1,5,1),minHeight:g('h')?clamp(g('h'),20,240,32):undefined,
   letterSpacing:g('tracking')?clamp(g('tracking'),-.08,.25,0)+'em':undefined,
   opacity:g('muted')==='1'?.78:undefined,
   boxShadow:g('shadow')==='1'?'0 10px 32px -14px #0c13252b,0 1px 2px #0c13250a':undefined,
   borderBlockStart:g('edge')==='top'?'1px solid color-mix(in srgb,currentColor 16%,transparent)':undefined,
   borderBlockEnd:g('edge')==='bottom'?'1px solid color-mix(in srgb,currentColor 16%,transparent)':undefined,
   textAlign:g('align')==='center'?'center':g('align')==='right'?'right':undefined,
   gridTemplateColumns:a==='grid'?'repeat('+Math.round(clamp(g('cols'),1,4,2))+',minmax(0,1fr))':undefined
  }
  const control=['save','set','reset','button'].includes(a)
  const standalone=art&&siblings.some(n=>n.type==='stage')&&siblings.filter(n=>n.type==='save').length===1
  const form=control?(g('form')||(!bg&&a==='save'?(compact(siblings)?'pill':standalone?'dial':siblings.some(n=>n.type==='set')?'link':undefined):undefined)):undefined
  // Keep a group of alternatives distinct from independent actions or checkboxes.
  const choices=a==='row'&&n.children.length>=2&&n.children.length<=4&&n.children.every(c=>
   c.type==='pick'&&c.attrs.has('key')&&c.attrs.get('key')===n.children[0].attrs.get('key')&&
   !['bg','fg','radius','border'].some(prop=>c.attrs.has(prop)))
  const props={className:'free-node free-'+a,'data-split':id===-2||undefined,style:css,'data-form':form,'data-metric':metric||undefined,'data-panel':a==='col'&&!!bg&&o.has('pad')||undefined,
   'data-choices':choices||undefined,'data-painted':bg||g('fg')?true:undefined}
  if(a==='col'&&g('align')==='right')css.alignItems='flex-end'
  if(a==='derive'||a==='mark')return null
  // Ranges already display their live value. Merge repeated numeric callouts
  // when the model also places a second copy right beside those controls.
  if(art&&a==='row'&&n.children.length&&n.children.every(c=>['text','read'].includes(c.type))&&
    n.children.some(c=>c.type==='read'&&siblings.some(r=>r.type==='range'&&r.attrs.get('key')===c.attrs.get('key'))))return null
  if(art&&a==='row'&&siblings.some(n=>n.type==='range')&&n.children.length>0&&n.children.every(col=>
   col.type==='col'&&col.children.every(node=>['text','badge','read'].includes(node.type))&&col.children.some(node=>node.type==='read'&&!node.title&&
   siblings.some(r=>r.type==='range'&&r.attrs.get('key')===node.attrs.get('key')))))return null
  if(art&&a==='read'&&(!t||/^[+-]?[\d.]+%?$/.test(t))&&siblings.some(n=>['range','input'].includes(n.type)&&n.attrs.get('key')===k))return null
  if(art&&a==='col'&&compact(n.children)){
   const paired=n.children.filter(c=>c.type==='range')
   const headers=paired.map(r=>n.children[n.children.indexOf(r)-1])
   if(headers.every(h=>h?.type==='text')){
    const rest=n.children.filter(c=>!headers.includes(c)&&c.type!=='range'&&!(c.type==='read'&&!c.title&&paired.some(p=>p.attrs.get('key')===c.attrs.get('key'))))
    return <div key={id} {...props} data-tools="paired">
     {rest.filter(c=>c.id<paired[0].id).map(c=>draw(c,0,n.children))}
     {paired.map((r,i)=>draw({...r,title:headers[i].title||r.title},i,n.children))}
     {rest.filter(c=>c.id>paired[0].id).map(c=>draw(c,0,n.children))}
    </div>
   }
  }
  if(a==='stage')return <Stage key={id} ranges={ranges} stage={n} layers={drawing(n)} read={read} live={live} update={changes=>{
   if(!live)return
   report('');notice('')
   write(session,{...data,values:new Map([...data.values,...changes])})
  }}/>
  if(a==='icon'){
   const Icon=icons.get(g('value')||'')||Star
   return <div key={id} {...props}><CraftGlyph name={g('glyph')||g('value')||''} fixed={!!g('glyph')} label={t} size={css.fontSize||22} fallback={Icon}/>{t}</div>
  }
  if(a==='button'){
   if(!bg&&g('form')==='fill'){css.background='var(--co-accent)';css.color='var(--co-on)';css.minHeight=46}
   const target=g('target')
   return <button key={id} type="button" {...props} disabled={live&&(!navigate||!target||!!pair&&!paired)}
    onClick={()=>{
     if(!live||!target)return
     if(pair&&paired)write(session,{...data,loaded:new Map(data.loaded).set(pair.log,paired),values:new Map([...data.values,...paired.restore])})
     navigate?.(target)
    }}>{t||target}{target&&(!form||form==='arrow')&&<ArrowRight className="fc-end" size={16} aria-hidden/>}</button>
  }
  if(a==='switch')return <button key={id} {...props} role="switch" aria-checked={value==='1'} onClick={()=>set(k,value==='1'?'0':'1')}>{t}<i/></button>
  if(a==='photo'||a==='set'&&/^(camera|album|gallery)$/i.test(g('value')||'')&&/촬영|찍기|카메라|앨범|사진|camera|gallery/i.test(t))
   return <Photo key={id} label={t||'사진 선택'} live={live} mode={g('value')||g('items')||t} frame={frame}
    small={siblings.length>1&&siblings.some(s=>s!==n&&['photo','set'].includes(s.type))}
    onSelect={()=>{if(g('key'))set(k,g('value')||'1')}}/>
  if(a==='set')return <button key={id} {...props} aria-pressed={read(k)===(g('value')||'1')} onClick={()=>set(k,g('delta')?String(+Math.min(max,Math.max(min,number(read(k))+number(g('delta')!))).toFixed(4)):g('value')||'1')}>{t}</button>
  if(a==='reset')return <button key={id} {...props} onClick={()=>{
   if(!live)return
   const values=new Map(data.values)
   if(fields().length)fields().forEach(key=>values.delete(key));else values.clear()
   report('');notice('');write(session,{...data,values,loaded:undefined})
  }}><RotateCcw className="fc-end" size={15} aria-hidden/>{t}</button>
  if((a==='input'||a==='pick'&&bindings.choices.get(k)?.size===1)&&color(value)&&
    (/color|colour|tint|pigment|hue/i.test(k)||/색/.test(t))){
   const swatches=fields('choices').filter(s=>color(s.slice(-7)))
   const list=swatches.length?thumbId+'-inks-'+id:undefined
   return <label key={id} className="free-node free-pigment" style={css}>
    <input type="color" list={list} aria-label={t||'색상'} value={value} disabled={!live} onChange={e=>set(k,e.target.value)}/>
    {list&&<datalist id={list}>{swatches.map((s,i)=><option key={i} value={s.slice(-7)} label={s.slice(0,-7).trim()}/>)}</datalist>}
    {t||'색상'}
   </label>
  }
  const rating=['step','range','input'].includes(a)&&isRating(n)
  if(a==='text'&&t&&siblings[index+1]?.title===t&&['step','input','range','date','time'].includes(siblings[index+1].type))return null
  if(a==='input'||a==='date'||a==='time'||rating){
   const caption=t||titles.get(k)||(rating?'별점':a==='date'?'날짜':a==='time'?'시간':'입력')
   return <div key={id} {...props} className={'free-node free-field'+(rating?' free-stars':' free-'+a)}>
    <FormField kind={rating?'rating':a==='date'||a==='time'?a:'input'} label={caption} value={value}
     min={min} max={max} unit={unit} step={step} attrs={o} update={v=>set(k,v)} live={live}/>
   </div>
  }
  if(a==='pad'){
   const [horizontal=k+'X',vertical=k+'Y']=fields()
   const x=clamp(read(horizontal),0,100,50),y=clamp(read(vertical),0,100,50)
   function point(e:PointerEvent<HTMLDivElement>){
    if(!live)return
    const r=e.currentTarget.getBoundingClientRect()
    const pct=(n:number)=>String(Math.round(Math.max(0,Math.min(100,n*100))))
    write(session,{...data,values:new Map(data.values).set(horizontal,pct((e.clientX-r.left)/r.width)).set(vertical,pct((e.clientY-r.top)/r.height))})
    notice('');report('')
   }
   return <div key={id} {...props}><b>{t} · {x}, {y}</b>
    <div className="free-plane" onPointerDown={e=>{e.currentTarget.setPointerCapture(e.pointerId);point(e)}} onPointerMove={e=>{if(e.currentTarget.hasPointerCapture(e.pointerId))point(e)}}>
     <i style={{left:x+'%',top:y+'%'}}/>
    </div>
    <div className="free-row">{[horizontal,vertical].map((key,i)=><input key={i} aria-label={t+(i?' 세로':' 가로')} type="range" min={0} max={100} value={i?y:x} onChange={e=>set(key,e.target.value)}/>)}</div>
   </div>
  }
  if(a==='meter'){
   const percent=100*Math.max(0,Math.min(1,(number(value)-min)/(max-min||1)))
   return <div key={id} {...props}><div style={{background:'conic-gradient(var(--co-accent) '+percent+'%,var(--co-line) 0)'}}><b>{value||0}{unit}</b></div>{t}</div>
  }
  if(a==='calc'||a==='plot'){
   const raw=argumentsFor(n)
   if(a==='plot')return <div key={id} {...props}>{t}{raw.length?<Plot values={raw.map(number)}/>:<small>아직 수치 기록이 없어요.</small>}</div>
   return <div key={id} {...props}>{t}<b>{calculate(raw,g('op'))||'—'}{unit}</b></div>
  }
  if(a==='range'){
   const pct=100*(clamp(value,min,max,min)-min)/(max-min||1)
   Object.assign(css,{'--level':pct+'%'})
   if(art&&compact(siblings)&&unit==='°'&&min===0&&max>=359&&max<=360){
    function turn(e:PointerEvent<HTMLSpanElement>){
     if(!live||!e.currentTarget.hasPointerCapture(e.pointerId))return
     const rect=e.currentTarget.getBoundingClientRect(),dx=e.clientX-rect.left-rect.width/2,dy=e.clientY-rect.top-rect.height/2
     if(Math.hypot(dx,dy)<3)return
     const angle=(Math.atan2(dx,-dy)*180/Math.PI+360)%360
     set(k,String(Math.min(max,+((Math.round(angle/step)*step).toFixed(4)))))
    }
    return <label key={id} {...props} data-dial="">
     <span className="dial-wheel" onPointerDown={e=>{if(live){e.currentTarget.setPointerCapture(e.pointerId);turn(e)}}} onPointerMove={turn}>
      <input aria-label={t} type="range" value={value} min={min} max={max} step={step} onChange={e=>set(k,e.target.value)}/>
      <i style={{transform:'rotate('+(Number(value)||0)+'deg)'}}/><b>{value}{unit}</b>
     </span>{t}
    </label>
   }
  }
  if(a==='range')return <label key={id} {...props}><span>{t}<b>{value}{unit}</b></span>
   <span><input aria-label={t} type="range" value={value} min={min} max={max} step={step} onChange={e=>set(k,e.target.value)}/></span></label>
  if(a==='pick'||a==='check'){
   const chosen=g('value')||t,active=a==='check'?read(k)==='1':read(k)===chosen
   return <button key={id} {...props} aria-pressed={active} onClick={()=>set(k,a==='check'?active?'0':'1':chosen)}>
    {(active||a==='check')&&<Check aria-hidden className={active?'fc-tick':'fc-empty'} size={15}/>}{a==='pick'?bindings.pickText(n,k,chosen):t}
   </button>
  }
  if(a==='step'){
   const adjust=(d:number)=><button type="button" aria-label={t+(d===1?' 증가':' 감소')}
    disabled={live&&(d===1?number(value)>=max:number(value)<=min)}
    onClick={()=>set(k,String(+Math.min(max,Math.max(min,number(value)+step*d)).toFixed(4)))}>
    {d===1?<Plus size={16}/>:<Minus size={16}/>}
   </button>
   return <div key={id} {...props}>{t}<span className="fc-stepper">{adjust(-1)}<b>{value||0}{unit}</b>{adjust(1)}</span></div>
  }
  if(a==='save'){
   const selected=data.loaded?.get(k),edit=g('mode')==='update',action=k+'-'+id
   function commit(updating?:Entry){
    if(!live)return
    if(edit&&!updating&&bindings.creates.has(k)){report('목록에서 수정할 기록을 먼저 불러오세요');notice('');return}
    const missing=fields('required').find(key=>active(key)&&!read(key).trim())
    if(missing){report((titles.get(missing)||'필수 항목')+' 값을 입력해 주세요');notice('');return}
    report('')
    const requested=fields().length?fields():[...defaults.keys(),...derived.keys()]
    const keys=requested.filter(key=>active(key)&&!bindings.searches.has(key)&&(controls.has(key)||defaults.has(key)||derived.has(key)||bindings.dates.has(key)||read(key)!==''))
    const stamp=new Date().toLocaleString('ko-KR',{month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit'})
    const previous=new Map(updating?.values)
    const auto=(key:string)=>bindings.dates.has(key)&&!controls.has(key)
    const initial=(key:string)=>!updating&&bindings.createDefault(k,key)
    const fieldValue=(key:string)=>auto(key)?(key==='updatedAt'?stamp:previous.get(key)||stamp):initial(key)?defaults.get(key)||'':read(key)
    const line=keys.filter(key=>!auto(key)&&fieldValue(key).trim()).map(key=>[titles.get(key),fieldValue(key)+(units.get(key)||'')].filter(Boolean).join(' ')).join(' · ')
    if(!line){report('먼저 값을 입력해 주세요');return}
    const values=new Map(data.values)
    defaults.forEach((val,key)=>{if(!values.has(key))values.set(key,val)})
    const restore=snapshot(requested.filter(key=>!auto(key)&&!bindings.searches.has(key))),captured=new Set([...keys,...restore.map(([key])=>key)])
    for(const pair of restore)if(initial(pair[0])){
     pair[1]=fieldValue(pair[0])
     values.set(pair[0],pair[1])
    }
    const scene=scenes.find(s=>visible(s)&&[s,...s.children].some(layer=>
     fieldsOf(layer).some(key=>captured.has(key))||Array.from(layer.attrs.values()).some(v=>captured.has(v.split(':')[0]))))
    const frozen=new Map([...captured,...derived.keys(),...pigments.values()].map(key=>[key,read(key)]))
    const graphic=scene?{ranges,stage:scene,layers:drawing(scene),frozen}:undefined
    const entry:Entry={text:line,graphic,restore,values:keys.map(key=>[key,fieldValue(key)])}
    const existing=data.logs.get(k)||[],loaded=new Map(data.loaded)
    const replacing=updating&&existing.includes(updating)
    const next=replacing?existing.map(e=>e===updating?entry:e):[entry,...existing].slice(0,20)
    if(replacing)loaded.set(k,entry)
    else loaded.delete(k)
    const comparison=new Map(data.comparison)
    comparison.set(k,(comparison.get(k)||[]).map(e=>e===updating?entry:e).filter(e=>next.includes(e)))
    write(session,{values,loaded,comparison,logs:new Map(data.logs).set(k,next)})
    if(replacing)report('불러온 기록을 수정했어요')
    notice(action)
   }
   const done=saved===action
   const button=<button key={id} {...props} aria-label={done?'저장됨':t||'저장'} data-saved={done||undefined} onClick={()=>commit(edit?selected:undefined)}>
    {done?<><Check size={16}/>저장됨</>:<>{!['link','dial'].includes(form||'')&&<Bookmark size={16}/>}{t||'저장'}</>}</button>
   if(!edit&&selected&&!bindings.updates.has(k))return <div className="free-save-options" key={id}>{button}
    <button type="button" className="free-button" onClick={()=>commit(selected)}>불러온 기록 수정</button></div>
   return button
  }
  if(a==='log'){
   const entries=data.logs.get(k)||[]
   const filterKey=bindings.searchKey(n)
   const thumb=thumbnail||savedSurface(shared)
   return <div key={id} {...props} data-album={thumb?.field.mode}>
    <LayoutLog key={session+'-'+k} entries={entries} filter={filterKey?read(filterKey):undefined} label={t} loaded={data.loaded?.get(k)} titles={titles} units={units}
     selection={data.comparison?.get(k)||[]}
     choose={records=>{if(live)write(session,{...data,comparison:new Map(data.comparison).set(k,records)})}}
     load={entry=>{
      if(live){write(session,{...data,loaded:new Map(data.loaded).set(k,entry),values:new Map([...data.values,...entry.restore])});notice('');report('기록을 불러왔어요')}
     }}
     remove={entry=>{
      if(!live)return
      const loaded=new Map(data.loaded)
      if(loaded.get(k)===entry)loaded.delete(k)
      const comparison=new Map(data.comparison)
      comparison.set(k,(comparison.get(k)||[]).filter(x=>x!==entry))
      write(session,{...data,loaded,comparison,logs:new Map(data.logs).set(k,entries.filter(x=>x!==entry))})
      notice('');report('')
     }}
     preview={thumb?(entry,i)=>{
      if(i>=4)return null
      const {field,height}=thumb,old=new Map([...entry.restore,...entry.values])
      if(!field.axes.every(axis=>old.has(axis)))return null
      const [x,y]=field.axes.map(key=>{
       const r=ranges.get(key)
       return Math.max(0,Math.min(1,(number(old.get(key)||'')-(r?.min??0))/((r?.max??100)-(r?.min??0)||1)))
      })
      return <svg aria-hidden="true" viewBox={'0 0 320 '+height}><Relief s={field} height={height} uid={thumbId+'A'+id+'B'+i} x={x} y={y}/></svg>
     }:undefined}/>
   </div>
  }
  if(a==='bar')return <label key={id} {...props}>{t} <progress value={number(value)-min} max={max-min||1}/></label>
  if(a==='sum')return <div key={id} {...props}><span>{t}<b>{sum(k)}{unit}</b></span><div className="free-mix">{k.split(',').map((key,i)=>{
   const v=read(key.trim())
   return <i key={i} style={{flex:Math.max(0,number(v)),background:'color-mix(in srgb,var(--co-accent) '+(100-i%5*17)+'%,var(--co-card))'}} title={(titles.get(key.trim())||key)+' '+v+unit}/>
  })}</div></div>
  if(a==='badge'&&t.includes('100%')){
   const total=siblings.find(s=>s.type==='sum'&&s.attrs.get('unit')==='%')?.attrs.get('key')
   if(total&&sum(total)!==100)return <div key={id} {...props} style={{...css,background:'#fff0d6',color:'#873c12'}} role="status">목표 100% · {+(100-sum(total)).toFixed(4)}%p 조정</div>
  }
  if(a==='read')return <div key={id} {...props}>{t}<b>{value||'—'}{unit||units.get(k)}</b></div>
  return <div key={id} {...props}>{t}{n.children.map(draw)}</div>
 }
 return <section className="free-space" data-interactive={live||undefined} data-spatial={frame?'learned':undefined}
  style={frame?{'--sp-gap':Math.round(21-11*frame.density)+'px','--sp-width':(43+32*Math.sqrt(frame.area))+'%',
    '--sp-side':frame.focusX<.4?'start':frame.focusX>.6?'end':'center'} as CSSProperties:undefined} data-art={art||undefined} data-records={collections.size>0||undefined} aria-label={label}>{nodes.map(draw)}{error&&<small role="status">{error}</small>}</section>
}
