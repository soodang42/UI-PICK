import {useId,useMemo,useState,useSyncExternalStore,type PointerEvent,type CSSProperties,type ReactNode} from 'react'
import {Check,Plus,Minus,Bookmark,History,Heart,Star,Moon,Sun,Leaf,Book,Calendar,Clock,Home,Video,MessageCircle,MapPin,Box,Scan,Bell,ChartLine,Shield,Music,Zap,Trash2} from 'lucide-react'
import {contrast} from './generate'
import './free.css'
import './instruments.css'
import './actions.css'
import {Stage} from './Stage'
import {surface,Relief} from './Relief'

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
type Entry={text:string;values:[string,string][]}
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
type Data={values:Map<string,string>;logs:Map<string,Entry[]>}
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
type Props={library?:string[];items:string[];label:string;live:boolean;session:string}
export function FreeLayout({library,items,label,live,session}:Props){
 const nodes=useMemo(()=>tree(items),[items])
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
 function index(n:Node){
  const k=n.attrs.get('key')
  if(k&&(n.type==='range'||n.type==='step')){
   const min=clamp(n.attrs.get('min'),-1e6,1e6,0)
   ranges.set(k,{min,max:Math.max(min,clamp(n.attrs.get('max'),-1e6,1e6,100)),step:clamp(n.attrs.get('step'),.001,1e5,1),unit:n.attrs.get('unit')||''})
  }
  if(k&&n.type==='derive')derived.set(k,n)
  if(n.type==='stage'||n.type==='pad'){
   for(const key of (n.attrs.get('fields')||'').split(',').filter(Boolean)){
    if(!defaults.has(key))defaults.set(key,'50')
   }
  }
  if(k&&['input','step','range','pick','check','switch','date','time'].includes(n.type)&&!titles.has(k)){
   defaults.set(k,n.type==='check'?'0':n.attrs.get('value')??(n.type==='switch'?'0':''))
   titles.set(k,n.type==='pick'?'':n.title)
  }
  n.children.forEach(index)
 }
 if(library)tree(library).forEach(index)
 nodes.forEach(index)
 const memo=new Map<string,string>()
 function read(key:string):string{
  const node=derived.get(key)
  if(!node)return data.values.get(key)??defaults.get(key)??''
  if(memo.has(key))return memo.get(key)!
  memo.set(key,'')
  const args=(node.attrs.get('fields')||'').split(',').map(x=>x.trim()).filter(Boolean)
  const ns=args.map(x=>/^-?\d+(\.\d+)?$/.test(x)?x:read(x))
  const op=node.attrs.get('op')
  if(!ns.length||ns.some(x=>!x.trim()||!Number.isFinite(+x)))return ''
  const result=ns.map(Number).reduce((x,y)=>op==='sub'?x-y:op==='mul'?x*y:op==='div'?x/y:op==='min'?Math.min(x,y):op==='max'?Math.max(x,y):x+y)/(op==='avg'?ns.length:1)
  const v=Number.isFinite(result)?String(+result.toFixed(4)):''
  memo.set(key,v)
  return v
 }
 function set(k:string,v:string){
  if(!live)return
  report('');notice('')
  write(session,{...data,values:new Map(data.values).set(k,v)})
 }
 const sum=(k:string)=>+k.split(',').reduce((s,key)=>s+number(read(key.trim())),0).toFixed(4)
 function draw(n:Node,index=0,siblings:Node[]=[]):ReactNode{
  const {title:t,type:a,attrs:o,id}=n
  const g=(s:string)=>o.get(s)
  const k=g('key')||label+'-'+id,unit=g('unit')||'',value=read(k)||(!data.values.has(k)&&g('value')||'')
  const condition=g('when')
  if(condition&&read(condition.split(':')[0])!==condition.slice(condition.indexOf(':')+1))return null
  const fields=(attr='fields')=>(g(attr)||'').split(',').map(v=>v.trim()).filter(Boolean)
  for(const op of ['above','below']){
   const rule=g(op)
   if(!rule)continue
   const [key,limit]=rule.split(':'),v=read(key)
   if(!v.trim()||!(op==='above'?+v>+limit:+v<+limit))return null
  }
  const bg=color(g('bg')),end=color(g('end')),border=color(g('border'))
  const min=clamp(g('min'),-1e6,1e6,0),max=Math.max(min,clamp(g('max'),-1e6,1e6,100)),step=clamp(g('step'),.001,1e5,1)
  const css:CSSProperties={
   background:bg&&end?'linear-gradient(130deg,'+bg+','+end+')':bg,color:bg?contrast(bg,color(g('fg'))):color(g('fg')),
   border:border?'1px solid '+border:undefined,fontSize:g('size')?clamp(g('size'),10,52,14):undefined,
   fontWeight:g('weight')?clamp(g('weight'),400,900,600):undefined,padding:g('pad')?clamp(g('pad'),0,40,0):undefined,
   borderRadius:g('radius')?clamp(g('radius'),0,60,0):undefined,gap:g('gap')?clamp(g('gap'),0,32,8):undefined,
   flexGrow:clamp(g('grow'),1,5,1),minHeight:g('h')?clamp(g('h'),20,240,32):undefined,
   textAlign:g('align')==='center'?'center':g('align')==='right'?'right':undefined,
   gridTemplateColumns:a==='grid'?'repeat('+Math.round(clamp(g('cols'),1,4,2))+',minmax(0,1fr))':undefined
  }
  const control=['save','set','reset'].includes(a)
  const standalone=art&&siblings.some(n=>n.type==='stage')&&siblings.filter(n=>n.type==='save').length===1
  const form=control?(g('form')||(!bg&&a==='save'?(compact(siblings)?'pill':standalone?'dial':siblings.some(n=>n.type==='set')?'link':undefined):undefined)):undefined
  const props={className:'free-node free-'+a,style:css,'data-form':form}
  if(a==='col'&&g('align')==='right')css.alignItems='flex-end'
  if(a==='derive'||a==='mark')return null
  // Ranges already display their live value. Merge repeated numeric callouts
  // when the model also places a second copy right beside those controls.
  if(art&&a==='row'&&siblings.some(n=>n.type==='range')&&n.children.length>0&&n.children.every(col=>
   col.type==='col'&&col.children.every(node=>['text','badge','read'].includes(node.type))&&col.children.some(node=>node.type==='read'&&!node.title&&
   siblings.some(r=>r.type==='range'&&r.attrs.get('key')===node.attrs.get('key')))))return null
  if(art&&a==='read'&&!t&&siblings.some(n=>n.type==='range'&&n.attrs.get('key')===k))return null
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
  if(a==='stage')return <Stage key={id} ranges={ranges} stage={n} layers={n.children} read={read} live={live} update={changes=>{
   if(!live)return
   report('');notice('')
   write(session,{...data,values:new Map([...data.values,...changes])})
  }}/>
  if(a==='icon'){
   const Icon=icons.get(g('value')||'')||Star
   return <div key={id} {...props}><Icon size={css.fontSize||22}/>{t}</div>
  }
  if(a==='switch')return <button key={id} {...props} role="switch" aria-checked={value==='1'} onClick={()=>set(k,value==='1'?'0':'1')}>{t}<i/></button>
  if(a==='set')return <button key={id} {...props} aria-pressed={read(k)===(g('value')||'1')} onClick={()=>set(k,g('delta')?String(+Math.min(max,Math.max(min,number(read(k))+number(g('delta')!))).toFixed(4)):g('value')||'1')}>{t}</button>
  if(a==='reset')return <button key={id} {...props} onClick={()=>{
   if(!live)return
   const values=new Map(data.values)
   if(fields().length)fields().forEach(key=>values.delete(key));else values.clear()
   report('');notice('');write(session,{...data,values})
  }}>{t}</button>
  if(a==='date'||a==='time')return <label key={id} {...props}>{t}<input aria-label={t} type={a} value={value} onChange={e=>set(k,e.target.value)}/></label>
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
   const raw=fields().map(read),ns=raw.map(number),op=g('op')
   if(a==='plot')return <div key={id} {...props}>{t}{ns.length>0&&<Plot values={ns}/>}</div>
   const result=ns.length?ns.reduce((x,y)=>op==='sub'?x-y:op==='mul'?x*y:op==='div'?x/y:x+y)/(op==='avg'?ns.length:1):NaN
   return <div key={id} {...props}>{t}<b>{raw.every(x=>x.trim()&&Number.isFinite(+x))&&Number.isFinite(result)?+result.toFixed(4):'—'}{unit}</b></div>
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
  if(a==='input'||a==='range')return <label key={id} {...props}><span>{t}{a==='range'&&<b>{value}{unit}</b>}</span>
   <span><input aria-label={t} type={a==='range'?'range':'text'} inputMode={unit?'decimal':undefined} value={value} min={min} max={max} step={step} onChange={e=>set(k,e.target.value)}/>{a==='input'&&unit&&<small>{unit}</small>}</span></label>
  if(a==='pick'||a==='check'){
   const chosen=g('value')||t,active=a==='check'?read(k)==='1':read(k)===chosen
   return <button key={id} {...props} aria-pressed={active} onClick={()=>set(k,a==='check'?active?'0':'1':chosen)}>{active&&<Check size={15}/>}{t}</button>
  }
  if(a==='step')return <div key={id} {...props}>{t}{[-1,1].map(d=><span key={d}>{d===1&&<b>{value||0}{unit}</b>}<button aria-label={t+(d===1?' 증가':' 감소')} onClick={()=>set(k,String(+Math.min(max,Math.max(min,number(value)+step*d)).toFixed(4)))}>{d===1?<Plus size={16}/>:<Minus size={16}/>}</button></span>)}</div>
  if(a==='save')return <button key={id} {...props} aria-label={saved===k?'저장됨':t||'저장'} data-saved={saved===k||undefined} onClick={()=>{
   if(!live)return
   const missing=fields('required').find(key=>!read(key).trim())
   if(missing){report((titles.get(missing)||'필수 항목')+' 값을 입력해 주세요');notice('');return}
   report('')
   const keys=fields().length?fields():Array.from(defaults.keys())
   const line=keys.filter(key=>read(key).trim()).map(key=>[titles.get(key),read(key)+(ranges.get(key)?.unit||'')].filter(Boolean).join(' ')).join(' · ')
   if(!keys.some(key=>read(key).trim())){report('먼저 값을 입력해 주세요');return}
   const values=new Map(data.values)
   defaults.forEach((val,key)=>{if(!values.has(key))values.set(key,val)})
   write(session,{values,logs:new Map(data.logs).set(k,[{text:line,values:keys.map(key=>[key,read(key)] as [string,string])},...(data.logs.get(k)||[])].slice(0,20))})
   notice(k)
  }}>{saved===k?<><Check size={16}/>저장됨</>:<>{!['link','dial'].includes(form||'')&&<Bookmark size={16}/>}{t}</>}</button>
  if(a==='log'&&thumbnail){
   const {field,height}=thumbnail
   const entries=data.logs.get(k)||[]
   return <div key={id} {...props} data-album={field.mode}>
    <b><History size={15}/>{t}<span>{entries.length}</span></b>
    {entries.map((entry,i)=>{
     const old=new Map(entry.values)
     const [x,y]=field.axes.map(key=>{
      const r=ranges.get(key)
      return Math.max(0,Math.min(1,(number(old.get(key)||'')-(r?.min||0))/((r?.max||100)-(r?.min||0)||1)))
     })
     return <div className="free-entry" key={i}>
      <button aria-label={'불러오기 '+entry.text} onClick={()=>{
       if(live){write(session,{...data,values:new Map([...data.values,...entry.values])});notice('');report('기록을 불러왔어요')}
      }}>
       {i<4&&field.axes.every(axis=>old.has(axis))&&<svg aria-hidden="true" viewBox={'0 0 320 '+height}><Relief s={field} height={height} uid={thumbId+'A'+id+'B'+i} x={x} y={y}/></svg>}
       <span>{entry.text}<small>불러오기</small></span>
      </button>
      <button aria-label="기록 삭제" onClick={()=>{if(live){write(session,{...data,logs:new Map(data.logs).set(k,entries.filter(x=>x!==entry))});notice('');report('')}}}><Trash2 size={15}/></button>
     </div>
    })}
   </div>
  }
  if(a==='log')return <div key={id} {...props}><b><History size={15}/>{t}</b>{!data.logs.get(k)?.length&&<p>아직 기록이 없어요.</p>}
   {data.logs.get(k)?.map((s,i)=><div className="free-entry" key={i}><p>{s.text}</p>
    <button onClick={()=>{if(live){write(session,{...data,values:new Map([...data.values,...s.values])});notice('');report('기록을 불러왔어요')}}}>불러오기</button>
    <button aria-label="기록 삭제" onClick={()=>{if(live){write(session,{...data,logs:new Map(data.logs).set(k,data.logs.get(k)!.filter(x=>x!==s))});notice('');report('')}}}><Trash2 size={15}/></button></div>)}</div>
  if(a==='bar')return <label key={id} {...props}>{t} <progress value={number(value)-min} max={max-min||1}/></label>
  if(a==='sum')return <div key={id} {...props}><span>{t}<b>{sum(k)}{unit}</b></span><div className="free-mix">{k.split(',').map((key,i)=>{
   const v=read(key.trim())
   return <i key={i} style={{flex:Math.max(0,number(v)),background:'color-mix(in srgb,var(--co-accent) '+(100-i%5*17)+'%,var(--co-card))'}} title={(titles.get(key.trim())||key)+' '+v+unit}/>
  })}</div></div>
  if(a==='badge'&&t.includes('100%')){
   const total=siblings.find(s=>s.type==='sum'&&s.attrs.get('unit')==='%')?.attrs.get('key')
   if(total&&sum(total)!==100)return <div key={id} {...props} style={{...css,background:'#fff0d6',color:'#873c12'}} role="status">목표 100% · {+(100-sum(total)).toFixed(4)}%p 조정</div>
  }
  if(a==='read')return <div key={id} {...props}>{t}<b>{value||'—'}{unit||ranges.get(k)?.unit}</b></div>
  return <div key={id} {...props}>{t}{n.children.map(draw)}</div>
 }
 return <section className="free-space" data-art={art||undefined} aria-label={label}>{nodes.map(draw)}{error&&<small role="status">{error}</small>}</section>
}
