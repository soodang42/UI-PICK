import {createContext,useContext,useLayoutEffect,useRef,useState,type CSSProperties,type ReactNode} from 'react'
import {ArrowLeft,ArrowUpRight,Bookmark,CalendarDays,Camera,Car,Check,CirclePlus,Clock,CloudSun,Coffee,Columns2,Disc3,FileText,FolderOpen,Heart,History,House,List,Map,MapPin,MessageCircle,Mic,Music,Palette,Play,Receipt,Route,Search,Settings,ShoppingBag,ShoppingBasket,Ticket,TrainFront,Users,UserRound,Wallet,X,BookOpen,Bell,Star,Timer,ChartNoAxesColumn,SlidersHorizontal,Video,Headphones,Package,Leaf,Grid2x2,Images,ScanLine,Footprints,BookMarked,ClipboardList,Tags,Send,Sparkles,type LucideIcon} from 'lucide-react'
import {AccountContext} from './account'
import {customizedPlan} from './nav-custom'
import {Accessory} from './Accessory'
import {Pref} from './parts'
import './nav-custom.css'
import {identity} from './identity'
import './explore-bars.css'
import './app-nav.css'

type Entry={preview?:()=>ReactNode,title:string,detail?:string,keywords?:string,go:()=>void}
type Destination={label:string,icon:string,go:()=>void,active?:boolean,record?:boolean,qa?:string,className?:string}
type Configuration={visible:boolean,home:string,onHome:()=>void,tabs:Destination[],my?:boolean,search?:{hint:string,items:Entry[]}}
type Update=(model:Configuration)=>void
const Register=createContext<Update|null>(null)
export function useAppNav(model:Configuration){
 const update=useContext(Register)
 useLayoutEffect(()=>{update?.(model)})
}
// Use original product imagery where recognition matters. Keep schedules and longer labels in rows.
const searchArt:Record<string,[number,number?]>={
 campus:[0,2],kiosk:[1,0],night:[2,0],clay:[2],bouquet:[1,0],closet:[0,2],shelf:[1],sortit:[1],petcam:[1,0],sign:[1,0],pour:[2],garden:[1],film:[2,0],lens:[0],cinema:[1],book:[0],ramen:[2],volunteer:[1],vinyl:[0],walk:[0],ward:[1]
}
const icons:Record<string,LucideIcon>={ticket:Ticket,calendar:CalendarDays,map:Map,clock:Clock,route:Route,list:List,heart:Heart,book:BookOpen,train:TrainFront,camera:Camera,compare:Columns2,plus:CirclePlus,history:History,bookmark:Bookmark,users:Users,car:Car,settings:Settings,cart:ShoppingBasket,bag:ShoppingBag,chat:MessageCircle,wallet:Wallet,receipt:Receipt,coffee:Coffee,music:Music,palette:Palette,play:Play,disc:Disc3,folder:FolderOpen,mic:Mic,home:House,search:Search,mine:UserRound,user:UserRound,timer:Timer,bell:Bell,star:Star,chart:ChartNoAxesColumn,tune:SlidersHorizontal,video:Video,headphones:Headphones,package:Package,plant:Leaf,grid:Grid2x2,photos:Images,scan:ScanLine,walk:Footprints,log:BookMarked,check:ClipboardList,tag:Tags,send:Send,pin:MapPin,weather:CloudSun,spark:Sparkles,note:FileText,checklist:ClipboardList}
const norm=(s:string)=>s.normalize('NFC').toLowerCase().replace(/[\s·,._:/\-]/g,'')
const initials=(s:string)=>s.replace(/[가-힣]/g,c=>'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ'[Math.floor((c.charCodeAt(0)-44032)/588)])
function matches(entry:Entry,q:string){
 const text=norm([entry.title,entry.detail,entry.keywords].join(' '))
 return q.trim().split(/\s+/).every(t=>text.includes(norm(t))||initials(text).includes(norm(t)))
}
function L(c:string){
 const [r,g,b]=(c.match(/[a-f\d]{2}/gi)||['00','00','00']).map(n=>parseInt(n,16)/255).map(x=>x<.04045?x/12.92:((x+.055)/1.055)**2.4)
 return .2126*r+.7152*g+.0722*b
}
function contrast(a:string,b:string){const x=L(a),y=L(b);return (Math.max(x,y)+.05)/(Math.min(x,y)+.05)}
export function AppFrame({app,v,children}:{app:any,v:number,children:ReactNode}){
 const {selected:look}=useContext(Pref)
 const {plan,originalDock,attrs}=customizedPlan(app.key,v,look)
 const [order,setOrder]=useState('relevance')
 const model=useRef<Configuration|null>(null)
 const [,render]=useState('')
 const update=useRef((x:Configuration)=>{
   model.current=x
   render(x.visible?JSON.stringify(x):'hidden')
 }).current
 const [finding,show]=useState(false),[query,type]=useState(''),[recent,remember]=useState<string[]>([]),[saved,save]=useState<string[]>([]),[only,setOnly]=useState(false)
 const input=useRef<HTMLInputElement>(null),lastButton=useRef<HTMLButtonElement|null>(null)
 const account=useContext(AccountContext)
 const c=model.current,visible=!!c?.visible,search=c?.search
 const opened=visible&&finding&&!!search
 const close=()=>{show(false);requestAnimationFrame(()=>lastButton.current?.focus({preventScroll:true}))}
 useLayoutEffect(()=>{
  if(!visible)show(false)
  if(opened)input.current?.focus({preventScroll:true})
 },[opened,visible])
 const native=<Register.Provider value={update}><div className="an-view" inert={opened}>{children}</div></Register.Provider>
 if(!c||!visible)return <div className="an-frame" {...attrs}>{native}</div>
 const t=app.specs[v].theme,{dock,field,bottom}=plan
 const {Icon,brand}=identity(app.key,v)
 const hi=contrast(t.accent,t.surface)>3&&contrast(t.accent,t.bg)>3?t.accent:t.ink
 const style={'--j-bg':t.bg,'--j-ink':t.ink,'--j-surface':t.surface,'--j-line':t.line,'--j-accent':hi,'--j-strong':t.accent,'--j-on':t.onAccent,'--j-muted':contrast(t.muted,t.bg)>3?t.muted:t.ink} as CSSProperties
 const pages=c.tabs.map((item,i)=>({...item,go:()=>model.current?.tabs[i]?.go(),key:i?'extra'+i:'tool'}))
 const tabs:Array<Destination&{key:string}>=[{label:c.home,key:'home',icon:'home',go:()=>model.current?.onHome()},...pages]
 if(search)tabs.splice(originalDock==='islands'||originalDock==='dual'?tabs.length:(plan.hasSearch?1:Math.min(2,tabs.length)),0,{key:'search',label:'검색',icon:'search',go:()=>show(true)})
 if(c.my!==false)tabs.splice(originalDock==='islands'&&search?tabs.length-1:tabs.length,0,{key:'mine',label:'MY',icon:'mine',go:()=>{}})
 const selected=opened?'search':pages.find(x=>x.active)?.key||'home'
 const bar=<nav className={'xpl-nav xpl-'+dock} data-dock={dock} aria-label={brand+' 메뉴'}>{tabs.map((item,i)=>{
  const on=item.key===selected,M=item.key==='home'?Icon:icons[item.icon]||Grid2x2
  return <button type="button" key={item.key} className={item.className} aria-label={item.label} data-nav-key={item.key} data-qa={item.qa} data-my-record={item.record?'':undefined} aria-current={on?'page':undefined}
    onClick={e=>{
     if(item.key==='search'){lastButton.current=e.currentTarget;if(opened)input.current?.focus();else show(true);return}
     show(false)
     if(item.key==='mine')account(e.currentTarget)
     else if(item.key!=='home'||pages.some(t=>t.active)||!opened)item.go()
    }}><span className="xpl-symbol"><M size={21} strokeWidth={on?2.35:1.8}/><small>{String(i+1).padStart(2,'0')}</small></span><span className="xpl-word">{item.label}</span></button>
 })}</nav>
 function find(){
  if(!search)return null
  const items=search.items.map((x,n)=>({...x,markId:x.title+' · '+(x.detail??''),go:()=>model.current?.search?.items[n]?.go()})).filter(x=>x.title?.trim()),txt=query.trim()
  const matchesNow=items.filter(x=>(!only||saved.includes(x.markId))&&matches(x,query))
  const [tiles,wide]=searchArt[app.key]||[]
  const presentation=v===tiles?'tiles':v===wide?'wide':'rows'
  const list=txt?matchesNow.sort((x,y)=>Number(norm(y.title).startsWith(norm(txt)))-Number(norm(x.title).startsWith(norm(txt)))):matchesNow
  const sorting=look.sort&&/^sh-sort-0[123]$/.test(look.sort)
  if(sorting&&order==='title')list.sort((a,b)=>a.title.localeCompare(b.title,'ko',{numeric:true}))
  if(sorting&&order==='saved')list.sort((a,b)=>Number(saved.includes(b.markId))-Number(saved.includes(a.markId)))
  const pick=(item:Entry)=>{
    if(txt)remember(a=>[txt,...a.filter(s=>s!==txt)].slice(0,6))
    show(false);item.go()
  }
  const clear=()=>{type('');setOnly(false);input.current?.focus()}
  const fieldNode=<form key="search" data-field={field} className="an-field" role="search" onSubmit={e=>{e.preventDefault();if(list[0])pick(list[0])}}>
   <Search size={19}/><input ref={input} type="search" enterKeyHint="search" autoComplete="off" aria-label={search.hint} placeholder={search.hint} value={query} onChange={e=>type(e.currentTarget.value)}/>
   {query&&<button type="button" aria-label="검색어 지우기" onClick={clear}><X size={17}/></button>}
  </form>
  return <div className={'an-find an-'+field+(bottom?' an-low':'')} data-inapp-search={app.key} role="region" aria-label={brand+' 검색'} onKeyDown={e=>{if(e.key==='Escape'){e.stopPropagation();close()}}}>
    <div className="an-title"><button data-qa="back" onClick={close} aria-label="검색 닫기"><ArrowLeft size={21}/></button><b>{brand}</b><button title="검색에서 저장한 바로가기" aria-pressed={only} onClick={()=>setOnly(x=>!x)}><Bookmark size={16} fill={only?'currentColor':'none'}/>저장 {saved.filter(y=>items.some(x=>x.markId===y)).length}</button></div>
    {!bottom&&fieldNode}
    <div className="an-list" data-display={presentation} key={query+String(only)}>
     {!txt&&!only&&recent.length>0&&<div className="an-recent"><h4>최근 검색<button onClick={()=>remember([])}>지우기</button></h4>{recent.map(s=><button key={s} onClick={()=>type(s)}><History size={13}/>{s}</button>)}</div>}
     <h4 aria-live="polite">{txt?'검색 결과':only?'저장한 항목':search.hint.replace(/(찾기|검색)$/,'')}<span>{list.length}</span></h4>
     {items.length>1&&<Accessory slot="sort" label="결과 정렬" value={order} onSelect={setOrder}
       items={[{id:'relevance',label:txt?'관련도순':'기본 순서'},{id:'title',label:'이름순'},{id:'saved',label:'저장한 항목 먼저'}]}/>}
     {list.map((item,i)=>{const mark=saved.includes(item.markId)
       return <div className="an-row" key={item.title+i}><button data-find-result onClick={()=>pick(item)}><span className={'an-medal'+(item.preview?' an-thumb':'')} aria-hidden="true">{item.preview?item.preview():['folio','ledger','paper','chapter','block'].includes(dock)?String(i+1).padStart(2,'0'):<Icon size={19}/>}</span><span><b>{item.title}</b>{item.detail&&<small>{item.detail}</small>}</span><ArrowUpRight size={16}/></button><button aria-label={item.title+' 검색 항목 저장'} aria-pressed={mark} onClick={()=>save(a=>mark?a.filter(s=>s!==item.markId):[item.markId,...a])}><Bookmark size={17} fill={mark?'currentColor':'none'}/></button></div>
     })}
     {!list.length&&<div className="an-empty">{only?<Bookmark/>:<Search/>}<b>{only?'저장한 항목이 없어요':'일치하는 항목이 없어요'}</b><button onClick={clear}>전체 보기</button></div>}
    </div>{bottom&&fieldNode}
  </div>
 }
 return <div className="an-frame" {...attrs} data-app-nav={app.key} style={style}>{native}{opened&&find()}{bar}</div>
}
