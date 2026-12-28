import {shiftedGroup} from './edits/groups'
import {deviceElement,screenGap} from './edits/platform'
import {elementProject,propertyLocked} from './edits/locks'
import './composed/local-detail.css'
import {AppNavigation} from './composed/AppNavigation'
import {RibbonNav} from './composed/Ribbon'
import {layerStyle,units} from './composed/Canvas'
import {legibility} from './composed/CanvasFit'
import {BuiltBlock} from './composed/Block'
import {generated} from './composed/schema'
import {compositionVars,selectedVariant,visualCraft} from './composed/generate'
import {isButton} from './triggers'
import {ConceptTitle} from './concepts/Headers'
import {isQuestBlock} from './quest/generate'
import {QuestBlock} from './quest/QuestBlock'
import {Sprout} from 'lucide-react'
import {Avatar} from './character/Avatar'
import {Delivery,isDeliveryBlock} from './planning/Delivery'
import {Niche,isNicheBlock} from './planning/Niche'
import {OpenTool} from './open/Tools'
import {toolFrom,variant as openLayout} from './open/design'
import {actionIcon,OpenTitle} from './open/Presentation'
import {canRun,canVisit,isSignIn} from './planning/access'
import {CalendarClock,LineChart,Search,Map,Image,MessageCircle,FilePenLine,Layers,ShieldCheck,ListChecks,ShoppingBag,BellRing,Wallet,ArrowUpRight} from 'lucide-react'
import './planning/phone.css'
import './preference/render.css'
import type {PartEditor} from './screens/cards/partNames'
import {businessSelection} from './screens/business'
import {useEffect,useLayoutEffect,useRef,useState} from 'react'
import {InlineText,textAt,type TextTarget} from './studio/InlineText'
import {playInteraction} from './studio/interactions'
import {entranceFor} from './studio/entrance'
import type {CSSProperties} from 'react'
import {BatteryFull,Wifi,Signal, PawPrint, BookOpen, GraduationCap, Coffee, Compass, CalendarDays, Heart, ChevronRight, Star, Clock3, ChevronLeft, MapPin, Sparkles, Lock} from 'lucide-react'
import type {Actor, El, Project, Screen} from './types'
import {art,contrast,palette} from './visual'
export {contrast,ratio} from './visual'
import {content,starter} from './data'
import {Demo} from './library/Demo'
import {items} from './library/catalog'
import {Extra} from './visuals'
import {CancelFlow} from './library/Compare'
import {initial,focusScreen,perform,describe,statusText} from './sim/engine'
import type {State} from './sim/engine'
import {Layer} from './Overlay'
import {Remedy} from './release/Release'
import './phone.css'
import './concepts/phone.css'
import {getScene} from './screens/spec'
import {ScreenBlock,TabBar} from './screens/blocks'
import {independentOffset,sectionOf} from './screens/social/menuLayers'
import {ProfileSection} from './screens/social'

