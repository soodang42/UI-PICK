import type {CSSProperties,KeyboardEvent} from 'react'
import {CraftGlyph,iconNames,semanticIcon} from './CraftGlyph'
import type {Dock} from './schema'
import './app-navigation.css'

type Tab={label:string;target:string;icon:string}
type Props={
 tabs:Tab[];current:string;open:(name:string)=>void;compact?:boolean
 dock?:Dock;tabIcons?:Record<string,string>
 mode:'run'|'sample'|'edit';nav:'tabs'|'rail'|'bar'
}
function TabContent({tab,active=false,override}:{tab:Tab;active?:boolean;override?:string}){
 return <><CraftGlyph name={override||tab.icon} fixed={!!override} label={tab.label} active={active}/><span>{tab.label}</span></>
}

function moveFocus(event:KeyboardEvent<HTMLButtonElement>,index:number,count:number){
 const {key,currentTarget}=event
 const next=key==='Home'?0:key==='End'?count-1:key==='ArrowRight'?(index+1)%count:
  key==='ArrowLeft'?(index+count-1)%count:undefined
 if(next===undefined||event.altKey||event.ctrlKey||event.metaKey)return
 event.preventDefault()
 event.stopPropagation()
 currentTarget.parentElement?.querySelectorAll('button')[next]?.focus({preventScroll:true})
}

export function AppNavigation({tabs,current,open,compact,mode,nav,dock,tabIcons}:Props){
 const menu=tabs.slice(0,5)
 if(menu.length<2)return null
 // Keep the primary entry fixed when switching screens, including task pages
 // without a selected tab. The order of the other destinations never changes.
 const primary=['camera','mic','plus','edit','play','search','map','calendar','chat','music','activity']
   .map(icon=>menu.find(t=>t.icon===icon)).find(Boolean)
 const special=dock==='split'?primary||menu[Math.floor(menu.length/2)]:dock==='ribbon'?menu[0]:undefined
 const featured=dock==='split'&&menu.length>=3&&special
 if(featured){
  menu.splice(menu.indexOf(featured),1)
  menu.splice(Math.floor((menu.length+1)/2),0,featured)
 }
 // A custom icon or an inferred glyph can collide with another destination.
 // Keep the selected design, but put the names back in icon-only menus.
 const overrides=menu.map(tab=>tabIcons&&Object.hasOwn(tabIcons,tab.target)?tabIcons[tab.target]:undefined)
 const icons=menu.map((tab,i)=>{
  const name=overrides[i]||semanticIcon(tab.icon,tab.label)
  return Object.hasOwn(iconNames,name)?name:'grid'
 })
 const showLabels=menu.length===2||menu.some(tab=>tab.icon==='grid')||icons.includes('grid')||new Set(icons).size<icons.length
 const active=menu.findIndex(tab=>tab.target===current)
 const style={'--dock-count':menu.length,'--dock-index':Math.max(0,active)} as CSSProperties
 return <nav aria-label="하단 메뉴" className="uip-dock" data-dock={dock} data-size={menu.length} data-shape={dock?undefined:nav} data-compact={compact||undefined}
  data-selected={active>=0} data-labels={showLabels||undefined} style={style}>
  {menu.map((tab,index)=><button type="button" key={tab.target} title={tab.label} aria-label={tab.label} data-primary={tab===special||undefined}
    disabled={mode==='sample'} aria-current={tab.target===current?'page':undefined}
    onKeyDown={event=>moveFocus(event,index,menu.length)} onClick={()=>open(tab.target)}>
   <TabContent tab={tab} override={overrides[index]} active={tab.target===current}/>
  </button>)}
 </nav>
}

export function TabSummary({tabs}:{tabs:Tab[]}){
 if(tabs.length<2)return null
 return <div className="uip-tab-summary" role="list" aria-label="하단 메뉴 구성">
  {tabs.slice(0,5).map(tab=><div key={tab.target} role="listitem" title={tab.target}>
   <TabContent tab={tab}/>
  </div>)}
 </div>
}
