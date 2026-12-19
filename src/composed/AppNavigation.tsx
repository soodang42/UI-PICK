import type {CSSProperties,KeyboardEvent} from 'react'
import {
 Activity,Bell,BookOpen,Bookmark,CalendarDays,Camera,ChartNoAxesColumn,Clock3,
 Compass,Heart,House,LayoutGrid,List,Map,MessageCircle,Music2,Play,Plus,
 Search,Settings2,ShoppingBag,SquarePen,UserRound,Wallet,type LucideIcon
} from 'lucide-react'
import type {Dock} from './schema'
import './app-navigation.css'

type Tab={label:string;target:string;icon:string}
type Props={
 tabs:Tab[];current:string;open:(name:string)=>void;compact?:boolean
 dock?:Dock
 mode:'run'|'sample'|'edit';nav:'tabs'|'rail'|'bar'
}
export const symbols:Record<string,LucideIcon>={
 home:House,search:Search,compass:Compass,camera:Camera,bookmark:Bookmark,
 user:UserRound,chat:MessageCircle,map:Map,calendar:CalendarDays,chart:ChartNoAxesColumn,
 bag:ShoppingBag,heart:Heart,bell:Bell,edit:SquarePen,play:Play,clock:Clock3,
 grid:LayoutGrid,book:BookOpen,settings:Settings2,music:Music2,activity:Activity,
 list:List,wallet:Wallet,plus:Plus
}
function TabContent({tab,active=false}:{tab:Tab;active?:boolean}){
 const Icon=Object.hasOwn(symbols,tab.icon)?symbols[tab.icon]:LayoutGrid
 return <><Icon aria-hidden="true" strokeWidth={active?2.25:1.8}/><span>{tab.label}</span></>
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

export function AppNavigation({tabs,current,open,compact,mode,nav,dock}:Props){
 const menu=tabs.slice(0,5)
 if(menu.length<2)return null
 // Keep the primary entry fixed when switching screens, including task pages
 // without a selected tab. The order of the other destinations never changes.
 const primary=['camera','plus','edit','play','search','map','calendar','chat','music','activity']
   .map(icon=>menu.find(t=>t.icon===icon)).find(Boolean)
 const special=dock==='split'?primary||menu[Math.floor(menu.length/2)]:dock==='ribbon'?menu[0]:undefined
 const featured=dock==='split'&&menu.length>=3&&special
 if(featured){
  menu.splice(menu.indexOf(featured),1)
  menu.splice(Math.floor((menu.length+1)/2),0,featured)
 }
 const active=menu.findIndex(tab=>tab.target===current)
 const style={'--dock-count':menu.length,'--dock-index':Math.max(0,active)} as CSSProperties
 return <nav aria-label="하단 메뉴" className="uip-dock" data-dock={dock} data-size={menu.length} data-shape={dock?undefined:nav} data-compact={compact||undefined}
  data-selected={active>=0} style={style}>
  {menu.map((tab,index)=><button type="button" key={tab.target} title={tab.label} aria-label={tab.label} data-primary={tab===special||undefined}
    disabled={mode==='sample'} aria-current={tab.target===current?'page':undefined}
    onKeyDown={event=>moveFocus(event,index,menu.length)} onClick={()=>open(tab.target)}>
   <TabContent tab={tab} active={tab.target===current}/>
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