function renderLayers(elements:El[],p:Project,live:boolean,info:(text:string)=>void,render:(el:El,index:number)=>React.ReactNode){
 const rows:React.ReactNode[]=[]
 for(let i=0;i<elements.length;){
  const el=elements[i],section=sectionOf(el)
  if(!section){rows.push(render(el,i++));continue}
  const cells:React.ReactNode[]=[]
  while(i<elements.length&&sectionOf(elements[i])===section&&elements[i].variant===el.variant){
   const cell=render(elements[i],i++)
   if(cell)cells.push(cell)
  }
  if(!cells.length)continue
  if(section==='profile')rows.push(<ProfileSection key={el.id+String(live)} p={p} live={live} variant={el.variant} info={info}>{cells}</ProfileSection>)
  else rows.push(<div key={'section-'+el.id} className={'pn-section so-'+section+' so-v'+(el.variant||'0')} data-count={cells.length}>{cells}</div>)
 }
 return rows
}
const phoneIcons={pet:PawPrint,study:GraduationCap,book:BookOpen,cafe:Coffee,other:Compass}
type Props={drafts?:import('./composed/Block').RunDrafts;onEditText?:(tab:number|undefined,text:string)=>void;runAs?:Actor;parts?:PartEditor;free?:boolean;onLayoutPreview?:(draft?:El)=>void;onPosition?:(el:El)=>void;onBook?:(b:{date:string;time:string})=>void;ghost?:string;p:Project,screen:Screen,mode?:'edit'|'run'|'sample',selected?:string,selection?:string[],onSelect?:(id:string)=>void,onMove?:(id:string,pos:number,target?:string)=>void,onPage?:(id:string)=>void,session?:State,setSession?:(s:State)=>void}
export function Phone({drafts,onEditText,runAs,parts,p,free,onLayoutPreview,onPosition,onBook,ghost,screen,mode='sample',selected,selection,onSelect,onMove,onPage,session,setSession}:Props){
 screen={...screen,elements:screen.elements.map(e=>deviceElement(e,p.device))}
 const look=palette(p), baseData=content[p.kind], synced=liveSelection(),d={...baseData,...synced},Logo=phoneIcons[p.kind]
 function liveSelection(){return mode==='run'?businessSelection(p):undefined}
 const edit=mode==='edit',live=mode==='run'
 const scene=getScene(screen.id),inKit=p.screens.some(s=>s.id==='app-feed')
 const actor=runAs||screen.roles[0]||'a',sessionState=session||initial(p)
 const plannedHome=p.planning?'plan-app-'+(actor==='admin'?'admin':'a')+'-home':undefined
 const [temp,setTemp]=useState<State|null>(null)
 const resume=useRef<(()=>void)|null>(null),replay=useRef(false),restore=useRef<(()=>void)|undefined>(undefined)
 const keepMessage=useRef(false)
 const [overlay,setOverlay]=useState<El>();const booking=p.booking||{date:'12월 18일',time:'14:00'};const [drag,setDrag]=useState<{id:string,x:number,y:number}>();const [saved,setSaved]=useState(false)
 const [info,setInfo]=useState(''),[hover,setHover]=useState(-1)
 const [resize,resizing]=useState<El>()
 const [textTarget,setTextTarget]=useState<TextTarget>()
 useEffect(()=>{setTextTarget(undefined)},[mode,screen.id,selected])
 function startResize(e:React.PointerEvent,el:El,axis:string){
  e.preventDefault();e.stopPropagation()
  if(!edit||!e.isPrimary||propertyLocked(el,axis==='scale'?'scale':axis==='width'?'width':'boxH'))return
  const node=e.currentTarget.parentElement!,box=node.getBoundingClientRect()
  const ratio=box.width/node.offsetWidth||1, x=e.clientX,y=e.clientY
  const style=el.style||{},initialScale=style.scale??100
  let next=el
  const change=(event:PointerEvent)=>{
   const dx=event.clientX-x,dy=event.clientY-y
   const k=Math.abs(dx)>Math.abs(dy)?(2*dx/box.width):dy/box.height
   const value=axis==='scale'?Math.max(35,Math.min(150,Math.round(initialScale*(1+k)))):axis==='width'?Math.max(20,Math.min(generated(el)?.plane?400:100,Math.round((style.width||100)*(1+2*dx/box.width)))):Math.max(24,Math.min(1200,Math.round((box.height+dy)/ratio)))
   const height=axis==='scale'&&style.boxH?{boxH:Math.max(24,Math.min(1200,Math.round(style.boxH*value/initialScale)))}:{}
   next={...el,style:{...style,...height,[axis]:value}}
   resizing(next);onLayoutPreview?.(next)
  }
  const clear=()=>{resizing(undefined);onLayoutPreview?.();removeEventListener('pointermove',change);removeEventListener('pointerup',finish);removeEventListener('pointercancel',clear)}
  const finish=()=>{clear();if(next!==el)onPosition?.(next)}
  addEventListener('pointermove',change);addEventListener('pointerup',finish);addEventListener('pointercancel',clear)
 }
 const body=useRef<HTMLDivElement>(null)
 useLayoutEffect(()=>{
  const b=body.current
  if(!ghost||!b)return
  const previous=b.scrollTop
  const target=b.querySelector<HTMLElement>('[data-ghost=true]')
  if(target)target.scrollIntoView({block:'nearest',inline:'nearest'})
  return ()=>{b.scrollTop=previous}
 },[ghost])
 const [query,setQuery]=useState('')
 useEffect(()=>{setInfo('');setTemp(null);if(!keepMessage.current||!live)setOverlay(undefined);keepMessage.current=false;if(body.current)body.current.scrollTop=0},[screen.id,mode])
 useEffect(()=>{
  if(info){const timer=setTimeout(()=>setInfo(''),2800);return()=>clearTimeout(timer)}
 },[info])
 useEffect(()=>{
  if(edit&&selected)body.current?.querySelector('[data-selected=true]')?.scrollIntoView({block:'nearest',inline:'nearest',behavior:'smooth'})
 },[selected,edit])
 const selectedY=screen.elements.find(s=>s.id===selected)?.style?.y
 useLayoutEffect(()=>{
  const b=body.current,n=b?.querySelector<HTMLElement>('[data-selected=true]')
  if(!edit||!b||!n||ghost||drag)return
  const r=b.getBoundingClientRect(),c=n.getBoundingClientRect(),scale=r.height/b.offsetHeight||1
  if(c.bottom>r.bottom-5&&c.height<r.height-8)b.scrollTop+=(c.bottom-r.bottom+9)/scale
  if(c.top<r.top&&c.height<r.height-8)b.scrollTop-=(r.top-c.top+6)/scale
 },[selectedY,edit])
 const openPage=(id:string)=>{
  if(!live)return
  const dest=p.screens.find(s=>s.id===id)
  if(!dest){onPage?.(id);return} // The editor offers to add a missing destination.
  if(!canVisit(p,dest,actor))return setInfo('현재 역할로 이 화면을 열 수 없어요.')
  onPage?.(id)
 }
 useEffect(()=>{
  if(!live||screen.id!=='app-splash')return
  const el=screen.elements.find(e=>e.type==='app-splash-start')
  if(!el||el.overlay||p.routeSettings?.external.includes(el.id)||el.action!=='navigate'||!el.target||!p.screens.some(s=>s.id===el.target))return
  const timer=setTimeout(()=>openPage(el.target!),2400)
  return()=>clearTimeout(timer)
 },[screen.id,live])
 function act(el:El,subject?:Actor,bypass=false){
  if(live&&p.planning&&!canRun(p,screen,el,actor))return setInfo('현재 역할로 실행할 수 없어요.')
  if(live&&p.routeSettings?.external.includes(el.id))return setInfo('외부로 연결되는 버튼이에요. 미리보기에서는 이동하지 않아요.')
  if(el.overlay&&!bypass&&live){
   resume.current=null
   restore.current=el.overlay.type==='snackbar'&&['request','approve','reject','cancel','navigate','notify'].includes(el.action)&&p.rules.reversible?()=>{
    setSession?.(sessionState);setSaved(saved);onPage?.(screen.id);setInfo('이전 상태로 돌아왔어요.')
   }:undefined
   setOverlay(el)
   if(!['toast','snackbar','top-banner'].includes(el.overlay.type))return
   keepMessage.current=true
  }
  if(!live)return
  if(el.action==='navigate'&&el.target&&el.target.startsWith('app-'))return openPage(el.target)
  if(el.action==='cancel'){
   if(!['pending','confirmed','waiting'].includes(sessionState.members[actor].status))return setInfo('먼저 신청을 완료해 주세요.')
   if(!bypass&&!el.overlay)return setTemp(sessionState)
  }
  if(el.action==='notify'){
   if(el.id==='save'){setSaved(!saved);setInfo(saved?'관심 목록에서 뺐어요.':'관심 목록에 저장했어요.')}
   else setInfo(el.label+' 완료')
   return
  }
  const next=perform(p,focusScreen(p,sessionState,actor,screen.id),{actor,elementId:el.id,subject,expected:el.label})
  setSession?.(next)
  if(next.members[actor].screenId!==screen.id)onPage?.(next.members[actor].screenId)
  else setInfo(describe(p,next,actor))
 }
 const style={fontFamily:p.design.font,'--p-bg':look.bg,'--p-card':look.card,'--p-ink':look.ink,'--p-soft':look.soft,'--p-accent':look.accent,'--p-contrast':contrast(look.accent),'--p-r':look.radius+'px'} as CSSProperties
 const data=sessionState.members[actor]
 const liveStatus=starter(p.kind)||p.planning?describe(p,sessionState,actor):saved?'관심 목록에 저장됨':'아직 저장한 항목이 없어요.'
 const t=['10:30','14:00','16:30']
 const partEdit=(el:El)=>edit&&selected===el.id&&!ghost&&!el.locked?parts:undefined
 const quest=screen.elements.some(isQuestBlock)
 const open=p.planning?.composition
 const conceptHome=!!p.concept&&screen.id===plannedHome
 const homeLayout=open&&plannedHome===screen.id?openLayout(open):undefined
 function renderTemplate(el:El,view:Project){
  if(generated(el))return <BuiltBlock key={JSON.stringify([p.id,actor,live,el.id])} drafts={drafts} p={view} el={el} live={live} navigate={name=>{
   const dest=p.screens.find(s=>s.name===name)
   if(dest)openPage(dest.id)
   else setInfo(previewHome&&p.composed?.outline?.screens.some(s=>s.name===name)?name+' 화면은 이 홈을 선택하면 함께 만들어요.':'이동할 화면의 이름이 바뀌었거나 삭제됐어요.')
  }} move={el.target||el.overlay||el.action!=='demo'?()=>el.action==='navigate'&&el.target&&!el.overlay?openPage(el.target):act(el):undefined}/>
  const s=el.style||{}
  if(conceptHome&&el.type==='title'&&!el.locked&&el.id===screen.elements.find(e=>e.type==='title')?.id)return <ConceptTitle p={p} el={el}/>
  const tool=toolFrom(el)
  if(tool)return <OpenTool live={live} kind={tool} subject={el.label} sessionId={p.id} accent={s.bg||palette(view).accent}/>
  if(homeLayout&&open&&el.type==='title'&&el.id.endsWith('-home-0'))return <OpenTitle el={el} open={open}/>
  if(el.tag==='avatar'&&el.type==='card'&&p.avatar)return <div className="av-piece" style={{background:s.bg,borderRadius:s.radius}}><Avatar spec={p.avatar}/></div>
  if(isDeliveryBlock(p,el))return <Delivery p={p} el={el} live={live}/>
  if(isNicheBlock(p,el))return <Niche p={p} el={el} live={live}/>
  if(isQuestBlock(el))return <QuestBlock useConceptArt p={p} el={el} live={live}
    go={id=>{
     if(el.overlay||p.routeSettings?.external.includes(el.id))return act(el)
     if(el.tag==='quest-nav'||el.action==='navigate')openPage(id)
     else if(el.action!=='none')act(el)
    }}/>
  if(el.type.startsWith('app-'))return <ScreenBlock parts={partEdit(el)} book={onBook} live={live} p={p} el={el} go={id=>{if(id==='app-collection'&&el.type==='app-cards-cta'||replay.current||el.action==='demo'||el.action==='navigate'&&!el.overlay)openPage(id);else if(el.action!=='none')act(el)}} info={setInfo}/>
  if(el.type.startsWith('fix-'))return <Remedy p={p} el={el}/>
 }
 function render(el:El){
  const view=elementProject(p,el)
  const s=el.style||{}
  const template=renderTemplate(el,view)
  if(template)return template
  if(synced&&el.type==='hero'&&el.label===baseData.item)el={...el,label:synced.item}
  if(synced&&el.type==='detail'&&el.label===baseData.detail)el={...el,label:synced.detail}
  const css:CSSProperties={color:s.color||(s.bg?contrast(s.bg):undefined),background:s.bg,borderRadius:s.radius,fontWeight:s.weight,fontFamily:s.font,fontSize:s.size,textAlign:s.align,padding:s.pad,minHeight:s.height,boxShadow:s.shadow==null?undefined:s.shadow?'0 6px 13px #121c3828':'none',justifyContent:s.align?({left:'flex-start',right:'flex-end',center:'center'} as const)[s.align]:undefined}
  const common={style:css,className:'ph-'+el.type}
  const subject=el.action==='approve'||el.action==='reject'?p.roles.find(r=>sessionState.members[r.id].status==='pending')?.id:undefined
  css.letterSpacing=s.tracking
  const handle=()=>{if(el.overlay||el.action!=='none'&&el.action!=='demo')act(el,subject)}
  if(el.type.startsWith('pro-'))return <Extra p={view} el={el} onAction={handle} booking={booking} onBooking={onBook}/>
  if(items.some(i=>i.id===el.type))return <div style={{...css,'--override-font':s.font||p.design.font,'--override-fg':s.color,'--override-radius':s.radius!=null?s.radius+'px':undefined,'--override-size':s.size?s.size+'px':undefined,'--override-weight':s.weight} as CSSProperties} className="ph-demo" data-app-tone={view.composed?(view.design.dark?'dark':'light'):undefined} onClick={e=>{e.stopPropagation();if((e.target as HTMLElement).closest('button'))handle()}}><Demo id={el.type} label={el.label} variant={el.variant||view.design.shape} speed={s.speed} position={el.placement} accent={s.bg} showcase={!live}/></div>
  if(el.type==='hero')return <div {...common}><div className="ph-image">{p.kind==='cafe'?<Coffee size={92} strokeWidth={1.3}/>:<img draggable={false} src={art(p.kind)} alt=""/>}<span>{d.price}</span></div>
    <strong data-edit-label="label">{el.label}</strong><small>{p.kind==='pet'||p.kind==='study'?<CalendarDays size={15}/>:<MapPin size={15}/>}{p.kind==='pet'?booking.date+' · '+booking.time:d.info}</small></div>
  if(el.type==='times')return <div {...common}><b data-edit-label="label">{el.label}</b><div>{t.map((v,i)=><button key={v} aria-pressed={booking.time===v} onClick={()=>onBook?.({...booking,time:v})}>{v}</button>)}</div></div>
  if(el.type==='field')return <input {...common} data-edit-label="label" aria-label={el.label} placeholder={el.label} onKeyDown={e=>{if(e.key==='Enter')setInfo('입력한 내용을 이 화면에 보관했어요.')}} onChange={e=>setQuery(e.target.value)}/>
  if(el.type==='status')return <div {...common}><b>{p.kind==='pet'&&!p.planning?booking.date+' · '+booking.time:el.label}</b><p>{liveStatus}</p>{actor==='admin'&&p.roles.filter(r=>r.id!=='admin').map(r=><div className="ph-person" key={r.id}>{r.name}<b>{statusText[sessionState.members[r.id].status]}</b></div>)}</div>
  if(['button','link'].includes(el.type)){
    const locked=el.action==='request'&&['pending','confirmed','waiting'].includes(data.status)
    if(plannedHome===screen.id&&el.action==='navigate'&&el.target?.startsWith('plan-app-')){
      const feature=el.target.split('-')[3]
      const Mark=actionIcon(feature)||({date:CalendarDays,stats:LineChart,request:CalendarClock,search:Search,map:Map,gallery:Image,
        messages:MessageCircle,note:FilePenLine,admin:ShieldCheck,manage:ListChecks,cart:ShoppingBag,alerts:BellRing,
        pay:Wallet,saved:Heart,review:Star,history:Clock3} as Record<string,typeof Layers>)[feature]||Layers
      return <button {...common} data-plan-entry={feature} onClick={()=>act(el,subject)}>
        <span className="pl-entry-icon" aria-hidden="true"><Mark size={20} strokeWidth={1.85}/></span>
        <span data-edit-label="label">{el.label}</span>
        {el.type==='button'?<ArrowUpRight size={20}/>:<ChevronRight size={17}/>}
      </button>
    }
    return <button {...common} data-edit-label="label" disabled={live&&el.action==='none'} onClick={()=>act(el,subject)}>
      {el.id==='save'&&saved?'저장됨 · 삭제':live&&locked?statusText[data.status]:el.label}{el.type==='link'&&el.action==='navigate'&&<ChevronRight size={15}/>}
    </button>
  }
  return <div {...common} data-edit-label="label">{el.label}</div>
 }
 const variant=selectedVariant(p)
 const blueprint=p.composed?.outline
 // A finished app can have just its home left after screens are deleted.
 const previewHome=variant?.pages.length===1&&p.screens.length===1&&screen.name==='홈'&&(blueprint?.screens.length??0)>1
 const originalHome=plannedHome||(screen.id==='home'&&inKit?'app-feed':'home')
 const homeId=p.screens.some(s=>s.id===originalHome)?originalHome:
  p.journey?.find(id=>p.screens.some(s=>s.id===id&&s.roles.includes(actor)))??p.screens.find(s=>s.roles.includes(actor))?.id
 const local=p.composed?.origin==='local'&&!!variant?.suggestedDock&&!blueprint?.tabs
 // Checking a booking, one product or a placed order is a step on the way, not a place in the menu.
 const places=p.screens.filter(s=>!s.elements.some(e=>/^(?:review|detail|placed|sendcheck|sent|talk|comments|meetup|spotinfo|guide|called|stops|reader|recipe)$/.test(e.block?.part?.view||'')||e.block?.part?.view==='player'&&e.block.part.fields?.[0]==='보기'))
 const plannedTabs=blueprint?.tabs?.filter(t=>previewHome||p.screens.some(s=>s.name===t.target))||
  (local&&places.length<=5&&new Set(places.map(s=>s.name)).size===places.length?places.map(s=>{
   const options:Record<string,[string,string]>={
    camera:['공부방','video'],timer:['타이머','timer'],photo:['사진','image'],people:['친구','user'],invite:['초대','send'],
    checklist:['할 일','check'],chat:['대화','chat'],chart:['통계','chart'],progress:['진행','activity'],list:['모아보기','bookmark'],
    cards:['둘러보기','compass'],calendar:['일정','calendar'],field:['기록','edit'],choice:['분류','grid'],map:['지도','map'],
    audio:['소리','mic'],search:['검색','search'],stats:['요약','chart'],counter:['수량','plus'],vote:['투표','check']
   }
   const kind=s.elements.find(e=>e.block?.kind&&e.block.kind!=='text'&&e.block.kind!=='button')?.block?.kind
   const [short,icon]=s.id==='home'?['홈','home']:kind==='camera'&&!/공부|스터디|열품타/.test(p.idea)?['카메라','camera']:
     options[kind||'']||[s.name.slice(0,4),'grid']
   return {label:s.id!=='home'&&s.name.length<=4?s.name:short,target:s.name,icon}
  }):[])
 const tabbed=plannedTabs.length>1
 const canvas=screen.elements.some(e=>generated(e)?.plane)?variant?.canvas:undefined
 const hints=canvas?legibility(screen.elements,p.design.canvas||variant!.bg):undefined
 const openTab=(name:string)=>{
  const dest=p.screens.find(s=>s.name===name)
  if(dest)return live?openPage(dest.id):onPage?.(dest.id)
  if(live&&previewHome)setInfo(name+' 화면은 이 홈을 선택하면 함께 만들어요.')
 }
 const launch=p.composed&&p.screens.some(s=>s.name==='홈')&&screen.name==='시작 화면'
 const dragging=drag&&screen.elements.find(e=>e.id===drag.id)
 const groupPreview=drag&&dragging?.group?shiftedGroup(screen.elements,dragging,drag.x-(dragging.style?.x??0),drag.y-(dragging.style?.y??0),!!body.current&&getComputedStyle(body.current).display==='flex'):undefined
 const launchLinked=launch&&screen.elements.some(e=>e.action==='navigate'||e.block?.kind==='layout'&&e.block.items.some(line=>line.includes('|button|')&&line.includes('target=홈')))
 const menu=p.composed&&!launch&&p.screens.some(s=>s.name==='홈')?p.screens.filter(s=>s.name!=='시작 화면'):p.screens
 return <div data-reference={local?variant.nav:undefined} data-launch={launch||undefined} data-screen={screen.id} className={'ph-frame ph-'+mode+(scene?' ph-app':'')+(p.device==='Android'?' ph-android':'')} data-look={p.design.shape} data-night={p.design.dark}
   data-taste={p.taste?.structure} data-large={p.taste?.large} data-t-motion={p.taste?.motion} data-plan-home={plannedHome===screen.id||undefined}
   data-concept={p.concept} data-oh={p.concept?undefined:homeLayout} data-open={open?'yes':undefined}
   data-home-layout={screen.elements.some(e=>e.block?.panel?.zone)?variant?.compositionId:undefined} data-composed={variant?.nav} data-craft={visualCraft(variant)} style={{...style,...compositionVars(p,screen.elements.map(e=>e.block),look),...(p.taste?{'--taste-gap':p.taste.spacing+'px'}:{})} as CSSProperties}>
   {tabbed&&!launch&&(variant?.canvas&&!variant.dock?
    <RibbonNav recipe={variant.canvas.nav} paper={p.design.canvas||look.bg} tabs={plannedTabs} tabIcons={variant.tabIcons} current={screen.name} mode={mode} nav={variant.nav} open={openTab}/>:
    <AppNavigation tabs={plannedTabs} tabIcons={variant?.tabIcons} current={screen.name} mode={mode} nav={variant?.nav||'bar'} dock={variant?.dock??variant?.suggestedDock} open={openTab}/>)}
   {!tabbed&&p.composed&&menu.length>1&&!launchLinked&&<div className="co-nav">
    <nav aria-label="앱 화면">{menu.length>4?<select aria-label="화면 이동" value={screen.id} onChange={e=>live?openPage(e.target.value):onPage?.(e.target.value)}>
     {menu.map(x=><option key={x.id} value={x.id}>{x.name}</option>)}
    </select>:menu.map(x=><button key={x.id} aria-current={x.id===screen.id?'page':undefined} onClick={()=>live?openPage(x.id):onPage?.(x.id)}>{x.name}</button>)}</nav>
   </div>}
   <div className="ph-stats"><b>9:41</b><i/><span><Signal size={14} strokeWidth={3}/><Wifi size={14}/><BatteryFull size={19}/></span></div>
   {!scene&&!p.composed&&<div className="ph-nav">{homeId&&screen.id!==homeId&&(plannedHome?!isSignIn(screen):actor!=='admin')?<button aria-label="처음 화면" onClick={()=>onPage?.(homeId)}><ChevronLeft size={19}/></button>:quest?<Sprout size={20}/>:<Logo size={19} strokeWidth={2.4}/>}<b>{screen.id==='home'||quest&&screen.id===plannedHome?p.name:screen.name}</b>
     {live&&screen.id==='home'?<button aria-label="관심 표시" onClick={()=>{setSaved(!saved);setInfo(saved?'관심 표시를 해제했어요.':'관심 목록에 추가했어요.')}}><Heart size={19} fill={saved?'currentColor':'none'}/></button>:quest?null:<Sparkles size={18}/>}</div>}
   <div key={screen.id} data-live={live} ref={body} className="ph-scroll" style={{rowGap:screenGap(screen,p.device)}} data-canvas={canvas?.height} data-dragging={!!drag} onClick={e=>{if(edit&&selected&&e.target===e.currentTarget)onSelect?.('')}} onDragOver={e=>{if(edit)e.preventDefault()}} onDrop={e=>{e.preventDefault();onMove?.(e.dataTransfer.getData('text/plain'),screen.elements.length);setHover(-1)}}>
    {canvas&&<div aria-hidden style={{height:units(canvas.height)}}/>}
    {renderLayers(screen.elements,p,live,setInfo,(original,i)=>{
     const el=resize?.id===original.id?resize:original
     if(live&&p.planning&&!canRun(p,screen,el,actor))return null
     const writing=edit&&textTarget?.id===el.id&&selected===el.id&&!ghost&&!el.locked?textTarget:undefined
     const shift=groupPreview===undefined?(drag?.id===el.id?drag:undefined):groupPreview?.get(el.id)
     const size=(el.style?.scale??100)/100
     const width=(el.style?.width??100)*Math.min(1,size)
     const {motion,duration}=entranceFor(p,el)
     const view=elementProject(p,el),colors=palette(view)
     const offsetY=shift?.y??(el.zone==='top'||el.zone==='bottom'?undefined:el.style?.y)
     const cell=independentOffset(el)&&el.type!=='app-my-editprofile'
     const frozen=el.frozen?{...compositionVars(view,undefined,colors),fontFamily:view.design.font||'Pretendard','--p-bg':colors.bg,'--p-card':colors.card,'--p-ink':colors.ink,'--p-soft':colors.soft,'--p-accent':colors.accent,'--p-contrast':contrast(colors.accent),'--p-r':colors.radius+'px','--taste-gap':view.taste?.spacing+'px'}:{}
     const plane=canvas&&generated(el)?.plane
     const pass=live&&el.block?.kind==='text'&&!el.overlay&&['none','demo'].includes(el.action)
     return <div data-plane={plane?(pass?'pass':'active'):undefined} key={el.id+mode+el.type} className={'ph-el'+(hover===i?' ph-drop':hover===i+.5?' ph-drop-end':'')} style={{...frozen,...hints?.get(el.id),animationDuration:duration===undefined?undefined:duration+'ms',...(plane?layerStyle(plane,el.style,shift&&{x:shift.x??el.style?.x??0,y:shift.y??el.style?.y??0}):{width:width+'%',left:shift?.x??el.style?.x,top:cell?offsetY:undefined,marginTop:cell?undefined:offsetY}),zIndex:selected===el.id?4:undefined} as CSSProperties}
      data-co-span={generated(el)?.span} data-part-active={!!partEdit(el)?.active} data-app={el.type.startsWith('app-')} data-layer-type={el.type} data-zone={drag?.id===el.id?'body':el.zone} data-ghost={ghost===el.id} data-element={el.id} data-selected={edit&&selected===el.id} data-multi={edit&&!!selection&&selection.length>1&&selection.includes(el.id)} data-effect={motion}
      onPointerDown={e=>{
       if(!edit||!free||propertyLocked(el,'x')||propertyLocked(el,'y')||!e.isPrimary||e.button!==0||e.pointerType==='touch'&&selected!==el.id)return
       const b=body.current!
       const initialScroll=b.scrollTop
       e.preventDefault();onSelect?.(el.id)
       const startX=e.clientX,startY=e.clientY,scale=e.currentTarget.getBoundingClientRect().width/e.currentTarget.offsetWidth
       const reach=plane?360:130,minY=plane?-Math.round(plane.y*b.clientWidth/360):i===0?0:-300
       const xy=(ev:PointerEvent)=>({id:el.id,x:Math.max(-reach,Math.min(reach,Math.round((el.style?.x||0)+(ev.clientX-startX)/scale))),y:Math.max(minY,Math.min(1200,Math.round((el.style?.y||0)+(ev.clientY-startY)/scale+b.scrollTop-initialScroll)))})
       const pointerId=e.pointerId,threshold=e.pointerType==='touch'?6:4
       let moving=false
       const move=(ev:PointerEvent)=>{
        if(ev.pointerId!==pointerId)return
        if(!moving&&Math.hypot(ev.clientX-startX,ev.clientY-startY)<threshold)return
        moving=true
        const rect=b.getBoundingClientRect()
        if(ev.clientY>rect.bottom-24&&ev.clientY>startY)b.scrollTop+=7
        if(ev.clientY<rect.top+24&&ev.clientY<startY)b.scrollTop-=7
        const point=xy(ev)
        setDrag(point)
        onLayoutPreview?.({...el,style:{...el.style,x:point.x,y:point.y}})
       }
       const clearDrag=()=>{setDrag(undefined);onLayoutPreview?.();window.removeEventListener('pointermove',move);window.removeEventListener('pointerup',done);window.removeEventListener('pointercancel',clearDrag)}
       const done=(ev:PointerEvent)=>{
        if(ev.pointerId!==pointerId)return
        clearDrag()
        if(!moving)return
        const {x,y}=xy(ev)
        if(x!==(el.style?.x||0)||y!==(el.style?.y||0))onPosition?.({...el,zone:'body',style:{...el.style,x,y}})
       }
       window.addEventListener('pointercancel',clearDrag)
       window.addEventListener('pointermove',move);window.addEventListener('pointerup',done)
      }}
      onDoubleClick={e=>{
       if(!edit||!onEditText||ghost||el.locked||(e.target as HTMLElement).closest('.pn-handle'))return
       const target=textAt(e.currentTarget,el,e.clientX,e.clientY)
       if(target){e.preventDefault();setTextTarget(target)}
      }}
      draggable={edit&&!free&&!el.locked&&!partEdit(el)?.active&&!writing} role={edit&&!writing?'button':undefined} aria-label={edit?el.label+' 선택':undefined} tabIndex={edit?0:undefined}
      onDragStart={e=>{e.dataTransfer.setData('text/plain',el.id);onSelect?.(el.id)}} onDragOver={e=>{if(edit){e.preventDefault();const r=e.currentTarget.getBoundingClientRect();setHover(e.clientY>r.top+r.height*.6?i+.5:i)}}} onDragEnd={()=>setHover(-1)} onDragLeave={()=>setHover(-1)}
      onDrop={e=>{e.stopPropagation();e.preventDefault();if(edit){const data=e.dataTransfer.getData('text/plain');const r=e.currentTarget.getBoundingClientRect();const after=e.clientY>r.top+r.height*.6;onMove?.(data,i+(after?1:0),el.id)}setHover(-1)}}
      onClickCapture={e=>{
       if(live&&!replay.current&&el.style?.pressEffect)playInteraction(e.currentTarget,el.style,'press')
       if(live&&p.routeSettings?.external.includes(el.id)){
        e.stopPropagation();e.preventDefault();act(el);return
       }
       const button=(e.target as HTMLElement).closest('button')
       if(!live||!button||replay.current||!el.overlay||!el.type.startsWith('app-')||!isButton(el)||button.classList.contains('pc-album'))return
       if(['toast','snackbar','top-banner'].includes(el.overlay.type)){
        restore.current=undefined;resume.current=null;setOverlay(el);keepMessage.current=true;replay.current=true;queueMicrotask(()=>{replay.current=false});return
       }
       e.preventDefault();e.stopPropagation()
       resume.current=()=>{replay.current=true;try{button.click()}finally{replay.current=false}}
       restore.current=undefined;setOverlay(el)
      }}
      onClick={()=>{if(edit)onSelect?.(el.id);if(live&&!['link','button'].includes(el.type)&&!['none','demo'].includes(el.action))act(el)}}
      onKeyDown={e=>{if(edit&&(e.key==='Enter'||e.key===' ')){e.preventDefault();onSelect?.(el.id)}}}>
      <div inert={!live&&!partEdit(el)} className="pn-content" data-forced={!!el.style?.boxH} style={plane?undefined:{zoom:size,height:el.style?.boxH?el.style.boxH/size:undefined}}>{render(el)}</div>{edit&&el.overlay&&<span className='ph-badge' title='팝업 연결됨'>↗</span>}
      {writing&&<InlineText target={writing} limit={el.block?64:80} finish={text=>{
       setTextTarget(undefined)
       if(text!==undefined)onEditText?.(writing.tab,text)
      }}/>}
      {edit&&el.locked&&<span className="ph-lock" title="잠김"><Lock size={12}/></span>}
      {edit&&free&&selected===el.id&&!el.locked&&!ghost&&!writing&&!partEdit(el)?.active&&<>
       {['width','boxH','scale'].map((axis,n)=><button key={axis} type="button" tabIndex={-1} className={'pn-handle pn-'+axis} aria-label={['너비 조절','높이 조절','크기 조절'][n]} title={['너비 조절','높이 조절','비율 조절'][n]} onPointerDown={ev=>startResize(ev,el,axis)} onDragStart={ev=>{ev.stopPropagation();ev.preventDefault()}} onClick={e=>e.stopPropagation()}/>)}
       {resize?.id===el.id&&<span className="pn-dims">{Math.round(width)}% 너비 · {Math.round(size*100)}% 배율{el.style?.boxH?' · '+el.style.boxH+'px':''}</span>}
      </>}
     </div>
    })}
    {live&&query&&screen.id==='home'&&!starter(p.kind)&&<p className="ph-detail">‘{query}’ 관련 예시 · {p.kind==='cafe'?'연남 로스터리':p.name}</p>}
    {edit&&drag&&<div className="pk-drag-label">X {drag.x} · Y {drag.y}</div>}
    {edit&&!screen.elements.length&&<p className="ph-detail">UI 요소를 추가해 보세요</p>}
   </div>
   {scene&&<TabBar p={p} id={screen.id} live={live} go={id=>onPage?.(id)}/>}
   {edit&&ghost&&screen.elements.filter(e=>e.id===ghost&&e.overlay).map(e=><div className="ph-ghost-layer" key={e.id+e.overlay?.type} inert><Layer p={p} el={e} booking={booking} close={()=>{}} confirm={()=>{}}/></div>)}
   {live&&info&&!temp&&!overlay&&<div role="status" className="ph-info">{info}</div>}
   {live&&overlay&&<Layer p={p} el={overlay} booking={booking} message={info} undo={restore.current} close={()=>{setOverlay(undefined);keepMessage.current=false}} confirm={selection=>{
    if(resume.current)resume.current()
    else act(overlay,['approve','reject'].includes(overlay.action)?p.roles.find(r=>sessionState.members[r.id].status==='pending')?.id:undefined,true)
    if(selection&&overlay.action==='notify'&&overlay.id!=='save')setInfo(selection)
   }}/>}
   {live&&temp&&<CancelFlow project={p} onConfirm={()=>setSession?.(perform(p,focusScreen(p,temp,actor,screen.id),{actor,elementId:screen.elements.find(e=>e.action==='cancel')!.id,expected:'요청 취소'}))} onUndo={()=>setSession?.(temp)} onClose={()=>setTemp(null)}/>}
   <i className="ph-line"/>
 </div>
}
