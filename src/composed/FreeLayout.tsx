import {useMemo,useState,useSyncExternalStore,type CSSProperties,type ReactNode} from 'react'
import {Check,Plus,Minus,Bookmark,History} from 'lucide-react'
import './free.css'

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
  if(['col','row','grid'].includes(type))stack.push(node)
 })
 return root.children
}
type Data={values:Map<string,string>;logs:Map<string,string[]>}
const empty:Data={values:new Map(),logs:new Map()}
const sessions=new Map<string,Data>()
const listeners=new Set<()=>void>()
function subscribe(cb:()=>void){listeners.add(cb);return ()=>{listeners.delete(cb)}}
function write(id:string,data:Data){
 sessions.delete(id);sessions.set(id,data)
 if(sessions.size>64)sessions.delete(sessions.keys().next().value!)
 listeners.forEach(f=>f())
}
const clamp=(v:string|undefined,min:number,max:number,fallback:number)=>v&&Number.isFinite(+v)?Math.min(max,Math.max(min,+v)):fallback
const color=(v?:string)=>v&&/^#[0-9a-f]{6}$/i.test(v)?v:undefined
const number=(x:string)=>Number.isFinite(+x)?+x:0
type Props={items:string[];label:string;live:boolean;session:string}
export function FreeLayout({items,label,live,session}:Props){
 const nodes=useMemo(()=>tree(items),[items])
 const data=useSyncExternalStore(subscribe,()=>live?sessions.get(session)||empty:empty)
 const [saved,notice]=useState('')
 const defaults=new Map<string,string>(),titles=new Map<string,string>()
 function index(n:Node){
  const k=n.attrs.get('key')
  if(k&&['input','step','range','pick','check'].includes(n.type)&&!defaults.has(k)){
   defaults.set(k,n.type==='check'?'0':n.attrs.get('value')||'')
   titles.set(k,n.type==='pick'?'':n.title)
  }
  n.children.forEach(index)
 }
 nodes.forEach(index)
 const read=(key:string)=>data.values.get(key)??defaults.get(key)??''
 function set(k:string,v:string){
  if(!live)return
  notice('')
  write(session,{...data,values:new Map(data.values).set(k,v.slice(0,300))})
 }
 const sum=(k:string)=>+k.split(',').reduce((s,key)=>s+number(read(key.trim())),0).toFixed(4)
 function draw(n:Node,index=0,siblings:Node[]=[]):ReactNode{
  const {title:t,type:a,attrs:o,id}=n
  const g=(s:string)=>o.get(s)
  const k=g('key')||label+'-'+id,unit=g('unit')||'',value=read(k)||(!data.values.has(k)&&g('value')||'')
  const bg=color(g('bg')),end=color(g('end')),border=color(g('border'))
  const min=clamp(g('min'),-1e6,1e6,0),max=Math.max(min,clamp(g('max'),-1e6,1e6,100)),step=clamp(g('step'),.001,1e5,1)
  const css:CSSProperties={
   background:bg&&end?'linear-gradient(130deg,'+bg+','+end+')':bg,color:color(g('fg')),
   border:border?'1px solid '+border:undefined,fontSize:g('size')?clamp(g('size'),10,52,14):undefined,
   fontWeight:g('weight')?clamp(g('weight'),400,900,600):undefined,padding:g('pad')?clamp(g('pad'),0,40,0):undefined,
   borderRadius:g('radius')?clamp(g('radius'),0,60,0):undefined,gap:g('gap')?clamp(g('gap'),0,32,8):undefined,
   flexGrow:clamp(g('grow'),1,5,1),minHeight:g('h')?clamp(g('h'),20,240,32):undefined,
   textAlign:g('align')==='center'?'center':g('align')==='right'?'right':undefined,
   gridTemplateColumns:a==='grid'?'repeat('+Math.round(clamp(g('cols'),1,4,2))+',minmax(0,1fr))':undefined
  }
  const props={className:'free-node free-'+a,style:css}
  if(a==='input'||a==='range')return <label key={id} {...props}><span>{t}{a==='range'&&<b>{value}{unit}</b>}</span>
   <span><input aria-label={t} type={a==='range'?'range':'text'} inputMode={unit?'decimal':undefined} value={value} min={min} max={max} step={step} onChange={e=>set(k,e.target.value)}/>{a==='input'&&unit&&<small>{unit}</small>}</span></label>
  if(a==='pick'||a==='check'){
   const chosen=g('value')||t,active=a==='check'?read(k)==='1':read(k)===chosen
   return <button key={id} {...props} aria-pressed={active} onClick={()=>set(k,a==='check'?active?'0':'1':chosen)}>{active&&<Check size={15}/>}{t}</button>
  }
  if(a==='step')return <div key={id} {...props}>{t}{[-1,1].map(d=><span key={d}>{d===1&&<b>{value||0}{unit}</b>}<button aria-label={t+(d===1?' 증가':' 감소')} onClick={()=>set(k,String(+Math.min(max,Math.max(min,number(value)+step*d)).toFixed(4)))}>{d===1?<Plus size={16}/>:<Minus size={16}/>}</button></span>)}</div>
  if(a==='save')return <button key={id} {...props} onClick={()=>{
   const keys=(g('fields')||'').split(',').map(v=>v.trim()).filter(Boolean)
   const line=(keys.length?keys:Array.from(defaults.keys())).map(key=>[titles.get(key),read(key)].filter(Boolean).join(' ')).join(' · ')
   if(!line)return
   const values=new Map(data.values)
   defaults.forEach((val,key)=>{if(!values.has(key))values.set(key,val)})
   write(session,{values,logs:new Map(data.logs).set(k,[line,...(data.logs.get(k)||[])].slice(0,20))})
   notice(k)
  }}>{saved===k?<><Check size={16}/>체험 기록에 저장됨</>:<><Bookmark size={16}/>{t}</>}</button>
  if(a==='log')return <div key={id} {...props}><b><History size={15}/>{t}</b>{(data.logs.get(k)||['아직 기록이 없어요.']).map((s,i)=><p key={i}>{s}</p>)}</div>
  if(a==='bar')return <label key={id} {...props}>{t} <progress value={number(value)-min} max={max-min||1}/></label>
  if(a==='sum')return <div key={id} {...props}><span>{t}<b>{sum(k)}{unit}</b></span><div className="free-mix">{k.split(',').map((key,i)=>{
   const v=read(key.trim())
   return <i key={i} style={{flex:Math.max(0,number(v)),background:'color-mix(in srgb,var(--co-accent) '+(100-i%5*17)+'%,var(--co-card))'}} title={(titles.get(key.trim())||key)+' '+v+unit}/>
  })}</div></div>
  if(a==='badge'&&t.includes('100%')){
   const total=siblings.find(s=>s.type==='sum'&&s.attrs.get('unit')==='%')?.attrs.get('key')
   if(total&&sum(total)!==100)return <div key={id} {...props} style={{...css,background:'#fff0d6',color:'#873c12'}} role="status">목표 100% · {+(100-sum(total)).toFixed(4)}%p 조정</div>
  }
  if(a==='read')return <div key={id} {...props}>{t}<b>{value||'—'}{unit}</b></div>
  return <div key={id} {...props}>{t}{n.children.map(draw)}</div>
 }
 return <section className="free-space" aria-label={label}>{nodes.map(draw)}</section>
}
