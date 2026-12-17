import type {Action,Actor,El,Project,Screen,WebPage} from '../types'
import {canAct} from '../sim/engine'

export function canVisit(p:Project,dest:Screen|WebPage|undefined,actor:Actor){
  return !!dest&&p.roles.some(r=>r.id===actor)&&(!dest.roles||dest.roles.includes(actor))
    &&!p.planning?.inactive?.includes(dest.id)
}
export function canRun(p:Project,screen:Screen,el:El,actor:Actor){
  if(!canVisit(p,screen,actor)||!canAct(actor,el.action))return false
  if(el.action!=='navigate'||p.routeSettings?.external.includes(el.id))return true
  return canVisit(p,p.screens.find(s=>s.id===el.target),actor)
}
export function previewPages<T extends Screen|WebPage>(p:Project,pages:T[],actor:Actor,signedIn=false){
  return pages.filter(page=>canVisit(p,page,actor)&&(signedIn?!isSignIn(page):!p.routeSettings?.auth.includes(page.id)))
}
export const isSignIn=(page:Screen|WebPage)=>/^plan-(?:app|web)-(?:a|admin)-login$/.test(page.id)

export function webAction(el?:El):Action|undefined{
  if(typeof el?.tag!=='string'||!el.tag.startsWith('plan-'))return
  const action=el.tag.slice(5)
  return ['request','cancel','approve','reject'].includes(action)?action as Action:undefined
}
// A web preview has its own short-lived state. Reuse the app's permission,
// capacity and approval rules without touching the user's saved project.
export function webSimulation(p:Project):Project{
  return {...p,screens:(p.web?.pages||[]).filter(page=>!p.planning?.inactive?.includes(page.id)).map(page=>({
    id:page.id,name:page.name,roles:page.roles??p.roles.map(role=>role.id),
    elements:page.sections.flatMap(section=>{
      const action=webAction(section.pattern)
      return action&&section.pattern?[{...section.pattern,action}]:[]
    })
  }))}
}
