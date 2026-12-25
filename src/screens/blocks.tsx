import {isCardProject} from './entry/themes'
import {tradeScenes,tradeBlocks,TradeBlock} from './trade'
import {Showcase,showcaseOptions} from './cards/Showcase'
export const cardOption=(type:string)=>showcaseOptions.find(v=>'app-cards-'+v.key===type)
import {businessScenes,businessBlocks,BusinessBlock} from './business'
import {moreScenes,moreBlocks,MoreBlock} from './more'
import type {Screen,Project,El} from '../types'
import type {BlockProps} from './shared'
import {entryBlocks,EntryBlock} from './entry'
import {socialBlocks,SocialBlock} from './social'
import {filterType,summaryType,summaryLabel} from './social/inbox'
import {ExploreBlock,exploreBlocks} from './Explore'
import {scenes,getScene,variantOf,suggestScene,tabs} from './spec'
import {uid} from '../data'
import './blocks.css'
const group=(key:string)=>tradeScenes.some(t=>t.key===key)?5:businessScenes.some(s=>s.key===key)?3:moreScenes.some(s=>s.key===key)?4:['splash','onboard','login','feed'].includes(key)?0:['inbox','chat','my','settings'].includes(key)?1:2
export function screenFor(p:Project,key:string,v:number):Screen{
 const build=[entryBlocks,socialBlocks,exploreBlocks,businessBlocks,moreBlocks,tradeBlocks][group(key)]
 const roles=p.screens[0].roles.filter(r=>r!=='admin')
 const elements=build(p,key,v).map(e=>({...e,type:e.type==='app-cards-poster'?['app-cards-poster','app-cards-stack','app-cards-grid'][v]:e.type,id:uid(),target:e.target==='records'&&!p.screens.some(s=>s.id==='records')?'home':e.target}))
 return {id:'app-'+key,name:scenes.find(x=>x.key===key)!.label,roles:roles.length?roles:['a'],elements}
}
export function kit(p:Project,key:string,v:number,all:boolean){
 const screens=p.screens.slice()
 for(const spec of scenes){
  const idx=screens.findIndex(s=>s.id==='app-'+spec.key)
  if(spec.key!==key&&(!all||idx!==-1||group(spec.key)>2))continue
  const next=screenFor(p,spec.key,v<0?suggestScene(p,spec.key):v)
  if(idx===-1)screens.push(next)
  else if(variantOf(screens[idx])!==(v<0?suggestScene(p,spec.key):v)){
   const prev=screens[idx],base=screenFor(p,spec.key,variantOf(prev))
   const edited=prev.elements.map(old=>{
    const def=base.elements.find(e=>e.type===old.type||cardOption(e.type)&&cardOption(old.type))
    const fresh=next.elements.find(e=>e.type===old.type||cardOption(e.type)&&cardOption(old.type))
    return fresh&&def&&!old.locked?{...old,type:fresh.type,label:old.label===def.label?fresh.label:old.label,variant:fresh.variant}:old
   })
   if(spec.key==='inbox'){
    const summary=next.elements.find(e=>e.type===summaryType)
    const tabs=edited.findIndex(e=>e.type===filterType)
    const counter=edited.findIndex(e=>e.type===summaryType)
    if(summary&&counter<0&&tabs>=0)edited.splice(tabs,0,summary)
    if(!summary&&counter>=0){
     const old=edited[counter]
     if(!old.locked&&!old.locks&&!old.style&&!old.platformStyle&&!old.group&&old.label===summaryLabel&&old.action==='demo'&&!old.overlay)
      edited.splice(counter,1)
    }
   }
   screens[idx]={...prev,elements:edited}
  }
 }
 return {...p,screens,selectedScreen:'app-'+key}
}
export function ScreenBlock(props:BlockProps){
 const {el}=props
 const idx=group(el.type.split('-')[1]),Block=cardOption(el.type)?Showcase:[EntryBlock,SocialBlock,ExploreBlock,BusinessBlock,MoreBlock,TradeBlock][idx]
 const s=el.style||{}
 return <div onClick={e=>e.stopPropagation()} className="pk-block" style={idx===2?{minHeight:s.height,background:s.bg,color:s.color,fontFamily:s.font,padding:s.pad,borderRadius:s.radius,'--p-ink':s.color,'--xp-size':s.size?s.size+'px':undefined,'--xp-weight':s.weight} as React.CSSProperties:undefined}><Block {...props}/></div>
}
export function TabBar({id,live,go,p}:{id:string,live:boolean,p:Project,go:(id:string)=>void}){
 const nav=isCardProject(p)?['feed','cards','collection','inbox','my'].map(key=>scenes.find(s=>s.key===key)!):tabs
 if(!nav.some(t=>'app-'+t.key===id))return null
 return <nav className="pk-tabbar" aria-label="앱 탐색">{nav.map(({key,label,icon:Icon})=><button type="button" key={key} tabIndex={live?0:-1} aria-current={id==='app-'+key?'page':undefined} data-tab={key} onClick={()=>go('app-'+key)}><Icon size={19} strokeWidth={id==='app-'+key?2.5:1.8}/>{({saved:'저장',inbox:'채팅',cards:'포카 탐색'} as Record<string,string>)[key]||label}</button>)}</nav>
}
