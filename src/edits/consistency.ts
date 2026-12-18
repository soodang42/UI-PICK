import type {El,Project} from '../types'
import {propertyLocked,guardProject} from './locks'
type Style=NonNullable<El['style']>
export type Difference={id:string;surface:'app'|'web';owner:string;element:string;name:string;property:'color'|'bg'|'font'|'radius'|'pad';current:string|number;expected:string|number;blocked:boolean;exception?:string}
export function consistency(p:Project):Difference[]{
 const rows=[...p.screens.flatMap(s=>s.elements.map(el=>({surface:'app' as const,owner:s.id,roles:s.roles.join(),el,parentLocked:false}))),...(p.web?.pages??[]).flatMap(s=>s.sections.flatMap(section=>section.pattern?[{surface:'web' as const,owner:s.id,roles:(s.roles??[]).join(),el:section.pattern,parentLocked:!!section.locked}]:[]))]
 const result:Difference[]=[]
 for(const row of rows)for(const property of ['color','bg','font','radius','pad'] as const){
  const current=row.el.style?.[property]
  if(current===undefined)continue
  const peers=rows.filter(other=>other.roles===row.roles&&other.el.type===row.el.type&&other.el.action===row.el.action)
  const fallback=property==='font'?p.taste?.font||p.design.font||'Pretendard':property==='radius'?p.taste?.radius??p.design.radius??12:property==='pad'?p.taste?.spacing??12:property==='bg'?p.design.accent:p.design.dark?'#ffffff':'#202538'
  const values=peers.map(other=>other.el.style?.[property]??fallback)
  const counts=new Map<string|number,number>()
  for(const value of values)counts.set(value,(counts.get(value)??0)+1)
  const [expected,count]=[...counts].sort((a,b)=>b[1]-a[1])[0]??[fallback,0]
  // Only propose a shared value when a strict majority of equivalent controls agrees.
  if(count<=peers.length/2||current===expected)continue
  const id=JSON.stringify([row.surface,row.owner,row.el.id,property])
  result.push({id,surface:row.surface,owner:row.owner,element:row.el.id,name:row.el.label,property,current,expected,blocked:row.parentLocked||propertyLocked(row.el,property),exception:p.styleExceptions?.[id]})
 }
 return result
}
export function fixConsistency(p:Project,ids:string[]):Project{
 const selected=consistency(p).filter(row=>ids.includes(row.id)&&!row.blocked&&!row.exception)
 const patch=(el:El,surface:'app'|'web',owner:string)=>{
  const changes=selected.filter(row=>row.surface===surface&&row.owner===owner&&row.element===el.id)
  return changes.length?{...el,style:{...el.style,...Object.fromEntries(changes.map(row=>[row.property,row.expected]))} as Style}:el
 }
 return guardProject(p,{...p,screens:p.screens.map(s=>({...s,elements:s.elements.map(el=>patch(el,'app',s.id))})),web:p.web&&{...p.web,pages:p.web.pages.map(s=>({...s,sections:s.sections.map(section=>section.pattern?{...section,pattern:patch(section.pattern,'web',s.id)}:section)}))}}).project
}
