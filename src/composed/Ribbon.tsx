import {useLayoutEffect,useRef,useState,type CSSProperties,type ComponentProps,type KeyboardEvent} from 'react'
import type {AppNavigation} from './AppNavigation'
import {CraftGlyph,iconNames,semanticIcon} from './CraftGlyph'
import {contrast} from './generate'
import {ribbonPositions,type Ribbon} from './RibbonModel'
import './ribbon.css'

type Props=ComponentProps<typeof AppNavigation>&{recipe:Ribbon;paper?:string}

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
 const slots=ribbonPositions(r,menu.length,viewport)
 const overrides=menu.map(t=>tabIcons&&Object.hasOwn(tabIcons,t.target)?tabIcons[t.target]:undefined)
 const drawings=menu.map((_,i)=>!overrides[i]?r.glyphs?.[i]:undefined)
 const names=menu.map((tab,i)=>{
  const name=overrides[i]||semanticIcon(tab.icon,tab.label)
  return Object.hasOwn(iconNames,name)?name:'grid'
 })
 const symbols=menu.map((_,i)=>drawings[i]||names[i])
 // A different display mode on almost every destination is difficult to
 // scan. Preserve the emphasis and use the prevailing mode on peer tabs.
 const modes=menu.map((_,i)=>!r.icons[i]?0:!r.labels[i]?1:r.inline[i]?3:2)
 const rank=(v:number)=>modes.reduce<number>((s,m,i)=>s+(m===v?1+(r.widths[i]||0)/720:0),0)
 const incoherent=new Set(modes).size>2
 const baseMode=[...new Set(modes)].sort((a,b)=>rank(b)-rank(a))[0]
 const base=r.fill==='none'?paper:r.fill
 const active=r.active==='none'?base:r.active
 const ink=contrast(base,r.ink),selected=contrast(active,r.selected)
 const scale=viewport/360
 const px=(d:number)=>Math.round(d*scale*100)/100
 const height=Math.max(44,px(r.height))
 const raised=px(Math.max(0,...r.lifts))
 const inset=Math.min(px(r.inset),Math.max(0,(viewport-44*menu.length)/2))
 const bottom=px(r.bottom)
 return <nav aria-label={r.top?'상단 메뉴':'하단 메뉴'} ref={ref} className="uip-dock uip-ribbon"
  data-ribbon={r.top?'top':'bottom'} data-size={menu.length}
  style={{height:height+raised,marginBottom:bottom,order:r.top?-1:1}}>
  <div aria-hidden="true" className="uip-track" style={{left:inset,right:inset,height,
   background:r.fill==='none'?'transparent':base,borderRadius:px(r.radius),
   boxShadow:r.stroke==='none'?undefined:'inset 0 0 0 1px '+r.stroke}}/>
  {slots.map(({index:i,width:w,left},order)=>{
   const tab=menu[i]
   const isActive=tab.target===current
   const custom=isActive||!!r.lifts[i]||!!overrides[i]
   const display=incoherent&&!custom?baseMode:modes[i]
   const showIcon=display!==0||!!overrides[i]
   // Do not leave two destinations with the same unlabelled glyph, including
   // when the user replaces an icon after generation.
   const showText=!showIcon||display!==1||symbols[i]==='grid'||symbols.indexOf(symbols[i])!==symbols.lastIndexOf(symbols[i])
   const advance=Array.from(tab.label,c=>c===' '?.28:c.charCodeAt(0)<128?.63:.93).reduce((a,b)=>a+b,0)
   const size=Math.max(10,Math.min(px(showIcon?r.size:Math.max(13,r.size)), (w-5)/Math.max(1,advance)))
   const gap=showIcon&&showText?px(r.gap):0
   const preferred=Math.max(15,px(r.icon))
   const inline=display===3&&(!showText||!showIcon||preferred+gap+advance*size<=w-6)
   const icon=Math.max(13,Math.min(w-7,preferred,height-7-(showText&&!inline?size*1.18+gap:0)))
   const lift=px(r.lifts[i]??0)
   const radius=px(r.corners[i]??r.radius)
   const tile=isActive?active:base
   const bg=isActive&&r.active!=='none'||lift?tile:'transparent'
   const plate=bg!=='transparent'
   const style={left,width:w,bottom:lift,height,borderRadius:radius,
    '--tile':tile,'--rib-icon':icon+'px','--rib-gap':(inline?gap:Math.min(gap,Math.max(0,height-7-size*1.18-icon)))+'px',
    '--rib-surface':bg,fontSize:size,fontWeight:isActive?Math.min(r.weight+85,900):r.weight,
    color:isActive?selected:ink,flexDirection:inline?'row':'column'} as CSSProperties
   return <button key={tab.target} type="button" title={tab.label} aria-label={tab.label}
    aria-current={isActive?'page':undefined} style={style} disabled={mode==='sample'}
    data-raised={lift>0||undefined} data-marker={isActive&&(!plate||active.toLowerCase()===base.toLowerCase())||undefined}
    onClick={()=>open(tab.target)} onKeyDown={e=>move(e,order,slots.length)}>
    {showIcon&&(drawings[i]?<svg className="ui-glyph" data-drawn="" aria-hidden="true" width={icon} height={icon}
     viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" style={{strokeWidth:1.8}}>
     <path d={drawings[i]}/>
    </svg>:<CraftGlyph name={names[i]} fixed active={isActive} size={icon}/>)}
    {showText&&<span>{tab.label}</span>}
   </button>
  })}
 </nav>
}
