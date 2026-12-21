import {useLayoutEffect,useRef,useState,type CSSProperties,type ComponentProps,type KeyboardEvent} from 'react'
import {House,UserRound,Bookmark,History,CalendarDays,Compass,Search,Map,Plus,PenLine,Image,
 Settings2,MessageCircle,Heart,ChartNoAxesColumn,ClipboardList,LayoutGrid,Camera,Mic,ScanLine,Clock3,
 type LucideIcon} from 'lucide-react'
import type {AppNavigation} from './AppNavigation'
import {CraftGlyph,iconNames,semanticIcon} from './CraftGlyph'
import {contrast} from './generate'
import {ribbonLayout,type Ribbon} from './RibbonModel'
import './ribbon.css'

type Props=ComponentProps<typeof AppNavigation>&{recipe:Ribbon;paper?:string}

const controls:Partial<Record<string,LucideIcon>>={
 home:House,user:UserRound,settings:Settings2,bookmark:Bookmark,edit:PenLine,chat:MessageCircle,compass:Compass,
 calendar:CalendarDays,search:Search,map:Map,image:Image,plus:Plus,heart:Heart,chart:ChartNoAxesColumn,
 list:ClipboardList,grid:LayoutGrid,camera:Camera,mic:Mic,scan:ScanLine,clock:Clock3,history:History,
}

// Protect familiar controls (for instance an arbitrary path for settings could
// resemble a destructive action). Keep complete bespoke pictograms on creative
// destinations with visible titles. Manual choices take precedence throughout.
function destination({icon,label}:Props['tabs'][number]){
 const role=semanticIcon(icon,label)
 if(!Object.hasOwn(iconNames,role))return 'grid'
 if(['grid','list','activity','clock'].includes(role)){
  if(/오늘|내일|주간|today|schedule/i.test(label))return 'calendar'
  if(/기록|최근|이력|history|recent/i.test(label))return 'history'
  if(/발견|둘러보기|탐색|explore/i.test(label))return 'compass'
 }
 return role
}
function illustration(name:string,path?:string){
 if(!path||!['image','map','box','compass','leaf','moon','star','sun','bolt','heart'].includes(name))return
 if(name==='map'&&!/[aqc]/i.test(path))return
 if(!/z/i.test(path)||(path.match(/[mlaqcvhs]/gi)||[]).length<3)return
 if((path.match(/-?\d+(?:\.\d+)?/g)||[]).some(v=>Math.abs(Number(v))>24))return
 return path
}

function move(event:KeyboardEvent<HTMLButtonElement>,i:number,n:number){
 if(event.ctrlKey||event.altKey||event.metaKey)return
 const key=event.key
 const j=key==='Home'?0:key==='End'?n-1:key==='ArrowRight'?(i+1)%n:key==='ArrowLeft'?(i+n-1)%n:-1
 if(j===-1)return
 event.stopPropagation()
 event.preventDefault()
 event.currentTarget.parentElement?.querySelectorAll('button')[j]?.focus({preventScroll:true})
}

