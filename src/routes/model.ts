import type {Actor, Project, Screen, WebPage} from '../types'
import {isButton} from '../triggers'
import {isQuestBlock} from '../quest/generate'
import {isCardProject} from '../screens/entry/themes'
import {canVisit,isSignIn,webAction} from '../planning/access'

export type Area='app'|'web'
export type Problem='미연결'|'접근 불가'|'복귀 불가'
export type Route={
 owner:string; id:string; label:string; target?:string; locked:boolean
 automatic?:boolean; condition?:string; external?:boolean; blocked?:string; issue?:Problem
}
export const settings=(p:Project)=>({
 ends:p.routeSettings?.ends??[],auth:p.routeSettings?.auth??[],external:p.routeSettings?.external??[]
})
export function toggleRoute(p:Project,flag:'ends'|'auth'|'external',id:string):Project{
 const config=settings(p),ids=config[flag]
 return {...p,routeSettings:{...config,[flag]:ids.includes(id)?ids.filter(k=>k!==id):[...ids,id]}}
}

// Follow actual controls. The board order alone does not grant access.
function outgoing(page:Screen|WebPage):Route[]{
 const owner=page.id
 if('sections' in page)return page.sections.flatMap(s=>{
  if(webAction(s.pattern)&&!s.target&&!s.button)return []
  const standalone=s.pattern&&['primary-button','secondary-button','pro-go','pro-candy','pro-aurora'].includes(s.pattern.type)
  if(!s.target&&!s.button&&!standalone)return []
  return [{owner,id:s.id,label:s.button||s.pattern?.label||'이동하기',target:s.target,locked:!!s.locked}]
 })
 return page.elements.flatMap(e=>{
  if(e.action!=='navigate'&&!(e.action==='none'&&!e.overlay&&isButton(e)))return []
  const condition=e.overlay?'팝업 확인 후':e.type==='app-splash-start'?'자동 또는 터치':undefined
  return [{owner,id:e.id,label:e.label||'버튼',target:e.target,locked:!!e.locked,condition}]
 })
}
export function retarget(p:Project,area:Area,route:Route,target:string):Project{
 if(route.automatic||route.locked)return p
 const pages=area==='web'?p.web?.pages:p.screens
 const owner=pages?.find(s=>s.id===route.owner),dest=pages?.find(s=>s.id===target)
 const button=owner&&outgoing(owner).find(e=>e.id===route.id)
 if(!owner||!button||button.locked||!dest||dest.id===owner.id||
    p.planning?.inactive?.some(id=>id===owner.id||id===dest.id))return p
 const allowed=(page:Screen|WebPage)=>page.roles??p.roles.map(r=>r.id)
 if(!allowed(owner).some(role=>allowed(dest).includes(role)))return p
 const next=settings(p).external.includes(route.id)?toggleRoute(p,'external',route.id):p
 if(area==='web'&&next.web)return {...next,web:{...next.web,pages:next.web.pages.map(s=>
  s.id!==owner.id?s:{...s,sections:s.sections.map(e=>e.id!==route.id?e:{...e,target})})}}
 return {...next,screens:next.screens.map(s=>s.id!==owner.id?s:{...s,elements:s.elements.map(e=>
  e.id!==route.id?e:{...e,action:'navigate',target,tag:isQuestBlock(e)?e.tag:'custom-route'})})}
}

function flood(seeds:string[],paths:Map<string,string[]>){
 const seen=new Set(seeds)
 for(const id of seen)for(const to of paths.get(id)??[])seen.add(to)
 return seen
}
// Legacy templates include built-in controls in addition to editable buttons.
// Only add a shortcut if its actual element still exists in the project.
function shortcuts(page:Screen,allowed:Set<string>,tabs:string[]){
 const to=tabs.includes(page.id)?tabs.slice():[]
 if(page.id==='home')to.push('app-feed')
 if(page.elements.some(e=>isQuestBlock(e)&&e.tag==='quest-nav')){
  const prefix='plan-app-a-'
  for(const key of ['home','quest-create','quest-growth','quest-week'])to.push(prefix+key)
 }
 if(page.id==='records'||page.id==='shipping')to.push('home')
 for(const {type} of page.elements){
  if(/^app-(salon|services|schedule|ticket|market|sell|delivery|checkout|groups|join|members|timetable)-body$/.test(type))to.push('app-feed')
  if(/^app-(alerts|review)-head$/.test(type))to.push('app-feed')
  if(/^app-(feed-top|my-head|search-head|review-head)$/.test(type))to.push('app-alerts')
  if(type==='app-alerts-body')to.push('records','app-chat','app-review','app-search')
  if(type==='app-alerts-head')to.push('app-settings')
  if(type==='app-saved-body')to.push('app-review','home')
  if(type==='app-search-body')to.push('home')
 }
 return [...new Set(to)].filter(id=>allowed.has(id))
}
export function routeMap(p:Project,area:Area,actor:Actor,signedIn:boolean){
 const config=settings(p)
 const pages:(Screen|WebPage)[]=area==='web'?p.web?.pages??[]:p.screens
 const lookup=new Map(pages.map(s=>[s.id,s]))
 const auth=new Set(config.auth)
 const byRole=pages.filter(s=>canVisit(p,s,actor))
 const eligible=byRole.filter(s=>signedIn?!isSignIn(s):!auth.has(s.id))
 const allowed=new Set(eligible.map(s=>s.id))
 const flow=area==='app'&&p.journey?.length?p.journey:pages.map(s=>s.id)
 const ids=new Set(flow.filter(id=>allowed.has(id)))
 if(!ids.size)for(const page of eligible)ids.add(page.id)
 // A button kept during removal can still lead out of the ordered board.
 const tabs=isCardProject(p)?['feed','cards','collection','inbox','my']:['feed','search','saved','inbox','my']
 const tabIds=tabs.map(id=>'app-'+id).filter(id=>allowed.has(id))
 const links=new Map<string,Route[]>()
 const forward=new Map<string,string[]>(),reverse=new Map<string,string[]>()
 const exits=new Set(config.ends)
 const issues:{owner:string;kind:Problem;label:string;button?:string}[]=[]
 const start=ids.values().next().value
 if(start)exits.add(start)
 if(start&&['app-splash','app-login','app-onboard'].includes(start)&&ids.has('app-feed'))exits.add('app-feed')
 for(const id of ids){
  const page=lookup.get(id)!
  const routes=outgoing(page).filter(r=>!r.target||!p.planning?.inactive?.includes(r.target))
  const menu='elements' in page?shortcuts(page,allowed,tabIds):[...ids]
  for(const target of menu)if(target!==id&&!routes.some(r=>r.target===target&&!config.external.includes(r.id))){
   routes.push({owner:id,id:'menu-'+target,label:area==='web'?'상단 메뉴':'기본 메뉴',target,locked:true,automatic:true})
  }
  for(const edge of routes){
   if(!edge.automatic&&config.external.includes(edge.id)){
    edge.external=true
    exits.add(id)
    continue
   }
   const to=edge.target
   if(!to||!lookup.has(to))edge.issue='미연결'
   else if(!allowed.has(to)){
    edge.blocked=!canVisit(p,lookup.get(to),actor)?'다른 역할 전용':
      signedIn?'로그인 전용':isSignIn(page)?'로그인 후 이동':'로그인 필요'
    continue
   }else{
    ids.add(to)
    if(auth.has(to))edge.condition=[edge.condition,'로그인 필요'].filter(Boolean).join(' · ')
    if(!forward.has(id))forward.set(id,[])
    if(!reverse.has(to))reverse.set(to,[])
    forward.get(id)!.push(to)
    reverse.get(to)!.push(id)
   }
   if(edge.issue)issues.push({owner:id,kind:edge.issue,label:edge.label,button:edge.id})
  }
  links.set(id,routes)
 }
 const reached=flood(start?[start]:[],forward),canExit=flood([...exits],reverse)
 const nodes=Array.from(ids,(id,index)=>{
  const page=lookup.get(id)!
  const issue:Problem|undefined=!reached.has(id)?'접근 불가':!canExit.has(id)?'복귀 불가':undefined
  if(issue)issues.push({owner:id,kind:issue,label:page.name})
  return {page,index,id,issue,edges:links.get(id)!,end:config.ends.includes(id),auth:auth.has(id)}
 })
 return {nodes,issues,start,hidden:signedIn?0:byRole.length-eligible.length,lookup,
  afterLogin:byRole.filter(s=>auth.has(s.id)&&!isSignIn(s))}
}