export function RibbonNav({recipe:r,tabs,current,mode,open,tabIcons,paper='#ffffff'}:Props){
 const ref=useRef<HTMLElement>(null)
 const [viewport,width]=useState(306)
 const menu=tabs.slice(0,5)
 useLayoutEffect(()=>{
  const el=ref.current
  if(!el)return
  const measure=()=>{if(el.clientWidth)width(el.clientWidth)}
  measure()
  const observer=new ResizeObserver(measure)
  observer.observe(el)
  return ()=>observer.disconnect()
 },[menu.length])
 if(menu.length<2)return null
 const overrides=menu.map(t=>tabIcons&&Object.hasOwn(tabIcons,t.target)&&Object.hasOwn(iconNames,tabIcons[t.target])?tabIcons[t.target]:undefined)
 const names=menu.map((tab,i)=>overrides[i]||destination(tab))
 const clearSymbols=new Set(names).size===names.length&&names.every(name=>!['grid','list','plus','activity'].includes(name))
 const {format,slots,inset,size,icon,gap,height,emblem}=ribbonLayout(r,menu.map(t=>t.label),viewport,clearSymbols,overrides.some(Boolean))
 const base=r.fill==='none'?paper:r.fill
 const active=r.active==='none'?base:r.active
 const ink=contrast(base,r.ink)
 const px=(d:number)=>Math.round(d*viewport/3.6)/100
 const radius=Math.min(height/2,px(r.radius))
 const floating=inset>3&&base.toLowerCase()!==paper.toLowerCase()
 const filled=active.toLowerCase()!==base.toLowerCase()
 const activeSlot=slots.find(s=>menu[s.index].target===current)
 const top=r.top
 const text=format==='text',stack=format==='stack'
 // Use a high-contrast accent itself as ink on flush bars. Where the accent
 // is a subtle wash, put it behind the glyph and keep the caption on paper.
 const accentInk=filled&&contrast(base,active)===active
 const rule=!filled||accentInk&&stack&&(inset===0||!floating||r.height<=54)
 const badge=!rule&&stack&&r.height>=64&&r.radius>=16&&contrast(base,r.selected)===r.selected
 const selected=rule&&filled?active:contrast(badge?base:active,r.selected)
 const selectedInset=stack?4:Math.max(5,(height-36)/2)
 const markerPad=activeSlot?Math.min(format==='inline'?3:6,Math.max(3,(activeSlot.width-42)/2)):0
 const ring=activeSlot?Math.min((height-selectedInset*2)/2,Math.max(radius-4,px(r.corners[activeSlot.index]||0))):0
 const accent=slots.find(({index:i})=>!top&&stack&&r.lifts[i]>=12&&
   ['plus','camera','mic','edit','play','scan'].includes(names[i]))
 const lift=accent?Math.min(6,px(r.lifts[accent.index])):0
 const stroke=r.stroke==='none'||r.stroke.toLowerCase()===base.toLowerCase()?'transparent':r.stroke
 const gapY=Math.max(floating?5:0,Math.min(px(r.bottom),12))
 const weight=Math.min(640,Math.max(500,r.weight-125))
 const badgeHeight=icon+6
 const badgeWidth=activeSlot&&Math.min(icon+20,activeSlot.width-6)
 return <nav aria-label={top?'상단 메뉴':'하단 메뉴'} ref={ref} className="uip-dock uip-ribbon"
  data-ribbon={top?'top':'bottom'} data-size={menu.length} data-format={format} data-floating={floating||undefined}
  style={{height:height+lift,marginTop:top?4:gapY,marginBottom:top?gapY:Math.min(gapY,7),order:top?-1:1}}>
  <div aria-hidden="true" className="uip-track" style={{left:inset,right:inset,height,
   background:base,borderRadius:radius,boxShadow:'inset 0 0 0 1px '+stroke}}/>
  {activeSlot&&<div aria-hidden="true" className="uip-indicator" style={rule?{
    background:selected,left:activeSlot.left+activeSlot.width*.31,width:activeSlot.width*.38,bottom:top||!stack?2:height-3,height:2.5,borderRadius:3
   }:badge&&badgeWidth?{
    background:active,left:activeSlot.left+(activeSlot.width-badgeWidth)/2,width:badgeWidth,
    bottom:(height+size*1.16+gap-badgeHeight)/2,height:badgeHeight,borderRadius:ring
   }:{
    background:active,left:activeSlot.left+markerPad,width:activeSlot.width-2*markerPad,
    bottom:selectedInset+(activeSlot===accent?lift:0),height:height-2*selectedInset,borderRadius:ring
   }}/>}
  {slots.map(({index:i,width:w,left},order)=>{
   const tab=menu[i]
   const isActive=tab.target===current
   const showIcon=(!text&&(emblem==null||i===emblem))||!!overrides[i]
   const showText=format!=='symbol'
   const drawing=!overrides[i]&&showText?illustration(names[i],r.glyphs?.[i]):undefined
   const Glyph=controls[names[i]]
   const raised=i===accent?.index
   const width=raised?icon+lift:icon
   const style={left,width:w,bottom:0,height:height+(raised?lift:0),borderRadius:Math.min(radius,14),
    '--tile':isActive&&!rule?active:base,'--rib-tone':isActive?selected:ink,'--rib-icon':width+'px','--rib-gap':(showText&&showIcon?gap:0)+'px',
    fontSize:size,fontWeight:isActive?weight+135:weight,
    color:isActive?selected:ink,flexDirection:format==='inline'?'row':'column'} as CSSProperties
   return <button key={tab.target} type="button" title={tab.label} aria-label={tab.label}
    aria-current={isActive?'page':undefined} style={style} disabled={mode==='sample'}
    data-raised={raised||undefined} onClick={()=>open(tab.target)} onKeyDown={e=>move(e,order,slots.length)}>
    {showIcon&&(drawing?<svg className="ui-glyph" data-drawn="" aria-hidden="true" width={width} height={width}
     viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round">
     <path d={drawing}/>
    </svg>:Glyph&&!overrides[i]?
     <Glyph data-glyph={names[i]} aria-hidden="true" size={width} data-lit={isActive||undefined} className="ui-glyph"/>:
     <CraftGlyph name={names[i]} fixed active={isActive} size={width}/>)}
    {showText&&<span>{tab.label}</span>}
   </button>
  })}
 </nav>
}
